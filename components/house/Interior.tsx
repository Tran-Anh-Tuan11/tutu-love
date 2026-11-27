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
const BOOKS_PASTEL = ["#ff8fb1", "#8ecae6", "#ffd166", "#b5e48c", "#cdb4db", "#f4a261"];

type V3 = [number, number, number];

// ---------- Sàn, tường, cửa sổ ----------

function RoomFloor({ room }: { room: Room }) {
  const w = room.x1 - room.x0;
  const d = room.z1 - room.z0;
  const tex = useTexture(`floor-${room.id}`, () =>
    room.tile ? checkerTexture(room.tile[0], room.tile[1], [w / 1.2, d / 1.2]) : plankTexture(room.floorColor, [w / 3, d / 3])
  );
  const base = room.floor * FLOOR_H;
  // Sàn tầng 2 chừa lỗ cầu thang.
  const rects: [number, number, number, number][] =
    room.id === "sanh-2"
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
  const railZ0 = -8.5;
  const railZ1 = STAIRS.zTop;
  const y0 = stairY(railZ0) + 0.9;
  const y1 = stairY(railZ1) + 0.9;
  const len = Math.hypot(railZ1 - railZ0, y1 - y0);
  const ang = Math.atan2(y1 - y0, railZ1 - railZ0);
  return (
    <group>
      {/* Mảng sàn dưới gầm cầu thang — vẫn thấy khi nhìn xuống từ tầng 2 lúc tầng 1 đã ẩn */}
      <BX x={[STAIRS.x0 - 0.2, STAIRS.x1]} y={[-0.02, 0.004]} z={[-10, -3]} c="#c9a27a" shadow={false} />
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
      {Array.from({ length: 9 }, (_, i) => {
        const z = railZ0 + ((railZ1 - railZ0) * i) / 8;
        const top = stairY(z) + 0.9;
        return <Cyl key={i} p={[STAIRS.x0 - 0.06, top / 2, z]} rad={0.03} h={top} c="#ffffff" />;
      })}
      <B p={[STAIRS.x0 - 0.06, (y0 + y1) / 2, (railZ0 + railZ1) / 2]} s={[0.08, 0.08, len]} r={[-ang, 0, 0]} c={WOOD} />
      {/* Lan can tầng 2 bao lỗ cầu thang */}
      {Array.from({ length: 12 }, (_, i) => {
        const z = -10 + ((STAIRS.zTop + 10) * i) / 11;
        return <Cyl key={`u${i}`} p={[STAIRS.x0 - 0.06, FLOOR_H + 0.45, z]} rad={0.03} h={0.9} c="#ffffff" />;
      })}
      <BX x={[STAIRS.x0 - 0.11, STAIRS.x0 - 0.01]} y={[FLOOR_H + 0.86, FLOOR_H + 0.95]} z={[-10, STAIRS.zTop]} c={WOOD} />
    </group>
  );
}

// ---------- Đồ dùng chung ----------

