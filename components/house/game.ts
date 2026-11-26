import * as THREE from "three";
import type { Body } from "./Character";
import { FLOOR_H, GATE_X, STAIRS, insideHouse, locate, onStairs, resolve, stairT } from "./layout";

export type Role = "nam" | "nu";
export type Loc = { id: string; name: string; emoji: string; floor: 0 | 1 };
type Input = { x: number; y: number; run: boolean };
type Crumb = { x: number; z: number; y: number; floor: 0 | 1; stairs: boolean };

const WALK = 3.2;
const RUN = 5.6;

function newBody(x: number, z: number): Body {
  return { x, z, y: 0, rot: Math.PI, speed: 0, floor: 0, stairs: false, stuck: 0 };
}

// Di chuyển 1 nhân vật có va chạm + xử lý lên/xuống cầu thang.
function stepBody(b: Body, dx: number, dz: number) {
  const [x, z] = resolve(b.x + dx, b.z + dz, b.floor, b.stairs);
  const was = b.stairs;
  b.x = x;
  b.z = z;
  b.stairs = onStairs(x, z);
  if (b.stairs) {
    b.y = FLOOR_H * stairT(z);
  } else {
    if (was) b.floor = z >= STAIRS.zTop ? 1 : 0;
    b.y = b.floor * FLOOR_H;
  }
}

function approach(cur: number, target: number, rate: number) {
  return cur + (target - cur) * Math.min(1, rate);
}

// Toàn bộ trạng thái thay đổi theo từng khung hình (vị trí, input, camera) nằm ở đây, ngoài React —
// React chỉ dựng cảnh 1 lần, còn vòng lặp useFrame gọi tick() để cập nhật.
export class Game {
  bodies: Record<Role, Body> = { nam: newBody(GATE_X + 0.6, 22), nu: newBody(GATE_X - 0.6, 22.6) };
  controlled: Role;
  private trail: Crumb[] = [];
  private keys: Input = { x: 0, y: 0, run: false };
  private joy: Input = { x: 0, y: 0, run: false };
  yaw = 0;
  private yawTarget = 0;
  private zoom = 1;
  private look = new THREE.Vector3(GATE_X, 1, 22);
  private lastLoc = "";

  constructor(controlled: Role) {
    this.controlled = controlled;
  }

  setControlled(r: Role) {
    if (r === this.controlled) return;
    this.controlled = r;
    this.trail = [];
  }
  setKeys(x: number, y: number, run: boolean) {
    this.keys = { x, y, run };
  }
  setJoy(x: number, y: number, run: boolean) {
    this.joy = { x, y, run };
  }
  rotate(delta: number) {
    this.yawTarget += delta;
  }
  zoomBy(f: number) {
    this.zoom = Math.min(2.6, Math.max(0.55, this.zoom * f));
  }

  get player() {
    return this.bodies[this.controlled];
  }

