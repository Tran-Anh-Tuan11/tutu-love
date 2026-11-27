"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { B, BX, CutGroup, Cyl, FadeMesh, GEO, Heart, NIGHT_MATS, Sph, StaticMerge, grassTexture, mat, plankTexture, roofTexture, taper, useTexture } from "./kit";
import { SWING_LEN, swingAngle } from "./Character";
import {
  BALCONY,
  BALCONY_DOOR,
  CAR,
  DRIVE_X,
  FLOOR_H,
  FOUNTAIN,
  FRONT_DOOR,
  GARAGE,
  GARAGE_DOOR,
  GARDEN,
  GARDEN_BEDS,
  GATE_X,
  GAZEBO,
  GAZEBO_POSTS,
  HOUSE,
  POND,
  PORCH_COLUMNS,
  SWING,
  TOWERS,
  TOWER_R,
  TREES,
  YARD,
  type CarPose,
} from "./layout";
import { WINDOWS, windowPose } from "./windows";

const WHITE = "#fbf8f2";
const ROOF = "#24558a";
const TOTAL_H = FLOOR_H * 2 + 0.2;
const DOOR_X = (FRONT_DOOR.x0 + FRONT_DOOR.x1) / 2;

// ---------- Sân, lối đi, hàng rào, cây cối (tĩnh → gộp lưới) ----------

export function Ground() {
  const grass = useTexture("grass", () => grassTexture([50, 50]));
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[220, 220]} />
        <meshStandardMaterial map={grass} color="#ffffff" roughness={1} />
      </mesh>
      {/* Lối đi lát đá từ cổng tới cửa chính, vòng quanh đài phun nước */}
      {Array.from({ length: 24 }, (_, i) => {
        const z = BALCONY.z1 + 0.8 + i * 1.0;
        if (Math.abs(z - FOUNTAIN.z) < FOUNTAIN.r + 1.6 || z > YARD.z1) return null;
        return <Cyl key={i} p={[GATE_X + (i % 2 ? 0.25 : -0.25), 0.02, z]} rad={0.48} h={0.04} c="#ddd6cc" shadow={false} />;
      })}
      <Cyl p={[FOUNTAIN.x, 0.012, FOUNTAIN.z]} rad={FOUNTAIN.r + 1.6} h={0.02} c="#e6dfd3" shadow={false} />
      {/* Sân lát trước hiên nhà (dưới ban công) */}
      <BX x={[BALCONY.x0, BALCONY.x1]} y={[0, 0.03]} z={[HOUSE.z1, BALCONY.z1 + 0.6]} c="#e9e2d6" shadow={false} />
      {/* Đường xe từ cổng phụ vào gara */}
      <BX x={[DRIVE_X - 2.2, DRIVE_X + 2.2]} y={[0, 0.025]} z={[GARAGE.z1, YARD.z1]} c="#b9b4ad" shadow={false} />
      {Array.from({ length: 16 }, (_, i) => (
        <BX key={i} x={[DRIVE_X - 0.08, DRIVE_X + 0.08]} y={[0.025, 0.03]} z={[GARAGE.z1 + 1 + i * 2.1, GARAGE.z1 + 2 + i * 2.1]} c="#ffffff" shadow={false} />
      ))}
      <Fence />
      <Garden />
      {TREES.map(([x, z, s], i) => (
        <Tree key={i} x={x} z={z} s={s} kind={i % 3} />
      ))}
      <Pond />
      <Flowers />
      <Gazebo />
      <SwingFrame />
      <Garage />
      {/* Cột đèn dọc lối đi + đường xe */}
      {[
        [GATE_X - 1.5, 19],
        [GATE_X + 1.5, 19],
        [GATE_X - 1.5, 35],
        [GATE_X + 1.5, 35],
        [DRIVE_X - 2.6, 14],
        [DRIVE_X - 2.6, 26],
        [GAZEBO.x + 4, GAZEBO.z + 3],
        [SWING.x - 3, SWING.z + 2],
      ].map(([x, z]) => (
        <group key={`${x}|${z}`} position={[x, 0, z]}>
          <Cyl p={[0, 1.1, 0]} rad={0.06} h={2.2} c="#3b3b3b" />
          <Cyl p={[0, 2.25, 0]} rad={0.2} top={0.5} h={0.12} c="#3b3b3b" />
          <Sph p={[0, 2.38, 0]} rad={0.18} c="#fff6d8" m={NIGHT_MATS.bulb} shadow={false} />
        </group>
      ))}
    </>
  );
}

