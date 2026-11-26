import { FLOOR_H, HOUSE, WALL_T } from "./layout";

// Cửa sổ trên tường ngoài — dùng chung cho mặt ngoài (rèm + bồn hoa) và mặt trong (khung kính).
// side: hướng của bức tường; at: toạ độ dọc theo tường (x với tường bắc/nam, z với tường đông/tây).
export type Win = { floor: 0 | 1; side: "n" | "s" | "e" | "w"; at: number };

export const WINDOWS: Win[] = [
  // Tầng 1
  { floor: 0, side: "s", at: -12.6 },
  { floor: 0, side: "s", at: -8.5 },
  { floor: 0, side: "s", at: -3 },
  { floor: 0, side: "s", at: 4.8 },
  { floor: 0, side: "n", at: -6.5 },
  { floor: 0, side: "n", at: -1.5 },
  { floor: 0, side: "n", at: 3 },
  { floor: 0, side: "n", at: 8 },
  { floor: 0, side: "n", at: 11.5 },
  { floor: 0, side: "w", at: 0.8 },
  // Tầng 2
  { floor: 1, side: "s", at: -12.8 },
  { floor: 1, side: "s", at: -8.1 },
  { floor: 1, side: "s", at: -2.9 },
  { floor: 1, side: "s", at: 7 },
  { floor: 1, side: "s", at: 12 },
  { floor: 1, side: "n", at: -13.4 },
  { floor: 1, side: "n", at: -4.6 },
  { floor: 1, side: "n", at: 1.5 },
  { floor: 1, side: "n", at: 10.5 },
  { floor: 1, side: "w", at: -0.5 },
  { floor: 1, side: "e", at: -0.5 },
];

const SILL = 1.55; // tâm cửa sổ cách sàn

// Vị trí + góc xoay để mặt +z cục bộ của cửa sổ hướng ra ngoài ("out") hoặc vào trong nhà ("in").
export function windowPose(w: Win, face: "out" | "in"): { p: [number, number, number]; ry: number } {
  const y = w.floor * FLOOR_H + SILL;
  const off = WALL_T / 2 + 0.03;
  const sign = face === "out" ? 1 : -1;
  switch (w.side) {
    case "s":
      return { p: [w.at, y, HOUSE.z1 + off * sign], ry: face === "out" ? 0 : Math.PI };
    case "n":
      return { p: [w.at, y, HOUSE.z0 - off * sign], ry: face === "out" ? Math.PI : 0 };
    case "e":
      return { p: [HOUSE.x1 + off * sign, y, w.at], ry: face === "out" ? Math.PI / 2 : -Math.PI / 2 };
    case "w":
      return { p: [HOUSE.x0 - off * sign, y, w.at], ry: face === "out" ? -Math.PI / 2 : Math.PI / 2 };
  }
}
