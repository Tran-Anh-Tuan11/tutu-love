import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { jsonError } from "@/lib/api";
import { PHOTO_SLOT_IDS } from "@/components/house/layout";

// Ảnh kỷ niệm treo tường trong Nhà 3D. Trình duyệt đã thu nhỏ + nén JPEG trước khi gửi.
const MAX_LEN = 1_500_000; // ~1.1MB ảnh — dư sức cho ảnh 960px chất lượng 0.85

export async function GET() {
  const session = await getSession();
  if (!session) return jsonError("Chưa đăng nhập", 401);
  const rows = await prisma.wallPhoto.findMany();
  return NextResponse.json({
    photos: rows.filter((r) => PHOTO_SLOT_IDS.has(r.slot)).map((r) => ({ slot: r.slot, dataUrl: r.dataUrl, updatedBy: r.updatedBy })),
  });
}

export async function PUT(req: NextRequest) {
  const session = await getSession();
  if (!session) return jsonError("Chưa đăng nhập", 401);
  const { slot, dataUrl } = ((await req.json().catch(() => ({}))) ?? {}) as { slot?: string; dataUrl?: string };
  if (!slot || !PHOTO_SLOT_IDS.has(slot)) return jsonError("Khung ảnh không hợp lệ");
  if (typeof dataUrl !== "string" || !/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl)) return jsonError("Ảnh không hợp lệ");
  if (dataUrl.length > MAX_LEN) return jsonError("Ảnh quá lớn");
  const row = await prisma.wallPhoto.upsert({
    where: { slot },
    create: { slot, dataUrl, updatedBy: session.userId, updatedAt: new Date() },
    update: { dataUrl, updatedBy: session.userId, updatedAt: new Date() },
  });
  return NextResponse.json({ slot: row.slot });
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) return jsonError("Chưa đăng nhập", 401);
  const slot = req.nextUrl.searchParams.get("slot");
  if (!slot || !PHOTO_SLOT_IDS.has(slot)) return jsonError("Khung ảnh không hợp lệ");
  await prisma.wallPhoto.deleteMany({ where: { slot } });
  return NextResponse.json({ ok: true });
}