function Fence() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const posts = useMemo(() => {
    const gates = [GATE_X, DRIVE_X];
    const pts: [number, number, number][] = [];
    const step = 0.6;
    for (let x = YARD.x0; x <= YARD.x1; x += step) {
      pts.push([x, YARD.z0, 0]);
      if (gates.every((g) => Math.abs(x - g) > 2.2)) pts.push([x, YARD.z1, 0]);
    }
    for (let z = YARD.z0 + step; z < YARD.z1; z += step) {
      pts.push([YARD.x0, z, Math.PI / 2]);
      pts.push([YARD.x1, z, Math.PI / 2]);
    }
    return pts;
  }, []);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    posts.forEach(([x, z, ry], i) => {
      q.setFromEuler(new THREE.Euler(0, ry, 0));
      m.compose(new THREE.Vector3(x, 0.5, z), q, new THREE.Vector3(0.12, 1, 0.06));
      ref.current!.setMatrixAt(i, m);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [posts]);
  const w = YARD.x1 - YARD.x0;
  const d = YARD.z1 - YARD.z0;
  // Thanh ngang phía nam bị cắt bởi 2 cổng.
  const southSegs: [number, number][] = [
    [YARD.x0, GATE_X - 2.2],
    [GATE_X + 2.2, DRIVE_X - 2.2],
    [DRIVE_X + 2.2, YARD.x1],
  ];
  return (
    <group>
      <instancedMesh ref={ref} args={[GEO.box, mat("#ffffff"), posts.length]} castShadow receiveShadow />
      {[0.35, 0.75].map((y) => (
        <group key={y}>
          <B p={[0, y, YARD.z0]} s={[w, 0.08, 0.04]} c="#ffffff" />
          <B p={[YARD.x0, y, (YARD.z0 + YARD.z1) / 2]} s={[0.04, 0.08, d]} c="#ffffff" />
          <B p={[YARD.x1, y, (YARD.z0 + YARD.z1) / 2]} s={[0.04, 0.08, d]} c="#ffffff" />
          {southSegs.map(([a, b]) => (
            <B key={a} p={[(a + b) / 2, y, YARD.z1]} s={[b - a, 0.08, 0.04]} c="#ffffff" />
          ))}
        </group>
      ))}
      {/* Cổng vòm hoa (cổng chính) */}
      {[-1.6, 1.6].map((dx) => (
        <Cyl key={dx} p={[GATE_X + dx, 1.3, YARD.z1]} rad={0.12} h={2.6} c="#ffffff" />
      ))}
      <mesh position={[GATE_X, 2.6, YARD.z1]} castShadow>
        <torusGeometry args={[1.6, 0.1, 10, 32, Math.PI]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8) * Math.PI;
        return <Sph key={i} p={[GATE_X + Math.cos(a) * 1.6, 2.6 + Math.sin(a) * 1.6, YARD.z1]} rad={0.16} c={i % 2 ? "#ff8fb1" : "#ffffff"} />;
      })}
      {/* Trụ cổng xe */}
      {[-2.2, 2.2].map((dx) => (
        <group key={dx} position={[DRIVE_X + dx, 0, YARD.z1]}>
          <BX x={[-0.3, 0.3]} y={[0, 1.6]} z={[-0.3, 0.3]} c="#f1ece4" />
          <Sph p={[0, 1.75, 0]} rad={0.2} c="#fff6d8" m={NIGHT_MATS.bulb} />
        </group>
      ))}
    </group>
  );
}

function Tree({ x, z, s, kind }: { x: number; z: number; s: number; kind: number }) {
  return (
    <group position={[x, 0, z]} scale={s}>
      <Cyl p={[0, 1, 0]} rad={0.22} top={0.7} h={2} c="#8a5a3b" />
      {kind === 0 && (
        <>
          <Sph p={[0, 2.6, 0]} rad={1.3} c="#5fb35a" />
          <Sph p={[0.7, 2.2, 0.3]} rad={0.9} c="#6cc266" />
          <Sph p={[-0.6, 2.3, -0.3]} rad={0.9} c="#57a852" />
        </>
      )}
      {kind === 1 && (
        <>
          <Cyl p={[0, 2.6, 0]} rad={1.3} top={0} h={2.2} c="#3f9a57" seg={12} />
          <Cyl p={[0, 3.6, 0]} rad={1} top={0} h={1.8} c="#4bab63" seg={12} />
        </>
      )}
      {kind === 2 && (
        <>
          {/* Cây hoa anh đào */}
          <Sph p={[0, 2.6, 0]} rad={1.3} c="#ffc1d6" />
          <Sph p={[0.7, 2.3, 0.3]} rad={0.85} c="#ffb0c9" />
          <Sph p={[-0.6, 2.4, -0.3]} rad={0.85} c="#ffd3e1" />
        </>
      )}
    </group>
  );
}

function Pond() {
  return (
    <group position={[POND.x, 0, POND.z]}>
      <Cyl p={[0, 0.03, 0]} rad={POND.r} h={0.06} c="#b9b1a5" shadow={false} />
      <Cyl p={[0, 0.07, 0]} rad={POND.r - 0.3} h={0.04} c="#6ec3e8" rough={0.1} metal={0.2} shadow={false} />
      {[0, 1, 2].map((i) => (
        <group key={i} position={[Math.cos(i * 2.1) * 1.4, 0.1, Math.sin(i * 2.1) * 1.4]}>
          <Cyl p={[0, 0, 0]} rad={0.35} h={0.02} c="#5fb35a" shadow={false} />
          {i === 1 && <Sph p={[0, 0.08, 0]} rad={0.1} c="#ffb6cf" />}
        </group>
      ))}
    </group>
  );
}

function Flowers() {
  const spots = useMemo(() => {
    const out: { p: [number, number, number]; c: string }[] = [];
    const colors = ["#ff8fb1", "#ffd166", "#ffffff", "#c77dff", "#ff6b6b"];
    // Bồn hoa dọc mặt tiền nhà (ngoài phần hiên ban công).
    for (let x = -13; x <= 13; x += 0.7) {
      if (x > BALCONY.x0 - 0.5 && x < BALCONY.x1 + 0.5) continue;
      out.push({ p: [x, 0.35, HOUSE.z1 + 0.7], c: colors[Math.abs(Math.round(x * 3)) % colors.length] });
    }
    // Dọc lối đi
    for (let z = BALCONY.z1 + 1.5; z < YARD.z1 - 1; z += 1.2) {
      if (Math.abs(z - FOUNTAIN.z) < FOUNTAIN.r + 1.8) continue;
      out.push({ p: [GATE_X - 1.4, 0.25, z], c: colors[Math.round(z) % colors.length] });
      out.push({ p: [GATE_X + 1.4, 0.25, z + 0.6], c: colors[(Math.round(z) + 2) % colors.length] });
    }
    return out;
  }, []);
  return (
    <group>
      <BX x={[-13.4, BALCONY.x0 - 0.5]} y={[0, 0.22]} z={[HOUSE.z1 + 0.35, HOUSE.z1 + 1.05]} c="#7a5236" />
      <BX x={[BALCONY.x1 + 0.5, 13.4]} y={[0, 0.22]} z={[HOUSE.z1 + 0.35, HOUSE.z1 + 1.05]} c="#7a5236" />
      {spots.map((f, i) => (
        <group key={i} position={f.p}>
          <Cyl p={[0, -0.12, 0]} rad={0.02} h={0.24} c="#4f9a46" shadow={false} />
          <Sph p={[0, 0.02, 0]} rad={0.11} c={f.c} shadow={false} />
          <Sph p={[0, 0.05, 0]} rad={0.045} c="#ffe066" shadow={false} />
        </group>
      ))}
    </group>
  );
}

