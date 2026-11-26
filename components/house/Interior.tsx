"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { B, BX, CutGroup, Cyl, FadeMesh, Heart, Sph, checkerTexture, plankTexture, screenTexture, useTexture } from "./kit";
import { DOORS, FLOOR_H, ROOMS, STAIRS, WALLS, WALL_H, roomPanels, type Room } from "./layout";
import { WINDOWS, windowPose } from "./windows";

const WALL_CORE = "#fffaf2";
const MINT = "#a9dccf";
const MARBLE = "#f2efea";
const WOOD = "#b07f55";
const WARM = "#ffe2a8";

// ---------- Sàn, tường, cửa sổ ----------

function RoomFloor({ room }: { room: Room }) {
  const w = room.x1 - room.x0;
  const d = room.z1 - room.z0;
  const tex = useTexture(`floor-${room.id}`, () =>
    room.id === "bep" ? checkerTexture("#fbf8f3", "#e6ddd0", [w / 1.2, d / 1.2]) : plankTexture(room.floorColor, [w / 3, d / 3])
  );
  const base = room.floor * FLOOR_H;
  // Sàn tầng 2 chừa lỗ cầu thang.
  const rects: [number, number, number, number][] =
    room.id === "hanh-lang-2"
      ? [
          [room.x0, STAIRS.x0, room.z0, room.z1],
          [STAIRS.x0, room.x1, STAIRS.zTop, room.z1],
        ]
      : [[room.x0, room.x1, room.z0, room.z1]];
  return (
    <>
      {rects.map(([x0, x1, z0, z1], i) => (
        <mesh key={i} position={[(x0 + x1) / 2, base - 0.1 + 0.005, (z0 + z1) / 2]} receiveShadow>
          <boxGeometry args={[x1 - x0, 0.21, z1 - z0]} />
          <meshStandardMaterial map={tex} color="#ffffff" roughness={0.75} />
        </mesh>
      ))}
    </>
  );
}

function Shell({ floor }: { floor: 0 | 1 }) {
  const base = floor * FLOOR_H;
  return (
    <group>
      {ROOMS.filter((r) => r.floor === floor).map((r) => (
        <RoomFloor key={r.id} room={r} />
      ))}
      {WALLS.filter((w) => w.floor === floor).map((w, i) => (
        <FadeMesh
          key={i}
          p={[(w.x0 + w.x1) / 2, base + WALL_H / 2, (w.z0 + w.z1) / 2]}
          s={[w.x1 - w.x0, WALL_H, w.z1 - w.z0]}
          c={WALL_CORE}
          cut
        />
      ))}
      {ROOMS.filter((r) => r.floor === floor)
        .flatMap(roomPanels)
        .map((p, i) => (
          <FadeMesh
            key={`p${i}`}
            p={[(p.x0 + p.x1) / 2, base + (WALL_H - 0.04) / 2 + 0.02, (p.z0 + p.z1) / 2]}
            s={[p.x1 - p.x0, WALL_H - 0.04, p.z1 - p.z0]}
            c={p.color}
            cut
          />
        ))}
      {/* Đà ngang trên mỗi khung cửa */}
      {DOORS.filter((d) => d.floor === floor).map((d, i) => (
        <FadeMesh
          key={`d${i}`}
          p={[(d.x0 + d.x1) / 2, base + 2.4 + (WALL_H - 2.4) / 2, (d.z0 + d.z1) / 2]}
          s={[d.x1 - d.x0, WALL_H - 2.4, d.z1 - d.z0 + 0.04]}
          c="#f1e7d8"
          cut
        />
      ))}
      {WINDOWS.filter((w) => w.floor === floor).map((w, i) => {
        const pose = windowPose(w, "in");
        return (
          <CutGroup key={`w${i}`} p={pose.p} ry={pose.ry}>
            <B p={[0, 0, 0]} s={[1.5, 1.4, 0.05]} c="#ffffff" />
            <B p={[0, 0, 0.03]} s={[1.3, 1.2, 0.02]} c="#bfe6ff" glow="#dff4ff" glowI={0.5} rough={0.1} />
            <B p={[0, 0, 0.05]} s={[0.05, 1.2, 0.02]} c="#ffffff" />
            {/* Rèm vén 2 bên */}
            <B p={[-0.82, 0.05, 0.1]} s={[0.28, 1.55, 0.06]} c="#ffd9e4" />
            <B p={[0.82, 0.05, 0.1]} s={[0.28, 1.55, 0.06]} c="#ffd9e4" />
            <B p={[0, 0.82, 0.1]} s={[1.9, 0.05, 0.05]} c="#c9a66b" metal={0.4} />
          </CutGroup>
        );
      })}
    </group>
  );
}

// ---------- Cầu thang ----------

const STEPS = 14;
function stairY(z: number) {
  return (FLOOR_H * (z - STAIRS.zBottom)) / (STAIRS.zTop - STAIRS.zBottom);
}

export function Stairs() {
  const d = (STAIRS.zTop - STAIRS.zBottom) / STEPS;
  const h = FLOOR_H / STEPS;
  const railZ0 = -6.5;
  const railZ1 = STAIRS.zTop;
  const y0 = stairY(railZ0) + 0.9;
  const y1 = stairY(railZ1) + 0.9;
  const len = Math.hypot(railZ1 - railZ0, y1 - y0);
  const ang = Math.atan2(y1 - y0, railZ1 - railZ0);
  return (
    <group>
      {/* Mảng sàn dưới gầm cầu thang — vẫn thấy khi nhìn xuống từ tầng 2 lúc tầng 1 đã ẩn */}
      <BX x={[STAIRS.x0 - 0.2, STAIRS.x1]} y={[-0.02, 0.004]} z={[-8, -2]} c="#c9a27a" shadow={false} />
      {Array.from({ length: STEPS }, (_, i) => {
        const z0 = STAIRS.zBottom + i * d;
        return (
          <group key={i}>
            <BX x={[STAIRS.x0 + 0.05, STAIRS.x1 - 0.1]} y={[0, (i + 1) * h]} z={[z0, z0 + d]} c="#efe6d8" />
            <BX x={[STAIRS.x0 + 0.05, STAIRS.x1 - 0.1]} y={[(i + 1) * h, (i + 1) * h + 0.03]} z={[z0, z0 + d + 0.02]} c={WOOD} />
            <BX x={[STAIRS.x0 + 0.6, STAIRS.x1 - 0.65]} y={[(i + 1) * h + 0.03, (i + 1) * h + 0.04]} z={[z0, z0 + d]} c="#e88aa6" shadow={false} />
          </group>
        );
      })}
      {/* Lan can tầng 1 chạy dọc theo cầu thang */}
      {Array.from({ length: 9 }, (_, i) => {
        const z = railZ0 + ((railZ1 - railZ0) * i) / 8;
        const top = stairY(z) + 0.9;
        return <Cyl key={i} p={[STAIRS.x0 - 0.06, top / 2, z]} rad={0.03} h={top} c="#ffffff" />;
      })}
      <B p={[STAIRS.x0 - 0.06, (y0 + y1) / 2, (railZ0 + railZ1) / 2]} s={[0.08, 0.08, len]} r={[-ang, 0, 0]} c={WOOD} />
      {/* Lan can tầng 2 bao lỗ cầu thang */}
      {Array.from({ length: 11 }, (_, i) => {
        const z = -8 + ((STAIRS.zTop + 8) * i) / 10;
        return <Cyl key={`u${i}`} p={[STAIRS.x0 - 0.06, FLOOR_H + 0.45, z]} rad={0.03} h={0.9} c="#ffffff" />;
      })}
      <BX x={[STAIRS.x0 - 0.11, STAIRS.x0 - 0.01]} y={[FLOOR_H + 0.86, FLOOR_H + 0.95]} z={[-8, STAIRS.zTop]} c={WOOD} />
    </group>
  );
}