function Plant({ p, s = 1, flower }: { p: V3; s?: number; flower?: string }) {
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

function Rug({ x, z, c, c2 }: { x: [number, number]; z: [number, number]; c: string; c2: string }) {
  return (
    <>
      <BX x={x} y={[0.005, 0.015]} z={z} c={c} shadow={false} />
      <BX x={[x[0] + 0.3, x[1] - 0.3]} y={[0.015, 0.02]} z={[z[0] + 0.3, z[1] - 0.3]} c={c2} shadow={false} />
    </>
  );
}

// Kệ sách dọc tường. axis "z": kệ chạy theo trục z (sát tường đông/tây), "x": theo trục x.
function Shelf({ x, z, h = 2.1, c, books, axis }: { x: [number, number]; z: [number, number]; h?: number; c: string; books: string[]; axis: "x" | "z" }) {
  const len = axis === "z" ? z[1] - z[0] : x[1] - x[0];
  const n = Math.floor(len / 0.36);
  return (
    <group>
      <BX x={x} y={[0, h]} z={z} c={c} />
      {[0.5, 1.0, 1.5].map((y, row) => (
        <group key={y}>
          {Array.from({ length: n }, (_, k) => {
            const a = k * 0.36 + 0.06;
            const bh = 0.26 + ((k + row) % 3) * 0.04;
            const col = books[(k + row) % books.length];
            return axis === "z" ? (
              <BX key={k} x={[x[0] + 0.05, x[1] - 0.05]} y={[y, y + bh]} z={[z[0] + a, z[0] + a + 0.26]} c={col} />
            ) : (
              <BX key={k} x={[x[0] + a, x[0] + a + 0.26]} y={[y, y + bh]} z={[z[0] + 0.05, z[1] - 0.05]} c={col} />
            );
          })}
        </group>
      ))}
    </group>
  );
}

function Lamp({ p }: { p: V3 }) {
  return (
    <group position={p}>
      <Cyl p={[0, 0.1, 0]} rad={0.08} top={0.6} h={0.2} c="#c9a66b" metal={0.5} />
      <Cyl p={[0, 0.33, 0]} rad={0.2} top={0.65} h={0.25} c="#fff2e0" glow={WARM} glowI={1.2} />
    </group>
  );
}

function Nightstand({ p }: { p: V3 }) {
  return (
    <group position={p}>
      <BX x={[-0.32, 0.32]} y={[0, 0.55]} z={[-0.3, 0.3]} c="#ffffff" />
      <Lamp p={[0, 0.55, 0]} />
    </group>
  );
}

// Giường đôi. head: phía đầu giường ("n" bắc, "s" nam, "w" tây).
// single = giường đơn (1 gối ở giữa).
function Bed({ x, z, head, frame, duvet, headboard, single }: { x: [number, number]; z: [number, number]; head: "n" | "s" | "w"; frame: string; duvet: string; headboard: string; single?: boolean }) {
  const isW = head === "w";
  const along: [number, number] = isW ? x : z;
  const across: [number, number] = isW ? z : x;
  const headAt = head === "n" || isW ? along[0] : along[1];
  const dir = head === "s" ? -1 : 1; // hướng từ đầu giường ra cuối giường
  const box = (a: [number, number], c: [number, number], y: [number, number], col: string, key?: string) =>
    isW ? <BX key={key} x={a} y={y} z={c} c={col} /> : <BX key={key} x={c} y={y} z={a} c={col} />;
  const len = along[1] - along[0];
  const pillowAt = headAt + dir * 0.45;
  const duvetFrom = headAt + dir * len * 0.38;
  const duvetTo = headAt + dir * (len - 0.05);
  const sorted = (a: number, b: number): [number, number] => (a < b ? [a, b] : [b, a]);
  return (
    <group>
      {box(along, across, [0.05, 0.35], frame)}
      {box([along[0] + 0.1, along[1] - 0.1], [across[0] + 0.1, across[1] - 0.1], [0.35, 0.6], "#fffafc")}
      {box(sorted(duvetFrom, duvetTo), [across[0] + 0.05, across[1] - 0.05], [0.6, 0.68], duvet)}
      {box(sorted(duvetFrom - dir * 0.2, duvetFrom), [across[0] + 0.04, across[1] - 0.04], [0.6, 0.69], "#ffffff")}
      {box(sorted(headAt - dir * 0.02, headAt + dir * 0.22), [across[0] - 0.1, across[1] + 0.1], [0, 1.5], headboard)}
      {(single ? [0.5] : [0.28, 0.72]).map((k) => {
        const c = across[0] + (across[1] - across[0]) * k;
        return isW ? (
          <Sph key={k} p={[pillowAt, 0.72, c]} rad={0.42} sc={[0.8, 0.4, 1.6]} c="#ffffff" />
        ) : (
          <Sph key={k} p={[c, 0.72, pillowAt]} rad={0.42} sc={[1.6, 0.4, 0.8]} c="#ffffff" />
        );
      })}
    </group>
  );
}

function DeskChair({ p, seat, back, face = 1 }: { p: V3; seat: string; back: string; face?: 1 | -1 }) {
  // face = 1: người ngồi quay mặt về nam (+z), lưng ghế ở phía bắc.
  return (
    <group position={p} rotation={[0, face === 1 ? 0 : Math.PI, 0]}>
      <Cyl p={[0, 0.03, 0]} rad={0.28} h={0.04} c="#dcdcdc" />
      <Cyl p={[0, 0.25, 0]} rad={0.03} h={0.4} c="#bbbbbb" metal={0.5} />
      <Cyl p={[0, 0.45, 0]} rad={0.3} h={0.08} c={seat} />
      <BX x={[-0.28, 0.28]} y={[0.5, 1.1]} z={[-0.38, -0.28]} c={back} />
    </group>
  );
}

// ---------- Tầng 1 ----------

export function Floor0() {
  return (
    <group>
      <Shell floor={0} />
      <Kitchen />
      <GuestRoom />
      <Hall0 />
      <LivingRoom />
      <Karaoke />
    </group>
  );
}

function Kitchen() {
  return (
    <group>
      {/* Tủ bếp dưới dọc tường tây + mặt đá */}
      <BX x={[-15.9, -15.2]} y={[0, 0.85]} z={[-9.9, -2.1]} c={MINT} />
      <BX x={[-15.95, -15.12]} y={[0.85, 0.92]} z={[-9.95, -2.05]} c={MARBLE} rough={0.3} />
      {Array.from({ length: 9 }, (_, i) => (
        <Sph key={i} p={[-15.17, 0.7, -9.5 + i * 0.85]} rad={0.03} c="#c9a66b" metal={0.6} />
      ))}
      {/* Tủ bếp dọc tường bắc */}
      <BX x={[-15.2, -8.1]} y={[0, 0.85]} z={[-9.9, -9.2]} c={MINT} />
      <BX x={[-15.2, -8.05]} y={[0.85, 0.92]} z={[-9.95, -9.12]} c={MARBLE} rough={0.3} />
      {Array.from({ length: 8 }, (_, i) => (
        <Sph key={i} p={[-14.7 + i * 0.85, 0.7, -9.17]} rad={0.03} c="#c9a66b" metal={0.6} />
      ))}
      {/* Bếp nấu + nồi + máy hút mùi */}
      <BX x={[-12.3, -10.7]} y={[0.92, 0.95]} z={[-9.85, -9.25]} c="#1d1d22" rough={0.2} />
      {[
        [-11.9, -9.7],
        [-11.1, -9.7],
        [-11.9, -9.4],
        [-11.1, -9.4],
      ].map(([x, z], i) => (
        <Cyl key={i} p={[x, 0.96, z]} rad={0.12} h={0.01} c="#444" shadow={false} />
      ))}
      <Cyl p={[-11.1, 1.02, -9.4]} rad={0.16} h={0.14} c="#e76f51" metal={0.3} rough={0.4} />
      <BX x={[-12.4, -10.6]} y={[2.0, 2.2]} z={[-9.9, -9.3]} c="#dfe3e8" metal={0.5} rough={0.3} />
      <BX x={[-11.8, -11.2]} y={[2.2, 3]} z={[-9.9, -9.6]} c="#dfe3e8" metal={0.5} rough={0.3} />
      {/* Tủ trên */}
      <BX x={[-15.2, -12.5]} y={[1.75, 2.5]} z={[-9.9, -9.55]} c={MINT} />
      <BX x={[-10.4, -8.1]} y={[1.75, 2.5]} z={[-9.9, -9.55]} c={MINT} />
      <BX x={[-15.9, -15.55]} y={[1.75, 2.5]} z={[-9.1, -6.6]} c={MINT} />
      <BX x={[-15.9, -15.55]} y={[1.75, 2.5]} z={[-4.4, -2.1]} c={MINT} />
      {/* Kệ đĩa + bồn rửa */}
      <BX x={[-15.9, -15.6]} y={[1.9, 1.94]} z={[-6.4, -4.6]} c={WOOD} />
      {[-6.1, -5.7, -5.3, -4.9].map((z, i) => (
        <Cyl key={z} p={[-15.75, 2.08, z]} rad={0.14} h={0.02} r={[0, 0, Math.PI / 2]} c={["#ffb3c9", "#ffffff", "#bde0fe", "#ffffff"][i]} />
      ))}
      <BX x={[-15.8, -15.3]} y={[0.88, 0.93]} z={[-6, -5]} c="#b8c0c8" metal={0.6} rough={0.3} />
      <Cyl p={[-15.8, 1.1, -5.5]} rad={0.03} h={0.36} c="#d0d4d8" metal={0.8} rough={0.2} />
      <BX x={[-15.8, -15.55]} y={[1.26, 1.3]} z={[-5.52, -5.48]} c="#d0d4d8" metal={0.8} />
      {/* Tủ lạnh */}
      <BX x={[-15.9, -15.1]} y={[0, 2.1]} z={[-2, -1.05]} c="#eef1f4" metal={0.3} rough={0.35} />
      <BX x={[-15.12, -15.08]} y={[1.0, 1.6]} z={[-1.25, -1.2]} c="#9aa0a6" metal={0.7} />
      <Heart p={[-15.06, 1.7, -1.6]} r={[0, Math.PI / 2, 0]} size={0.15} c="#ff6b9a" />
      {/* Đảo bếp + ghế cao + đèn thả */}
      <BX x={[-13, -9.4]} y={[0, 0.9]} z={[-6.4, -5]} c="#fbf7f1" />
      <BX x={[-13.1, -9.3]} y={[0.9, 0.97]} z={[-6.5, -4.75]} c={MARBLE} rough={0.25} />
      {[-12.4, -11.2, -10].map((x) => (
        <group key={x} position={[x, 0, -4.35]}>
          <Cyl p={[0, 0.35, 0]} rad={0.035} h={0.7} c="#c9a66b" metal={0.5} />
          <Cyl p={[0, 0.73, 0]} rad={0.22} h={0.07} c="#ffb3c9" />
          <Cyl p={[0, 0.02, 0]} rad={0.18} h={0.03} c="#c9a66b" metal={0.5} />
        </group>
      ))}
      <Cyl p={[-11.2, 1.03, -5.7]} rad={0.25} top={1.4} h={0.12} c="#ffffff" />
      <Sph p={[-11.3, 1.12, -5.7]} rad={0.08} c="#e63946" />
      <Sph p={[-11.12, 1.12, -5.62]} rad={0.08} c="#ffb703" />
      <Sph p={[-11.15, 1.13, -5.8]} rad={0.07} c="#8ac926" />
      {[-12.2, -10.2].map((x) => (
        <group key={x} position={[x, 0, -5.7]}>
          <Cyl p={[0, 2.65, 0]} rad={0.01} h={0.7} c="#333" shadow={false} />
          <Cyl p={[0, 2.2, 0]} rad={0.28} top={0.35} h={0.25} c="#c9a66b" metal={0.5} rough={0.3} shadow={false} />
          <Sph p={[0, 2.06, 0]} rad={0.08} c={WARM} glow={WARM} glowI={2} shadow={false} />
        </group>
      ))}
      {/* Bàn ăn 6 ghế + thảm + đèn chùm */}
      <Rug x={[-14.2, -8.8]} z={[-3, 1.1]} c="#f5e1e6" c2="#fbeef1" />
      <BX x={[-13.2, -9.8]} y={[0.72, 0.8]} z={[-1.7, -0.3]} c="#c49a6c" rough={0.5} />
      {[
        [-13.05, -1.55],
        [-9.95, -1.55],
        [-13.05, -0.45],
        [-9.95, -0.45],
      ].map(([x, z]) => (
        <BX key={`${x}${z}`} x={[x - 0.05, x + 0.05]} y={[0, 0.72]} z={[z - 0.05, z + 0.05]} c="#9b7653" />
      ))}
      {[-12.4, -11.5, -10.6].flatMap((x) => [
        <DiningChair key={`a${x}`} x={x} z={-2.15} face={1} />,
        <DiningChair key={`b${x}`} x={x} z={0.15} face={-1} />,
      ])}
      <Cyl p={[-11.5, 0.92, -1]} rad={0.08} top={0.7} h={0.24} c="#ffffff" />
      {[0, 1, 2, 3, 4].map((i) => (
        <Sph key={i} p={[-11.5 + Math.cos(i * 1.25) * 0.1, 1.1, -1 + Math.sin(i * 1.25) * 0.1]} rad={0.06} c={i % 2 ? "#ff8fb1" : "#ffffff"} />
      ))}
      <Cyl p={[-11.5, 2.75, -1]} rad={0.01} h={0.5} c="#333" shadow={false} />
      <mesh position={[-11.5, 2.45, -1]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.5, 0.03, 8, 32]} />
        <meshStandardMaterial color="#c9a66b" metalness={0.6} roughness={0.3} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Sph key={i} p={[-11.5 + Math.cos(i * 1.05) * 0.5, 2.38, -1 + Math.sin(i * 1.05) * 0.5]} rad={0.07} c={WARM} glow={WARM} glowI={2} shadow={false} />
      ))}
      <Plant p={[-5.6, 0, -9.4]} s={0.9} />
      <Plant p={[-5.6, 0, 1.4]} s={0.9} flower="#ffd166" />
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

