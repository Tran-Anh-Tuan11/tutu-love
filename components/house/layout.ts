// Mặt bằng ngôi nhà 3D: phòng, tường (có chừa lỗ cửa), cầu thang, ban công, sân, va chạm,
// điểm tương tác (ngồi/nằm/hát/tưới...) và vị trí khung ảnh treo tường.
// Đơn vị: mét. Trục x: tây (-) → đông (+). Trục z: bắc (-) → nam (+). Cửa chính quay về hướng nam.
// Nhà rộng 32m (x -16..16) × sâu 20m (z -10..10), 2 tầng, mỗi tầng cao FLOOR_H.
// File này không import gì từ React/three nên dùng được cả ở server (API kiểm tra slot ảnh).

export const FLOOR_H = 3.2;
export const WALL_H = 3;
export const WALL_T = 0.2;
export const HOUSE = { x0: -16, x1: 16, z0: -10, z1: 10 };
export const FRONT_DOOR = { x0: 0, x1: 2 }; // tường nam tầng 1
export const BALCONY_DOOR = { x0: -0.5, x1: 2.5 }; // tường nam tầng 2

export type Rect = { x0: number; x1: number; z0: number; z1: number };
export type Floor = 0 | 1;

export type Room = Rect & {
  id: string;
  floor: Floor;
  name: string;
  emoji: string;
  wall: string; // màu giấy dán tường
  floorColor: string;
  tile?: [string, string]; // sàn gạch caro thay vì gỗ
};

export const ROOMS: Room[] = [
  // Tầng 1
  { id: "bep", floor: 0, name: "Phòng bếp", emoji: "🍳", x0: -16, x1: -5, z0: -10, z1: 2, wall: "#fdf3e1", floorColor: "#e9dccb", tile: ["#fbf8f3", "#e6ddd0"] },
  { id: "ngu-khach", floor: 0, name: "Phòng ngủ khách", emoji: "🛏️", x0: -16, x1: -5, z0: 2, z1: 10, wall: "#e9f1e4", floorColor: "#cfb294" },
  { id: "sanh", floor: 0, name: "Sảnh cầu thang", emoji: "🪜", x0: -5, x1: 16, z0: -10, z1: -3, wall: "#f6efe6", floorColor: "#c9a27a" },
  { id: "khach", floor: 0, name: "Phòng khách", emoji: "🛋️", x0: -5, x1: 7, z0: -3, z1: 10, wall: "#f4ece0", floorColor: "#b98b62" },
  { id: "karaoke", floor: 0, name: "Phòng karaoke", emoji: "🎤", x0: 7, x1: 16, z0: -3, z1: 10, wall: "#3b2560", floorColor: "#24183d" },
  // Tầng 2
  { id: "ngu", floor: 1, name: "Phòng ngủ của hai đứa", emoji: "💞", x0: -16, x1: -3, z0: -10, z1: -2, wall: "#f7e4ea", floorColor: "#d8b89a" },
  { id: "tam", floor: 1, name: "Phòng tắm", emoji: "🛁", x0: -3, x1: 4, z0: -10, z1: -2, wall: "#dff1f7", floorColor: "#e8f4f8", tile: ["#ffffff", "#d6ecf3"] },
  { id: "sanh-2", floor: 1, name: "Sảnh tầng 2", emoji: "🪴", x0: 4, x1: 16, z0: -10, z1: -2, wall: "#f6efe6", floorColor: "#c9a27a" },
  { id: "hanh-lang", floor: 1, name: "Hành lang ảnh kỷ niệm", emoji: "🖼️", x0: -16, x1: 16, z0: -2, z1: 1, wall: "#f6efe6", floorColor: "#c9a27a" },
  { id: "lam-viec-nu", floor: 1, name: "Phòng làm việc của Em", emoji: "🌸", x0: -16, x1: -9, z0: 1, z1: 10, wall: "#f9c6d6", floorColor: "#f6dbe3" },
  { id: "lam-viec-nam", floor: 1, name: "Phòng làm việc của Anh", emoji: "💻", x0: -9, x1: -2, z0: 1, z1: 10, wall: "#dfe5ec", floorColor: "#b7b2aa" },
  { id: "sinh-hoat", floor: 1, name: "Phòng sinh hoạt", emoji: "☕", x0: -2, x1: 4, z0: 1, z1: 10, wall: "#fbefd9", floorColor: "#c49a6c" },
  { id: "thay-do", floor: 1, name: "Phòng thay đồ", emoji: "👗", x0: 4, x1: 10, z0: 1, z1: 10, wall: "#f3e8f7", floorColor: "#e2d2c2" },
  { id: "ngu-xanh", floor: 1, name: "Phòng ngủ xanh", emoji: "🌊", x0: 10, x1: 16, z0: 1, z1: 10, wall: "#d7ecf5", floorColor: "#d2c2ad" },
];