// ---------- Tầng 1 ----------

export function Floor0() {
  return (
    <group>
      <Shell floor={0} />
      <Kitchen />
      <LivingRoom />
      <Karaoke />
      <Hall0 />
    </group>
  );
}

function Plant({ p, s = 1, flower }: { p: [number, number, number]; s?: number; flower?: string }) {
  return (
    <group position={p} scale={s}>
      <Cyl p={[0, 0.25, 0]} rad={0.25} top={1.2} h={0.5} c="#f1ece4" />
      <Sph p={[0, 0.85, 0]} rad={0.45} c="#5fae5a" />
      <Sph p={[0.2, 1.15, 0.1]} rad={0.3} c="#6cc266" />
      <Sph p={[-0.2, 1.1, -0.1]} rad={0.28} c="#4f9a4a" />
      {flower && [0, 1, 2].map((i) => <Sph key={i} p={[Math.cos(i * 2.1) * 0.35, 1.2, Math.sin(i * 2.1) * 0.35]} rad={0.08} c={flower} />)}
    </group>
  );
}

function Kitchen() {
  return (
    <group>
      {/* Tủ bếp dưới dọc tường tây (màu xanh mint) + mặt đá */}
      <BX x={[-11.9, -11.2]} y={[0, 0.85]} z={[-7.9, -0.1]} c={MINT} />
      <BX x={[-11.95, -11.12]} y={[0.85, 0.92]} z={[-7.95, -0.05]} c={MARBLE} rough={0.3} />
      {Array.from({ length: 9 }, (_, i) => (
        <Sph key={i} p={[-11.17, 0.7, -7.4 + i * 0.85]} rad={0.03} c="#c9a66b" metal={0.6} />
      ))}
      {/* Tủ bếp dọc tường bắc */}
      <BX x={[-11.2, -5.1]} y={[0, 0.85]} z={[-7.9, -7.2]} c={MINT} />
      <BX x={[-11.2, -5.05]} y={[0.85, 0.92]} z={[-7.95, -7.12]} c={MARBLE} rough={0.3} />
      {Array.from({ length: 7 }, (_, i) => (
        <Sph key={i} p={[-10.6 + i * 0.85, 0.7, -7.17]} rad={0.03} c="#c9a66b" metal={0.6} />
      ))}
      {/* Bếp nấu + máy hút mùi */}
      <BX x={[-8.8, -7.2]} y={[0.92, 0.95]} z={[-7.85, -7.25]} c="#1d1d22" rough={0.2} />
      {[
        [-8.4, -7.7],
        [-7.6, -7.7],
        [-8.4, -7.4],
        [-7.6, -7.4],
      ].map(([x, z], i) => (
        <Cyl key={i} p={[x, 0.96, z]} rad={0.12} h={0.01} c="#444" shadow={false} />
      ))}
      <Cyl p={[-7.6, 1.02, -7.4]} rad={0.16} h={0.14} c="#e76f51" metal={0.3} rough={0.4} />
      <BX x={[-8.9, -7.1]} y={[2.0, 2.2]} z={[-7.9, -7.3]} c="#dfe3e8" metal={0.5} rough={0.3} />
      <BX x={[-8.3, -7.7]} y={[2.2, 3]} z={[-7.9, -7.6]} c="#dfe3e8" metal={0.5} rough={0.3} />
      {/* Tủ trên */}
      <BX x={[-11.2, -9.0]} y={[1.75, 2.5]} z={[-7.9, -7.55]} c={MINT} />
      <BX x={[-6.9, -5.1]} y={[1.75, 2.5]} z={[-7.9, -7.55]} c={MINT} />
      <BX x={[-11.9, -11.55]} y={[1.75, 2.5]} z={[-7.1, -4.2]} c={MINT} />
      <BX x={[-11.9, -11.55]} y={[1.75, 2.5]} z={[-1.9, -1.1]} c={MINT} />
      {/* Kệ mở có đĩa ở trên bồn rửa */}
      <BX x={[-11.9, -11.6]} y={[1.9, 1.94]} z={[-3.9, -2.1]} c={WOOD} />
      {[-3.6, -3.2, -2.8, -2.4].map((z, i) => (
        <Cyl key={z} p={[-11.75, 2.08, z]} rad={0.14} h={0.02} r={[0, 0, Math.PI / 2]} c={["#ffb3c9", "#ffffff", "#bde0fe", "#ffffff"][i]} />
      ))}
      {/* Bồn rửa + vòi */}
      <BX x={[-11.8, -11.3]} y={[0.88, 0.93]} z={[-3.5, -2.5]} c="#b8c0c8" metal={0.6} rough={0.3} />
      <Cyl p={[-11.8, 1.1, -3]} rad={0.03} h={0.36} c="#d0d4d8" metal={0.8} rough={0.2} />
      <BX x={[-11.8, -11.55]} y={[1.26, 1.3]} z={[-3.02, -2.98]} c="#d0d4d8" metal={0.8} />
      {/* Tủ lạnh */}
      <BX x={[-11.9, -11.1]} y={[0, 2.1]} z={[-0.05, 0.95]} c="#eef1f4" metal={0.3} rough={0.35} />
      <BX x={[-11.12, -11.08]} y={[1.0, 1.6]} z={[0.75, 0.8]} c="#9aa0a6" metal={0.7} />
      <BX x={[-11.1, -11.09]} y={[1.35, 1.36]} z={[-0.05, 0.95]} c="#c9ced3" />
      <Heart p={[-11.06, 1.7, 0.4]} r={[0, Math.PI / 2, 0]} size={0.15} c="#ff6b9a" />
      {/* Đảo bếp + ghế cao */}
      <BX x={[-9.2, -5.8]} y={[0, 0.9]} z={[-4.4, -3]} c="#fbf7f1" />
      <BX x={[-9.3, -5.7]} y={[0.9, 0.97]} z={[-4.5, -2.75]} c={MARBLE} rough={0.25} />
      {[-8.6, -7.5, -6.4].map((x) => (
        <group key={x} position={[x, 0, -2.35]}>
          <Cyl p={[0, 0.35, 0]} rad={0.035} h={0.7} c="#c9a66b" metal={0.5} />
          <Cyl p={[0, 0.73, 0]} rad={0.22} h={0.07} c="#ffb3c9" />
          <Cyl p={[0, 0.02, 0]} rad={0.18} h={0.03} c="#c9a66b" metal={0.5} />
        </group>
      ))}
      {/* Bát hoa quả */}
      <Cyl p={[-7.5, 1.03, -3.7]} rad={0.25} top={1.4} h={0.12} c="#ffffff" />
      <Sph p={[-7.6, 1.12, -3.7]} rad={0.08} c="#e63946" />
      <Sph p={[-7.42, 1.12, -3.62]} rad={0.08} c="#ffb703" />
      <Sph p={[-7.45, 1.13, -3.8]} rad={0.07} c="#8ac926" />
      {/* Đèn thả trên đảo bếp */}
      {[-8.4, -6.6].map((x) => (
        <group key={x} position={[x, 0, -3.7]}>
          <Cyl p={[0, 2.65, 0]} rad={0.01} h={0.7} c="#333" shadow={false} />
          <Cyl p={[0, 2.2, 0]} rad={0.28} top={0.35} h={0.25} c="#c9a66b" metal={0.5} rough={0.3} shadow={false} />
          <Sph p={[0, 2.06, 0]} rad={0.08} c={WARM} glow={WARM} glowI={2} shadow={false} />
        </group>
      ))}
      {/* Bàn ăn 6 ghế + thảm */}
      <BX x={[-10, -5]} y={[0.005, 0.015]} z={[3.1, 6.9]} c="#f5e1e6" shadow={false} />
      <BX x={[-9, -6]} y={[0.72, 0.8]} z={[4.2, 5.8]} c="#c49a6c" rough={0.5} />
      {[
        [-8.85, 4.35],
        [-6.15, 4.35],
        [-8.85, 5.65],
        [-6.15, 5.65],
      ].map(([x, z]) => (
        <BX key={`${x}${z}`} x={[x - 0.05, x + 0.05]} y={[0, 0.72]} z={[z - 0.05, z + 0.05]} c="#9b7653" />
      ))}
      {[-8.4, -7.5, -6.6].flatMap((x) => [
        <DiningChair key={`a${x}`} x={x} z={3.75} face={1} />,
        <DiningChair key={`b${x}`} x={x} z={6.25} face={-1} />,
      ])}
      <Cyl p={[-7.5, 0.92, 5]} rad={0.08} top={0.7} h={0.24} c="#ffffff" />
      {[0, 1, 2, 3, 4].map((i) => (
        <Sph key={i} p={[-7.5 + Math.cos(i * 1.25) * 0.1, 1.1, 5 + Math.sin(i * 1.25) * 0.1]} rad={0.06} c={i % 2 ? "#ff8fb1" : "#ffffff"} />
      ))}
      {/* Đèn chùm bàn ăn */}
      <Cyl p={[-7.5, 2.75, 5]} rad={0.01} h={0.5} c="#333" shadow={false} />
      <Cyl p={[-7.5, 2.45, 5]} rad={0.55} h={0.06} c="#c9a66b" metal={0.6} shadow={false} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Sph key={i} p={[-7.5 + Math.cos(i * 1.05) * 0.5, 2.38, 5 + Math.sin(i * 1.05) * 0.5]} rad={0.07} c={WARM} glow={WARM} glowI={2} shadow={false} />
      ))}
      <Plant p={[-3.6, 0, 7.4]} s={0.9} />
      <Plant p={[-11.4, 0, 7.4]} s={0.9} flower="#ffd166" />
    </group>
  );
}