function GuestRoom() {
  return (
    <group>
      <Rug x={[-13, -9]} z={[3.8, 8.2]} c="#cfe3cf" c2="#e3f0e1" />
      <Bed x={[-15.9, -12.3]} z={[4.6, 7.4]} head="w" frame="#ffffff" duvet="#b8d8be" headboard="#9fc5a8" />
      <Nightstand p={[-15.55, 0, 4.1]} />
      <Nightstand p={[-15.55, 0, 7.9]} />
      <BX x={[-11, -8]} y={[0, 2.2]} z={[2.1, 2.8]} c="#e9dcc8" />
      <BX x={[-9.52, -9.48]} y={[0.1, 2.1]} z={[2.79, 2.81]} c="#c9b8a0" />
      {[-9.7, -9.3].map((x) => (
        <BX key={x} x={[x - 0.02, x + 0.02]} y={[1.0, 1.4]} z={[2.8, 2.85]} c="#c9a66b" metal={0.6} />
      ))}
      {/* Bàn viết nhỏ + ghế */}
      <BX x={[-7.6, -6]} y={[0.72, 0.78]} z={[9.3, 9.9]} c="#e9dcc8" />
      {[-7.5, -6.1].map((x) => (
        <BX key={x} x={[x - 0.04, x + 0.04]} y={[0, 0.72]} z={[9.35, 9.85]} c="#c9b8a0" />
      ))}
      <Cyl p={[-6.4, 0.88, 9.6]} rad={0.08} top={0.7} h={0.2} c="#ffffff" />
      <Sph p={[-6.4, 1.03, 9.6]} rad={0.08} c="#b5e48c" />
      <DeskChair p={[-6.8, 0, 8.9]} seat="#cfe3cf" back="#e9dcc8" />
      <Plant p={[-5.6, 0, 3.2]} s={0.8} />
      <Plant p={[-15.4, 0, 9.4]} s={0.8} flower="#ffd166" />
    </group>
  );
}

function Hall0() {
  return (
    <group>
      <Rug x={[-4, 13]} z={[-7.1, -5.9]} c="#e7c7b0" c2="#f4dccb" />
      {/* Bàn console + bình hoa + khung ảnh */}
      <BX x={[2, 4]} y={[0.78, 0.84]} z={[-9.9, -9.45]} c="#c49a6c" />
      {[2.1, 3.9].map((x) => (
        <BX key={x} x={[x - 0.04, x + 0.04]} y={[0, 0.78]} z={[-9.85, -9.5]} c="#9b7653" />
      ))}
      <Cyl p={[2.5, 1.0, -9.68]} rad={0.1} top={0.6} h={0.32} c="#a9cdf5" />
      {[0, 1, 2, 3].map((i) => (
        <Sph key={i} p={[2.5 + Math.cos(i * 1.6) * 0.1, 1.25, -9.68 + Math.sin(i * 1.6) * 0.08]} rad={0.07} c={i % 2 ? "#ff8fb1" : "#fff"} />
      ))}
      {/* Đàn piano trắng */}
      <group>
        <BX x={[6, 8.6]} y={[0.6, 0.95]} z={[-8.6, -6.3]} c="#fbfbfb" rough={0.2} />
        <BX x={[6.1, 8.5]} y={[0.78, 0.82]} z={[-6.3, -6.0]} c="#ffffff" />
        {Array.from({ length: 10 }, (_, i) => (
          <BX key={i} x={[6.25 + i * 0.22, 6.35 + i * 0.22]} y={[0.82, 0.85]} z={[-6.3, -6.12]} c="#222" />
        ))}
        <B p={[7.3, 1.35, -7.5]} s={[2.5, 0.04, 2.2]} r={[0.5, 0, 0]} c="#fbfbfb" rough={0.2} />
        {[
          [6.2, -8.4],
          [8.4, -8.4],
          [7.3, -6.5],
        ].map(([x, z]) => (
          <Cyl key={`${x}|${z}`} p={[x, 0.3, z]} rad={0.06} h={0.6} c="#fbfbfb" />
        ))}
        <BX x={[6.7, 7.9]} y={[0.42, 0.5]} z={[-5.6, -5.2]} c="#ffd1dc" />
      </group>
      {/* Đèn chùm pha lê giữa sảnh */}
      <Cyl p={[5, 2.85, -6.5]} rad={0.01} h={0.3} c="#888" shadow={false} />
      <Cyl p={[5, 2.6, -6.5]} rad={0.6} top={0.5} h={0.12} c="#e8c45a" metal={0.6} rough={0.3} shadow={false} />
      {Array.from({ length: 8 }, (_, i) => (
        <Sph key={i} p={[5 + Math.cos(i * 0.785) * 0.55, 2.4, -6.5 + Math.sin(i * 0.785) * 0.55]} rad={0.07} c="#ffffff" glow="#fff3c4" glowI={1.5} shadow={false} />
      ))}
      <Plant p={[-4.4, 0, -9.4]} s={1.1} />
      <Plant p={[12.8, 0, -3.6]} s={0.9} flower="#c77dff" />
      {/* Giá treo áo: 1 áo hồng, 1 áo xanh */}
      <group position={[-4.4, 0, -3.6]}>
        <Cyl p={[0, 0.9, 0]} rad={0.03} h={1.8} c="#9b7653" />
        <Sph p={[0.15, 1.55, 0]} rad={0.14} sc={[0.8, 1.4, 0.5]} c="#f48fb1" />
        <Sph p={[-0.15, 1.5, 0]} rad={0.14} sc={[0.8, 1.4, 0.5]} c="#4a90e2" />
      </group>
    </group>
  );
}