// Ban công lớn tầng 2, nhô ra phía nam trên mái hiên cửa chính.
export const BALCONY: Rect = { x0: -8, x1: 10, z0: 10, z1: 16 };

// Một đoạn tường dạng hộp chữ nhật nằm ngang trên mặt sàn.
export type Wall = Rect & { floor: Floor; outer?: boolean };

type Gap = [number, number];

// Lỗ cửa (để vẽ đà ngang phía trên cửa).
export const DOORS: Wall[] = [];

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

// Tường chạy theo trục x tại z, từ a → b, chừa các lỗ cửa.
function wallX(floor: Floor, z: number, a: number, b: number, gaps: Gap[] = [], outer = false): Wall[] {
  for (const [g0, g1] of gaps) DOORS.push({ floor, x0: g0, x1: g1, z0: z - WALL_T / 2, z1: z + WALL_T / 2 });
  return split(a, b, gaps).map(([s, e]) => ({ floor, x0: s, x1: e, z0: z - WALL_T / 2, z1: z + WALL_T / 2, outer }));
}

// Tường chạy theo trục z tại x.
function wallZ(floor: Floor, x: number, a: number, b: number, gaps: Gap[] = [], outer = false): Wall[] {
  for (const [g0, g1] of gaps) DOORS.push({ floor, x0: x - WALL_T / 2, x1: x + WALL_T / 2, z0: g0, z1: g1 });
  return split(a, b, gaps).map(([s, e]) => ({ floor, x0: x - WALL_T / 2, x1: x + WALL_T / 2, z0: s, z1: e, outer }));
}

function outerWalls(floor: Floor): Wall[] {
  const { x0, x1, z0, z1 } = HOUSE;
  const h = WALL_T / 2;
  const door = floor === 0 ? FRONT_DOOR : BALCONY_DOOR;
  return [
    ...wallX(floor, z0, x0 - h, x1 + h, [], true),
    ...wallX(floor, z1, x0 - h, x1 + h, [[door.x0, door.x1]], true),
    ...wallZ(floor, x0, z0, z1, [], true),
    ...wallZ(floor, x1, z0, z1, [], true),
  ];
}

export const WALLS: Wall[] = [
  ...outerWalls(0),
  ...outerWalls(1),
  // Tầng 1
  ...wallZ(0, -5, -10, 10, [[-7.5, -6.1], [-2, 1], [5, 6.4]]), // bếp + phòng ngủ khách | sảnh + phòng khách
  ...wallX(0, 2, -16, -5), // bếp | phòng ngủ khách
  ...wallX(0, -3, -5, 16, [[4, 5.6], [8.5, 10]]), // sảnh | phòng khách + karaoke
  ...wallZ(0, 7, -3, 10, [[5, 6.6]]), // phòng khách | karaoke
  // Tầng 2
  ...wallZ(1, -3, -10, -2, [[-6, -4.6]]), // phòng ngủ | phòng tắm (cửa thông)
  ...wallZ(1, 4, -10, -2), // phòng tắm | sảnh tầng 2
  ...wallX(1, -2, -16, 4, [[-10, -8.6], [0, 1.4]]), // phòng ngủ + phòng tắm | hành lang
  ...wallX(1, 1, -16, 16, [[-13, -11.6], [-6, -4.6], [-1.5, 3], [6.3, 7.7], [12.3, 13.7]]), // hành lang | các phòng phía nam
  ...wallZ(1, -9, 1, 10, [[5, 6.4]]), // phòng làm việc Em | phòng làm việc Anh (cửa thông nhau)
  ...wallZ(1, -2, 1, 10),
  ...wallZ(1, 4, 1, 10),
  ...wallZ(1, 10, 1, 10),
];

// ---------- Cầu thang ----------
// Góc đông-bắc sảnh tầng 1: chân thang ở z = -9.5 (phía bắc), đi về phía nam thì lên,
// đỉnh thang ở z = -4.5 trên sảnh tầng 2.
export const STAIRS = { x0: 13.5, x1: 16, zBottom: -9.5, zTop: -4.5 };