function DiningChair({ x, z, face }: { x: number; z: number; face: 1 | -1 }) {
  return (
    <group position={[x, 0, z]} rotation={[0, face === 1 ? 0 : Math.PI, 0]}>
      <BX x={[-0.22, 0.22]} y={[0.42, 0.48]} z={[-0.22, 0.22]} c="#f3f0ea" />
      <BX x={[-0.2, 0.2]} y={[0.48, 0.53]} z={[-0.2, 0.2]} c="#ffc4d4" />
      <BX x={[-0.22, 0.22]} y={[0.48, 1.0]} z={[-0.24, -0.19]} c="#f3f0ea" />
      {[
        [-0.18, -0.18],
        [0.18, -0.18],
        [-0.18, 0.18],
        [0.18, 0.18],
      ].map(([a, b]) => (
        <BX key={`${a}${b}`} x={[a - 0.025, a + 0.025]} y={[0, 0.42]} z={[b - 0.025, b + 0.025]} c="#c49a6c" />
      ))}
    </group>
  );
}

function LivingRoom() {
  const tv = useTexture("tv", () => screenTexture(["TuTu & Love", "♡ phim tối nay xem gì nhỉ? ♡"], "#ff9a9e", "#a18cd1"));
  return (
    <group>
      {/* Thảm lớn */}
      <BX x={[-1.6, 4.4]} y={[0.005, 0.015]} z={[0.6, 5.8]} c="#efe2cf" shadow={false} />
      <BX x={[-1.3, 4.1]} y={[0.015, 0.02]} z={[0.9, 5.5]} c="#f7eee2" shadow={false} />
      {/* Kệ TV + TV lớn trên tường */}
      <BX x={[-0.8, 3.2]} y={[0, 0.5]} z={[-1.9, -1.4]} c="#7a5236" rough={0.5} />
      {[-0.3, 1.2, 2.7].map((x) => (
        <BX key={x} x={[x - 0.6, x + 0.6]} y={[0.08, 0.42]} z={[-1.4, -1.39]} c="#8d6444" />
      ))}
      <BX x={[-0.75, 3.15]} y={[0.85, 2.85]} z={[-1.9, -1.82]} c="#111" rough={0.3} />
      <mesh position={[1.2, 1.85, -1.81]}>
        <planeGeometry args={[3.75, 1.88]} />
        <meshBasicMaterial map={tv} toneMapped={false} />
      </mesh>
      {/* Loa đứng 2 bên TV */}
      {[-1.4, 3.8].map((x) => (
        <group key={x} position={[x, 0, -1.6]}>
          <BX x={[-0.2, 0.2]} y={[0, 1.2]} z={[-0.2, 0.2]} c="#2b2b2b" />
          <Cyl p={[0, 0.85, 0.2]} rad={0.1} h={0.02} r={[Math.PI / 2, 0, 0]} c="#555" />
          <Cyl p={[0, 0.45, 0.2]} rad={0.14} h={0.02} r={[Math.PI / 2, 0, 0]} c="#555" />
        </group>
      ))}
      {/* Sofa lớn hướng về TV */}
      <BX x={[-0.8, 3.6]} y={[0.1, 0.42]} z={[4.2, 5.2]} c="#e8d9c5" />
      <BX x={[-0.55, 3.35]} y={[0.42, 0.56]} z={[4.2, 4.95]} c="#f3e8d8" />
      <BX x={[-0.8, 3.6]} y={[0.42, 1.1]} z={[4.95, 5.25]} c="#e8d9c5" />
      <BX x={[-0.8, -0.55]} y={[0.1, 0.75]} z={[4.2, 5.2]} c="#e0cfb8" />
      <BX x={[3.35, 3.6]} y={[0.1, 0.75]} z={[4.2, 5.2]} c="#e0cfb8" />
      {[-0.7, 3.5].map((x) => (
        <Cyl key={x} p={[x, 0.05, 4.7]} rad={0.04} h={0.1} c="#7a5236" />
      ))}
      <B p={[-0.1, 0.78, 4.85]} s={[0.5, 0.45, 0.14]} r={[-0.2, 0.2, 0]} c="#ffb3c9" />
      <B p={[2.9, 0.78, 4.85]} s={[0.5, 0.45, 0.14]} r={[-0.2, -0.2, 0]} c="#a9cdf5" />
      <Heart p={[1.4, 0.82, 4.82]} r={[-0.2, 0, 0]} size={0.4} c="#ff6b9a" />
      {/* Bàn trà */}
      <BX x={[0.2, 2.6]} y={[0.36, 0.44]} z={[1.8, 2.8]} c="#ffffff" rough={0.3} />
      {[
        [0.3, 1.9],
        [2.5, 1.9],
        [0.3, 2.7],
        [2.5, 2.7],
      ].map(([x, z]) => (
        <Cyl key={`${x}${z}`} p={[x, 0.18, z]} rad={0.04} h={0.36} c="#c9a66b" metal={0.5} />
      ))}
      <Cyl p={[0.8, 0.5, 2.3]} rad={0.06} h={0.12} c="#ff8fb1" />
      <Cyl p={[1.05, 0.5, 2.35]} rad={0.06} h={0.12} c="#8ecae6" />
      <BX x={[1.6, 2.2]} y={[0.44, 0.5]} z={[2.1, 2.5]} c="#ffd166" />
      <Cyl p={[2.0, 0.53, 2.0]} rad={0.05} h={0.06} c="#fff8e7" glow="#ffcf7a" glowI={1} />
      {/* Kệ sách tường tây */}
      <BX x={[-2.88, -2.5]} y={[0, 2.2]} z={[-1.6, 1.6]} c="#c49a6c" />
      {[0.45, 0.95, 1.45, 1.95].map((y, row) => (
        <group key={y}>
          <BX x={[-2.85, -2.5]} y={[y - 0.02, y]} z={[-1.55, 1.55]} c="#a87e55" />
          {Array.from({ length: 9 }, (_, k) => (
            <BX
              key={k}
              x={[-2.82, -2.56]}
              y={[y, y + 0.28 + ((k * 7 + row) % 3) * 0.04]}
              z={[-1.45 + k * 0.32, -1.45 + k * 0.32 + 0.22]}
              c={["#ff8fb1", "#8ecae6", "#ffd166", "#b5e48c", "#cdb4db", "#f4a261"][(k + row) % 6]}
            />
          ))}
        </group>
      ))}
      {/* Đèn cây + cây xanh */}
      <group position={[-1.6, 0, 5.4]}>
        <Cyl p={[0, 0.8, 0]} rad={0.025} h={1.6} c="#c9a66b" metal={0.5} />
        <Cyl p={[0, 1.65, 0]} rad={0.28} top={0.6} h={0.35} c="#fff4dc" glow="#ffe2a8" glowI={0.6} />
        <Cyl p={[0, 0.02, 0]} rad={0.2} h={0.04} c="#c9a66b" metal={0.5} />
      </group>
      <Plant p={[5.4, 0, 7.4]} s={1.1} />
      <Plant p={[-2.4, 0, 7.4]} s={0.8} flower="#ff8fb1" />
      {/* Ảnh đôi trên tường giáp karaoke */}
      {[0.2, 1.4, 2.6].map((z, i) => (
        <group key={z} position={[5.88, 1.8 + (i % 2) * 0.25, z]} rotation={[0, -Math.PI / 2, 0]}>
          <B p={[0, 0, 0]} s={[0.8, 0.6, 0.04]} c="#c9a66b" />
          <B p={[0, 0, 0.025]} s={[0.66, 0.46, 0.01]} c={["#ffd6e0", "#d6ecff", "#fff1c1"][i]} />
          <Heart p={[0, 0, 0.04]} size={0.22} c={["#ff6b9a", "#4a90e2", "#ffb703"][i]} />
        </group>
      ))}
      {/* Thảm chùi chân ở cửa chính */}
      <BX x={[0.8, 2.2]} y={[0.005, 0.025]} z={[7.1, 7.8]} c="#d9a07a" shadow={false} />
      <Heart p={[1.5, 0.03, 7.45]} r={[-Math.PI / 2, 0, 0]} size={0.35} c="#ff8fb1" />
    </group>
  );
}