function Garden() {
  return (
    <group>
      <BX x={[GARDEN.x0, GARDEN.x1]} y={[0, 0.02]} z={[GARDEN.z0, GARDEN.z1]} c="#d8c39c" shadow={false} />
      {GARDEN_BEDS.map((bed, i) => (
        <group key={i}>
          <BX x={[bed.x0, bed.x1]} y={[0, 0.3]} z={[bed.z0, bed.z1]} c="#8b5e3c" />
          <BX x={[bed.x0 + 0.08, bed.x1 - 0.08]} y={[0.3, 0.34]} z={[bed.z0 + 0.08, bed.z1 - 0.08]} c="#5b3a26" shadow={false} />
          {Array.from({ length: 14 }, (_, k) => {
            const x = bed.x0 + 0.5 + k * ((bed.x1 - bed.x0 - 1) / 13);
            const z = (bed.z0 + bed.z1) / 2;
            return <Veg key={k} kind={i} x={x} z={z + (k % 2 ? 0.25 : -0.25)} />;
          })}
        </group>
      ))}
      {/* Bù nhìn */}
      <group position={[GARDEN.x1 - 0.6, 0, GARDEN.z1 - 1]}>
        <Cyl p={[0, 0.8, 0]} rad={0.05} h={1.6} c="#8a5a3b" />
        <B p={[0, 1.25, 0]} s={[1.2, 0.08, 0.08]} c="#8a5a3b" />
        <Cyl p={[0, 1.1, 0]} rad={0.25} top={0.8} h={0.6} c="#e76f51" />
        <Sph p={[0, 1.65, 0]} rad={0.22} c="#f4d9a8" />
        <Cyl p={[0, 1.86, 0]} rad={0.4} h={0.04} c="#e9c46a" />
        <Cyl p={[0, 1.95, 0]} rad={0.2} top={0.8} h={0.2} c="#e9c46a" />
        <Sph p={[-0.07, 1.68, 0.19]} rad={0.03} c="#222" />
        <Sph p={[0.07, 1.68, 0.19]} rad={0.03} c="#222" />
      </group>
      {/* Biển vườn */}
      <group position={[GARDEN.x1 + 0.6, 0, GARDEN.z0 - 0.4]}>
        <Cyl p={[0, 0.5, 0]} rad={0.05} h={1} c="#8a5a3b" />
        <B p={[0, 1.05, 0]} s={[1.1, 0.45, 0.06]} c="#f2e2c0" />
        <Heart p={[0, 1.05, 0.05]} size={0.25} c="#6cc266" />
      </group>
    </group>
  );
}

function Veg({ kind, x, z }: { kind: number; x: number; z: number }) {
  if (kind === 0) {
    return (
      <group position={[x, 0.42, z]}>
        <Sph p={[0, 0, 0]} rad={0.2} c="#9bd77a" />
        <Sph p={[0, 0.03, 0]} rad={0.24} sc={[1, 0.5, 1]} c="#6fbf55" />
      </group>
    );
  }
  if (kind === 1) {
    return (
      <group position={[x, 0.34, z]}>
        <Cyl p={[0, 0.03, 0]} rad={0.07} top={0.3} h={0.1} c="#f08a24" />
        {[-0.3, 0, 0.3].map((a) => (
          <Cyl key={a} p={[Math.sin(a) * 0.05, 0.18, 0]} rad={0.025} h={0.25} c="#4ea844" r={[0, 0, a]} />
        ))}
      </group>
    );
  }
  if (kind === 2) {
    return (
      <group position={[x, 0.34, z]}>
        <Cyl p={[0, 0.45, 0]} rad={0.02} h={0.9} c="#b08458" />
        <Sph p={[0, 0.4, 0]} rad={0.2} sc={[1, 1.6, 1]} c="#5aa64a" />
        <Sph p={[0.1, 0.35, 0.12]} rad={0.07} c="#e63946" />
        <Sph p={[-0.1, 0.55, 0.08]} rad={0.06} c="#e63946" />
      </group>
    );
  }
  return (
    <group position={[x, 0.38, z]}>
      <Sph p={[0, 0, 0]} rad={0.18} sc={[1, 0.45, 1]} c="#7ccf5c" />
      <Sph p={[0.08, 0.07, 0.06]} rad={0.05} c="#ff4d6d" />
    </group>
  );
}

// ---------- Chòi uống trà ----------

function Gazebo() {
  const roofTex = useTexture("roof-gazebo", () => roofTexture([4, 2]));
  return (
    <group>
      <Cyl p={[GAZEBO.x, 0.1, GAZEBO.z]} rad={GAZEBO.r} h={0.2} c="#e9dccb" seg={6} />
      {GAZEBO_POSTS.map(([x, z], i) => (
        <Cyl key={i} p={[x, 1.4, z]} rad={0.1} h={2.6} c="#ffffff" />
      ))}
      <mesh position={[GAZEBO.x, 3.4, GAZEBO.z]} scale={[GAZEBO.r + 0.6, 1.6, GAZEBO.r + 0.6]} castShadow>
        <coneGeometry args={[1, 1, 6, 1]} />
        <meshStandardMaterial color="#ffffff" map={roofTex} />
      </mesh>
      <Sph p={[GAZEBO.x, 4.3, GAZEBO.z]} rad={0.18} c="#e8c45a" metal={0.6} rough={0.3} />
      {/* Bàn tròn + 2 ghế + ấm trà */}
      <Cyl p={[GAZEBO.x, 0.82, GAZEBO.z]} rad={0.7} h={0.06} c="#c49a6c" />
      <Cyl p={[GAZEBO.x, 0.5, GAZEBO.z]} rad={0.08} h={0.6} c="#9b7653" />
      {[-1, 1].map((s) => (
        <group key={s} position={[GAZEBO.x + s * 1.25, 0.2, GAZEBO.z]}>
          <Cyl p={[0, 0.45, 0]} rad={0.3} h={0.08} c="#ffd1dc" />
          <Cyl p={[0, 0.22, 0]} rad={0.05} h={0.44} c="#9b7653" />
          <BX x={s < 0 ? [-0.32, -0.24] : [0.24, 0.32]} y={[0.49, 1.05]} z={[-0.28, 0.28]} c="#c49a6c" />
        </group>
      ))}
      <Sph p={[GAZEBO.x, 0.98, GAZEBO.z]} rad={0.14} sc={[1, 0.8, 1]} c="#ffffff" />
      <Cyl p={[GAZEBO.x + 0.17, 1.0, GAZEBO.z]} rad={0.02} h={0.16} c="#ffffff" r={[0, 0, -1]} />
      <Sph p={[GAZEBO.x, 1.1, GAZEBO.z]} rad={0.04} c="#ff8fb1" />
      <Sph p={[GAZEBO.x, 0.9, GAZEBO.z - 0.35]} rad={0.08} sc={[1.4, 0.5, 1]} c="#f7d08a" />
    </group>
  );
}