function LivingRoom() {
  const tv = useTexture("tv", () => screenTexture(["TuTu & Love", "♡ phim tối nay xem gì nhỉ? ♡"], "#ff9a9e", "#a18cd1"));
  return (
    <group>
      <Rug x={[-3.8, 3]} z={[-0.2, 5.4]} c="#efe2cf" c2="#f7eee2" />
      {/* Kệ TV + TV lớn */}
      <BX x={[-3, 2]} y={[0, 0.5]} z={[-2.9, -2.4]} c="#7a5236" rough={0.5} />
      {[-2.2, -0.5, 1.2].map((x) => (
        <BX key={x} x={[x - 0.7, x + 0.7]} y={[0.08, 0.42]} z={[-2.4, -2.39]} c="#8d6444" />
      ))}
      <BX x={[-2.95, 1.95]} y={[0.8, 3.0]} z={[-2.88, -2.8]} c="#111" rough={0.3} />
      <mesh position={[-0.5, 1.9, -2.79]}>
        <planeGeometry args={[4.7, 2.08]} />
        <meshBasicMaterial map={tv} toneMapped={false} />
      </mesh>
      {[-3.6, 2.6].map((x) => (
        <group key={x} position={[x, 0, -2.6]}>
          <BX x={[-0.2, 0.2]} y={[0, 1.2]} z={[-0.2, 0.2]} c="#2b2b2b" />
          <Cyl p={[0, 0.85, 0.2]} rad={0.1} h={0.02} r={[Math.PI / 2, 0, 0]} c="#555" />
          <Cyl p={[0, 0.45, 0.2]} rad={0.14} h={0.02} r={[Math.PI / 2, 0, 0]} c="#555" />
        </group>
      ))}
      {/* Sofa lớn hướng về TV */}
      <BX x={[-3.2, 2.2]} y={[0.1, 0.42]} z={[3.4, 4.4]} c="#e8d9c5" />
      <BX x={[-2.95, 1.95]} y={[0.42, 0.56]} z={[3.4, 4.15]} c="#f3e8d8" />
      <BX x={[-3.2, 2.2]} y={[0.42, 1.1]} z={[4.15, 4.45]} c="#e8d9c5" />
      <BX x={[-3.2, -2.95]} y={[0.1, 0.75]} z={[3.4, 4.4]} c="#e0cfb8" />
      <BX x={[1.95, 2.2]} y={[0.1, 0.75]} z={[3.4, 4.4]} c="#e0cfb8" />
      <B p={[-2.6, 0.78, 4.05]} s={[0.5, 0.45, 0.14]} r={[0.2, 0.2, 0]} c="#ffb3c9" />
      <B p={[1.6, 0.78, 4.05]} s={[0.5, 0.45, 0.14]} r={[0.2, -0.2, 0]} c="#a9cdf5" />
      {/* Bàn trà */}
      <BX x={[-1.8, 0.8]} y={[0.36, 0.44]} z={[0.8, 2]} c="#ffffff" rough={0.3} />
      {[
        [-1.7, 0.9],
        [0.7, 0.9],
        [-1.7, 1.9],
        [0.7, 1.9],
      ].map(([x, z]) => (
        <Cyl key={`${x}${z}`} p={[x, 0.18, z]} rad={0.04} h={0.36} c="#c9a66b" metal={0.5} />
      ))}
      <Cyl p={[-1.2, 0.5, 1.4]} rad={0.06} h={0.12} c="#ff8fb1" />
      <Cyl p={[-0.95, 0.5, 1.45]} rad={0.06} h={0.12} c="#8ecae6" />
      <BX x={[-0.4, 0.2]} y={[0.44, 0.5]} z={[1.2, 1.6]} c="#ffd166" />
      <Cyl p={[0.4, 0.53, 1.1]} rad={0.05} h={0.06} c="#fff8e7" glow="#ffcf7a" glowI={1} />
      {/* Đôn hồng + kệ sách + đèn cây */}
      <Cyl p={[4.2, 0.22, 2]} rad={0.35} h={0.44} c="#ffb3c9" />
      <Shelf x={[-4.88, -4.5]} z={[1.5, 4.5]} c="#c49a6c" books={BOOKS_PASTEL} axis="z" />
      <group position={[-3.9, 0, 5.4]}>
        <Cyl p={[0, 0.8, 0]} rad={0.025} h={1.6} c="#c9a66b" metal={0.5} />
        <Cyl p={[0, 1.65, 0]} rad={0.28} top={0.6} h={0.35} c="#fff4dc" glow="#ffe2a8" glowI={0.6} />
        <Cyl p={[0, 0.02, 0]} rad={0.2} h={0.04} c="#c9a66b" metal={0.5} />
      </group>
      <Plant p={[6.3, 0, 9.3]} s={1.1} />
      <Plant p={[-4.3, 0, 9.3]} s={0.8} flower="#ff8fb1" />
      <Plant p={[6.3, 0, -2.4]} s={0.9} />
      {/* Thảm chùi chân ở cửa chính */}
      <BX x={[0.3, 1.7]} y={[0.005, 0.025]} z={[9.1, 9.8]} c="#d9a07a" shadow={false} />
      <Heart p={[1, 0.03, 9.45]} r={[-Math.PI / 2, 0, 0]} size={0.35} c="#ff8fb1" />
    </group>
  );
}

