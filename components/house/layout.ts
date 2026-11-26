// Mặt bằng ngôi nhà 3D: phòng, tường (có chừa lỗ cửa), cầu thang, và va chạm.
// Đơn vị: mét. Trục x: tây (-) → đông (+). Trục z: bắc (-) → nam (+). Cửa chính quay về hướng nam.
// Nhà rộng 24m (x -12..12) × sâu 16m (z -8..8), 2 tầng, mỗi tầng cao FLOOR_H.

export const FLOOR_H = 3.2;
export const WALL_H = 3;
export const WALL_T = 0.2;
export const HOUSE = { x0: -12, x1: 12, z0: -8, z1: 8 };
export const FRONT_DOOR = { x0: 0.6, x1: 2.4 }; // lỗ cửa chính trên tường nam (z = 8), tầng 1

export type Rect = { x0: number; x1: number; z0: number; z1: number };

export type Room = Rect & {
  id: string;
  floor: 0 | 1;
  name: string;
  emoji: string;
  wall: string; // màu giấy dán tường
  floorColor: string;
};

export const ROOMS: Room[] = [
  // Tầng 1
  { id: "bep", floor: 0, name: "Phòng bếp", emoji: "🍳", x0: -12, x1: -3, z0: -8, z1: 8, wall: "#fdf3e1", floorColor: "#e9dccb" },
  { id: "hanh-lang-1", floor: 0, name: "Sảnh cầu thang", emoji: "🪜", x0: -3, x1: 12, z0: -8, z1: -2, wall: "#f6efe6", floorColor: "#c9a27a" },
  { id: "khach", floor: 0, name: "Phòng khách", emoji: "🛋️", x0: -3, x1: 6, z0: -2, z1: 8, wall: "#f4ece0", floorColor: "#b98b62" },
  { id: "karaoke", floor: 0, name: "Phòng karaoke", emoji: "🎤", x0: 6, x1: 12, z0: -2, z1: 8, wall: "#3b2560", floorColor: "#24183d" },
  // Tầng 2
  { id: "ngu", floor: 1, name: "Phòng ngủ của hai đứa", emoji: "🛏️", x0: -12, x1: 3, z0: -8, z1: -1, wall: "#f7e4ea", floorColor: "#d8b89a" },
  { id: "hanh-lang-2", floor: 1, name: "Hành lang tầng 2", emoji: "🪴", x0: 3, x1: 12, z0: -8, z1: -1, wall: "#f6efe6", floorColor: "#c9a27a" },
  { id: "hanh-lang-2b", floor: 1, name: "Hành lang tầng 2", emoji: "🪴", x0: -12, x1: 12, z0: -1, z1: 2, wall: "#f6efe6", floorColor: "#c9a27a" },
  { id: "lam-viec-nu", floor: 1, name: "Phòng làm việc của Em", emoji: "🌸", x0: -12, x1: 0, z0: 2, z1: 8, wall: "#f9c6d6", floorColor: "#f6dbe3" },
  { id: "lam-viec-nam", floor: 1, name: "Phòng làm việc của Anh", emoji: "💻", x0: 0, x1: 12, z0: 2, z1: 8, wall: "#dfe5ec", floorColor: "#b7b2aa" },
];

// Một đoạn tường dạng hộp chữ nhật nằm ngang trên mặt sàn (tính theo tâm).
export type Wall = { floor: 0 | 1; x0: number; x1: number; z0: number; z1: number; outer?: boolean };

type Gap = [number, number];

// Lỗ cửa (để vẽ khung/đà ngang phía trên cửa).
export const DOORS: Wall[] = [];

// Tường chạy theo trục x tại z, từ a → b, chừa các lỗ cửa.
function wallX(floor: 0 | 1, z: number, a: number, b: number, gaps: Gap[] = [], outer = false): Wall[] {
  for (const [g0, g1] of gaps) DOORS.push({ floor, x0: g0, x1: g1, z0: z - WALL_T / 2, z1: z + WALL_T / 2 });
  return split(a, b, gaps).map(([s, e]) => ({ floor, x0: s, x1: e, z0: z - WALL_T / 2, z1: z + WALL_T / 2, outer }));
}

// Tường chạy theo trục z tại x.
function wallZ(floor: 0 | 1, x: number, a: number, b: number, gaps: Gap[] = [], outer = false): Wall[] {
  for (const [g0, g1] of gaps) DOORS.push({ floor, x0: x - WALL_T / 2, x1: x + WALL_T / 2, z0: g0, z1: g1 });
  return split(a, b, gaps).map(([s, e]) => ({ floor, x0: x - WALL_T / 2, x1: x + WALL_T / 2, z0: s, z1: e, outer }));
}

