"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { B, CutGroup, Heart } from "./kit";
import { FLOOR_H, PHOTO_SLOTS, type Floor, type PhotoSlot } from "./layout";

// Khung ảnh kỷ niệm treo tường — ảnh thật do 2 người tải lên (lưu ở bảng WallPhoto).
// Khung trống hiện nền pastel + dấu "+" để biết có thể treo ảnh vào đó.
export default function Photos({ floor, photos }: { floor: Floor; photos: Record<string, string> }) {
  return (
    <group userData={{ noMerge: true }}>
      {PHOTO_SLOTS.filter((s) => s.floor === floor).map((s) => (
        <Frame key={s.id} slot={s} url={photos[s.id] ?? null} />
      ))}
    </group>
  );
}

let placeholder: THREE.CanvasTexture | null = null;
function placeholderTexture() {
  if (placeholder) return placeholder;
  const cv = document.createElement("canvas");
  cv.width = 256;
  cv.height = 192;
  const ctx = cv.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 256, 192);
  g.addColorStop(0, "#ffe3ec");
  g.addColorStop(1, "#e3f0ff");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 192);
  ctx.fillStyle = "#ff8fb1";
  ctx.font = "bold 64px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("+", 128, 80);
  ctx.font = "22px sans-serif";
  ctx.fillStyle = "#b1435a";
  ctx.fillText("Treo ảnh ở đây", 128, 140);
  placeholder = new THREE.CanvasTexture(cv);
  placeholder.colorSpace = THREE.SRGBColorSpace;
  return placeholder;
}

function Frame({ slot, url }: { slot: PhotoSlot; url: string | null }) {
  const tex = useMemo(() => {
    if (!url) return placeholderTexture();
    const t = new THREE.TextureLoader().load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [url]);
  useEffect(() => () => {
    if (tex !== placeholder) tex.dispose();
  }, [tex]);
  const [x, y, z] = slot.p;
  const base = slot.floor * FLOOR_H;
  return (
    <CutGroup p={[x, base + y, z]} ry={slot.ry}>
      <B p={[0, 0, 0]} s={[slot.w + 0.14, slot.h + 0.14, 0.05]} c="#c9a66b" metal={0.3} />
      <B p={[0, 0, 0.005]} s={[slot.w + 0.04, slot.h + 0.04, 0.05]} c="#ffffff" />
      <mesh position={[0, 0, 0.032]}>
        <planeGeometry args={[slot.w, slot.h]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {url && <Heart p={[slot.w / 2 + 0.02, slot.h / 2 + 0.02, 0.05]} size={0.16} c="#ff6b9a" />}
    </CutGroup>
  );
}