// ---------- Xích đu (khung tĩnh) — ghế đung đưa nằm ở SwingSeat ----------

function SwingFrame() {
  return (
    <group position={[SWING.x, 0, SWING.z]}>
      {[-1.6, 1.6].map((dx) => (
        <group key={dx} position={[dx, 0, 0]}>
          <Cyl p={[0, 1.3, -0.5]} rad={0.08} h={2.8} c="#ffffff" r={[0.2, 0, 0]} />
          <Cyl p={[0, 1.3, 0.5]} rad={0.08} h={2.8} c="#ffffff" r={[-0.2, 0, 0]} />
        </group>
      ))}
      <Cyl p={[0, 2.65, 0]} rad={0.08} h={3.4} c="#ffffff" r={[0, 0, Math.PI / 2]} />
      {[-1.2, -0.4, 0.4, 1.2].map((x) => (
        <Sph key={x} p={[x, 2.75, 0]} rad={0.13} c={x < 0 ? "#ff8fb1" : "#ffffff"} />
      ))}
    </group>
  );
}

// Ghế xích đu chuyển động — dùng chung công thức góc với nhân vật đang ngồi (swingAngle).
export function SwingSeat() {
  const ref = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (ref.current) ref.current.rotation.x = -swingAngle(s.clock.elapsedTime);
  });
  return (
    <group position={[SWING.x, 0.5 + SWING_LEN, SWING.z]} userData={{ noMerge: true }}>
      <group ref={ref}>
        {[-1.1, 1.1].map((x) => (
          <Cyl key={x} p={[x, -SWING_LEN / 2, 0]} rad={0.02} h={SWING_LEN} c="#d9c9b0" />
        ))}
        <BX x={[-1.2, 1.2]} y={[-SWING_LEN - 0.06, -SWING_LEN + 0.04]} z={[-0.3, 0.3]} c="#ffb3c9" />
        <BX x={[-1.2, 1.2]} y={[-SWING_LEN + 0.04, -SWING_LEN + 0.6]} z={[-0.34, -0.28]} c="#ffd1dc" />
      </group>
    </group>
  );
}

// ---------- Đài phun nước (có tia nước động) ----------

export function Fountain() {
  const jets = useRef<THREE.Group>(null);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    jets.current?.children.forEach((d, i) => {
      const k = (t * 0.8 + i / 24) % 1;
      const a = (i / 24) * Math.PI * 2;
      const r = 0.2 + k * 1.6;
      d.position.set(Math.cos(a) * r, 2.3 + k * 1.2 - k * k * 3.2, Math.sin(a) * r);
    });
  });
  return (
    <group position={[FOUNTAIN.x, 0, FOUNTAIN.z]}>
      <StaticMerge>
        <Cyl p={[0, 0.3, 0]} rad={FOUNTAIN.r} h={0.6} c="#efe9df" />
        <Cyl p={[0, 0.56, 0]} rad={FOUNTAIN.r - 0.25} h={0.06} c="#7fc8ea" rough={0.1} metal={0.2} />
        <Cyl p={[0, 1.2, 0]} rad={0.35} top={0.6} h={1.3} c="#efe9df" />
        <Cyl p={[0, 1.9, 0]} rad={1.2} top={1.2} h={0.2} c="#efe9df" />
        <Cyl p={[0, 1.99, 0]} rad={1.05} h={0.04} c="#7fc8ea" rough={0.1} />
        <Cyl p={[0, 2.25, 0]} rad={0.15} h={0.5} c="#efe9df" />
        <Heart p={[0, 2.75, 0]} size={0.45} c="#ff8fb1" />
      </StaticMerge>
      <group ref={jets}>
        {Array.from({ length: 24 }, (_, i) => (
          <Sph key={i} p={[0, 0, 0]} rad={0.07} c="#bfe9ff" glow="#bfe9ff" glowI={0.4} shadow={false} />
        ))}
      </group>
    </group>
  );
}

// ---------- Gara + xe mui trần màu hồng ----------

const CAR_PINK = "#ffa3d1";
const glassMat = new THREE.MeshStandardMaterial({ color: "#cfe8ff", transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false });