function Karaoke() {
  const screen = useTexture("karaoke", () => screenTexture(["🎤 Anh yêu em 🎤", "♪ hát cùng nhau nhé ♪"], "#7b2ff7", "#f107a3"));
  return (
    <group>
      {/* Sân khấu + màn hình lớn tường đông */}
      <BX x={[14.8, 15.9]} y={[0, 0.5]} z={[0.5, 7.5]} c="#1a1030" />
      <BX x={[14.78, 14.8]} y={[0.05, 0.1]} z={[0.5, 7.5]} c="#ff4fd8" glow="#ff4fd8" glowI={2} shadow={false} />
      <BX x={[15.82, 15.9]} y={[0.8, 2.8]} z={[1.5, 6.5]} c="#0c0c12" />
      <mesh position={[15.81, 1.8, 4]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[4.8, 1.85]} />
        <meshBasicMaterial map={screen} toneMapped={false} />
      </mesh>
      {[0, 8].map((z) => (
        <group key={z} position={[15.5, 0, z]}>
          <BX x={[-0.35, 0.35]} y={[0, 1.7]} z={[-0.3, 0.3]} c="#1b1b22" />
          <Cyl p={[-0.36, 1.25, 0]} rad={0.16} h={0.02} r={[0, 0, Math.PI / 2]} c="#3a3a48" />
          <Cyl p={[-0.36, 0.6, 0]} rad={0.24} h={0.02} r={[0, 0, Math.PI / 2]} c="#3a3a48" />
          <Cyl p={[-0.37, 0.6, 0]} rad={0.08} h={0.02} r={[0, 0, Math.PI / 2]} c="#ff4fd8" glow="#ff4fd8" glowI={1.5} />
        </group>
      ))}
      {/* Chân micro */}
      {[4.4, 2.9].map((z) => (
        <group key={z} position={[14.35, 0, z]}>
          <Cyl p={[0, 0.02, 0]} rad={0.2} h={0.04} c="#222" />
          <Cyl p={[0, 0.7, 0]} rad={0.02} h={1.4} c="#333" metal={0.5} />
        </group>
      ))}
      {/* Sofa nhung hồng hướng về màn hình */}
      <BX x={[8.05, 9]} y={[0.1, 0.42]} z={[1, 4.8]} c="#e05a9a" />
      <BX x={[8.3, 9]} y={[0.42, 0.55]} z={[1.2, 4.6]} c="#ef7bb2" />
      <BX x={[8.05, 8.35]} y={[0.42, 1.1]} z={[1, 4.8]} c="#d04b8b" />
      <BX x={[8.05, 9]} y={[0.1, 0.75]} z={[1, 1.2]} c="#d04b8b" />
      <BX x={[8.05, 9]} y={[0.1, 0.75]} z={[4.6, 4.8]} c="#d04b8b" />
      <Heart p={[8.5, 0.8, 4.3]} r={[0, Math.PI / 2, 0]} size={0.4} c="#ffffff" />
      {/* Bàn + đồ uống + micro dự phòng */}
      <BX x={[10, 11.2]} y={[0.4, 0.46]} z={[2, 4.5]} c="#2b2b33" rough={0.15} metal={0.3} />
      <BX x={[10.1, 11.1]} y={[0, 0.4]} z={[2.1, 4.4]} c="#3a2a55" />
      {[
        [10.3, 2.4, "#ff6b6b"],
        [10.9, 2.8, "#4cc9f0"],
        [10.5, 4.1, "#ffd166"],
      ].map(([x, z, c]) => (
        <Cyl key={c as string} p={[x as number, 0.55, z as number]} rad={0.05} h={0.18} c={c as string} glow={c as string} glowI={0.4} />
      ))}
      {/* Gối lười */}
      <Sph p={[11, 0.3, 8.6]} rad={0.5} sc={[1, 0.6, 1]} c="#4cc9f0" />
      <Sph p={[12.5, 0.3, 8.8]} rad={0.5} sc={[1, 0.6, 1]} c="#ffd166" />
      {/* Tim neon tường bắc + dải LED */}
      <Heart p={[13, 1.9, -2.86]} size={0.9} c="#ff4fd8" glow="#ff4fd8" />
      <BX x={[7.2, 14.8]} y={[0.02, 0.05]} z={[9.82, 9.86]} c="#4cc9f0" glow="#4cc9f0" glowI={2} shadow={false} />
      <BX x={[10.2, 14.8]} y={[0.02, 0.05]} z={[-2.86, -2.82]} c="#4cc9f0" glow="#4cc9f0" glowI={2} shadow={false} />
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
    if (l1.current) l1.current.position.set(11.5 + Math.cos(t * 1.3) * 2.5, 2.2, 3.5 + Math.sin(t * 1.3) * 3.5);
    if (l2.current) l2.current.position.set(11.5 + Math.cos(-t * 1.1 + 2) * 2.5, 2.2, 3.5 + Math.sin(-t * 1.1 + 2) * 3.5);
  });
  return (
    <group userData={{ noMerge: true }}>
      <Cyl p={[11.5, 2.85, 3.5]} rad={0.01} h={0.3} c="#ccc" shadow={false} />
      <group ref={ball} position={[11.5, 2.5, 3.5]}>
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
      <pointLight ref={l1} color="#ff4fd8" intensity={6} distance={8} decay={1.5} />
      <pointLight ref={l2} color="#4cc9f0" intensity={6} distance={8} decay={1.5} />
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
        <Bathroom />
        <Hall1 />
        <HerOffice />
        <BlueRoom />
        <Lounge />
        <Closet />
        <HisOffice />
      </group>
    </group>
  );
}

function Bedroom() {
  return (
    <group>
      <Rug x={[-12.5, -6.5]} z={[-6.6, -3]} c="#f9d5e0" c2="#fde6ee" />
      <Bed x={[-11.5, -7.5]} z={[-9.75, -5.4]} head="n" frame="#ffffff" duvet="#f5b5c8" headboard="#e8a0b4" />
      <Cyl p={[-9.5, 1.5, -9.86]} rad={0.13} h={4.2} r={[0, 0, Math.PI / 2]} c="#e8a0b4" />
      <Heart p={[-9.5, 0.92, -8.95]} r={[-0.35, 0, 0]} size={0.5} c="#ff5c8a" />
      {/* Gấu bông */}
      <group position={[-7.9, 0.68, -6.4]}>
        <Sph p={[0, 0.2, 0]} rad={0.2} c="#c89f7a" />
        <Sph p={[0, 0.5, 0]} rad={0.16} c="#c89f7a" />
        <Sph p={[-0.12, 0.64, 0]} rad={0.06} c="#c89f7a" />
        <Sph p={[0.12, 0.64, 0]} rad={0.06} c="#c89f7a" />
        <Heart p={[0, 0.22, 0.18]} size={0.14} c="#ff6b9a" />
      </group>
      <Nightstand p={[-12.2, 0, -9.5]} />
      <Nightstand p={[-6.8, 0, -9.5]} />
      {/* Dây đèn đom đóm + tim lớn trên đầu giường */}
      {Array.from({ length: 17 }, (_, i) => {
        const x = -12.5 + i * 0.375;
        const sag = Math.sin((i / 16) * Math.PI) * 0.35;
        return <Sph key={i} p={[x, 2.55 - sag, -9.86]} rad={0.045} c="#fff6c8" glow={i % 3 === 0 ? "#ffb3d1" : "#fff2a8"} glowI={2.5} shadow={false} />;
      })}
      <Heart p={[-9.5, 2.0, -9.86]} size={0.6} c="#ffffff" glow="#ffc2d6" />
      {/* Tủ quần áo */}
      <BX x={[-15.9, -14.9]} y={[0, 2.3]} z={[-9.5, -6]} c="#fbf7f2" />
      <BX x={[-14.9, -14.89]} y={[0.05, 2.25]} z={[-7.76, -7.74]} c="#d9d2c8" />
      {[-7.95, -7.55].map((z) => (
        <BX key={z} x={[-14.89, -14.85]} y={[1.0, 1.4]} z={[z - 0.02, z + 0.02]} c="#c9a66b" metal={0.6} />
      ))}
      {/* Bàn trang điểm */}
      <BX x={[-5.8, -3.4]} y={[0.7, 0.76]} z={[-9.9, -9.3]} c="#ffffff" />
      <BX x={[-5.75, -5.25]} y={[0, 0.7]} z={[-9.85, -9.35]} c="#ffd1dc" />
      <BX x={[-3.95, -3.45]} y={[0, 0.7]} z={[-9.85, -9.35]} c="#ffd1dc" />
      <Cyl p={[-4.6, 1.55, -9.9]} rad={0.6} h={0.03} r={[Math.PI / 2, 0, 0]} c="#c9a66b" metal={0.6} />
      <Cyl p={[-4.6, 1.55, -9.88]} rad={0.54} h={0.02} r={[Math.PI / 2, 0, 0]} c="#e8f4ff" metal={0.9} rough={0.05} glow="#ffffff" glowI={0.25} />
      {[-5.3, -5.1, -4.1, -3.9].map((x, i) => (
        <Cyl key={x} p={[x, 0.84, -9.55]} rad={0.045} h={0.16} c={["#ffb3c9", "#cdb4db", "#ffd166", "#ff8fb1"][i]} />
      ))}
      <Cyl p={[-4.6, 0.24, -8.85]} rad={0.25} h={0.48} c="#ffb3c9" />
      {/* Ghế đôi cạnh tường tây */}
      <BX x={[-15.6, -14.5]} y={[0.1, 0.42]} z={[-5, -3]} c="#f4b6c8" />
      <BX x={[-15.7, -15.4]} y={[0.1, 0.95]} z={[-5, -3]} c="#ec9fb6" />
      {/* Dép đôi */}
      <Sph p={[-10.1, 0.04, -4.9]} rad={0.12} sc={[0.7, 0.3, 1.3]} c="#ffb3c9" />
      <Sph p={[-9.85, 0.04, -4.9]} rad={0.12} sc={[0.7, 0.3, 1.3]} c="#ffb3c9" />
      <Sph p={[-9.1, 0.04, -4.9]} rad={0.13} sc={[0.75, 0.3, 1.4]} c="#7fb3ea" />
      <Sph p={[-8.8, 0.04, -4.9]} rad={0.13} sc={[0.75, 0.3, 1.4]} c="#7fb3ea" />
      <Plant p={[-3.6, 0, -2.6]} s={0.9} flower="#ff8fb1" />
    </group>
  );
}

