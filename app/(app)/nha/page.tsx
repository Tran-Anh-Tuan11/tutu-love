"use client";

import dynamic from "next/dynamic";
import { useMe } from "@/lib/useMe";
import { nameOf } from "@/lib/names";

// three.js chỉ chạy trên trình duyệt (cần WebGL + canvas) — tắt SSR và tách bundle riêng
// để các trang khác không phải tải thêm thư viện 3D.
const HouseGame = dynamic(() => import("@/components/house/HouseGame"), {
  ssr: false,
  loading: () => (
    <div className="h-[calc(100dvh-210px)] min-h-[460px] rounded-2xl bg-[#bfe6ff] flex items-center justify-center text-[var(--ink-soft)]">
      🏰 Đang xây nhà…
    </div>
  ),
});

export default function HousePage() {
  const { me } = useMe();
  const names = { nam: nameOf(me?.names, "nam"), nu: nameOf(me?.names, "nu") };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3 flex-wrap">
        <h1 className="font-display italic text-2xl md:text-3xl">Nhà của {names.nam} &amp; {names.nu}</h1>
        <p className="text-sm text-[var(--ink-soft)]">Đi dạo quanh vườn, vào nhà và ghé từng phòng nhé 💕</p>
      </div>
      <HouseGame myRole={me?.userId ?? null} names={names} />
    </div>
  );
}