function Garage() {
  const { x0, x1, z0, z1 } = GARAGE;
  const H = 3.2;
  return (
    <group>
      <BX x={[x0, x1]} y={[0, 0.04]} z={[z0, z1]} c="#c9c6c1" shadow={false} />
      <BX x={[x0, x1]} y={[0, H]} z={[z0 - 0.15, z0 + 0.15]} c={WHITE} />
      <BX x={[x0 - 0.15, x0 + 0.15]} y={[0, H]} z={[z0, z1]} c={WHITE} />
      <BX x={[x1 - 0.15, x1 + 0.15]} y={[0, H]} z={[z0, z1]} c={WHITE} />
      <BX x={[x0, GARAGE_DOOR.x0]} y={[0, H]} z={[z1 - 0.15, z1 + 0.15]} c={WHITE} />
      <BX x={[GARAGE_DOOR.x1, x1]} y={[0, H]} z={[z1 - 0.15, z1 + 0.15]} c={WHITE} />
      <BX x={[GARAGE_DOOR.x0, GARAGE_DOOR.x1]} y={[2.7, H]} z={[z1 - 0.15, z1 + 0.15]} c={WHITE} />
      {/* Cửa cuốn đã kéo lên */}
      <BX x={[GARAGE_DOOR.x0, GARAGE_DOOR.x1]} y={[2.45, 2.7]} z={[z1 - 0.3, z1 - 0.1]} c="#e8d3a0" />
      {/* Kệ dụng cụ + lốp dự phòng */}
      <BX x={[x0 + 0.2, x0 + 0.7]} y={[0, 1.8]} z={[z0 + 1, z0 + 4]} c="#9aa3ad" />
      {[0.6, 1.2].map((y) => (
        <BX key={y} x={[x0 + 0.2, x0 + 0.7]} y={[y, y + 0.05]} z={[z0 + 1, z0 + 4]} c="#6c7884" />
      ))}
      <Cyl p={[x1 - 0.6, 0.35, z0 + 1]} rad={0.35} h={0.25} c="#222" r={[0, 0, Math.PI / 2]} />
      <Heart p={[(x0 + x1) / 2, 2.2, z0 + 0.17]} size={0.8} c="#ff8fb1" />
    </group>
  );
}

// Mái gara riêng (mờ được khi che nhân vật đang ở trong gara).
export function GarageRoof() {
  const { x0, x1, z0, z1 } = GARAGE;
  return (
    <>
      <FadeMesh p={[(x0 + x1) / 2, 3.3, (z0 + z1) / 2]} s={[x1 - x0 + 0.8, 0.2, z1 - z0 + 0.8]} c={ROOF} />
      <FadeMesh p={[(x0 + x1) / 2, 3.45, z1 + 0.4]} s={[x1 - x0 + 0.8, 0.12, 0.1]} c="#ff8fb1" />
    </>
  );
}

// Xe chạy được: không gộp lưới, mỗi khung hình đọc vị trí/hướng từ Game.car.
export function Car({ car }: { car: CarPose }) {
  const g = useRef<THREE.Group>(null);
  const wheels = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    if (!g.current) return;
    g.current.position.set(car.x, 0, car.z);
    g.current.rotation.y = car.h;
    for (const w of wheels.current) if (w) w.rotation.x = car.roll;
  });
  return (
    <group ref={g} position={[CAR.x, 0, CAR.z]}>
      {/* Thân xe */}
      <BX x={[-1, 1]} y={[0.28, 0.72]} z={[-2.15, 2.15]} c={CAR_PINK} metal={0.5} rough={0.25} />
      <BX x={[-0.95, 0.95]} y={[0.72, 0.82]} z={[0.5, 2.05]} c={CAR_PINK} metal={0.5} rough={0.25} />
      <BX x={[-0.95, 0.95]} y={[0.72, 0.85]} z={[-2.05, -1.0]} c={CAR_PINK} metal={0.5} rough={0.25} />
      {/* Khoang ngồi (mui trần) + ghế trắng */}
      <BX x={[-0.9, 0.9]} y={[0.6, 0.66]} z={[-1.0, 0.5]} c="#3a2a35" />
      {[-0.42, 0.42].map((x) => (
        <group key={x}>
          <BX x={[x - 0.28, x + 0.28]} y={[0.4, 0.55]} z={[-0.65, 0.05]} c="#fff4f8" />
          <BX x={[x - 0.28, x + 0.28]} y={[0.55, 1.15]} z={[-0.85, -0.65]} c="#fff4f8" />
        </group>
      ))}
      {/* Vô lăng */}
      <mesh position={[-0.42, 0.95, 0.35]} rotation={[1.1, 0, 0]}>
        <torusGeometry args={[0.16, 0.025, 8, 20]} />
        <meshStandardMaterial color="#222" />
      </mesh>
      {/* Kính chắn gió */}
      <B p={[0, 1.05, 0.62]} s={[1.8, 0.5, 0.04]} r={[-0.5, 0, 0]} c="#cfe8ff" m={glassMat} shadow={false} />
      {/* Bánh xe */}
      {[
        [-1.0, 1.35],
        [1.0, 1.35],
        [-1.0, -1.35],
        [1.0, -1.35],
      ].map(([x, z], i) => (
        <group
          key={`${x}|${z}`}
          position={[x, 0.36, z]}
          ref={(el) => {
            wheels.current[i] = el;
          }}
        >
          <Cyl p={[0, 0, 0]} rad={0.36} h={0.26} c="#1d1d22" r={[0, 0, Math.PI / 2]} />
          <Cyl p={[x > 0 ? 0.13 : -0.13, 0, 0]} rad={0.2} h={0.02} c="#d9d9e0" metal={0.8} rough={0.2} r={[0, 0, Math.PI / 2]} />
          {/* Nan vành để thấy bánh xe lăn */}
          <B p={[x > 0 ? 0.14 : -0.14, 0, 0]} s={[0.02, 0.36, 0.06]} c="#9a9aa4" shadow={false} />
        </group>
      ))}
      {/* Đèn trước / sau + cánh gió */}
      {[-0.65, 0.65].map((x) => (
        <group key={x}>
          <Sph p={[x, 0.6, 2.13]} rad={0.13} sc={[1.3, 0.7, 0.5]} c="#ffffff" m={NIGHT_MATS.bulb} />
          <BX x={[x - 0.22, x + 0.22]} y={[0.55, 0.65]} z={[-2.17, -2.13]} c="#ff3355" glow="#ff3355" glowI={0.8} />
        </group>
      ))}
      <BX x={[-0.9, 0.9]} y={[0.98, 1.03]} z={[-2.1, -1.8]} c={CAR_PINK} metal={0.5} />
      {[-0.7, 0.7].map((x) => (
        <BX key={x} x={[x - 0.04, x + 0.04]} y={[0.85, 0.98]} z={[-2.0, -1.9]} c="#333" />
      ))}
      <Heart p={[0, 0.66, 2.17]} size={0.22} c="#ffffff" />
    </group>
  );
}

