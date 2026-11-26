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
        h.position.set(Math.sin((k + i) * 5) * 0.25, 0.9 + k * 0.8, 0);
        h.scale.setScalar(0.18 * (1 - k * 0.5));
      });
    }
  });

  const corgi = dog.kind === "corgi";
  const fur = corgi ? "#e9a14f" : "#fbfbfb";
  const belly = corgi ? "#ffffff" : "#f1ece6";
  const legLen = corgi ? 0.16 : 0.26;
  const bodyY = legLen + 0.14;

  return (
    <group ref={root}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.32, 20]} />
        <meshBasicMaterial color="#000" transparent opacity={0.16} depthWrite={false} />
      </mesh>
      <group ref={body}>
        {/* Thân */}
        {corgi ? (
          <>
            <Sph p={[0, bodyY, 0]} rad={0.22} sc={[1, 0.85, 1.75]} c={fur} />
            <Sph p={[0, bodyY - 0.06, 0.05]} rad={0.18} sc={[0.95, 0.7, 1.6]} c={belly} />
          </>
        ) : (
          <>
            {/* Lông xù kiểu poodle: nhiều cục tròn */}
            <Sph p={[0, bodyY, -0.1]} rad={0.2} c={fur} />
            <Sph p={[0, bodyY + 0.02, 0.12]} rad={0.21} c={fur} />
            <Sph p={[0, bodyY + 0.08, 0.02]} rad={0.17} c={fur} />
          </>
        )}
        {/* Chân */}
        {[
          [-0.11, 0.2],
          [0.11, 0.2],
          [-0.11, -0.2],
          [0.11, -0.2],
        ].map(([x, z], i) => (
          <group
            key={i}
            ref={(el) => {
              legs.current[i] = el;
            }}
            position={[x, legLen + 0.02, z]}
          >
            <Cyl p={[0, -legLen / 2, 0]} rad={0.045} h={legLen} c={fur} />
            <Sph p={[0, -legLen, 0.02]} rad={0.055} c={corgi ? "#ffffff" : fur} />
          </group>
        ))}
        {/* Đuôi */}
        <group ref={tail} position={[0, bodyY + 0.06, -0.33]}>
          {corgi ? <Sph p={[0, 0.03, -0.04]} rad={0.08} sc={[0.8, 0.8, 1.2]} c={fur} /> : <Sph p={[0, 0.12, -0.02]} rad={0.09} c={fur} />}
        </group>
        {/* Đầu */}
        <group ref={head} position={[0, bodyY + 0.2, 0.32]}>
          <Sph p={[0, 0, 0]} rad={0.17} c={fur} />
          <Sph p={[0, -0.05, 0.13]} rad={0.08} sc={[1, 0.8, 1.1]} c={belly} />
          <Sph p={[0, -0.02, 0.22]} rad={0.03} c="#2a1a22" />
          {[-0.065, 0.065].map((x) => (
            <group key={x}>
              <Sph p={[x, 0.04, 0.14]} rad={0.028} c="#2a1a22" shadow={false} />
              <Sph p={[x + 0.008, 0.05, 0.163]} rad={0.009} c="#ffffff" shadow={false} />
            </group>
          ))}
          {corgi ? (
            <>
              <Cyl p={[-0.1, 0.17, -0.02]} rad={0.07} top={0} h={0.16} c={fur} r={[0, 0, 0.35]} seg={8} />
              <Cyl p={[0.1, 0.17, -0.02]} rad={0.07} top={0} h={0.16} c={fur} r={[0, 0, -0.35]} seg={8} />
            </>
          ) : (
            <>
              <Sph p={[-0.15, -0.02, 0]} rad={0.08} sc={[0.7, 1.4, 0.8]} c={fur} />
              <Sph p={[0.15, -0.02, 0]} rad={0.08} sc={[0.7, 1.4, 0.8]} c={fur} />
              <Sph p={[0, 0.15, -0.02]} rad={0.1} c={fur} />
              <Sph p={[0.08, 0.17, 0.05]} rad={0.05} sc={[1.3, 0.6, 0.6]} c="#ff8fb1" />
            </>
          )}
          {/* Vòng cổ */}
          <Cyl p={[0, -0.13, -0.03]} rad={0.12} h={0.04} c={corgi ? "#4a90e2" : "#ff5c8a"} />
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