function split(a: number, b: number, gaps: Gap[]): Gap[] {
  const out: Gap[] = [];
  let cur = a;
  for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) {
    if (g0 > cur) out.push([cur, g0]);
    cur = Math.max(cur, g1);
  }
  if (cur < b) out.push([cur, b]);
  return out;
}

function outerWalls(floor: 0 | 1): Wall[] {
  const { x0, x1, z0, z1 } = HOUSE;
  const h = WALL_T / 2;
  return [
    ...wallX(floor, z0, x0 - h, x1 + h, [], true),
    ...wallX(floor, z1, x0 - h, x1 + h, floor === 0 ? [[FRONT_DOOR.x0, FRONT_DOOR.x1]] : [], true),
    ...wallZ(floor, x0, z0, z1, [], true),
    ...wallZ(floor, x1, z0, z1, [], true),
  ];
}

export const WALLS: Wall[] = [
  ...outerWalls(0),
  ...outerWalls(1),
  // Tầng 1
  ...wallZ(0, -3, -8, 8, [[-6, -4.6], [2.5, 4.2]]), // bếp | sảnh + phòng khách
  ...wallX(0, -2, -3, 12, [[4, 5.4], [7, 8.4]]), // sảnh | phòng khách + karaoke
  ...wallZ(0, 6, -2, 8, [[4.5, 6]]), // phòng khách | karaoke
  // Tầng 2
  ...wallX(1, -1, -12, 3, [[-6, -4.6]]), // phòng ngủ | hành lang
  ...wallZ(1, 3, -8, -1, [[-4, -2.6]]), // phòng ngủ | sảnh tầng 2
  ...wallX(1, 2, -12, 12, [[-7, -5.6], [5, 6.4]]), // hành lang | 2 phòng làm việc
  ...wallZ(1, 0, 2, 8), // phòng Em | phòng Anh
];

// ---------- Cầu thang ----------
// Nằm ở góc đông-bắc sảnh tầng 1, chân thang ở z = -7.5 (phía bắc), đi về phía nam thì lên,
// đỉnh thang ở z = -2.5 (tầng 2, ngay trên hành lang).
export const STAIRS = { x0: 9.5, x1: 12, zBottom: -7.5, zTop: -2.5 };

export function onStairs(x: number, z: number): boolean {
  return x >= STAIRS.x0 && z > STAIRS.zBottom && z < STAIRS.zTop;
}

export function stairT(z: number): number {
  return Math.min(1, Math.max(0, (z - STAIRS.zBottom) / (STAIRS.zTop - STAIRS.zBottom)));
}

// Lan can: phía tây cầu thang. Tầng 1 chừa chỗ ở chân thang để bước lên; tầng 2 chắn hết lỗ cầu thang
// trừ phía nam (đỉnh thang).
const RAIL_T = 0.12;
export const RAILS: Wall[] = [
  { floor: 0, x0: STAIRS.x0 - RAIL_T, x1: STAIRS.x0, z0: -6.5, z1: -2 },
  { floor: 1, x0: STAIRS.x0 - RAIL_T, x1: STAIRS.x0, z0: -8, z1: STAIRS.zTop },
];
const STAIR_RAIL: Wall = { floor: 0, x0: STAIRS.x0 - RAIL_T, x1: STAIRS.x0, z0: -6.5, z1: STAIRS.zTop };

// ---------- Vườn + sân ----------
export const YARD = { x0: -30, x1: 30, z0: -22, z1: 26 }; // hàng rào bao quanh
export const GARDEN: Rect = { x0: -26, x1: -14, z0: 10, z1: 22 }; // vườn rau phía tây-nam
export const GATE_X = 1.5;
export const POND = { x: 17, z: 13, r: 3 };

// Luống rau (va chạm), tháp góc nhà, cây.
export const GARDEN_BEDS: Rect[] = [0, 1, 2, 3].map((i) => ({ x0: -25, x1: -15, z0: 11 + i * 2.8, z1: 12.6 + i * 2.8 }));
export const TOWERS: [number, number][] = [
  [HOUSE.x0, HOUSE.z0],
  [HOUSE.x1, HOUSE.z0],
  [HOUSE.x0, HOUSE.z1],
  [HOUSE.x1, HOUSE.z1],
];
export const TOWER_R = 2;
export const TREES: [number, number, number][] = [
  [-22, -14, 1.2],
  [-16, -18, 1],
  [18, -16, 1.3],
  [24, -6, 1],
  [24, 8, 1.1],
  [20, 20, 1.2],
  [-6, 22, 0.9],
  [10, 22, 1],
  [-28, 2, 1],
];