function Karaoke() {
  const screen = useTexture("karaoke", () => screenTexture(["🎤 Anh yêu em 🎤", "♪ hát cùng nhau nhé ♪"], "#7b2ff7", "#f107a3"));
  return (
    <group>
      {/* Sân khấu nhỏ + màn hình lớn tường đông */}
      <BX x={[11.1, 11.9]} y={[0, 0.5]} z={[0.5, 6.5]} c="#1a1030" />
      <BX x={[11.08, 11.1]} y={[0.05, 0.1]} z={[0.5, 6.5]} c="#ff4fd8" glow="#ff4fd8" glowI={2} shadow={false} />
      <BX x={[11.82, 11.9]} y={[0.8, 2.8]} z={[1, 6]} c="#0c0c12" />
      <mesh position={[11.81, 1.8, 3.5]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[4.8, 1.85]} />
        <meshBasicMaterial map={screen} toneMapped={false} />
      </mesh>
      {[0.15, 6.85].map((z) => (
        <group key={z} position={[11.5, 0, z]}>
          <BX x={[-0.35, 0.35]} y={[0, 1.7]} z={[-0.3, 0.3]} c="#1b1b22" />
          <Cyl p={[-0.36, 1.25, 0]} rad={0.16} h={0.02} r={[0, 0, Math.PI / 2]} c="#3a3a48" />
          <Cyl p={[-0.36, 0.6, 0]} rad={0.24} h={0.02} r={[0, 0, Math.PI / 2]} c="#3a3a48" />
          <Cyl p={[-0.37, 0.6, 0]} rad={0.08} h={0.02} r={[0, 0, Math.PI / 2]} c="#ff4fd8" glow="#ff4fd8" glowI={1.5} />
        </group>
      ))}
      {/* Sofa nhung hồng dọc tường tây */}
      <BX x={[6.15, 7.1]} y={[0.1, 0.42]} z={[-0.8, 4.2]} c="#e05a9a" />
      <BX x={[6.4, 7.1]} y={[0.42, 0.55]} z={[-0.6, 4.0]} c="#ef7bb2" />
      <BX x={[6.15, 6.45]} y={[0.42, 1.1]} z={[-0.8, 4.2]} c="#d04b8b" />
      <BX x={[6.15, 7.1]} y={[0.1, 0.75]} z={[-0.8, -0.6]} c="#d04b8b" />
      <BX x={[6.15, 7.1]} y={[0.1, 0.75]} z={[4.0, 4.2]} c="#d04b8b" />
      <Heart p={[6.6, 0.8, 1.7]} r={[0, Math.PI / 2, 0]} size={0.4} c="#ffffff" />
      {/* Bàn + micro + đồ uống */}
      <BX x={[7.6, 9]} y={[0.4, 0.46]} z={[2.5, 5]} c="#2b2b33" rough={0.15} metal={0.3} />
      <BX x={[7.7, 8.9]} y={[0, 0.4]} z={[2.6, 4.9]} c="#3a2a55" />
      {[
        [7.9, 2.9, "#ff6b6b"],
        [8.6, 3.2, "#4cc9f0"],
        [8.2, 4.6, "#ffd166"],
      ].map(([x, z, c]) => (
        <Cyl key={c as string} p={[x as number, 0.55, z as number]} rad={0.05} h={0.18} c={c as string} glow={c as string} glowI={0.4} />
      ))}
      {[3.6, 4.0].map((z) => (
        <group key={z} position={[8.4, 0.5, z]} rotation={[0, 0, Math.PI / 2]}>
          <Cyl p={[0, 0, 0]} rad={0.03} h={0.3} c="#111" />
          <Sph p={[0, 0.17, 0]} rad={0.055} c="#bbb" metal={0.8} rough={0.3} />
        </group>
      ))}
      {/* Chân micro trên sân khấu */}
      <group position={[10.4, 0, 3.5]}>
        <Cyl p={[0, 0.02, 0]} rad={0.2} h={0.04} c="#222" />
        <Cyl p={[0, 0.75, 0]} rad={0.02} h={1.5} c="#333" metal={0.5} />
        <Sph p={[0, 1.55, 0]} rad={0.06} c="#c0c0c0" metal={0.9} rough={0.2} />
      </group>
      {/* Gối lười */}
      <Sph p={[9.3, 0.3, 6.9]} rad={0.5} sc={[1, 0.6, 1]} c="#4cc9f0" />
      <Sph p={[10.4, 0.3, 6.5]} rad={0.5} sc={[1, 0.6, 1]} c="#ffd166" />
      {/* Tim neon trên tường bắc */}
      <Heart p={[10.3, 1.9, -1.84]} size={0.9} c="#ff4fd8" glow="#ff4fd8" />
      {/* Dải LED quanh chân tường */}
      <BX x={[6.2, 11.1]} y={[0.02, 0.05]} z={[7.82, 7.86]} c="#4cc9f0" glow="#4cc9f0" glowI={2} shadow={false} />
      <BX x={[8.5, 11.1]} y={[0.02, 0.05]} z={[-1.86, -1.82]} c="#4cc9f0" glow="#4cc9f0" glowI={2} shadow={false} />
      <KaraokeFx />
    </group>
  );
}