// ---------- Ban công lớn (tầng 2, ngoài nhà) ----------

export function Balcony({ sign }: { sign: string }) {
  const deck = useTexture("balcony-deck", () => plankTexture("#c49a6c", [6, 2]));
  const { x0, x1, z0, z1 } = BALCONY;
  const y = FLOOR_H;
  // Ẩn cả ban công khi nó che nhân vật đang đứng bên dưới (tia từ camera cắt qua sàn ban công).
  const slabBox = useMemo(() => new THREE.Box3(new THREE.Vector3(x0, y - 0.25, z0), new THREE.Vector3(x1, y, z1)), [x0, x1, z0, z1, y]);
  return (
    <>
      {/* Cột hiên ở tầng 1 */}
      <StaticMerge>
        {PORCH_COLUMNS.map(([cx, cz]) => (
          <Cyl key={cx} p={[cx, y / 2, cz]} rad={0.22} h={y} c="#ffffff" />
        ))}
      </StaticMerge>
      <CutGroup p={[0, 0, 0]} ry={0} box={slabBox} cut={false}>
        <StaticMerge>
          <mesh position={[(x0 + x1) / 2, y - 0.1, (z0 + z1) / 2]} receiveShadow castShadow>
            <boxGeometry args={[x1 - x0, 0.22, z1 - z0]} />
            <meshStandardMaterial map={deck} color="#ffffff" roughness={0.8} />
          </mesh>
          <BX x={[x0, x1]} y={[y - 0.3, y - 0.2]} z={[z1 - 0.1, z1 + 0.05]} c="#ffffff" />
          {/* Lan can kính + tay vịn trắng */}
          <BX x={[x0, x1]} y={[y + 0.95, y + 1.02]} z={[z1 - 0.04, z1 + 0.06]} c="#ffffff" />
          <BX x={[x0 - 0.05, x0 + 0.05]} y={[y + 0.95, y + 1.02]} z={[z0, z1]} c="#ffffff" />
          <BX x={[x1 - 0.05, x1 + 0.05]} y={[y + 0.95, y + 1.02]} z={[z0, z1]} c="#ffffff" />
          <B p={[(x0 + x1) / 2, y + 0.5, z1]} s={[x1 - x0, 0.9, 0.03]} c="#cfe8ff" m={glassMat} shadow={false} />
          <B p={[x0, y + 0.5, (z0 + z1) / 2]} s={[0.03, 0.9, z1 - z0]} c="#cfe8ff" m={glassMat} shadow={false} />
          <B p={[x1, y + 0.5, (z0 + z1) / 2]} s={[0.03, 0.9, z1 - z0]} c="#cfe8ff" m={glassMat} shadow={false} />
          {Array.from({ length: 10 }, (_, i) => (
            <Cyl key={i} p={[x0 + (i * (x1 - x0)) / 9, y + 0.5, z1]} rad={0.04} h={1} c="#ffffff" />
          ))}

          {/* Bàn ăn ngoài trời 10 ghế + đồ ăn */}
          <BX x={[-6, -1]} y={[y + 0.72, y + 0.8]} z={[12.3, 13.5]} c="#ffffff" />
          <BX x={[-6, -1]} y={[y + 0.8, y + 0.81]} z={[12.5, 13.3]} c="#ffd1dc" shadow={false} />
          {[-5.8, -1.2].flatMap((x) => [12.4, 13.4].map((z) => <Cyl key={`${x}|${z}`} p={[x, y + 0.36, z]} rad={0.04} h={0.72} c="#c9a66b" />))}
          {[-5.5, -4.5, -3.5, -2.5, -1.5].map((x) => (
            <group key={x}>
              <OutdoorChair x={x} z={11.75} y={y} face={1} />
              <OutdoorChair x={x} z={14.05} y={y} face={-1} />
            </group>
          ))}
          {/* Bánh kem, đồ uống, trái cây */}
          <Cyl p={[-3.5, y + 0.92, 12.9]} rad={0.28} h={0.22} c="#ffffff" />
          <Cyl p={[-3.5, y + 1.05, 12.9]} rad={0.29} h={0.04} c="#ff8fb1" />
          <Heart p={[-3.5, y + 1.15, 12.9]} size={0.15} c="#e63946" />
          {[-5.2, -4.4, -2.6, -1.8].map((x, i) => (
            <Cyl key={x} p={[x, y + 0.9, i % 2 ? 13.2 : 12.6]} rad={0.05} h={0.18} c={["#ff6b6b", "#ffd166", "#4cc9f0", "#c77dff"][i]} />
          ))}
          <Cyl p={[-2.2, y + 0.84, 13.0]} rad={0.25} top={1.4} h={0.08} c="#ffffff" />
          <Sph p={[-2.25, y + 0.9, 13.0]} rad={0.08} c="#e63946" />
          <Sph p={[-2.1, y + 0.9, 12.95]} rad={0.08} c="#8ac926" />

          {/* 2 ghế dài ngắm pháo hoa — quay mặt ra sân */}
          {[4, 6.5].map((x) => (
            <group key={x} position={[x, y, 14.1]}>
              <BX x={[-0.5, 0.5]} y={[0.2, 0.42]} z={[-0.9, 0.9]} c="#ffffff" />
              <BX x={[-0.45, 0.45]} y={[0.42, 0.5]} z={[-0.6, 0.85]} c={x < 5 ? "#a9cdf5" : "#ffb3c9"} />
              <BX x={[-0.5, 0.5]} y={[0.42, 1.0]} z={[-0.9, -0.6]} r={[0.3, 0, 0]} c="#ffffff" />
            </group>
          ))}
          <Cyl p={[5.25, y + 0.35, 14.1]} rad={0.3} h={0.04} c="#c9a66b" />
          <Cyl p={[5.25, y + 0.17, 14.1]} rad={0.04} h={0.34} c="#c9a66b" />

          {/* Bếp nướng BBQ */}
          <group position={[8.5, y, 11]}>
            <Sph p={[0, 0.85, 0]} rad={0.45} sc={[1, 0.6, 0.8]} c="#2b2b2b" metal={0.4} />
            {[-0.25, 0.25].map((x) => (
              <Cyl key={x} p={[x, 0.4, 0]} rad={0.03} h={0.8} c="#555" />
            ))}
            <Cyl p={[0, 0.88, 0]} rad={0.4} h={0.02} c="#ff8c42" glow="#ff5a1f" glowI={1.2} />
          </group>

          {/* Cây cảnh góc ban công */}
          {[
            [x0 + 0.5, z1 - 0.5],
            [x1 - 0.5, z1 - 0.5],
            [x1 - 0.5, 12.6],
          ].map(([px, pz]) => (
            <group key={`${px}|${pz}`} position={[px, y, pz]}>
              <Cyl p={[0, 0.25, 0]} rad={0.25} top={1.2} h={0.5} c="#f1ece4" />
              <Sph p={[0, 0.85, 0]} rad={0.45} c="#5fae5a" />
              <Sph p={[0.15, 1.15, 0.1]} rad={0.3} c="#ff8fb1" />
            </group>
          ))}

          {/* Cột + dây đèn đom đóm bắc qua ban công */}
          {[x0 + 0.2, x1 - 0.2].map((x) => (
            <Cyl key={x} p={[x, y + 1.4, z1 - 0.2]} rad={0.04} h={2.8} c="#ffffff" />
          ))}
          {Array.from({ length: 30 }, (_, i) => {
            const k = i / 29;
            const x = x0 + 0.2 + k * (x1 - x0 - 0.4);
            return <Sph key={i} p={[x, y + 2.7 - Math.sin(k * Math.PI) * 0.6, z1 - 0.2]} rad={0.06} c="#fff6c8" m={NIGHT_MATS.fairy} shadow={false} />;
          })}
          {Array.from({ length: 14 }, (_, i) => {
            const k = i / 13;
            const z = z0 + 0.2 + k * (z1 - z0 - 0.4);
            return <Sph key={`b${i}`} p={[x0 + 0.2, y + 2.4 - Math.sin(k * Math.PI) * 0.3, z]} rad={0.06} c="#fff6c8" m={NIGHT_MATS.fairy} shadow={false} />;
          })}
        </StaticMerge>
        <SignText text={sign} p={[DOOR_X, y + 0.55, z1 + 0.06]} />
      </CutGroup>
    </>
  );
}