export function onStairs(x: number, z: number): boolean {
  return x >= STAIRS.x0 && x <= STAIRS.x1 && z > STAIRS.zBottom && z < STAIRS.zTop;
}

export function stairT(z: number): number {
  return Math.min(1, Math.max(0, (z - STAIRS.zBottom) / (STAIRS.zTop - STAIRS.zBottom)));
}

const RAIL_T = 0.12;
export const RAILS: Wall[] = [
  { floor: 0, x0: STAIRS.x0 - RAIL_T, x1: STAIRS.x0, z0: -8.5, z1: -3 },
  { floor: 1, x0: STAIRS.x0 - RAIL_T, x1: STAIRS.x0, z0: -10, z1: STAIRS.zTop },
  // Lan can ban công
  { floor: 1, x0: BALCONY.x0 - 0.1, x1: BALCONY.x0, z0: HOUSE.z1, z1: BALCONY.z1 },
  { floor: 1, x0: BALCONY.x1, x1: BALCONY.x1 + 0.1, z0: HOUSE.z1, z1: BALCONY.z1 },
  { floor: 1, x0: BALCONY.x0 - 0.1, x1: BALCONY.x1 + 0.1, z0: BALCONY.z1, z1: BALCONY.z1 + 0.1 },
];
const STAIR_RAIL: Wall = { floor: 0, x0: STAIRS.x0 - RAIL_T, x1: STAIRS.x0, z0: -8.5, z1: STAIRS.zTop };

// ---------- Sân ----------
export const YARD = { x0: -42, x1: 42, z0: -28, z1: 40 }; // hàng rào bao quanh
export const GATE_X = 1;
export const DRIVE_X = 27; // cổng + đường xe ra gara
export const GARDEN: Rect = { x0: -38, x1: -24, z0: 14, z1: 31 };
export const GARDEN_BEDS: Rect[] = [0, 1, 2, 3].map((i) => ({ x0: -37, x1: -25, z0: 15 + i * 4, z1: 16.6 + i * 4 }));
export const FOUNTAIN = { x: 1, z: 27, r: 3 };
export const GAZEBO = { x: -13, z: 25, r: 3.6 };
// Cột chòi trà: chừa trống phía nam (giữa cột 60° và 120°) làm lối vào.
export const GAZEBO_POSTS: [number, number][] = Array.from({ length: 6 }, (_, i) => {
  const a = (i / 6) * Math.PI * 2;
  return [GAZEBO.x + Math.cos(a) * (GAZEBO.r - 0.3), GAZEBO.z + Math.sin(a) * (GAZEBO.r - 0.3)];
});
export const SWING = { x: 14, z: 25 };
export const POND = { x: -22, z: -18, r: 3 };
export const GARAGE: Rect = { x0: 22, x1: 32, z0: -6, z1: 6 };
export const GARAGE_DOOR = { x0: 23.5, x1: 30.5 };
export const CAR = { x: 27, z: -0.5 };
// Nửa bề ngang / nửa chiều dài thân xe (khung va chạm).
export const CAR_HALF = { w: 1.1, l: 2.2 };
// Xe chạy được nên vị trí nằm ở Game, không phải hằng số: h = hướng (0 = đầu xe quay về nam, +z),
// v = tốc độ (m/s), roll = góc lăn bánh xe để vẽ.
export type CarPose = { x: number; z: number; h: number; v: number; roll: number };

// Đổi toạ độ cục bộ của xe (lx ngang thân xe, lz dọc thân xe) ra toạ độ thế giới.
export function carToWorld(car: CarPose, lx: number, lz: number): [number, number] {
  const s = Math.sin(car.h);
  const c = Math.cos(car.h);
  return [car.x + lx * c + lz * s, car.z - lx * s + lz * c];
}

