"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { B, Cyl, Heart, Sph } from "./kit";
import { SPOT_BY_ID, type SpotKind } from "./layout";

// Trạng thái của 1 nhân vật — Game cập nhật mỗi khung hình, Character chỉ đọc ra để vẽ.
export type Body = {
  x: number;
  z: number;
  y: number;
  rot: number;
  speed: number; // 0..1, để điều khiển biên độ vung tay chân
  floor: 0 | 1;
  stairs: boolean;
  stuck: number;
  action: string | null; // id điểm tương tác đang dùng (ngồi sofa, nằm giường...)
  visible: boolean;
};

const SKIN = "#ffe1cf";
const BLUSH = "#ff9fb0";

// Độ lệch của ghế xích đu theo thời gian — dùng chung cho nhân vật và ghế ngoài sân để khớp nhau.
export const SWING_LEN = 2.1;
export function swingAngle(t: number) {
  return Math.sin(t * 1.7) * 0.32;
}

function kindOf(action: string | null): SpotKind | null {
  return action ? (SPOT_BY_ID.get(action)?.kind ?? null) : null;
}

export default function Character({ kind, body }: { kind: "nam" | "nu"; body: Body }) {
  const root = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const mic = useRef<THREE.Group>(null);
  const can = useRef<THREE.Group>(null);
  const cup = useRef<THREE.Group>(null);
  const notes = useRef<THREE.Group>(null);
  const drops = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const phase = useRef(0);

  useFrame((state, dt) => {
    const b = body;
    const g = root.current;
    if (!g) return;
    g.visible = b.visible;
    if (!b.visible) return;
    const t = state.clock.elapsedTime;
    const act = kindOf(b.action);

    const px = b.x;
    let py = b.y;
    let pz = b.z;
    if (act === "swing") {
      const a = swingAngle(t);
      pz += Math.sin(a) * SWING_LEN;
      py += SWING_LEN * (1 - Math.cos(a));
    }
    g.position.set(px, py, pz);
    let diff = b.rot - g.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    // Cầm mic / bình tưới vẫn đi lại được như bình thường.
    const roam = act === "sing" || act === "water";
    const fixed = !!act && !roam;
    g.rotation.y += fixed ? diff : diff * Math.min(1, dt * 12);

    const seated = act === "sit" || act === "tea" || act === "swing" || act === "drive";
    const lying = act === "lie";
    if (shadow.current) shadow.current.visible = !fixed;

    phase.current += dt * (4 + b.speed * 8);
    const amp = fixed ? 0 : b.speed;
    const walking = amp > 0.05;
    const sw = Math.sin(phase.current) * 0.7 * amp;

    let legRot = sw;
    let armLRot = -sw * 0.9;
    let armRRot = sw * 0.9;
    if (seated) {
      legRot = -Math.PI / 2;
      armLRot = -0.4;
      armRRot = -0.4;
    }
    if (act === "tea") {
      // Thỉnh thoảng nâng tách trà lên nhấp một ngụm.
      const c = (t % 4) / 4;
      armRRot = c > 0.6 && c < 0.9 ? -1.9 : -0.6;
    }
    if (act === "sing") {
      armRRot = -2.05 + Math.sin(t * 3) * 0.08;
      if (!walking) armLRot = -0.3 + Math.sin(t * 2.2) * 0.4;
    }
    if (act === "water") {
      armRRot = -1.15 + Math.sin(t * 2) * 0.08;
    }
    if (legL.current) legL.current.rotation.x = seated ? legRot : legRot;
    if (legR.current) legR.current.rotation.x = seated ? legRot : -legRot;
    if (armL.current) armL.current.rotation.x = armLRot;
    if (armR.current) armR.current.rotation.x = armRRot;

    if (inner.current) {
      if (lying) {
        inner.current.rotation.set(-Math.PI / 2, 0, 0);
        inner.current.position.set(0, 0.05 + Math.sin(t * 1.2) * 0.008, 0);
      } else {
        inner.current.rotation.set(0, 0, 0);
        let y = walking ? Math.abs(Math.sin(phase.current)) * 0.06 : Math.sin(t * 2) * 0.012;
        let z = walking || act ? 0 : Math.sin(t * 1.3) * 0.03;
        if (act === "sing" && !walking) {
          y = Math.abs(Math.sin(t * 4)) * 0.05;
          z = Math.sin(t * 2) * 0.08;
        }
        inner.current.position.set(0, y, 0);
        inner.current.rotation.z = z;
      }
    }

    if (mic.current) mic.current.visible = act === "sing";
    if (can.current) can.current.visible = act === "water";
    if (cup.current) cup.current.visible = act === "tea";

    // Tim bay lên khi hát.
    if (notes.current) {
      notes.current.visible = act === "sing";
      notes.current.children.forEach((n, i) => {
        const k = (t * 0.6 + i / 3) % 1;
        n.position.set(Math.sin((k + i) * 6) * 0.35, 1.7 + k * 1.1, 0.1);
        n.scale.setScalar(0.15 * (1 - k * 0.6));
      });
    }
    // Giọt nước rơi từ vòi bình tưới.
    if (drops.current) {
      drops.current.visible = act === "water";
      drops.current.children.forEach((d, i) => {
        const k = (t * 1.6 + i / 6) % 1;
        d.position.set(0.21 + Math.sin(i * 2.3) * 0.06, 0.78 - k * 0.75, 0.95 + k * 0.25);
      });
    }
  });

  const girl = kind === "nu";
  const shirt = girl ? "#f48fb1" : "#4a90e2";
  const hair = girl ? "#4b2a1e" : "#2b1d16";
  const legColor = girl ? SKIN : "#1d1d24";
  const shoe = girl ? "#ffffff" : "#f3f3f3";

  return (
    <group ref={root}>
      {/* Bóng tròn mềm dưới chân */}
      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.36, 24]} />
        <meshBasicMaterial color="#000" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <group ref={inner}>
        {/* Chân */}
        {[
          [legL, -0.09],
          [legR, 0.09],
        ].map(([ref, x]) => (
          <group key={x as number} ref={ref as React.RefObject<THREE.Group>} position={[x as number, 0.44, 0]}>
            <Cyl p={[0, -0.21, 0]} rad={girl ? 0.055 : 0.075} h={0.4} c={legColor} />
            <Sph p={[0, -0.41, 0.04]} rad={0.08} sc={[1, 0.6, 1.4]} c={shoe} />
          </group>
        ))}

        {/* Thân + váy/quần */}
        {girl ? (
          <>
            <Cyl p={[0, 0.47, 0]} rad={0.3} top={0.55} h={0.3} c="#ffffff" />
            <Cyl p={[0, 0.33, 0]} rad={0.31} h={0.03} c="#ffd6e3" />
          </>
        ) : (
          <Cyl p={[0, 0.5, 0]} rad={0.17} h={0.14} c="#1d1d24" />
        )}
        <Cyl p={[0, 0.75, 0]} rad={0.18} top={0.8} h={0.34} c={shirt} />
        {girl && <Heart p={[0, 0.78, 0.15]} size={0.12} c="#ffffff" />}
        {!girl && <B p={[0, 0.87, 0.12]} s={[0.12, 0.05, 0.05]} c="#ffffff" />}

        {/* Tay — tay phải cầm đồ vật tuỳ hành động */}
        <group ref={armL} position={[-0.21, 0.88, 0]}>
          <Cyl p={[0, -0.12, 0]} rad={0.055} h={0.22} c={shirt} />
          <Cyl p={[0, -0.25, 0]} rad={0.045} h={0.08} c={SKIN} />
          <Sph p={[0, -0.31, 0]} rad={0.055} c={SKIN} />
        </group>
        <group ref={armR} position={[0.21, 0.88, 0]}>
          <Cyl p={[0, -0.12, 0]} rad={0.055} h={0.22} c={shirt} />
          <Cyl p={[0, -0.25, 0]} rad={0.045} h={0.08} c={SKIN} />
          <Sph p={[0, -0.31, 0]} rad={0.055} c={SKIN} />
          <group ref={mic} visible={false}>
            <Cyl p={[0, -0.36, 0.02]} rad={0.025} h={0.16} c="#222" />
            <Sph p={[0, -0.46, 0.02]} rad={0.05} c="#c0c0c0" metal={0.8} rough={0.3} />
          </group>
          <group ref={can} visible={false} position={[0, -0.36, 0.05]}>
            <Cyl p={[0, -0.08, 0]} rad={0.1} h={0.18} c="#4cb3a8" metal={0.3} rough={0.4} />
            <Cyl p={[0, -0.05, 0.16]} rad={0.02} h={0.22} c="#4cb3a8" r={[1.1, 0, 0]} />
          </group>
          <group ref={cup} visible={false} position={[0, -0.36, 0.04]}>
            <Cyl p={[0, 0, 0]} rad={0.05} top={1.2} h={0.08} c="#ffffff" />
            <Cyl p={[0, 0.035, 0]} rad={0.045} h={0.01} c="#9c6b30" />
          </group>
        </group>

        {/* Đầu to kiểu chibi */}
        <Sph p={[0, 1.22, 0]} rad={0.33} c={SKIN} />
        <Sph p={[0, 1.27, -0.05]} rad={0.345} c={hair} />
        {girl ? (
          <>
            {/* Tóc dài phía sau + nơ hồng */}
            <Sph p={[0, 1.0, -0.17]} rad={0.27} sc={[1, 1.35, 0.7]} c={hair} />
            <Sph p={[-0.3, 1.05, -0.02]} rad={0.11} sc={[0.8, 1.9, 0.8]} c={hair} />
            <Sph p={[0.3, 1.05, -0.02]} rad={0.11} sc={[0.8, 1.9, 0.8]} c={hair} />
            <group position={[0.2, 1.53, 0.05]} rotation={[0, 0, -0.4]}>
              <Sph p={[-0.08, 0, 0]} rad={0.08} sc={[1.2, 0.8, 0.5]} c="#ff5c8a" />
              <Sph p={[0.08, 0, 0]} rad={0.08} sc={[1.2, 0.8, 0.5]} c="#ff5c8a" />
              <Sph p={[0, 0, 0.01]} rad={0.04} c="#ff86a8" />
            </group>
          </>
        ) : (
          <>
            {/* Tóc ngắn có mái chỉa */}
            <Cyl p={[-0.1, 1.53, 0.17]} rad={0.07} top={0} h={0.16} c={hair} r={[0.9, 0, 0.3]} seg={8} />
            <Cyl p={[0.06, 1.55, 0.19]} rad={0.08} top={0} h={0.18} c={hair} r={[1.0, 0, -0.2]} seg={8} />
            <Cyl p={[0.2, 1.5, 0.15]} rad={0.06} top={0} h={0.14} c={hair} r={[0.9, 0, -0.6]} seg={8} />
          </>
        )}

        {/* Mặt */}
        {[-0.12, 0.12].map((x) => (
          <group key={x}>
            <Sph p={[x, 1.18, 0.3]} rad={0.05} sc={[1, 1.25, 0.6]} c="#2a1a22" shadow={false} />
            <Sph p={[x + 0.018, 1.2, 0.33]} rad={0.016} c="#ffffff" shadow={false} />
            <Sph p={[x * 1.6, 1.09, 0.26]} rad={0.05} sc={[1.2, 0.6, 0.4]} c={BLUSH} shadow={false} />
          </group>
        ))}
        <Sph p={[0, 1.07, 0.318]} rad={0.028} sc={[1.3, 0.6, 0.6]} c="#d9536f" shadow={false} />
      </group>

      {/* Hiệu ứng: tim bay khi hát, giọt nước khi tưới */}
      <group ref={notes} visible={false}>
        {[0, 1, 2].map((i) => (
          <group key={i}>
            <Heart p={[0, 0, 0]} size={1} c={["#ff6b9a", "#ffd166", "#c77dff"][i]} glow={["#ff6b9a", "#ffd166", "#c77dff"][i]} />
          </group>
        ))}
      </group>
      <group ref={drops} visible={false}>
        {Array.from({ length: 6 }, (_, i) => (
          <Sph key={i} p={[0, 0, 0]} rad={0.03} c="#7fd3ff" glow="#7fd3ff" glowI={0.5} shadow={false} />
        ))}
      </group>
    </group>
  );
}