const SHOWER_GLASS = new THREE.MeshStandardMaterial({ color: "#d6f0ff", transparent: true, opacity: 0.3, roughness: 0.05, depthWrite: false });

function Bathroom() {
  return (
    <group>
      {/* Bồn tắm + nước + vịt cao su */}
      <BX x={[-2.9, 0.6]} y={[0, 0.6]} z={[-9.9, -8.4]} c="#ffffff" rough={0.2} />
      <BX x={[-2.7, 0.4]} y={[0.6, 0.62]} z={[-9.7, -8.6]} c="#9fdcf5" glow="#bfe9ff" glowI={0.3} rough={0.05} shadow={false} />
      <Cyl p={[0.45, 0.8, -9.15]} rad={0.03} h={0.4} c="#d0d4d8" metal={0.8} rough={0.2} />
      <group position={[-0.3, 0.66, -8.85]}>
        <Sph p={[0, 0, 0]} rad={0.09} sc={[1.2, 0.8, 1]} c="#ffd60a" />
        <Sph p={[0.07, 0.08, 0]} rad={0.055} c="#ffd60a" />
        <Sph p={[0.12, 0.07, 0]} rad={0.025} sc={[1.4, 0.6, 1]} c="#f77f00" />
      </group>
      {/* Phòng tắm đứng kính */}
      <BX x={[2.4, 3.9]} y={[0, 0.08]} z={[-9.9, -8.4]} c="#e8eef2" />
      <B p={[2.4, 1.1, -9.15]} s={[0.03, 2.1, 1.5]} c="#d6f0ff" m={SHOWER_GLASS} shadow={false} />
      <B p={[3.15, 1.1, -8.4]} s={[1.5, 2.1, 0.03]} c="#d6f0ff" m={SHOWER_GLASS} shadow={false} />
      <Cyl p={[3.6, 1.2, -9.8]} rad={0.02} h={2.2} c="#d0d4d8" metal={0.8} />
      <Cyl p={[3.6, 2.25, -9.6]} rad={0.12} h={0.03} c="#d0d4d8" metal={0.8} />
      {/* Bồn rửa đôi + gương */}
      <BX x={[3.3, 3.9]} y={[0, 0.85]} z={[-7, -4.5]} c="#ffffff" />
      <BX x={[3.25, 3.95]} y={[0.85, 0.9]} z={[-7.05, -4.45]} c={MARBLE} rough={0.2} />
      {[-6.3, -5.2].map((z) => (
        <group key={z}>
          <Cyl p={[3.6, 0.91, z]} rad={0.2} h={0.02} c="#dfe7ec" />
          <Cyl p={[3.85, 1.05, z]} rad={0.02} h={0.3} c="#d0d4d8" metal={0.8} />
          <BX x={[3.86, 3.9]} y={[1.3, 2.2]} z={[z - 0.4, z + 0.4]} c="#e8f4ff" metal={0.8} rough={0.05} />
        </group>
      ))}
      {/* Bồn cầu */}
      <BX x={[-2.95, -2.75]} y={[0.35, 1.0]} z={[-3.35, -2.65]} c="#ffffff" />
      <Cyl p={[-2.5, 0.22, -3]} rad={0.22} top={1.2} h={0.44} c="#ffffff" />
      <Cyl p={[-2.5, 0.46, -3]} rad={0.25} h={0.04} c="#ffffff" />
      {/* Giá khăn + khăn hồng xanh, thảm, cây */}
      <BX x={[-2.89, -2.85]} y={[1.4, 1.43]} z={[-8, -7]} c="#c9a66b" metal={0.6} />
      <BX x={[-2.88, -2.82]} y={[0.9, 1.42]} z={[-7.95, -7.55]} c="#ffb3c9" />
      <BX x={[-2.88, -2.82]} y={[0.9, 1.42]} z={[-7.45, -7.05]} c="#a9cdf5" />
      <BX x={[-1.9, -0.5]} y={[0.005, 0.02]} z={[-8.1, -7.5]} c="#ffd1dc" shadow={false} />
      <Plant p={[3.5, 0, -2.6]} s={0.7} />
    </group>
  );
}

function Hall1() {
  return (
    <group>
      <Rug x={[-15, 12.8]} z={[-0.9, 0.1]} c="#e7c7b0" c2="#f4dccb" />
      {/* Ghế dài chỗ đầu cầu thang + góc đọc sách */}
      <BX x={[6, 8.4]} y={[0.4, 0.48]} z={[-9.9, -9.4]} c="#c49a6c" />
      <BX x={[6.05, 8.35]} y={[0.48, 0.56]} z={[-9.85, -9.45]} c="#ffd1dc" />
      {[6.1, 8.3].map((x) => (
        <BX key={x} x={[x - 0.05, x + 0.05]} y={[0, 0.4]} z={[-9.85, -9.45]} c="#9b7653" />
      ))}
      <Shelf x={[4.1, 4.5]} z={[-8, -4]} c="#c49a6c" books={BOOKS_PASTEL} axis="z" />
      <Sph p={[9, 0.3, -6]} rad={0.5} sc={[1, 0.6, 1]} c="#cdb4db" />
      <Sph p={[10.5, 0.3, -5.6]} rad={0.5} sc={[1, 0.6, 1]} c="#ffd166" />
      <Plant p={[12.8, 0, -2.6]} s={0.9} />
      <Plant p={[-15.4, 0, -1.4]} s={0.8} flower="#ffd166" />
    </group>
  );
}