// Quả cầu disco xoay + đèn màu quét quanh phòng.
function KaraokeFx() {
  const ball = useRef<THREE.Group>(null);
  const l1 = useRef<THREE.PointLight>(null);
  const l2 = useRef<THREE.PointLight>(null);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    if (ball.current) ball.current.rotation.y = t * 0.8;
    if (l1.current) l1.current.position.set(9 + Math.cos(t * 1.3) * 2, 2.2, 3 + Math.sin(t * 1.3) * 3);
    if (l2.current) l2.current.position.set(9 + Math.cos(-t * 1.1 + 2) * 2, 2.2, 3 + Math.sin(-t * 1.1 + 2) * 3);
  });
  return (
    <group userData={{ noMerge: true }}>
      <Cyl p={[9, 2.85, 3]} rad={0.01} h={0.3} c="#ccc" shadow={false} />
      <group ref={ball} position={[9, 2.5, 3]}>
        <Sph p={[0, 0, 0]} rad={0.3} c="#e6e6f0" metal={1} rough={0.15} shadow={false} />
        {Array.from({ length: 10 }, (_, i) => (
          <B
            key={i}
            p={[Math.cos(i * 0.63) * 0.3, ((i % 3) - 1) * 0.15, Math.sin(i * 0.63) * 0.3]}
            s={[0.06, 0.06, 0.02]}
            r={[0, -i * 0.63 + Math.PI / 2, 0]}
            c="#ffffff"
            glow={i % 2 ? "#ff8fe8" : "#8fd8ff"}
            glowI={2}
            shadow={false}
          />
        ))}
      </group>
      <pointLight ref={l1} color="#ff4fd8" intensity={6} distance={7} decay={1.5} />
      <pointLight ref={l2} color="#4cc9f0" intensity={6} distance={7} decay={1.5} />
    </group>
  );
}

function Hall0() {
  return (
    <group>
      <BX x={[-2, 9]} y={[0.005, 0.015]} z={[-5.6, -4.4]} c="#e7c7b0" shadow={false} />
      <BX x={[-1.8, 8.8]} y={[0.015, 0.02]} z={[-5.4, -4.6]} c="#f4dccb" shadow={false} />
      {/* Bàn console + bình hoa + khung ảnh */}
      <BX x={[1, 3]} y={[0.78, 0.84]} z={[-7.9, -7.45]} c="#c49a6c" />
      {[1.1, 2.9].map((x) => (
        <BX key={x} x={[x - 0.04, x + 0.04]} y={[0, 0.78]} z={[-7.85, -7.5]} c="#9b7653" />
      ))}
      <Cyl p={[1.5, 1.0, -7.68]} rad={0.1} top={0.6} h={0.32} c="#a9cdf5" />
      {[0, 1, 2, 3].map((i) => (
        <Sph key={i} p={[1.5 + Math.cos(i * 1.6) * 0.1, 1.25, -7.68 + Math.sin(i * 1.6) * 0.08]} rad={0.07} c={i % 2 ? "#ff8fb1" : "#fff"} />
      ))}
      <B p={[2.4, 1.02, -7.75]} s={[0.4, 0.34, 0.04]} r={[-0.15, 0, 0]} c="#c9a66b" />
      <Heart p={[2.4, 1.02, -7.72]} r={[-0.15, 0, 0]} size={0.18} c="#ff6b9a" />
      <Plant p={[-2.4, 0, -7.4]} s={1.1} />
      <Plant p={[8.9, 0, -2.6]} s={0.9} flower="#c77dff" />
      {/* Giá treo áo: 1 áo hồng, 1 áo xanh */}
      <group position={[-2.5, 0, -2.6]}>
        <Cyl p={[0, 0.9, 0]} rad={0.03} h={1.8} c="#9b7653" />
        <Sph p={[0.15, 1.55, 0]} rad={0.14} sc={[0.8, 1.4, 0.5]} c="#f48fb1" />
        <Sph p={[-0.15, 1.5, 0]} rad={0.14} sc={[0.8, 1.4, 0.5]} c="#4a90e2" />
      </group>
    </group>
  );
}