  tick(dt: number) {
    const P = this.player;
    const Q = this.bodies[this.controlled === "nam" ? "nu" : "nam"];
    this.yaw = approach(this.yaw, this.yawTarget, dt * 8);

    // --- Người chơi ---
    let ix = this.keys.x + this.joy.x;
    let iy = this.keys.y + this.joy.y;
    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }
    const run = this.keys.run || this.joy.run;
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);
    const mx = cy * ix - sy * iy;
    const mz = -sy * ix - cy * iy;
    const mag = Math.min(1, len);
    const speed = (run ? RUN : WALK) * mag;
    if (mag > 0.05) {
      stepBody(P, mx * speed * dt, mz * speed * dt);
      P.rot = Math.atan2(mx, mz);
    }
    P.speed = approach(P.speed, mag > 0.05 ? (run ? 1 : 0.75) * mag : 0, dt * 10);

    // --- Dấu chân để người kia đi theo đúng đường (qua cửa, lên cầu thang) ---
    const tr = this.trail;
    const last = tr[tr.length - 1];
    if (!last || Math.hypot(last.x - P.x, last.z - P.z) > 0.2 || last.floor !== P.floor) {
      tr.push({ x: P.x, z: P.z, y: P.y, floor: P.floor, stairs: P.stairs });
      if (tr.length > 300) tr.shift();
    }

    // --- Người còn lại đi theo sau ~1.3m ---
    let acc = 0;
    let target: Crumb | null = null;
    for (let i = tr.length - 1; i > 0; i--) {
      acc += Math.hypot(tr[i].x - tr[i - 1].x, tr[i].z - tr[i - 1].z);
      if (acc >= 1.3) {
        target = tr[i - 1];
        break;
      }
    }
    if (target) {
      const dx = target.x - Q.x;
      const dz = target.z - Q.z;
      const d = Math.hypot(dx, dz);
      const differentLevel = !Q.stairs && !target.stairs && Q.floor !== target.floor;
      if (d > 7 || differentLevel || Q.stuck > 1.2) {
        Object.assign(Q, { x: target.x, z: target.z, y: target.y, floor: target.floor, stairs: target.stairs, stuck: 0 });
      } else if (d > 0.15) {
        const sp = Math.min(RUN, d * 4);
        const step = Math.min(d, sp * dt);
        const bx = Q.x;
        const bz = Q.z;
        stepBody(Q, (dx / d) * step, (dz / d) * step);
        Q.stuck = Math.hypot(Q.x - bx, Q.z - bz) < step * 0.3 ? Q.stuck + dt : 0;
        Q.rot = Math.atan2(dx, dz);
        Q.speed = approach(Q.speed, Math.min(1, sp / WALK) * 0.8, dt * 8);
        return;
      }
    }
    Q.speed = approach(Q.speed, 0, dt * 8);
  }

  inside() {
    return insideHouse(this.player.x, this.player.z);
  }

  upperVisible() {
    const P = this.player;
    return this.inside() && (P.floor === 1 || (P.stairs && P.y > FLOOR_H * 0.6));
  }

  // Camera nhìn chéo từ trên xuống, bám theo người chơi.
  placeCamera(camera: THREE.Camera, dt: number) {
    const P = this.player;
    const inside = this.inside();
    const dist = (inside ? 7.5 : 11) * this.zoom;
    const height = (inside ? 9.5 : 8.5) * this.zoom;
    this.look.lerp(new THREE.Vector3(P.x, P.y + 0.8, P.z), Math.min(1, dt * 6));
    const want = new THREE.Vector3(
      this.look.x + Math.sin(this.yaw) * dist,
      this.look.y + height,
      this.look.z + Math.cos(this.yaw) * dist
    );
    camera.position.lerp(want, Math.min(1, dt * 5));
    camera.lookAt(this.look);
  }

  // Mặt trời đi theo người chơi để bóng đổ luôn sắc nét quanh nhân vật.
  placeSun(sun: THREE.DirectionalLight) {
    const P = this.player;
    sun.position.set(P.x + 14, 26, P.z + 10);
    sun.target.position.set(P.x, 0, P.z);
    sun.target.updateMatrixWorld();
  }

  // Bảng tên là thẻ DOM nằm đè lên canvas, mỗi khung hình chiếu toạ độ đỉnh đầu ra màn hình.
  private labels: Partial<Record<Role, HTMLElement | null>> = {};
  setLabel(r: Role, el: HTMLElement | null) {
    this.labels[r] = el;
  }
  placeLabels(camera: THREE.Camera, w: number, h: number) {
    const v = new THREE.Vector3();
    for (const r of ["nam", "nu"] as Role[]) {
      const el = this.labels[r];
      if (!el) continue;
      const b = this.bodies[r];
      v.set(b.x, b.y + 1.9, b.z).project(camera);
      if (v.z > 1) {
        el.style.display = "none";
        continue;
      }
      el.style.display = "";
      el.style.transform = `translate(-50%, -100%) translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
    }
  }

  head() {
    const P = this.player;
    return new THREE.Vector3(P.x, P.y + 1.1, P.z);
  }

  // Trả về vị trí mới nếu người chơi vừa đổi phòng/khu vực, không thì null.
  locationChange(): Loc | null {
    const P = this.player;
    const loc = locate(P.x, P.z, P.floor);
    const key = `${loc.id}|${P.floor}`;
    if (key === this.lastLoc) return null;
    this.lastLoc = key;
    return { ...loc, floor: P.floor };
  }
}