// Đẩy hình tròn (x, z, bán kính r) ra khỏi thân xe đang đỗ/chạy ở bất kỳ hướng nào.
export function pushOutOfCar(car: CarPose, x: number, z: number, r: number): [number, number] {
  const s = Math.sin(car.h);
  const c = Math.cos(car.h);
  const dx = x - car.x;
  const dz = z - car.z;
  // Đổi sang hệ toạ độ của xe.
  let lx = dx * c - dz * s;
  let lz = dx * s + dz * c;
  const { w, l } = CAR_HALF;
  if (Math.abs(lx) > w + r || Math.abs(lz) > l + r) return [x, z];
  const cx = Math.max(-w, Math.min(lx, w));
  const cz = Math.max(-l, Math.min(lz, l));
  const ex = lx - cx;
  const ez = lz - cz;
  const d2 = ex * ex + ez * ez;
  if (d2 >= r * r) return [x, z];
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    lx = cx + (ex / d) * r;
    lz = cz + (ez / d) * r;
  } else if (w - Math.abs(lx) < l - Math.abs(lz)) lx = Math.sign(lx || 1) * (w + r);
  else lz = Math.sign(lz || 1) * (l + r);
  return carToWorld(car, lx, lz);
}
export const PORCH_COLUMNS: [number, number][] = [
  [-7.6, 15.6],
  [-2.6, 15.6],
  [4.6, 15.6],
  [9.6, 15.6],
];
export const TOWERS: [number, number][] = [
  [HOUSE.x0, HOUSE.z0],
  [HOUSE.x1, HOUSE.z0],
  [HOUSE.x0, HOUSE.z1],
  [HOUSE.x1, HOUSE.z1],
];
export const TOWER_R = 2.2;
export const TREES: [number, number, number][] = [
  [-30, -16, 1.3],
  [-36, -4, 1],
  [-10, -22, 1.2],
  [6, -22, 1],
  [22, -20, 1.3],
  [36, -14, 1.1],
  [37, 4, 1],
  [36, 20, 1.2],
  [20, 34, 1],
  [-20, 36, 1.1],
  [-34, 36, 0.9],
  [-38, 8, 1],
  [10, 33, 0.9],
  [-6, 34, 1],
];

// ---------- Va chạm (hình tròn nhân vật vs hộp chữ nhật) ----------
export const PLAYER_R = 0.32;

function sq(x: number, z: number, h: number): Rect {
  return { x0: x - h, x1: x + h, z0: z - h, z1: z + h };
}

export function garageWalls(): Rect[] {
  const t = 0.15;
  const { x0, x1, z0, z1 } = GARAGE;
  return [
    { x0, x1, z0: z0 - t, z1: z0 + t },
    { x0: x0 - t, x1: x0 + t, z0, z1 },
    { x0: x1 - t, x1: x1 + t, z0, z1 },
    { x0, x1: GARAGE_DOOR.x0, z0: z1 - t, z1: z1 + t },
    { x0: GARAGE_DOOR.x1, x1, z0: z1 - t, z1: z1 + t },
  ];
}