// ---------- Tầng 2 ----------

export function Floor1() {
  return (
    <group>
      <Shell floor={1} />
      <group position={[0, FLOOR_H, 0]}>
        <Bedroom />
        <Hall1 />
        <HerOffice />
        <HisOffice />
      </group>
    </group>
  );
}

function Bedroom() {
  return (
    <group>
      <BX x={[-9.4, -2.6]} y={[0.005, 0.015]} z={[-6.2, -2.0]} c="#f9d5e0" shadow={false} />
      <BX x={[-9.1, -2.9]} y={[0.015, 0.02]} z={[-5.9, -2.3]} c="#fde6ee" shadow={false} />
      {/* Giường đôi */}
      <BX x={[-8, -4]} y={[0.05, 0.35]} z={[-7.75, -3.4]} c="#ffffff" />
      <BX x={[-7.9, -4.1]} y={[0.35, 0.6]} z={[-7.7, -3.5]} c="#fffafc" />
      <BX x={[-7.95, -4.05]} y={[0.6, 0.68]} z={[-6.1, -3.45]} c="#f5b5c8" />
      <BX x={[-7.96, -4.04]} y={[0.6, 0.69]} z={[-6.3, -6.1]} c="#ffffff" />
      <BX x={[-8.1, -3.9]} y={[0, 1.5]} z={[-7.98, -7.75]} c="#e8a0b4" />
      <Cyl p={[-6, 1.5, -7.86]} rad={0.13} h={4.2} r={[0, 0, Math.PI / 2]} c="#e8a0b4" />
      <Sph p={[-7.0, 0.72, -7.25]} rad={0.42} sc={[1.6, 0.4, 0.8]} c="#ffffff" />
      <Sph p={[-5.0, 0.72, -7.25]} rad={0.42} sc={[1.6, 0.4, 0.8]} c="#ffffff" />
      <Heart p={[-6, 0.92, -6.95]} r={[-0.35, 0, 0]} size={0.5} c="#ff5c8a" />
      {/* Gấu bông */}
      <group position={[-4.6, 0.68, -5.2]}>
        <Sph p={[0, 0.2, 0]} rad={0.2} c="#c89f7a" />
        <Sph p={[0, 0.5, 0]} rad={0.16} c="#c89f7a" />
        <Sph p={[-0.12, 0.64, 0]} rad={0.06} c="#c89f7a" />
        <Sph p={[0.12, 0.64, 0]} rad={0.06} c="#c89f7a" />
        <Heart p={[0, 0.22, 0.18]} size={0.14} c="#ff6b9a" />
      </group>
      {/* Tab đầu giường + đèn ngủ */}
      {[-8.55, -3.45].map((x) => (
        <group key={x} position={[x, 0, -7.55]}>
          <BX x={[-0.35, 0.35]} y={[0, 0.55]} z={[-0.35, 0.3]} c="#ffffff" />
          <Sph p={[0, 0.4, 0.31]} rad={0.025} c="#c9a66b" metal={0.6} />
          <Cyl p={[0, 0.65, 0]} rad={0.08} top={0.6} h={0.2} c="#c9a66b" metal={0.5} />
          <Cyl p={[0, 0.88, 0]} rad={0.2} top={0.65} h={0.25} c="#fff2e0" glow={WARM} glowI={1.2} />
        </group>
      ))}
      {/* Dây đèn đom đóm trên đầu giường */}
      {Array.from({ length: 17 }, (_, i) => {
        const x = -9 + i * 0.375;
        const sag = Math.sin((i / 16) * Math.PI) * 0.35;
        return <Sph key={i} p={[x, 2.55 - sag, -7.86]} rad={0.045} c="#fff6c8" glow={i % 3 === 0 ? "#ffb3d1" : "#fff2a8"} glowI={2.5} shadow={false} />;
      })}
      <Heart p={[-6, 2.0, -7.86]} size={0.6} c="#ffffff" glow="#ffc2d6" />
      {/* Tủ quần áo */}
      <BX x={[-11.9, -10.9]} y={[0, 2.3]} z={[-7.5, -4]} c="#fbf7f2" />
      <BX x={[-10.9, -10.89]} y={[0.05, 2.25]} z={[-5.76, -5.74]} c="#d9d2c8" />
      {[-5.95, -5.55].map((z) => (
        <BX key={z} x={[-10.89, -10.85]} y={[1.0, 1.4]} z={[z - 0.02, z + 0.02]} c="#c9a66b" metal={0.6} />
      ))}
      {/* Bàn trang điểm của Em */}
      <BX x={[0.2, 2.6]} y={[0.7, 0.76]} z={[-7.9, -7.3]} c="#ffffff" />
      <BX x={[0.25, 0.75]} y={[0, 0.7]} z={[-7.85, -7.35]} c="#ffd1dc" />
      <BX x={[2.05, 2.55]} y={[0, 0.7]} z={[-7.85, -7.35]} c="#ffd1dc" />
      <Cyl p={[1.4, 1.55, -7.9]} rad={0.6} h={0.03} r={[Math.PI / 2, 0, 0]} c="#c9a66b" metal={0.6} />
      <Cyl p={[1.4, 1.55, -7.88]} rad={0.54} h={0.02} r={[Math.PI / 2, 0, 0]} c="#e8f4ff" metal={0.9} rough={0.05} glow="#ffffff" glowI={0.25} />
      {[0.7, 0.9, 1.9, 2.1].map((x, i) => (
        <Cyl key={x} p={[x, 0.84, -7.55]} rad={0.045} h={0.16} c={["#ffb3c9", "#cdb4db", "#ffd166", "#ff8fb1"][i]} />
      ))}
      <Cyl p={[1.4, 0.24, -6.85]} rad={0.25} h={0.48} c="#ffb3c9" />
      {/* Ghế đôi nhỏ cạnh cửa sổ */}
      <BX x={[-11.6, -10.5]} y={[0.1, 0.42]} z={[-2.9, -1.4]} c="#f4b6c8" />
      <BX x={[-11.7, -11.4]} y={[0.1, 0.95]} z={[-2.9, -1.4]} c="#ec9fb6" />
      {/* Dép đôi */}
      <Sph p={[-6.6, 0.04, -3.0]} rad={0.12} sc={[0.7, 0.3, 1.3]} c="#ffb3c9" />
      <Sph p={[-6.35, 0.04, -3.0]} rad={0.12} sc={[0.7, 0.3, 1.3]} c="#ffb3c9" />
      <Sph p={[-5.6, 0.04, -3.0]} rad={0.13} sc={[0.75, 0.3, 1.4]} c="#7fb3ea" />
      <Sph p={[-5.3, 0.04, -3.0]} rad={0.13} sc={[0.75, 0.3, 1.4]} c="#7fb3ea" />
      <Plant p={[2.4, 0, -1.6]} s={0.9} flower="#ff8fb1" />
    </group>
  );
}

