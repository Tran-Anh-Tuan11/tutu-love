import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { jsonError } from "@/lib/api";
import { SPOT_BY_ID } from "@/components/house/layout";

// Nhà 3D: mỗi máy gửi vị trí của mình ~4 lần/giây khi đang đi (thưa hơn khi đứng yên),
// nhận lại vị trí người kia. Vercel serverless không giữ được websocket nên dùng polling.
// Quá ONLINE_MS không cập nhật = người kia đã rời nhà / đóng tab.
const ONLINE_MS = 8000;

type Body = {
  x?: number;
  z?: number;
  y?: number;
  rot?: number;
  floor?: number;
  stairs?: boolean;
  action?: string | null;
  leave?: boolean;
};

function num(v: unknown, min: number, max: number): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return jsonError("Chưa đăng nhập", 401);
  const me = session.userId;
  if (me !== "nam" && me !== "nu") return jsonError("Người dùng không hợp lệ", 400);

  const body = ((await req.json().catch(() => ({}))) ?? {}) as Body;
  const now = new Date();

  if (body.leave) {
    // Đóng tab / rời trang: đẩy mốc thời gian về quá khứ để người kia thấy offline ngay.
    await prisma.housePresence.updateMany({ where: { userId: me }, data: { updatedAt: new Date(0) } });
    return NextResponse.json({ ok: true });
  }

  const x = num(body.x, -100, 100);
  const z = num(body.z, -100, 100);
  const y = num(body.y ?? 0, -1, 20);
  const rot = num(body.rot ?? 0, -1000, 1000);
  const floor = body.floor === 1 ? 1 : 0;
  if (x === null || z === null || y === null || rot === null) return jsonError("Vị trí không hợp lệ");
  const action = typeof body.action === "string" && SPOT_BY_ID.has(body.action) ? body.action : null;
  const data = { x, z, y, rot, floor, stairs: !!body.stairs, action, updatedAt: now };

  const other = me === "nam" ? "nu" : "nam";
  const [, partner, photos] = await Promise.all([
    prisma.housePresence.upsert({ where: { userId: me }, create: { userId: me, ...data }, update: data }),
    prisma.housePresence.findUnique({ where: { userId: other } }),
    prisma.wallPhoto.aggregate({ _max: { updatedAt: true }, _count: { slot: true } }),
  ]);

  const online = partner && now.getTime() - partner.updatedAt.getTime() < ONLINE_MS;
  return NextResponse.json({
    partner: online
      ? {
          x: partner.x,
          z: partner.z,
          y: partner.y,
          rot: partner.rot,
          floor: partner.floor,
          stairs: partner.stairs,
          action: partner.action,
        }
      : null,
    // Đổi khi có người treo/đổi ảnh → máy kia tải lại ảnh.
    photosVersion: `${photos._count.slot}:${photos._max.updatedAt?.getTime() ?? 0}`,
  });
}
