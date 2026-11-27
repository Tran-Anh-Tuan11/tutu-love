"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Cyl, Heart, Sph } from "./kit";
import type { Dog as DogState, Game } from "./game";

export default function Dogs({ game }: { game: Game }) {
  return (
    <>
      {game.dogs.map((d, i) => (
        <DogModel key={i} dog={d} />
      ))}
    </>
  );
}

function DogModel({ dog }: { dog: DogState }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const tail = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const hearts = useRef<THREE.Group>(null);
  const phase = useRef(0);

  useFrame((s, dt) => {
    const g = root.current;
    if (!g) return;
    g.visible = dog.visible;
    const t = s.clock.elapsedTime;
    g.position.set(dog.x, 0, dog.z);
    g.rotation.y = dog.rot;
    phase.current += dt * (6 + dog.speed * 14);
    const sw = Math.sin(phase.current) * 0.7 * dog.speed;
    legs.current.forEach((l, i) => {
      if (l) l.rotation.x = (i === 0 || i === 3 ? sw : -sw);
    });
    const petting = dog.petT > 0;
    if (body.current) body.current.position.y = dog.speed > 0.1 ? Math.abs(Math.sin(phase.current)) * 0.05 : petting ? Math.abs(Math.sin(t * 8)) * 0.08 : 0;
    if (tail.current) tail.current.rotation.z = Math.sin(t * (petting ? 22 : dog.speed > 0.1 ? 14 : 5)) * (petting ? 0.8 : 0.4);
    if (head.current) head.current.rotation.x = petting ? -0.3 : Math.sin(t * 0.7) * 0.08;
    if (hearts.current) {
      hearts.current.visible = petting;
      hearts.current.children.forEach((h, i) => {
        const k = (t * 0.8 + i / 3) % 1;
        h.position.set(Math.sin((k + i) * 5) * 0.25, 1.05 + k * 0.8, 0);
        h.scale.setScalar(0.18 * (1 - k * 0.5));
      });
    }
  });

  const golden = dog.kind === "golden";
  // Golden: lông vàng óng, tai cụp, đuôi dài xù. Malamute: to hơn, lưng xám, bụng/mặt trắng, tai dựng, đuôi cuộn.
  const fur = golden ? "#dca24a" : "#6f7682";
  const light = golden ? "#f0c477" : "#f4f4f2";
  const ear = golden ? "#c98a35" : "#5b616c";
  const legLen = golden ? 0.24 : 0.27;
  const bodyY = legLen + 0.15;
  const scale = golden ? 1 : 1.15;

  return (
    <group ref={root}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.36 * scale, 20]} />
        <meshBasicMaterial color="#000" transparent opacity={0.16} depthWrite={false} />
      </mesh>
      <group ref={body} scale={scale}>
        {/* Thân + bụng sáng màu */}
        <Sph p={[0, bodyY, 0]} rad={0.22} sc={[1, 0.9, 1.75]} c={fur} />
        <Sph p={[0, bodyY - 0.07, 0.04]} rad={0.19} sc={[0.95, 0.65, 1.6]} c={light} />
        {/* Ngực lông xù */}
        <Sph p={[0, bodyY + 0.02, 0.3]} rad={0.15} sc={[1, 1.1, 0.8]} c={golden ? fur : light} />
        {/* Chân */}
        {[
          [-0.11, 0.22],
          [0.11, 0.22],
          [-0.11, -0.22],
          [0.11, -0.22],
        ].map(([x, z], i) => (
          <group
            key={i}
            ref={(el) => {
              legs.current[i] = el;
            }}
            position={[x, legLen + 0.02, z]}
          >
            <Cyl p={[0, -legLen / 2, 0]} rad={0.05} h={legLen} c={golden ? fur : light} />
            <Sph p={[0, -legLen, 0.02]} rad={0.06} c={golden ? fur : light} />
          </group>
        ))}
        {/* Đuôi */}
        <group ref={tail} position={[0, bodyY + 0.08, -0.34]}>
          {golden ? (
            <>
              <Cyl p={[0, 0.02, -0.14]} rad={0.05} top={0.6} h={0.32} c={fur} r={[-1.0, 0, 0]} />
              <Sph p={[0, -0.02, -0.18]} rad={0.08} sc={[0.8, 0.7, 1.8]} c={light} />
            </>
          ) : (
            <>
              {/* Đuôi cuộn lên lưng, lông trắng-xám */}
              <Sph p={[0, 0.14, -0.02]} rad={0.11} sc={[0.9, 1, 1]} c={fur} />
              <Sph p={[0, 0.2, 0.08]} rad={0.09} c={light} />
            </>
          )}
        </group>
        {/* Đầu */}
        <group ref={head} position={[0, bodyY + 0.22, 0.36]}>
          <Sph p={[0, 0, 0]} rad={0.17} c={fur} />
          {/* Mõm dài */}
          <Sph p={[0, -0.05, 0.14]} rad={0.09} sc={[0.95, 0.75, 1.3]} c={golden ? "#e8b465" : light} />
          <Sph p={[0, -0.02, 0.25]} rad={0.035} c="#1d1418" />
          {!golden && (
            <>
              {/* Mặt nạ trắng đặc trưng của Malamute */}
              <Sph p={[0, -0.02, 0.06]} rad={0.13} sc={[1, 0.85, 0.9]} c={light} />
              <Sph p={[0, 0.06, 0.12]} rad={0.05} sc={[0.6, 1.2, 0.6]} c={light} />
            </>
          )}
          {[-0.065, 0.065].map((x) => (
            <group key={x}>
              <Sph p={[x, 0.04, 0.145]} rad={0.028} c="#3a2412" shadow={false} />
              <Sph p={[x + 0.008, 0.05, 0.168]} rad={0.009} c="#ffffff" shadow={false} />
            </group>
          ))}
          {golden ? (
            <>
              {/* Tai cụp */}
              <Sph p={[-0.15, -0.03, -0.01]} rad={0.07} sc={[0.55, 1.5, 0.9]} c={ear} />
              <Sph p={[0.15, -0.03, -0.01]} rad={0.07} sc={[0.55, 1.5, 0.9]} c={ear} />
            </>
          ) : (
            <>
              {/* Tai dựng hình tam giác */}
              <Cyl p={[-0.09, 0.17, -0.02]} rad={0.065} top={0} h={0.15} c={ear} r={[0, 0, 0.25]} seg={6} />
              <Cyl p={[0.09, 0.17, -0.02]} rad={0.065} top={0} h={0.15} c={ear} r={[0, 0, -0.25]} seg={6} />
            </>
          )}
          {/* Lưỡi hồng + vòng cổ */}
          <Sph p={[0, -0.11, 0.2]} rad={0.03} sc={[1, 0.5, 1.3]} c="#ff7b9c" shadow={false} />
          <Cyl p={[0, -0.14, -0.04]} rad={0.13} h={0.04} c={golden ? "#ff5c8a" : "#4a90e2"} />
        </group>
      </group>
      <group ref={hearts} visible={false}>
        {[0, 1, 2].map((i) => (
          <group key={i}>
            <Heart p={[0, 0, 0]} size={1} c="#ff6b9a" glow="#ff6b9a" />
          </group>
        ))}
      </group>
    </group>
  );
}