// Đồ nội thất lớn mà nhân vật không đi xuyên qua được (giường, sofa, bàn, bếp...).
export const FURNITURE_BLOCKS: Record<Floor, Rect[]> = {
  0: [
    // Bếp
    { x0: -16, x1: -15.2, z0: -10, z1: -1 },
    { x0: -16, x1: -8, z0: -10, z1: -9.2 },
    { x0: -13, x1: -9.4, z0: -6.4, z1: -5 },
    { x0: -13.8, x1: -9.2, z0: -2.4, z1: 0.4 },
    // Phòng ngủ khách
    { x0: -16, x1: -12.3, z0: 4.6, z1: 7.4 },
    { x0: -11, x1: -8, z0: 2, z1: 2.8 },
    // Sảnh: bàn console + đàn piano
    { x0: 2, x1: 4, z0: -10, z1: -9.4 },
    { x0: 6, x1: 8.6, z0: -8.6, z1: -6.2 },
    // Phòng khách
    { x0: -3.2, x1: 2.2, z0: 3.4, z1: 4.4 },
    { x0: -1.8, x1: 0.8, z0: 0.8, z1: 2 },
    { x0: -3, x1: 2, z0: -3, z1: -2.4 },
    { x0: -5, x1: -4.5, z0: 1.5, z1: 4.5 },
    // Karaoke
    { x0: 14.8, x1: 16, z0: 0.5, z1: 7.5 },
    { x0: 8, x1: 9, z0: 1, z1: 4.8 },
    { x0: 10, x1: 11.2, z0: 2, z1: 4.5 },
  ],
  1: [
    // Phòng ngủ chính
    { x0: -11.5, x1: -7.5, z0: -10, z1: -5.4 },
    { x0: -15.9, x1: -14.9, z0: -9.5, z1: -6 },
    { x0: -5.8, x1: -3.4, z0: -10, z1: -9.3 },
    { x0: -15.6, x1: -14.5, z0: -5, z1: -3 },
    // Phòng tắm
    { x0: -3, x1: 0.6, z0: -10, z1: -8.4 },
    { x0: 2.4, x1: 4, z0: -10, z1: -8.4 },
    { x0: 3.3, x1: 4, z0: -7, z1: -4.5 },
    { x0: -3, x1: -2.3, z0: -3.4, z1: -2.6 },
    // Sảnh tầng 2
    { x0: 6, x1: 8.4, z0: -10, z1: -9.4 },
    // Phòng làm việc Em: bàn, giường đơn, kệ sách
    { x0: -14, x1: -11, z0: 9, z1: 10 },
    { x0: -16, x1: -14.3, z0: 1, z1: 3.45 },
    { x0: -15.9, x1: -15.3, z0: 4.5, z1: 7.5 },
    // Phòng làm việc Anh (ngay cạnh, thông cửa với phòng Em): bàn, giường đơn, kệ sách
    { x0: -7, x1: -4, z0: 9, z1: 10 },
    { x0: -3.7, x1: -2, z0: 1, z1: 3.45 },
    { x0: -2.7, x1: -2, z0: 4.5, z1: 7.5 },
    // Phòng sinh hoạt
    { x0: -2, x1: -1, z0: 3, z1: 7 },
    { x0: 0.2, x1: 1.4, z0: 4.2, z1: 5.4 },
    // Phòng thay đồ
    { x0: 4.1, x1: 4.7, z0: 2, z1: 9 },
    { x0: 9.3, x1: 9.9, z0: 2, z1: 9 },
    { x0: 6, x1: 8, z0: 4.5, z1: 6.5 },
    // Phòng ngủ xanh
    { x0: 11, x1: 15, z0: 5.6, z1: 10 },
    { x0: 10, x1: 10.7, z0: 2, z1: 4.5 },
    // Ban công: bàn ăn + ghế, ghế ngắm pháo hoa, bếp nướng
    { x0: -6.4, x1: -0.6, z0: 11.4, z1: 14.4 },
    { x0: 3, x1: 7.5, z0: 13, z1: 15.2 },
    { x0: 8, x1: 9, z0: 10.5, z1: 11.5 },
  ],
};

const boxCache = new Map<string, Rect[]>();

function boxes(floor: Floor, stairs: boolean): Rect[] {
  const key = stairs ? "s" : String(floor);
  let list = boxCache.get(key);
  if (!list) {
    list = buildBoxes(floor, stairs);
    boxCache.set(key, list);
  }
  return list;
}

function buildBoxes(floor: Floor, stairs: boolean): Rect[] {
  if (stairs) return [...WALLS.filter((w) => w.floor === 0 && w.outer), STAIR_RAIL];
  const list: Rect[] = [...WALLS.filter((w) => w.floor === floor), ...RAILS.filter((r) => r.floor === floor), ...FURNITURE_BLOCKS[floor]];
  if (floor === 0) {
    list.push(...GARDEN_BEDS, ...garageWalls());
    for (const [tx, tz] of TOWERS) list.push(sq(tx, tz, TOWER_R * 0.8));
    for (const [tx, tz] of TREES) list.push(sq(tx, tz, 0.4));
    for (const [cx, cz] of PORCH_COLUMNS) list.push(sq(cx, cz, 0.3));
    for (const [cx, cz] of GAZEBO_POSTS) list.push(sq(cx, cz, 0.15));
    list.push(sq(FOUNTAIN.x, FOUNTAIN.z, FOUNTAIN.r * 0.8));
    list.push(sq(POND.x, POND.z, POND.r * 0.8));
    list.push(sq(GAZEBO.x, GAZEBO.z, 0.8)); // bàn trà
    list.push(sq(SWING.x - 1.6, SWING.z, 0.2), sq(SWING.x + 1.6, SWING.z, 0.2));
  } else {
    // Tầng 2 ngoài nhà chỉ có ban công — chặn phần còn lại phía nam tường nhà.
    list.push({ x0: -50, x1: BALCONY.x0 - 0.1, z0: HOUSE.z1, z1: 50 });
    list.push({ x0: BALCONY.x1 + 0.1, x1: 50, z0: HOUSE.z1, z1: 50 });
  }
  return list;
}