// ---------- Va chạm (hình tròn nhân vật vs hộp chữ nhật) ----------
export const PLAYER_R = 0.32;

const boxCache = new Map<string, Rect[]>();

function boxes(floor: 0 | 1, stairs: boolean): Rect[] {
  const key = stairs ? "s" : String(floor);
  let list = boxCache.get(key);
  if (!list) {
    list = buildBoxes(floor, stairs);
    boxCache.set(key, list);
  }
  return list;
}

function buildBoxes(floor: 0 | 1, stairs: boolean): Rect[] {
  if (stairs) {
    return [...WALLS.filter((w) => w.floor === 0 && w.outer), STAIR_RAIL];
  }
  const list: Rect[] = [...WALLS.filter((w) => w.floor === floor), ...RAILS.filter((r) => r.floor === floor)];
  if (floor === 0) {
    list.push(...GARDEN_BEDS);
    for (const [tx, tz] of TOWERS) {
      list.push({ x0: tx - TOWER_R * 0.8, x1: tx + TOWER_R * 0.8, z0: tz - TOWER_R * 0.8, z1: tz + TOWER_R * 0.8 });
    }
    for (const [tx, tz] of TREES) list.push({ x0: tx - 0.4, x1: tx + 0.4, z0: tz - 0.4, z1: tz + 0.4 });
    list.push(...FURNITURE_BLOCKS[0]);
    list.push({ x0: POND.x - POND.r * 0.8, x1: POND.x + POND.r * 0.8, z0: POND.z - POND.r * 0.8, z1: POND.z + POND.r * 0.8 });
  } else {
    list.push(...FURNITURE_BLOCKS[1]);
  }
  return list;
}

// Đồ nội thất lớn mà nhân vật không đi xuyên qua được (giường, sofa, bàn, bếp...).
export const FURNITURE_BLOCKS: Record<0 | 1, Rect[]> = {
  0: [
    // Bếp: tủ bếp chữ L dọc tường tây + bắc, đảo bếp, bàn ăn
    { x0: -12, x1: -11.2, z0: -8, z1: 1 },
    { x0: -12, x1: -5, z0: -8, z1: -7.2 },
    { x0: -9.2, x1: -5.8, z0: -4.4, z1: -3 },
    { x0: -9.6, x1: -5.4, z0: 3.6, z1: 6.4 },
    // Phòng khách: sofa, bàn trà, kệ TV
    { x0: -0.8, x1: 3.6, z0: 4.2, z1: 5.2 },
    { x0: 0.2, x1: 2.6, z0: 1.8, z1: 2.8 },
    { x0: -0.8, x1: 3.2, z0: -2, z1: -1.4 },
    { x0: -3, x1: -2.5, z0: -1.6, z1: 1.6 },
    // Karaoke: sofa, bàn, sân khấu + loa
    { x0: 6, x1: 7.1, z0: -0.8, z1: 4.2 },
    { x0: 7.6, x1: 9, z0: 2.5, z1: 5 },
    { x0: 11.1, x1: 12, z0: 0, z1: 7 },
    // Sảnh: bàn console
    { x0: 1, x1: 3, z0: -8, z1: -7.4 },
  ],
  1: [
    // Phòng ngủ: giường, tủ quần áo, bàn trang điểm
    { x0: -8, x1: -4, z0: -8, z1: -3.4 },
    { x0: -11.9, x1: -10.9, z0: -7.5, z1: -4 },
    { x0: 0.2, x1: 2.6, z0: -8, z1: -7.3 },
    { x0: -11.7, x1: -10.4, z0: -2.9, z1: -1.4 },
    // Phòng làm việc Em + Anh: bàn làm việc
    { x0: -8.5, x1: -5.5, z0: 7, z1: 8 },
    { x0: -11.9, x1: -11.3, z0: 3, z1: 7 },
    { x0: 4.5, x1: 7.5, z0: 7, z1: 8 },
    { x0: 11.3, x1: 12, z0: 3, z1: 7 },
  ],
};

