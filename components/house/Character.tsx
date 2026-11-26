"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Cyl, Heart, Sph, B } from "./kit";

// Trạng thái vị trí của 1 nhân vật — World cập nhật mỗi khung hình, Character chỉ đọc ra để vẽ.
export type Body = {
  x: number;
  z: number;
  y: number;
  rot: number;
  speed: number; // 0..1, để điều khiển biên độ vung tay chân
  floor: 0 | 1;
  stairs: boolean;
  stuck: number;
};

const SKIN = "#ffe1cf";
const BLUSH = "#ff9fb0";

export default function Character({
  kind,
  body,
}: {
  kind: "nam" | "nu";
  body: Body;
}) {
  const root = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const phase = useRef(0);

  useFrame((state, dt) => {
    const b = body;
    const g = root.current;
    if (!b || !g) return;
    g.position.set(b.x, b.y, b.z);
    // Xoay mượt về hướng đang đi.
    let diff = b.rot - g.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    g.rotation.y += diff * Math.min(1, dt * 12);

    phase.current += dt * (4 + b.speed * 8);
    const amp = b.speed;
    const sw = Math.sin(phase.current) * 0.7 * amp;
    if (legL.current) legL.current.rotation.x = sw;
    if (legR.current) legR.current.rotation.x = -sw;
    if (armL.current) armL.current.rotation.x = -sw * 0.9;
    if (armR.current) armR.current.rotation.x = sw * 0.9;
    if (inner.current) {
      const t = state.clock.elapsedTime;
      inner.current.position.y = amp > 0.05 ? Math.abs(Math.sin(phase.current)) * 0.06 : Math.sin(t * 2) * 0.012;
      inner.current.rotation.z = amp > 0.05 ? 0 : Math.sin(t * 1.3) * 0.03;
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
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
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

        {/* Tay */}
        {[
          [armL, -0.21],
          [armR, 0.21],
        ].map(([ref, x]) => (
          <group key={x as number} ref={ref as React.RefObject<THREE.Group>} position={[x as number, 0.88, 0]}>
            <Cyl p={[0, -0.12, 0]} rad={0.055} h={0.22} c={shirt} />
            <Cyl p={[0, -0.25, 0]} rad={0.045} h={0.08} c={SKIN} />
            <Sph p={[0, -0.31, 0]} rad={0.055} c={SKIN} />
          </group>
        ))}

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

    </group>
  );
}