// Đẩy vị trí (x, z) ra khỏi mọi hộp va chạm — trượt dọc tường thay vì dừng hẳn.
export function resolve(x: number, z: number, floor: Floor, stairs: boolean, r = PLAYER_R): [number, number] {
  for (let iter = 0; iter < 3; iter++) {
    for (const b of boxes(floor, stairs)) {
      if (x < b.x0 - r || x > b.x1 + r || z < b.z0 - r || z > b.z1 + r) continue;
      const cx = Math.max(b.x0, Math.min(x, b.x1));
      const cz = Math.max(b.z0, Math.min(z, b.z1));
      const dx = x - cx;
      const dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          x = cx + (dx / d) * r;
          z = cz + (dz / d) * r;
        } else {
          // Tâm nằm hẳn trong hộp: đẩy ra cạnh gần nhất.
          const pushes = [x - b.x0, b.x1 - x, z - b.z0, b.z1 - z];
          const m = Math.min(...pushes);
          if (m === pushes[0]) x = b.x0 - r;
          else if (m === pushes[1]) x = b.x1 + r;
          else if (m === pushes[2]) z = b.z0 - r;
          else z = b.z1 + r;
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

function near(x: number, z: number, cx: number, cz: number, r: number) {
  return Math.hypot(x - cx, z - cz) <= r;
}

export function locate(x: number, z: number, floor: Floor): { name: string; emoji: string; id: string } {
  if (!insideHouse(x, z)) {
    if (floor === 1) return { id: "ban-cong", name: "Ban công", emoji: "🎆" };
    if (inRect(GARDEN, x, z)) return { id: "vuon", name: "Vườn rau", emoji: "🥬" };
    if (inRect(GARAGE, x, z)) return { id: "gara", name: "Gara", emoji: "🚗" };
    if (near(x, z, GAZEBO.x, GAZEBO.z, GAZEBO.r + 0.5)) return { id: "choi-tra", name: "Chòi uống trà", emoji: "🍵" };
    if (near(x, z, FOUNTAIN.x, FOUNTAIN.z, FOUNTAIN.r + 2)) return { id: "dai-phun-nuoc", name: "Đài phun nước", emoji: "⛲" };
    if (near(x, z, SWING.x, SWING.z, 3)) return { id: "xich-du", name: "Xích đu", emoji: "🌿" };
    return { id: "san", name: "Sân nhà", emoji: "🌳" };
  }
  if (onStairs(x, z)) return { id: "cau-thang", name: "Cầu thang", emoji: "🪜" };
  const room = ROOMS.find((r) => r.floor === floor && inRect(r, x, z));
  return room ? { id: room.id, name: room.name, emoji: room.emoji } : { id: "nha", name: "Trong nhà", emoji: "🏠" };
}

// Đoạn tường (đã cắt lỗ cửa) nằm trên mỗi cạnh của phòng → dán "giấy tường" riêng từng phòng
// ở mặt trong, nên 2 phòng cạnh nhau có màu tường khác nhau dù chung 1 bức tường.
export type Panel = Rect & { color: string; floor: Floor };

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

// ---------- Điểm tương tác ----------
// at: chỗ phải đứng gần để hiện nút (cũng là chỗ đứng dậy); pose: vị trí + hướng khi đang làm.
// y của pose tính từ mặt sàn tầng đó. pair: chỗ bên cạnh để người kia ngồi/nằm cùng.
// Hướng (rot): 0 = quay mặt về nam (+z), π = về bắc, π/2 = về đông, -π/2 = về tây.
export type SpotKind = "sit" | "lie" | "sing" | "water" | "swing" | "tea" | "drive";
export type Spot = {
  id: string;
  kind: SpotKind;
  label: string;
  floor: Floor;
  at: [number, number];
  pose: { x: number; z: number; y: number; rot: number };
  pair?: string;
};

const N = Math.PI;
const E = Math.PI / 2;
const W = -Math.PI / 2;

function spot(id: string, kind: SpotKind, label: string, floor: Floor, at: [number, number], pose: [number, number, number, number], pair?: string): Spot {
  return { id, kind, label, floor, at, pose: { x: pose[0], z: pose[1], y: pose[2], rot: pose[3] }, pair };
}

const SOFA_Y = 0.12;
const CHAIR_Y = 0.04;
const BED_Y = 0.82;

// Khi nằm, đầu nhân vật nằm về phía -z cục bộ — rot chọn để đầu hướng vào đầu giường.
export const SPOTS: Spot[] = [
  // Phòng khách: sofa hướng về TV
  spot("sofa-1", "sit", "🛋️ Ngồi sofa", 0, [-1.6, 2.7], [-1.6, 3.8, SOFA_Y, N], "sofa-2"),
  spot("sofa-2", "sit", "🛋️ Ngồi sofa", 0, [0.4, 2.7], [0.4, 3.8, SOFA_Y, N], "sofa-1"),
  // Karaoke
  spot("mic-1", "sing", "🎤 Cầm mic hát", 0, [13.2, 4.4], [13.7, 4.4, 0, E], "mic-2"),
  spot("mic-2", "sing", "🎤 Cầm mic hát", 0, [13.2, 2.9], [13.7, 2.9, 0, E], "mic-1"),
  spot("sofa-k1", "sit", "🛋️ Ngồi nghe hát", 0, [9.6, 2.6], [8.65, 2.6, SOFA_Y, E], "sofa-k2"),
  spot("sofa-k2", "sit", "🛋️ Ngồi nghe hát", 0, [9.6, 3.9], [8.65, 3.9, SOFA_Y, E], "sofa-k1"),
  // Phòng ngủ chính: đầu giường ở tường bắc
  spot("giuong-1", "lie", "🛏️ Nằm giường", 1, [-12.1, -6.5], [-10.4, -7.9, BED_Y, 0], "giuong-2"),
  spot("giuong-2", "lie", "🛏️ Nằm giường", 1, [-6.9, -6.5], [-8.6, -7.9, BED_Y, 0], "giuong-1"),
  // Phòng ngủ xanh: đầu giường ở tường nam
  spot("giuong-x1", "lie", "🛏️ Nằm giường", 1, [10.5, 6.5], [12.1, 8.1, BED_Y, N], "giuong-x2"),
  spot("giuong-x2", "lie", "🛏️ Nằm giường", 1, [15.5, 6.5], [13.9, 8.1, BED_Y, N], "giuong-x1"),
  // Giường đơn trong 2 phòng làm việc (đầu giường ở tường bắc)
  spot("giuong-em", "lie", "😴 Nằm nghỉ một chút", 1, [-13.6, 2.4], [-15.15, 2.85, BED_Y, 0], "giuong-anh"),
  spot("giuong-anh", "lie", "😴 Nằm nghỉ một chút", 1, [-4.4, 2.4], [-2.95, 2.85, BED_Y, 0], "giuong-em"),
  // Phòng ngủ khách: đầu giường ở tường tây
  spot("giuong-k1", "lie", "🛏️ Nằm giường", 0, [-11.6, 3.9], [-14, 5.4, BED_Y, E], "giuong-k2"),
  spot("giuong-k2", "lie", "🛏️ Nằm giường", 0, [-11.6, 6.9], [-14, 6.6, BED_Y, E], "giuong-k1"),
  // Bồn tắm (đầu về phía tây)
  spot("bon-tam", "lie", "🛁 Ngâm bồn tắm", 1, [-1.2, -7.6], [-0.3, -9.15, 0.35, E]),
  // Bàn làm việc
  spot("ban-em", "sit", "💻 Ngồi làm việc", 1, [-12.5, 7.6], [-12.5, 8.5, CHAIR_Y, 0], "ban-anh"),
  spot("ban-anh", "sit", "💻 Ngồi làm việc", 1, [-5.5, 7.6], [-5.5, 8.5, CHAIR_Y, 0], "ban-em"),
  // Phòng sinh hoạt
  spot("sofa-s1", "sit", "🛋️ Ngồi sofa", 1, [-0.3, 4.3], [-1.35, 4.3, SOFA_Y, E], "sofa-s2"),
  spot("sofa-s2", "sit", "🛋️ Ngồi sofa", 1, [-0.3, 5.7], [-1.35, 5.7, SOFA_Y, E], "sofa-s1"),
  // Ban công: bàn ăn ngoài trời + ghế ngắm pháo hoa
  spot("an-1", "sit", "🍰 Ngồi ăn uống", 1, [-4.5, 10.8], [-4.5, 11.75, CHAIR_Y, 0], "an-2"),
  spot("an-2", "sit", "🍰 Ngồi ăn uống", 1, [-4.5, 15.3], [-4.5, 14.05, CHAIR_Y, N], "an-1"),
  spot("ngam-1", "sit", "🎆 Ngồi ngắm pháo hoa", 1, [4, 12.2], [4, 14.0, 0.1, 0], "ngam-2"),
  spot("ngam-2", "sit", "🎆 Ngồi ngắm pháo hoa", 1, [6.5, 12.2], [6.5, 14.0, 0.1, 0], "ngam-1"),
  // Ngoài sân
  spot("xich-du-1", "swing", "🌿 Ngồi xích đu", 0, [SWING.x - 0.5, SWING.z + 1.2], [SWING.x - 0.5, SWING.z, 0.06, 0], "xich-du-2"),
  spot("xich-du-2", "swing", "🌿 Ngồi xích đu", 0, [SWING.x + 0.5, SWING.z + 1.2], [SWING.x + 0.5, SWING.z, 0.06, 0], "xich-du-1"),
  spot("tra-1", "tea", "🍵 Ngồi uống trà", 0, [GAZEBO.x - 1, GAZEBO.z + 1.6], [GAZEBO.x - 1.25, GAZEBO.z, 0.24, E], "tra-2"),
  spot("tra-2", "tea", "🍵 Ngồi uống trà", 0, [GAZEBO.x + 1, GAZEBO.z + 1.6], [GAZEBO.x + 1.25, GAZEBO.z, 0.24, W], "tra-1"),
  spot("xe", "drive", "🚗 Lái xe", 0, [CAR.x - 1.9, CAR.z - 0.4], [CAR.x - 0.42, CAR.z - 0.3, 0.02, 0], "xe-2"),
  spot("xe-2", "drive", "🚗 Ngồi ghế phụ", 0, [CAR.x + 1.9, CAR.z - 0.4], [CAR.x + 0.42, CAR.z - 0.3, 0.02, 0], "xe"),
  ...GARDEN_BEDS.map((b, i) =>
    spot(`tuoi-${i}`, "water", "🚿 Tưới rau", 0, [(b.x0 + b.x1) / 2, b.z1 + 0.7], [(b.x0 + b.x1) / 2, b.z1 + 0.7, 0, N])
  ),
];

export const SPOT_BY_ID = new Map(SPOTS.map((s) => [s.id, s]));

export function spotKind(id: string | null): SpotKind | null {
  return id ? (SPOT_BY_ID.get(id)?.kind ?? null) : null;
}

// Hoạt động "mang theo được": vừa cầm mic / bình tưới vừa đi lại.
export function roams(id: string | null): boolean {
  const k = spotKind(id);
  return k === "sing" || k === "water";
}

// Hoạt động chỉ dừng khi bấm F lần nữa (bấm đi không làm dừng): lái/ngồi xe, hát, tưới.
export function sticky(id: string | null): boolean {
  return roams(id) || spotKind(id) === "drive";
}

// ---------- Khung ảnh kỷ niệm treo tường ----------
// p: tâm khung (y tính từ sàn tầng), ry: hướng mặt ảnh, w/h: kích thước ảnh.
export type PhotoSlot = { id: string; floor: Floor; p: [number, number, number]; ry: number; w: number; h: number };

export const PHOTO_SLOTS: PhotoSlot[] = [
  // Phòng khách — tường giáp karaoke
  { id: "khach-1", floor: 0, p: [6.87, 1.8, -0.4], ry: -Math.PI / 2, w: 1.1, h: 0.8 },
  { id: "khach-2", floor: 0, p: [6.87, 2.0, 1.3], ry: -Math.PI / 2, w: 1.1, h: 0.8 },
  { id: "khach-3", floor: 0, p: [6.87, 1.8, 3.0], ry: -Math.PI / 2, w: 1.1, h: 0.8 },
  // Hành lang tầng 2 — tường z = 1, mặt hướng về hành lang (bắc)
  ...[-14.6, -10.2, -8, -3.3, 4.9, 9.5, 11.1, 14.9].map((x, i) => ({
    id: `hl-${i + 1}`,
    floor: 1 as Floor,
    p: [x, 1.75 + (i % 2) * 0.2, 0.87] as [number, number, number],
    ry: Math.PI,
    w: 0.9,
    h: 0.7,
  })),
  // Phòng ngủ
  { id: "ngu-1", floor: 1, p: [-15.87, 1.9, -4], ry: Math.PI / 2, w: 1.4, h: 1 },
  { id: "ngu-2", floor: 1, p: [-13.5, 1.8, -2.13], ry: Math.PI, w: 1.1, h: 0.8 },
  { id: "ngu-3", floor: 1, p: [-5.5, 1.8, -2.13], ry: Math.PI, w: 1.1, h: 0.8 },
];

export const PHOTO_SLOT_IDS = new Set(PHOTO_SLOTS.map((s) => s.id));