// Phòng làm việc của Em (x -16..-9) và của Anh (x -9..-2) nằm cạnh nhau, thông cửa ở tường x = -9.
function HerOffice() {
  const screen = useTexture("her-laptop", () => screenTexture(["♡", "Em làm việc nè"], "#ffafcc", "#ffc8dd"));
  return (
    <group>
      <Cyl p={[-12.5, 0.01, 5.8]} rad={2} h={0.02} c="#ffb3c9" shadow={false} />
      <Cyl p={[-12.5, 0.02, 5.8]} rad={1.7} h={0.01} c="#ffd1dc" shadow={false} />
      {/* Giường đơn nhỏ màu hồng để nghỉ trưa */}
      <Bed x={[-15.95, -14.35]} z={[1.15, 3.4]} head="n" frame="#ffffff" duvet="#ffb3c9" headboard="#ff9ebb" single />
      <Heart p={[-15.15, 0.82, 1.95]} r={[-0.35, 0, 0]} size={0.3} c="#ff5c8a" />
      {/* Bàn làm việc trắng-hồng */}
      <BX x={[-14, -11]} y={[0.72, 0.78]} z={[9, 9.9]} c="#ffffff" />
      <BX x={[-13.95, -13.1]} y={[0, 0.72]} z={[9.05, 9.85]} c="#ffb3c9" />
      <BX x={[-11.1, -11.02]} y={[0, 0.72]} z={[9.05, 9.85]} c="#ffb3c9" />
      <BX x={[-12.8, -12.2]} y={[0.78, 0.8]} z={[9.15, 9.55]} c="#f7c6d6" metal={0.3} />
      <group position={[-12.5, 0.8, 9.57]} rotation={[0.25, Math.PI, 0]}>
        <B p={[0, 0.2, 0]} s={[0.6, 0.4, 0.02]} c="#f7c6d6" metal={0.3} />
        <mesh position={[0, 0.2, 0.011]}>
          <planeGeometry args={[0.54, 0.34]} />
          <meshBasicMaterial map={screen} toneMapped={false} />
        </mesh>
      </group>
      <Cyl p={[-13.6, 0.85, 9.5]} rad={0.1} h={0.06} c="#ffffff" />
      <Cyl p={[-13.6, 1.05, 9.5]} rad={0.02} h={0.4} c="#ffffff" />
      <Sph p={[-13.6, 1.3, 9.45]} rad={0.14} sc={[1, 0.7, 1]} c="#ffe0ec" glow="#ffd1e0" glowI={0.8} />
      <Cyl p={[-11.4, 0.88, 9.5]} rad={0.07} top={0.7} h={0.2} c="#ffffff" />
      {[0, 1, 2].map((i) => (
        <Sph key={i} p={[-11.4 + Math.cos(i * 2.1) * 0.07, 1.06, 9.5 + Math.sin(i * 2.1) * 0.07]} rad={0.06} c="#ff6b9a" />
      ))}
      <DeskChair p={[-12.5, 0, 8.5]} seat="#ff9ebb" back="#ff9ebb" />
      <Shelf x={[-15.9, -15.3]} z={[4.5, 7.5]} h={2} c="#ffc2d4" books={["#ffffff", "#ff8fb1", "#cdb4db", "#ffd6e0", "#bde0fe"]} axis="z" />
      {/* Thỏ bông */}
      <group position={[-15.2, 0, 8.8]}>
        <Sph p={[0, 0.22, 0]} rad={0.22} c="#ffffff" />
        <Sph p={[0, 0.52, 0]} rad={0.17} c="#ffffff" />
        <Sph p={[-0.07, 0.8, 0]} rad={0.05} sc={[1, 3, 0.8]} c="#ffffff" />
        <Sph p={[0.07, 0.8, 0]} rad={0.05} sc={[1, 3, 0.8]} c="#ffffff" />
        <Sph p={[0, 0.5, 0.16]} rad={0.025} c="#ff8fb1" />
      </group>
      <Sph p={[-10, 0.3, 8.6]} rad={0.55} sc={[1, 0.6, 1]} c="#ff9ebb" />
      {/* Tim trang trí hai bên cửa thông sang phòng Anh */}
      <Heart p={[-9.13, 1.9, 3.3]} r={[0, -Math.PI / 2, 0]} size={0.8} c="#ff6b9a" />
      <Heart p={[-9.13, 1.9, 8]} r={[0, -Math.PI / 2, 0]} size={0.6} c="#ffb3c9" />
      <Heart p={[-9.13, 2.65, 5.7]} r={[0, -Math.PI / 2, 0]} size={0.35} c="#ffffff" />
      <Plant p={[-9.6, 0, 1.6]} s={0.8} flower="#ff8fb1" />
    </group>
  );
}