// Đẩy vị trí (x, z) ra khỏi mọi hộp va chạm — trượt dọc tường thay vì dừng hẳn.
export function resolve(x: number, z: number, floor: 0 | 1, stairs: boolean): [number, number] {
  for (let iter = 0; iter < 3; iter++) {
    for (const b of boxes(floor, stairs)) {
      const cx = Math.max(b.x0, Math.min(x, b.x1));
      const cz = Math.max(b.z0, Math.min(z, b.z1));
      const dx = x - cx;
      const dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < PLAYER_R * PLAYER_R) {
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          x = cx + (dx / d) * PLAYER_R;
          z = cz + (dz / d) * PLAYER_R;
        } else {
          // Tâm nằm hẳn trong hộp: đẩy ra cạnh gần nhất.
          const pushes = [x - b.x0, b.x1 - x, z - b.z0, b.z1 - z];
          const m = Math.min(...pushes);
          if (m === pushes[0]) x = b.x0 - PLAYER_R;
          else if (m === pushes[1]) x = b.x1 + PLAYER_R;
          else if (m === pushes[2]) z = b.z0 - PLAYER_R;
          else z = b.z1 + PLAYER_R;
        }
      }
    }
  }
  x = Math.max(YARD.x0 + 0.6, Math.min(YARD.x1 - 0.6, x));
  z = Math.max(YARD.z0 + 0.6, Math.min(YARD.z1 - 0.6, z));
  return [x, z];
}

export function insideHouse(x: number, z: number): boolean {
  return x > HOUSE.x0 && x < HOUSE.x1 && z > HOUSE.z0 && z < HOUSE.z1;
}

export function inRect(r: Rect, x: number, z: number): boolean {
  return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
}

export function locate(x: number, z: number, floor: 0 | 1): { name: string; emoji: string; id: string } {
  if (!insideHouse(x, z)) {
    if (inRect(GARDEN, x, z)) return { id: "vuon", name: "Vườn rau", emoji: "🥬" };
    return { id: "san", name: "Sân nhà", emoji: "🌳" };
  }
  if (onStairs(x, z)) return { id: "cau-thang", name: "Cầu thang", emoji: "🪜" };
  const room = ROOMS.find((r) => r.floor === floor && inRect(r, x, z));
  return room ? { id: room.id, name: room.name, emoji: room.emoji } : { id: "nha", name: "Trong nhà", emoji: "🏠" };
}

// Đoạn tường (đã cắt lỗ cửa) nằm trên mỗi cạnh của phòng → dùng để dán "giấy tường" riêng từng phòng
// ở mặt trong, nên 2 phòng cạnh nhau có màu tường khác nhau dù chung 1 bức tường.
export type Panel = { x0: number; x1: number; z0: number; z1: number; color: string; floor: 0 | 1 };

export function roomPanels(room: Room): Panel[] {
  const out: Panel[] = [];
  const off = WALL_T / 2 + 0.011;
  const th = 0.02;
  for (const w of WALLS) {
    if (w.floor !== room.floor) continue;
    const alongX = w.x1 - w.x0 > w.z1 - w.z0;
    if (alongX) {
      const zc = (w.z0 + w.z1) / 2;
      const a = Math.max(w.x0, room.x0 + WALL_T / 2);
      const b = Math.min(w.x1, room.x1 - WALL_T / 2);
      if (b - a < 0.05) continue;
      if (Math.abs(zc - room.z0) < 0.01) out.push({ x0: a, x1: b, z0: zc + off - th / 2, z1: zc + off + th / 2, color: room.wall, floor: room.floor });
      if (Math.abs(zc - room.z1) < 0.01) out.push({ x0: a, x1: b, z0: zc - off - th / 2, z1: zc - off + th / 2, color: room.wall, floor: room.floor });
    } else {
      const xc = (w.x0 + w.x1) / 2;
      const a = Math.max(w.z0, room.z0 + WALL_T / 2);
      const b = Math.min(w.z1, room.z1 - WALL_T / 2);
      if (b - a < 0.05) continue;
      if (Math.abs(xc - room.x0) < 0.01) out.push({ x0: xc + off - th / 2, x1: xc + off + th / 2, z0: a, z1: b, color: room.wall, floor: room.floor });
      if (Math.abs(xc - room.x1) < 0.01) out.push({ x0: xc - off - th / 2, x1: xc - off + th / 2, z0: a, z1: b, color: room.wall, floor: room.floor });
    }
  }
  return out;
}