function Hall1() {
  return (
    <group>
      <BX x={[-10.5, 9]} y={[0.005, 0.015]} z={[0, 1]} c="#e7c7b0" shadow={false} />
      {/* Ghế dài chỗ đầu cầu thang */}
      <BX x={[4, 6.2]} y={[0.4, 0.48]} z={[-7.9, -7.4]} c="#c49a6c" />
      <BX x={[4.05, 6.15]} y={[0.48, 0.56]} z={[-7.85, -7.45]} c="#ffd1dc" />
      {[4.1, 6.1].map((x) => (
        <BX key={x} x={[x - 0.05, x + 0.05]} y={[0, 0.4]} z={[-7.85, -7.45]} c="#9b7653" />
      ))}
      <Plant p={[3.6, 0, -2]} s={0.9} />
      <Plant p={[11.4, 0, 1.4]} s={0.9} flower="#ffd166" />
      {/* Hành lang ảnh kỷ niệm */}
      {[-10, -3.5, -1.5, 1.5, 3.4, 8.5, 10.5].map((x, i) => (
        <group key={x} position={[x, 1.7 + (i % 2) * 0.2, 1.87]} rotation={[0, Math.PI, 0]}>
          <B p={[0, 0, 0]} s={[0.9, 0.7, 0.04]} c={i % 2 ? "#c9a66b" : "#ffffff"} />
          <B p={[0, 0, 0.025]} s={[0.76, 0.56, 0.01]} c={["#ffd6e0", "#d6ecff", "#fff1c1", "#e2f7d4", "#efe0ff"][i % 5]} />
          <Heart p={[0, 0, 0.04]} size={0.2} c={["#ff6b9a", "#4a90e2", "#ffb703", "#52b788", "#9d4edd"][i % 5]} />
        </group>
      ))}
    </group>
  );
}

function HerOffice() {
  const screen = useTexture("her-laptop", () => screenTexture(["♡", "Em làm việc nè"], "#ffafcc", "#ffc8dd"));
  return (
    <group>
      {/* Thảm tròn hồng */}
      <Cyl p={[-6, 0.01, 4.8]} rad={2} h={0.02} c="#ffb3c9" shadow={false} />
      <Cyl p={[-6, 0.02, 4.8]} rad={1.7} h={0.01} c="#ffd1dc" shadow={false} />
      {/* Bàn làm việc trắng-hồng */}
      <BX x={[-8.5, -5.5]} y={[0.72, 0.78]} z={[7, 7.9]} c="#ffffff" />
      <BX x={[-8.45, -7.6]} y={[0, 0.72]} z={[7.05, 7.85]} c="#ffb3c9" />
      {[0, 1].map((i) => (
        <BX key={i} x={[-8.4, -7.65]} y={[0.12 + i * 0.3, 0.38 + i * 0.3]} z={[7.04, 7.05]} c="#ff9ebb" />
      ))}
      <BX x={[-5.6, -5.52]} y={[0, 0.72]} z={[7.05, 7.85]} c="#ffb3c9" />
      {/* Laptop hồng */}
      <BX x={[-7.1, -6.5]} y={[0.78, 0.8]} z={[7.15, 7.55]} c="#f7c6d6" metal={0.3} />
      <group position={[-6.8, 0.8, 7.57]} rotation={[0.25, Math.PI, 0]}>
        <B p={[0, 0.2, 0]} s={[0.6, 0.4, 0.02]} c="#f7c6d6" metal={0.3} />
        <mesh position={[0, 0.2, 0.011]}>
          <planeGeometry args={[0.54, 0.34]} />
          <meshBasicMaterial map={screen} toneMapped={false} />
        </mesh>
      </group>
      {/* Đèn bàn + bình hoa + cốc */}
      <Cyl p={[-8.1, 0.85, 7.5]} rad={0.1} h={0.06} c="#ffffff" />
      <Cyl p={[-8.1, 1.05, 7.5]} rad={0.02} h={0.4} c="#ffffff" />
      <Sph p={[-8.1, 1.3, 7.45]} rad={0.14} sc={[1, 0.7, 1]} c="#ffe0ec" glow="#ffd1e0" glowI={0.8} />
      <Cyl p={[-5.9, 0.88, 7.5]} rad={0.07} top={0.7} h={0.2} c="#ffffff" />
      {[0, 1, 2].map((i) => (
        <Sph key={i} p={[-5.9 + Math.cos(i * 2.1) * 0.07, 1.06, 7.5 + Math.sin(i * 2.1) * 0.07]} rad={0.06} c="#ff6b9a" />
      ))}
      <Cyl p={[-6.2, 0.84, 7.2]} rad={0.05} h={0.1} c="#ffffff" />
      {/* Ghế xoay hồng */}
      <group position={[-6.8, 0, 6.35]}>
        <Cyl p={[0, 0.03, 0]} rad={0.28} h={0.04} c="#ffffff" />
        <Cyl p={[0, 0.25, 0]} rad={0.03} h={0.4} c="#dcdcdc" metal={0.5} />
        <Cyl p={[0, 0.48, 0]} rad={0.3} h={0.1} c="#ff9ebb" />
        <BX x={[-0.28, 0.28]} y={[0.5, 1.05]} z={[-0.32, -0.22]} c="#ff9ebb" />
        <Heart p={[0, 0.82, -0.2]} size={0.2} c="#ffffff" />
      </group>
      {/* Kệ sách hồng tường tây */}
      <BX x={[-11.9, -11.3]} y={[0, 2]} z={[3, 7]} c="#ffc2d4" />
      {[0.5, 1.0, 1.5].map((y, row) => (
        <group key={y}>
          <BX x={[-11.85, -11.3]} y={[y - 0.02, y]} z={[3.05, 6.95]} c="#ffadc5" />
          {Array.from({ length: 10 }, (_, k) => (
            <BX
              key={k}
              x={[-11.8, -11.4]}
              y={[y, y + 0.26 + ((k + row) % 3) * 0.04]}
              z={[3.2 + k * 0.36, 3.2 + k * 0.36 + 0.26]}
              c={["#ffffff", "#ff8fb1", "#cdb4db", "#ffd6e0", "#bde0fe"][(k + row) % 5]}
            />
          ))}
        </group>
      ))}
      {/* Thỏ bông */}
      <group position={[-10.5, 0, 7.3]}>
        <Sph p={[0, 0.22, 0]} rad={0.22} c="#ffffff" />
        <Sph p={[0, 0.52, 0]} rad={0.17} c="#ffffff" />
        <Sph p={[-0.07, 0.8, 0]} rad={0.05} sc={[1, 3, 0.8]} c="#ffffff" />
        <Sph p={[0.07, 0.8, 0]} rad={0.05} sc={[1, 3, 0.8]} c="#ffffff" />
        <Sph p={[-0.07, 0.8, 0.02]} rad={0.025} sc={[1, 3, 0.8]} c="#ffb3c9" />
        <Sph p={[0.07, 0.8, 0.02]} rad={0.025} sc={[1, 3, 0.8]} c="#ffb3c9" />
        <Sph p={[0, 0.5, 0.16]} rad={0.025} c="#ff8fb1" />
      </group>
      {/* Gối lười + trang trí tim trên tường */}
      <Sph p={[-2, 0.3, 6.6]} rad={0.55} sc={[1, 0.6, 1]} c="#ff9ebb" />
      <Heart p={[-0.13, 1.9, 5]} r={[0, -Math.PI / 2, 0]} size={1} c="#ff6b9a" />
      <Heart p={[-0.13, 2.4, 3.8]} r={[0, -Math.PI / 2, 0]} size={0.45} c="#ffffff" />
      <Heart p={[-0.13, 1.4, 6.3]} r={[0, -Math.PI / 2, 0]} size={0.4} c="#ffb3c9" />
      <Plant p={[-1, 0, 2.6]} s={0.8} flower="#ff8fb1" />
    </group>
  );
}