function HisOffice() {
  const screen = useTexture("his-monitor", () => screenTexture(["</>", "Anh code nè"], "#1d3557", "#457b9d"));
  return (
    <group>
      <Rug x={[-7.5, -3.5]} z={[4, 7.5]} c="#9aa3ad" c2="#b3bac2" />
      {/* Giường đơn nhỏ màu xám xanh */}
      <Bed x={[-3.6, -2.2]} z={[1.15, 3.4]} head="n" frame="#2b2b33" duvet="#8fa9c4" headboard="#4a5a6e" single />
      {/* Bàn làm việc gỗ tối + 2 màn hình */}
      <BX x={[-7, -4]} y={[0.72, 0.78]} z={[9, 9.9]} c="#8b6f4e" rough={0.5} />
      {[-6.95, -4.05].map((x) => (
        <BX key={x} x={[x - 0.05, x + 0.05]} y={[0, 0.72]} z={[9.05, 9.85]} c="#2b2b2b" />
      ))}
      {[-6.1, -4.9].map((x, i) => (
        <group key={x} position={[x, 0.78, 9.6]} rotation={[0, Math.PI + (i ? 0.15 : -0.15), 0]}>
          <Cyl p={[0, 0.15, 0]} rad={0.03} h={0.3} c="#222" />
          <B p={[0, 0.5, 0]} s={[1.0, 0.6, 0.04]} c="#111" />
          <mesh position={[0, 0.5, 0.021]}>
            <planeGeometry args={[0.94, 0.54]} />
            <meshBasicMaterial map={screen} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <BX x={[-5.9, -5.1]} y={[0.78, 0.8]} z={[9.1, 9.35]} c="#333" />
      <Cyl p={[-6.6, 0.84, 9.3]} rad={0.05} h={0.1} c="#4a90e2" />
      <DeskChair p={[-5.5, 0, 8.5]} seat="#1d1d24" back="#1d1d24" />
      <BX x={[-5.62, -5.38]} y={[0.6, 1.05]} z={[8.11, 8.13]} c="#4a90e2" />
      <Shelf x={[-2.7, -2.1]} z={[4.5, 7.5]} h={2} c="#8d99a6" books={["#1d3557", "#457b9d", "#e9ecef", "#343a40", "#a8dadc"]} axis="z" />
      <Cyl p={[-2.4, 2.15, 6]} rad={0.12} top={1.5} h={0.3} c="#e8c45a" metal={0.7} rough={0.3} />
      {/* Bảng trắng trên tường giáp phòng Em */}
      <group position={[-8.86, 1.6, 2.8]} rotation={[0, Math.PI / 2, 0]}>
        <B p={[0, 0, 0]} s={[2.2, 1.2, 0.04]} c="#9aa3ad" />
        <B p={[0, 0, 0.025]} s={[2.05, 1.05, 0.01]} c="#ffffff" />
        <B p={[-0.4, 0.2, 0.035]} s={[1, 0.04, 0.005]} c="#4a90e2" />
        <B p={[-0.2, 0, 0.035]} s={[1.4, 0.04, 0.005]} c="#333" />
        <Heart p={[0.7, -0.2, 0.04]} size={0.25} c="#ff6b9a" />
      </group>
      {/* Guitar dựng tường */}
      <group position={[-8.4, 0, 9.5]} rotation={[0.15, 0, 0]}>
        <Sph p={[0, 0.35, 0]} rad={0.28} sc={[1, 1.2, 0.35]} c="#c47c3c" />
        <Cyl p={[0, 0.38, 0.1]} rad={0.07} h={0.02} r={[Math.PI / 2, 0, 0]} c="#2b1a10" />
        <BX x={[-0.04, 0.04]} y={[0.6, 1.4]} z={[-0.02, 0.03]} c="#5a3a22" />
      </group>
      <Plant p={[-2.6, 0, 9.3]} s={0.8} />
    </group>
  );
}

function BlueRoom() {
  return (
    <group>
      <Rug x={[11, 15]} z={[2.8, 5.6]} c="#bcdcef" c2="#dbeef8" />
      <Bed x={[11, 15]} z={[5.6, 9.75]} head="s" frame="#ffffff" duvet="#9cc9e8" headboard="#7fb3d9" />
      <Nightstand p={[10.5, 0, 9.5]} />
      <Nightstand p={[15.5, 0, 9.5]} />
      <BX x={[10.1, 10.7]} y={[0, 2.2]} z={[2, 4.5]} c="#f4f8fb" />
      {[3.1, 3.4].map((z) => (
        <BX key={z} x={[10.7, 10.74]} y={[1.0, 1.4]} z={[z - 0.02, z + 0.02]} c="#c9a66b" metal={0.6} />
      ))}
      {/* Cá voi bông */}
      <group position={[14, 0.72, 6.6]}>
        <Sph p={[0, 0, 0]} rad={0.28} sc={[1.4, 0.8, 1]} c="#7fb3d9" />
        <Sph p={[0.04, -0.06, 0.15]} rad={0.2} sc={[1.3, 0.5, 0.6]} c="#ffffff" />
        <Cyl p={[-0.42, 0.08, 0]} rad={0.1} top={0} h={0.2} c="#7fb3d9" r={[0, 0, 1.2]} />
      </group>
      <Plant p={[15.4, 0, 1.6]} s={0.8} />
    </group>
  );
}

function Lounge() {
  const screen = useTexture("lounge-tv", () => screenTexture(["☕", "Cuối tuần thảnh thơi"], "#f6d365", "#fda085"));
  return (
    <group>
      <Rug x={[-0.6, 3]} z={[3, 7]} c="#f2dcc0" c2="#f9ecd9" />
      {/* Sofa xanh rêu hướng về đông */}
      <BX x={[-1.95, -1]} y={[0.1, 0.42]} z={[3, 7]} c="#8fb996" />
      <BX x={[-1.7, -1]} y={[0.42, 0.55]} z={[3.2, 6.8]} c="#a7c9ad" />
      <BX x={[-1.95, -1.65]} y={[0.42, 1.1]} z={[3, 7]} c="#7fa886" />
      <B p={[-1.5, 0.78, 3.5]} s={[0.14, 0.45, 0.5]} c="#ffb3c9" r={[0, 0, -0.2]} />
      <B p={[-1.5, 0.78, 6.5]} s={[0.14, 0.45, 0.5]} c="#ffd166" r={[0, 0, -0.2]} />
      {/* Bàn + trà bánh */}
      <BX x={[0.2, 1.4]} y={[0.38, 0.44]} z={[4.2, 5.4]} c="#c49a6c" />
      <BX x={[0.3, 1.3]} y={[0, 0.38]} z={[4.3, 5.3]} c="#9b7653" />
      <Cyl p={[0.6, 0.5, 4.6]} rad={0.05} h={0.1} c="#ffffff" />
      <Cyl p={[0.95, 0.5, 4.9]} rad={0.05} h={0.1} c="#ffffff" />
      <Cyl p={[0.8, 0.47, 5.15]} rad={0.15} h={0.04} c="#f7d08a" />
      {/* TV nhỏ trên tường đông */}
      <BX x={[3.82, 3.88]} y={[1.0, 2.2]} z={[4, 6]} c="#111" />
      <mesh position={[3.81, 1.6, 5]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[1.9, 1.1]} />
        <meshBasicMaterial map={screen} toneMapped={false} />
      </mesh>
      <Plant p={[3.4, 0, 1.6]} s={0.9} />
      <Plant p={[-1.5, 0, 9.3]} s={0.9} flower="#ffd166" />
      <Plant p={[3.4, 0, 9.3]} s={0.9} flower="#ff8fb1" />
    </group>
  );
}

function Closet() {
  const pinks = ["#ffb3c9", "#ffffff", "#f48fb1", "#e0bbe4", "#fff0f5"];
  const blues = ["#4a90e2", "#2b2b33", "#a9cdf5", "#ffffff", "#8d99ae"];
  return (
    <group>
      <Rug x={[5.2, 8.8]} z={[2.5, 8.5]} c="#efe0f3" c2="#f8eefa" />
      {[
        { x: [4.1, 4.7] as [number, number], cols: pinks },
        { x: [9.3, 9.9] as [number, number], cols: blues },
      ].map(({ x, cols }) => (
        <group key={x[0]}>
          <BX x={x} y={[0, 0.35]} z={[2, 9]} c="#ffffff" />
          <BX x={x} y={[2.0, 2.1]} z={[2, 9]} c="#ffffff" />
          <BX x={[(x[0] + x[1]) / 2 - 0.02, (x[0] + x[1]) / 2 + 0.02]} y={[1.85, 1.88]} z={[2.1, 8.9]} c="#c9a66b" metal={0.6} />
          {Array.from({ length: 16 }, (_, i) => (
            <BX
              key={i}
              x={[x[0] + 0.08, x[1] - 0.08]}
              y={[1.0 + (i % 3) * 0.08, 1.82]}
              z={[2.3 + i * 0.4, 2.3 + i * 0.4 + 0.3]}
              c={cols[i % cols.length]}
            />
          ))}
          {Array.from({ length: 8 }, (_, i) => (
            <Sph key={`s${i}`} p={[(x[0] + x[1]) / 2, 0.42, 2.4 + i * 0.85]} rad={0.1} sc={[0.8, 0.5, 1.6]} c={cols[(i + 2) % cols.length]} />
          ))}
        </group>
      ))}
      {/* Đảo trang sức + gương toàn thân */}
      <BX x={[6, 8]} y={[0, 0.9]} z={[4.5, 6.5]} c="#ffffff" />
      <BX x={[5.95, 8.05]} y={[0.9, 0.95]} z={[4.45, 6.55]} c="#e8f4ff" rough={0.05} />
      {[6.4, 6.9, 7.4].map((x, i) => (
        <Sph key={x} p={[x, 1.0, 5.5]} rad={0.05} c={["#e8c45a", "#ff8fb1", "#bde0fe"][i]} metal={0.7} rough={0.2} />
      ))}
      <group position={[7, 1.3, 9.87]}>
        <Sph p={[0, 0, 0]} rad={0.6} sc={[0.85, 1.8, 0.05]} c="#c9a66b" metal={0.6} />
        <Sph p={[0, 0, -0.02]} rad={0.55} sc={[0.85, 1.8, 0.05]} c="#e8f4ff" metal={0.9} rough={0.05} glow="#ffffff" glowI={0.2} />
      </group>
      <Cyl p={[7, 0.22, 7.8]} rad={0.35} h={0.44} c="#e0bbe4" />
    </group>
  );
}