function OutdoorChair({ x, z, y, face }: { x: number; z: number; y: number; face: 1 | -1 }) {
  return (
    <group position={[x, y, z]} rotation={[0, face === 1 ? 0 : Math.PI, 0]}>
      <BX x={[-0.24, 0.24]} y={[0.42, 0.5]} z={[-0.24, 0.24]} c="#ffffff" />
      <BX x={[-0.24, 0.24]} y={[0.5, 1.0]} z={[-0.28, -0.22]} c="#ffffff" />
      <BX x={[-0.2, 0.2]} y={[0.5, 0.55]} z={[-0.2, 0.2]} c="#ffd1dc" />
      {[
        [-0.2, -0.2],
        [0.2, -0.2],
        [-0.2, 0.2],
        [0.2, 0.2],
      ].map(([a, b]) => (
        <BX key={`${a}${b}`} x={[a - 0.025, a + 0.025]} y={[0, 0.42]} z={[b - 0.025, b + 0.025]} c="#c9a66b" />
      ))}
    </group>
  );
}

// ---------- Vỏ ngoài lâu đài (chỉ hiện khi đứng ngoài nhà) ----------

export function HouseShell() {
  const roofTex = useTexture("roof", () => roofTexture([8, 4]));
  const towerTex = useTexture("roof-tower", () => roofTexture([3, 2]));
  const w = HOUSE.x1 - HOUSE.x0 + 0.2;
  const d = HOUSE.z1 - HOUSE.z0 + 0.2;
  const pyramid = useMemo(() => new THREE.ConeGeometry(1, 1, 4, 1, false, Math.PI / 4), []);
  const balconyDoorX = (BALCONY_DOOR.x0 + BALCONY_DOOR.x1) / 2;
  return (
    <group>
      {/* Tường trắng 2 tầng (chia 4 mặt để mặt nào che nhân vật thì mờ riêng mặt đó) */}
      <FadeMesh p={[0, TOTAL_H / 2, HOUSE.z0]} s={[w, TOTAL_H, 0.2]} c={WHITE} />
      <FadeMesh p={[0, TOTAL_H / 2, HOUSE.z1]} s={[w, TOTAL_H, 0.2]} c={WHITE} />
      <FadeMesh p={[HOUSE.x0, TOTAL_H / 2, 0]} s={[0.2, TOTAL_H, d]} c={WHITE} />
      <FadeMesh p={[HOUSE.x1, TOTAL_H / 2, 0]} s={[0.2, TOTAL_H, d]} c={WHITE} />
      <B p={[0, TOTAL_H - 0.05, 0]} s={[w, 0.1, d]} c={WHITE} />
      <B p={[0, FLOOR_H, HOUSE.z1 + 0.12]} s={[w, 0.18, 0.1]} c="#e9e2d6" />
      {/* Mái hông kim tự tháp, ngói xanh biển */}
      <FadeMesh
        geometry={pyramid}
        map={roofTex}
        p={[0, TOTAL_H + 3, 0]}
        s={[(w / 2 + 0.8) * Math.SQRT2, 6, (d / 2 + 0.8) * Math.SQRT2]}
        c="#ffffff"
      />
      <B p={[0, TOTAL_H + 0.08, 0]} s={[w + 1.4, 0.16, d + 1.4]} c={ROOF} />
      {/* 2 ống khói */}
      {[-8, 7].map((x) => (
        <group key={x}>
          <BX x={[x, x + 1]} y={[TOTAL_H, TOTAL_H + 5.4]} z={[-4, -3]} c="#c9b8a6" />
          <BX x={[x - 0.1, x + 1.1]} y={[TOTAL_H + 5.4, TOTAL_H + 5.65]} z={[-4.1, -2.9]} c="#8a7562" />
        </group>
      ))}

      {/* Tháp tròn 4 góc như lâu đài */}
      {TOWERS.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <FadeMesh geometry={GEO.cyl} p={[0, 5, 0]} s={[TOWER_R, 10, TOWER_R]} c={WHITE} />
          <Cyl p={[0, 10.1, 0]} rad={TOWER_R + 0.25} h={0.3} c="#ece5d9" />
          {Array.from({ length: 10 }, (_, k) => {
            const a = (k / 10) * Math.PI * 2;
            return <B key={k} p={[Math.cos(a) * (TOWER_R + 0.1), 10.45, Math.sin(a) * (TOWER_R + 0.1)]} s={[0.45, 0.45, 0.45]} r={[0, -a, 0]} c={WHITE} />;
          })}
          <FadeMesh geometry={taper(0, 1, 16)} map={towerTex} p={[0, 12.8, 0]} s={[TOWER_R + 0.5, 4.6, TOWER_R + 0.5]} c="#ffffff" />
          <Cyl p={[0, 15.5, 0]} rad={0.04} h={0.9} c="#888" />
          {i < 2 ? <Heart p={[0.25, 15.8, 0]} size={0.55} c="#ff6b9a" /> : <Sph p={[0, 15.2, 0]} rad={0.12} c="#e8c45a" metal={0.6} rough={0.3} />}
          {[2.2, 5.6, 8.4].map((y) => {
            const a = i === 0 ? -Math.PI * 0.75 : i === 1 ? -Math.PI * 0.25 : i === 2 ? Math.PI * 0.75 : Math.PI * 0.25;
            return (
              <group key={y} position={[Math.cos(a) * (TOWER_R + 0.02), y, Math.sin(a) * (TOWER_R + 0.02)]} rotation={[0, Math.PI / 2 - a, 0]}>
                <B p={[0, 0, 0]} s={[0.7, 1.1, 0.06]} c="#9fd4f2" m={NIGHT_MATS.glass} />
                <Cyl p={[0, 0.55, 0]} rad={0.35} h={0.06} c="#9fd4f2" m={NIGHT_MATS.glass} r={[Math.PI / 2, 0, 0]} />
              </group>
            );
          })}
        </group>
      ))}

      {/* Cửa sổ có rèm + bồn hoa (kính sáng đèn vàng khi trời tối) */}
      {WINDOWS.map((win, i) => {
        const pose = windowPose(win, "out");
        return (
          <group key={i} position={pose.p} rotation={[0, pose.ry, 0]}>
            <B p={[0, 0, 0]} s={[1.6, 1.5, 0.06]} c="#ffffff" />
            <B p={[0, 0, 0.03]} s={[1.3, 1.2, 0.04]} c="#9fd4f2" m={NIGHT_MATS.glass} />
            <B p={[0, 0, 0.06]} s={[0.06, 1.2, 0.03]} c="#ffffff" />
            <B p={[0, 0, 0.06]} s={[1.3, 0.06, 0.03]} c="#ffffff" />
            <B p={[-0.95, 0, 0.04]} s={[0.3, 1.5, 0.05]} c="#7a4a2e" />
            <B p={[0.95, 0, 0.04]} s={[0.3, 1.5, 0.05]} c="#7a4a2e" />
            <B p={[0, -0.85, 0.15]} s={[1.5, 0.22, 0.3]} c="#7a4a2e" />
            {[-0.5, -0.17, 0.17, 0.5].map((x, k) => (
              <Sph key={x} p={[x, -0.7, 0.18]} rad={0.11} c={["#ff8fb1", "#ffd166", "#ff6b6b", "#ffffff"][k]} />
            ))}
          </group>
        );
      })}

      {/* Cửa chính vòm */}
      <group position={[DOOR_X, 0, HOUSE.z1 + 0.11]}>
        <B p={[0, 1.15, 0]} s={[1.8, 2.3, 0.08]} c="#6b3f26" />
        <Cyl p={[0, 2.3, 0]} rad={0.9} h={0.08} c="#6b3f26" r={[Math.PI / 2, 0, 0]} />
        <B p={[0, 1.15, 0.05]} s={[0.04, 2.3, 0.02]} c="#4a2a18" />
        <Sph p={[0.25, 1.1, 0.08]} rad={0.06} c="#e8c45a" metal={0.7} rough={0.3} />
        <Sph p={[-0.25, 1.1, 0.08]} rad={0.06} c="#e8c45a" metal={0.7} rough={0.3} />
        <Heart p={[0, 2.55, 0.08]} size={0.35} c="#ff6b9a" />
      </group>
      {/* Cửa kính ra ban công */}
      <group position={[balconyDoorX, FLOOR_H, HOUSE.z1 + 0.11]}>
        <B p={[0, 1.2, 0]} s={[3, 2.4, 0.08]} c="#ffffff" />
        <B p={[-0.75, 1.2, 0.03]} s={[1.3, 2.2, 0.04]} c="#9fd4f2" m={NIGHT_MATS.glass} />
        <B p={[0.75, 1.2, 0.03]} s={[1.3, 2.2, 0.04]} c="#9fd4f2" m={NIGHT_MATS.glass} />
      </group>
    </group>
  );
}

// Chữ tên nhà vẽ lên texture để dán lên biển (không cần tải font 3D). Không gộp lưới vì tên có thể đổi.
function SignText({ text, p }: { text: string; p: [number, number, number] }) {
  const tex = useTexture(`sign-${text}`, () => {
    const cv = document.createElement("canvas");
    cv.width = 640;
    cv.height = 96;
    const ctx = cv.getContext("2d")!;
    ctx.fillStyle = "#fff4e6";
    ctx.fillRect(0, 0, 640, 96);
    ctx.strokeStyle = "#c79a44";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 632, 88);
    ctx.fillStyle = "#8a3b52";
    ctx.font = "bold 44px 'Segoe UI', Roboto, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`♥ ${text} ♥`, 320, 50, 600);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  return (
    <mesh position={p} userData={{ noMerge: true }}>
      <planeGeometry args={[4.4, 0.66]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}