function HisOffice() {
  const screen = useTexture("his-monitor", () => screenTexture(["</>", "Anh code nè"], "#1d3557", "#457b9d"));
  return (
    <group>
      <BX x={[3, 9]} y={[0.005, 0.015]} z={[3.4, 6.6]} c="#9aa3ad" shadow={false} />
      {/* Bàn làm việc gỗ tối */}
      <BX x={[4.5, 7.5]} y={[0.72, 0.78]} z={[7, 7.9]} c="#8b6f4e" rough={0.5} />
      {[4.55, 7.45].map((x) => (
        <BX key={x} x={[x - 0.05, x + 0.05]} y={[0, 0.72]} z={[7.05, 7.85]} c="#2b2b2b" />
      ))}
      {/* 2 màn hình */}
      {[5.4, 6.6].map((x, i) => (
        <group key={x} position={[x, 0.78, 7.6]} rotation={[0, Math.PI + (i ? 0.15 : -0.15), 0]}>
          <Cyl p={[0, 0.15, 0]} rad={0.03} h={0.3} c="#222" />
          <B p={[0, 0.5, 0]} s={[1.0, 0.6, 0.04]} c="#111" />
          <mesh position={[0, 0.5, 0.021]}>
            <planeGeometry args={[0.94, 0.54]} />
            <meshBasicMaterial map={screen} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <BX x={[5.6, 6.4]} y={[0.78, 0.8]} z={[7.1, 7.35]} c="#333" />
      <Sph p={[6.7, 0.8, 7.25]} rad={0.05} sc={[0.8, 0.5, 1.2]} c="#333" />
      <Cyl p={[4.9, 0.84, 7.3]} rad={0.05} h={0.1} c="#4a90e2" />
      {/* Ghế gaming đen-xanh */}
      <group position={[6, 0, 6.35]}>
        <Cyl p={[0, 0.03, 0]} rad={0.3} h={0.04} c="#222" />
        <Cyl p={[0, 0.25, 0]} rad={0.03} h={0.4} c="#555" metal={0.5} />
        <BX x={[-0.3, 0.3]} y={[0.44, 0.54]} z={[-0.3, 0.3]} c="#1d1d24" />
        <BX x={[-0.3, 0.3]} y={[0.54, 1.3]} z={[-0.36, -0.24]} c="#1d1d24" />
        <BX x={[-0.12, 0.12]} y={[0.6, 1.25]} z={[-0.37, -0.35]} c="#4a90e2" />
      </group>
      {/* Kệ sách xám tường đông */}
      <BX x={[11.3, 11.9]} y={[0, 2]} z={[3, 7]} c="#8d99a6" />
      {[0.5, 1.0, 1.5].map((y, row) => (
        <group key={y}>
          <BX x={[11.3, 11.85]} y={[y - 0.02, y]} z={[3.05, 6.95]} c="#6c7884" />
          {Array.from({ length: 10 }, (_, k) => (
            <BX
              key={k}
              x={[11.4, 11.8]}
              y={[y, y + 0.26 + ((k + row) % 3) * 0.04]}
              z={[3.2 + k * 0.36, 3.2 + k * 0.36 + 0.26]}
              c={["#1d3557", "#457b9d", "#e9ecef", "#343a40", "#a8dadc"][(k + row) % 5]}
            />
          ))}
        </group>
      ))}
      <Cyl p={[11.6, 2.15, 5]} rad={0.12} top={1.5} h={0.3} c="#e8c45a" metal={0.7} rough={0.3} />
      {/* Bảng trắng trên tường giáp phòng Em */}
      <group position={[0.14, 1.6, 5]} rotation={[0, Math.PI / 2, 0]}>
        <B p={[0, 0, 0]} s={[2.4, 1.3, 0.04]} c="#9aa3ad" />
        <B p={[0, 0, 0.025]} s={[2.25, 1.15, 0.01]} c="#ffffff" />
        <B p={[-0.4, 0.2, 0.035]} s={[1, 0.04, 0.005]} c="#4a90e2" />
        <B p={[-0.2, 0, 0.035]} s={[1.4, 0.04, 0.005]} c="#333" />
        <Heart p={[0.75, -0.2, 0.04]} size={0.25} c="#ff6b9a" />
      </group>
      {/* Đàn guitar dựng tường */}
      <group position={[1, 0, 7.6]} rotation={[0.15, 0, 0]}>
        <Sph p={[0, 0.35, 0]} rad={0.28} sc={[1, 1.2, 0.35]} c="#c47c3c" />
        <Cyl p={[0, 0.38, 0.1]} rad={0.07} h={0.02} r={[Math.PI / 2, 0, 0]} c="#2b1a10" />
        <BX x={[-0.04, 0.04]} y={[0.6, 1.4]} z={[-0.02, 0.03]} c="#5a3a22" />
      </group>
      <Plant p={[11.3, 0, 2.6]} s={0.9} />
    </group>
  );
}
