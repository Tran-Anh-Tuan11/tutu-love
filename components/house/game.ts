import * as THREE from "three";
import type { Body } from "./Character";
import {
  FLOOR_H,
  GARAGE,
  GATE_X,
  HOUSE,
  PHOTO_SLOTS,
  SPOT_BY_ID,
  SPOTS,
  STAIRS,
  YARD,
  inRect,
  insideHouse,
  locate,
  onStairs,
  resolve,
  stairT,
  type Floor,
  type Spot,
} from "./layout";

export type Role = "nam" | "nu";
export type Loc = { id: string; name: string; emoji: string; floor: Floor };
export type SkyMode = "auto" | "day" | "night";
export type Prompt =
  | { type: "spot"; id: string; label: string }
  | { type: "stand"; label: string }
  | { type: "dog"; idx: number; label: string }
  | { type: "photo"; id: string; label: string };
export type NetState = { x: number; z: number; y: number; rot: number; floor: Floor; stairs: boolean; action: string | null };

type Input = { x: number; y: number; run: boolean };
type Crumb = { x: number; z: number; y: number; floor: Floor; stairs: boolean };

export type Dog = {
  name: string;
  kind: "golden" | "malamute";
  x: number;
  z: number;
  rot: number;
  speed: number;
  tx: number;
  tz: number;
  wait: number;
  follow: boolean;
  followT: number;
  petT: number;
  stuck: number;
  visible: boolean;
};

const WALK = 3.2;
const RUN = 5.6;

function newBody(x: number, z: number): Body {
  return { x, z, y: 0, rot: Math.PI, speed: 0, floor: 0, stairs: false, stuck: 0, action: null, visible: true };
}

function newDog(name: string, kind: Dog["kind"], x: number, z: number): Dog {
  return { name, kind, x, z, rot: 0, speed: 0, tx: x, tz: z, wait: 1, follow: false, followT: 6, petT: 0, stuck: 0, visible: true };
}

// Di chuyển 1 nhân vật có va chạm + xử lý lên/xuống cầu thang.
function stepBody(b: Body, dx: number, dz: number) {
  const [x, z] = resolve(b.x + dx, b.z + dz, b.floor, b.stairs);
  const was = b.stairs;
  b.x = x;
  b.z = z;
  b.stairs = onStairs(x, z) && (b.floor === 0 || was || z > STAIRS.zTop - 0.6);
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

function angleLerp(cur: number, target: number, rate: number) {
  const d = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
  return cur + d * Math.min(1, rate);
}

// Toàn bộ trạng thái thay đổi theo từng khung hình (vị trí, input, camera, chó, người kia...)
// nằm ở đây, ngoài React — React chỉ dựng cảnh, vòng lặp useFrame gọi tick().
export class Game {
  bodies: Record<Role, Body> = { nam: newBody(GATE_X + 0.6, 36), nu: newBody(GATE_X - 0.6, 36.6) };
  dogs: Dog[] = [newDog("Mochi", "golden", 6, 22), newDog("Bông", "malamute", -6, 20)];
  controlled: Role;
  skyMode: SkyMode = "auto";
  night = 0; // 0 ngày → 1 đêm, Sky cập nhật
  skyLook = false;
  // Chế độ chung: người kia (khi chưa online) đi theo + ngồi/nằm cùng. Tắt = mỗi người di chuyển riêng.
  together = false;
  // Chỗ người kia đang ngồi cùng mình (để đứng dậy cùng lúc).
  private pairSpot: string | null = null; // bật tay chế độ ngắm trời (camera ngước lên xem pháo hoa)
  photosFilled = new Set<string>();
  prompt: Prompt | null = null;
  yaw = 0;
  private trail: Crumb[] = [];
  private keys: Input = { x: 0, y: 0, run: false };
  private joy: Input = { x: 0, y: 0, run: false };
  private yawTarget = 0;
  private zoom = 1;
  private look = new THREE.Vector3(GATE_X, 1, 36);
  private lastLoc = "";
  private lastPrompt = "";
  // Người kia đang online: vị trí lấy từ server thay vì tự đi theo.
  private remote: NetState | null = null;

  constructor(controlled: Role) {
    this.controlled = controlled;
  }

  get player() {
    return this.bodies[this.controlled];
  }
  get partner() {
    return this.bodies[this.controlled === "nam" ? "nu" : "nam"];
  }
  get partnerOnline() {
    return this.remote !== null;
  }

  setControlled(r: Role) {
    if (r === this.controlled) return;
    this.controlled = r;
    this.trail = [];
    this.pairSpot = null;
    // Nhân vật vừa nhận điều khiển đứng yên (không còn tự đi theo người kia).
    this.player.speed = 0;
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
  setTogether(on: boolean) {
    this.together = on;
    this.trail = [];
    if (!on) this.pairSpot = null;
  }
  setSkyMode(m: SkyMode) {
    this.skyMode = m;
  }
  setPhotosFilled(slots: Iterable<string>) {
    this.photosFilled = new Set(slots);
  }
  markPhoto(slot: string) {
    this.photosFilled.add(slot);
  }
  setRemote(s: NetState | null) {
    if (s && !this.remote) {
      // Vừa online: đặt thẳng vào vị trí thật, không trượt từ chỗ cũ.
      Object.assign(this.partner, { x: s.x, z: s.z, y: s.y, rot: s.rot, floor: s.floor, stairs: s.stairs, action: s.action });
    }
    if (!s && this.remote) {
      // Vừa offline: đứng dậy và quay lại đi theo người chơi.
      this.partner.action = null;
      this.trail = [];
    }
    this.remote = s;
  }

  // Trạng thái gửi lên server cho máy kia.
  snapshot(): NetState {
    const P = this.player;
    return { x: P.x, z: P.z, y: P.y, rot: P.rot, floor: P.floor, stairs: P.stairs, action: P.action };
  }

  // ---------- Hành động (ngồi / nằm / hát / tưới...) ----------

  private occupied(id: string) {
    return this.partner.action === id;
  }

  private startAction(b: Body, s: Spot) {
    b.action = s.id;
    b.x = s.pose.x;
    b.z = s.pose.z;
    b.y = s.floor * FLOOR_H + s.pose.y;
    b.rot = s.pose.rot;
    b.floor = s.floor;
    b.stairs = false;
    b.speed = 0;
  }

  private endAction(b: Body) {
    const s = b.action ? SPOT_BY_ID.get(b.action) : null;
    b.action = null;
    if (!s) return;
    b.x = s.at[0];
    b.z = s.at[1];
    b.y = s.floor * FLOOR_H;
    b.floor = s.floor;
  }

  // Người chơi đứng dậy; người kia chỉ đứng dậy theo nếu đang ngồi/nằm cùng (chế độ chung).
  private standUp() {
    this.endAction(this.player);
    const Q = this.partner;
    if (!this.remote && this.pairSpot && Q.action === this.pairSpot) this.endAction(Q);
    this.pairSpot = null;
  }

  // Bấm nút tương tác. Trả về id khung ảnh nếu cần mở chọn ảnh.
  act(): { photo: string } | null {
    const p = this.computePrompt();
    if (!p) return null;
    const P = this.player;
    if (p.type === "stand") {
      this.standUp();
    } else if (p.type === "spot") {
      const s = SPOT_BY_ID.get(p.id);
      if (!s) return null;
      this.startAction(P, s);
      if (s.id.startsWith("ngam") || s.kind === "swing" || s.kind === "tea") {
        // Xoay camera ra sau lưng để nhìn cùng hướng với nhân vật.
        const want = s.pose.rot + Math.PI;
        this.yawTarget = this.yaw + Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
      }
      // Người kia (khi chưa online) ngồi/nằm cùng ở chỗ bên cạnh.
      const pair = s.pair ? SPOT_BY_ID.get(s.pair) : null;
      if (!this.remote && this.together && pair && !this.occupied(pair.id)) {
        this.startAction(this.partner, pair);
        this.pairSpot = pair.id;
      }
    } else if (p.type === "dog") {
      const d = this.dogs[p.idx];
      if (d) d.petT = 2.5;
    } else if (p.type === "photo") {
      return { photo: p.id };
    }
    this.lastPrompt = "";
    return null;
  }

  private computePrompt(): Prompt | null {
    const P = this.player;
    if (P.action) return { type: "stand", label: "🙋 Đứng dậy" };
    if (P.stairs) return null;
    const outside = !insideHouse(P.x, P.z) && P.floor === 0;
    if (outside) {
      for (let i = 0; i < this.dogs.length; i++) {
        const d = this.dogs[i];
        if (Math.hypot(d.x - P.x, d.z - P.z) < 1.6) return { type: "dog", idx: i, label: `🐶 Vuốt ve ${d.name}` };
      }
    }
    let best: Spot | null = null;
    let bestD = 1.15;
    for (const s of SPOTS) {
      if (s.floor !== P.floor || this.occupied(s.id)) continue;
      const d = Math.hypot(s.at[0] - P.x, s.at[1] - P.z);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    if (best) return { type: "spot", id: best.id, label: best.label };
    for (const slot of PHOTO_SLOTS) {
      if (slot.floor !== P.floor) continue;
      const dx = P.x - slot.p[0];
      const dz = P.z - slot.p[2];
      const front = dx * Math.sin(slot.ry) + dz * Math.cos(slot.ry);
      if (front > 0.2 && front < 2.2 && Math.hypot(dx, dz) < 2.2) {
        return { type: "photo", id: slot.id, label: this.photosFilled.has(slot.id) ? "🖼️ Đổi ảnh kỷ niệm" : "🖼️ Treo ảnh kỷ niệm" };
      }
    }
    return null;
  }

  // Trả về prompt mới nếu vừa đổi (để HUD cập nhật nút), không thì undefined.
  promptChange(): Prompt | null | undefined {
    const p = this.computePrompt();
    // Luôn giữ prompt mới nhất (kể cả khi nhãn không đổi) để act() không dùng nhầm nút cũ.
    this.prompt = p;
    const key = p ? `${p.type}|${"id" in p ? p.id : ""}|${"idx" in p ? p.idx : ""}|${p.label}` : "";
    if (key === this.lastPrompt) return undefined;
    this.lastPrompt = key;
    return p;
  }

  // ---------- Vòng lặp chính ----------

  tick(dt: number) {
    const P = this.player;
    const Q = this.partner;
    this.yaw = approach(this.yaw, this.yawTarget, dt * 8);

    let ix = this.keys.x + this.joy.x;
    let iy = this.keys.y + this.joy.y;
    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }
    const mag = Math.min(1, len);
    const run = this.keys.run || this.joy.run;

    // Đang ngồi/nằm mà bấm đi → đứng dậy.
    if (P.action && mag > 0.3) this.standUp();

    if (mag > 0.3) this.skyLook = false;
    if (!P.action) {
      const sy = Math.sin(this.yaw);
      const cy = Math.cos(this.yaw);
      const mx = cy * ix - sy * iy;
      const mz = -sy * ix - cy * iy;
      const speed = (run ? RUN : WALK) * mag;
      if (mag > 0.05) {
        stepBody(P, mx * speed * dt, mz * speed * dt);
        P.rot = Math.atan2(mx, mz);
      }
      P.speed = approach(P.speed, mag > 0.05 ? (run ? 1 : 0.75) * mag : 0, dt * 10);
    }

    // Dấu chân để người kia đi theo đúng đường (qua cửa, lên cầu thang).
    const tr = this.trail;
    const last = tr[tr.length - 1];
    if (!P.action && (!last || Math.hypot(last.x - P.x, last.z - P.z) > 0.2 || last.floor !== P.floor)) {
      tr.push({ x: P.x, z: P.z, y: P.y, floor: P.floor, stairs: P.stairs });
      if (tr.length > 300) tr.shift();
    }

    if (this.remote) this.followRemote(Q, dt);
    else if (this.together && !Q.action) this.followTrail(Q, dt);
    else Q.speed = approach(Q.speed, 0, dt * 8);

    this.tickDogs(dt);
    this.updateVisibility();
  }

  private followRemote(Q: Body, dt: number) {
    const r = this.remote!;
    const d = Math.hypot(r.x - Q.x, r.z - Q.z);
    if (d > 6 || r.floor !== Q.floor || r.action !== Q.action) {
      Object.assign(Q, { x: r.x, z: r.z, y: r.y });
    } else {
      const bx = Q.x;
      const bz = Q.z;
      Q.x = approach(Q.x, r.x, dt * 8);
      Q.z = approach(Q.z, r.z, dt * 8);
      Q.y = approach(Q.y, r.y, dt * 8);
      const v = Math.hypot(Q.x - bx, Q.z - bz) / Math.max(dt, 1e-3);
      Q.speed = approach(Q.speed, Math.min(1, v / WALK) * 0.85, dt * 6);
    }
    Q.rot = r.action ? r.rot : angleLerp(Q.rot, r.rot, dt * 10);
    Q.floor = r.floor;
    Q.stairs = r.stairs;
    Q.action = r.action;
  }

  private followTrail(Q: Body, dt: number) {
    const tr = this.trail;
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

  // ---------- 2 chú chó: đi dạo quanh sân, thỉnh thoảng chạy theo người chơi ----------

  private pickDogTarget(d: Dog) {
    for (let i = 0; i < 20; i++) {
      const x = YARD.x0 + 3 + Math.random() * (YARD.x1 - YARD.x0 - 6);
      const z = YARD.z0 + 3 + Math.random() * (YARD.z1 - YARD.z0 - 6);
      if (insideHouse(x, z) || (Math.abs(x) < HOUSE.x1 + 3 && z > HOUSE.z0 - 2 && z < HOUSE.z1 + 7)) continue;
      if (inRect(GARAGE, x, z)) continue;
      const [rx, rz] = resolve(x, z, 0, false, 0.4);
      if (Math.hypot(rx - x, rz - z) > 0.01) continue;
      d.tx = x;
      d.tz = z;
      return;
    }
  }

  private tickDogs(dt: number) {
    const P = this.player;
    const playerOut = !insideHouse(P.x, P.z) && P.floor === 0 && !P.action;
    this.dogs.forEach((d, i) => {
      if (d.petT > 0) {
        d.petT -= dt;
        d.speed = approach(d.speed, 0, dt * 8);
        d.rot = angleLerp(d.rot, Math.atan2(P.x - d.x, P.z - d.z), dt * 8);
        return;
      }
      d.followT -= dt;
      if (d.followT <= 0) {
        d.follow = Math.random() < 0.55;
        d.followT = 6 + Math.random() * 10;
      }
      let tx = d.tx;
      let tz = d.tz;
      let keep = 0.3;
      const dp = Math.hypot(P.x - d.x, P.z - d.z);
      const chasing = d.follow && playerOut && dp < 14;
      if (chasing) {
        const side = i === 0 ? 1 : -1;
        tx = P.x + Math.cos(P.rot) * 1.2 * side - Math.sin(P.rot) * 0.8;
        tz = P.z - Math.sin(P.rot) * 1.2 * side - Math.cos(P.rot) * 0.8;
        keep = 0.6;
      }
      const dx = tx - d.x;
      const dz = tz - d.z;
      const dist = Math.hypot(dx, dz);
      if (dist < keep) {
        d.speed = approach(d.speed, 0, dt * 6);
        if (!chasing) {
          d.wait -= dt;
          if (d.wait <= 0) {
            this.pickDogTarget(d);
            d.wait = 1 + Math.random() * 4;
          }
        }
        return;
      }
      const sp = chasing ? Math.min(RUN, 1.5 + dist * 1.5) : 1.6;
      const step = Math.min(dist, sp * dt);
      const [nx, nz] = resolve(d.x + (dx / dist) * step, d.z + (dz / dist) * step, 0, false, 0.35);
      if (insideHouse(nx, nz)) {
        this.pickDogTarget(d);
        return;
      }
      const moved = Math.hypot(nx - d.x, nz - d.z);
      d.stuck = moved < step * 0.3 ? d.stuck + dt : 0;
      if (d.stuck > 1) {
        d.stuck = 0;
        d.follow = false;
        this.pickDogTarget(d);
      }
      d.x = nx;
      d.z = nz;
      d.rot = angleLerp(d.rot, Math.atan2(dx, dz), dt * 8);
      d.speed = approach(d.speed, Math.min(1, sp / 3), dt * 6);
    });
  }

  // ---------- Ẩn/hiện theo vị trí ----------

  inside() {
    return insideHouse(this.player.x, this.player.z);
  }

  upperVisible() {
    const P = this.player;
    return this.inside() && (P.floor === 1 || (P.stairs && P.y > FLOOR_H * 0.6));
  }

  // Người kia ở trong nhà khi mình ở ngoài (bị vỏ nhà che), hoặc ở tầng đang bị ẩn → ẩn luôn.
  private updateVisibility() {
    const P = this.player;
    const Q = this.partner;
    P.visible = true;
    const meIn = insideHouse(P.x, P.z);
    const qIn = insideHouse(Q.x, Q.z);
    if (!qIn) Q.visible = true;
    else if (!meIn) Q.visible = false;
    else {
      const upper = this.upperVisible();
      Q.visible = Q.stairs || (Q.floor === 1 ? upper : !upper);
    }
    for (const d of this.dogs) d.visible = true;
  }

  // ---------- Camera, mặt trời, bảng tên ----------

  // Ngắm trời: ngồi ghế ngắm pháo hoa / xích đu / chòi trà lúc tối, hoặc bật tay bằng nút 🎆.
  watchingSky() {
    const P = this.player;
    if (this.night < 0.5 || this.inside()) return false;
    if (this.skyLook) return true;
    const s = P.action ? SPOT_BY_ID.get(P.action) : null;
    return !!s && (s.id.startsWith("ngam") || s.kind === "swing" || s.kind === "tea");
  }

  toggleSkyLook() {
    this.skyLook = !this.skyLook;
  }

  placeCamera(camera: THREE.Camera, dt: number) {
    const P = this.player;
    if (this.watchingSky()) {
      // Camera hạ thấp sau lưng, ngước lên bầu trời phía trước.
      const sy = Math.sin(this.yaw);
      const cy = Math.cos(this.yaw);
      // Trên ban công thì camera không lùi quá xa vào trong nhà.
      const back = P.floor === 1 ? 5.5 : 7;
      this.look.lerp(new THREE.Vector3(P.x - sy * 25, P.y + 9, P.z - cy * 25), Math.min(1, dt * 3));
      camera.position.lerp(new THREE.Vector3(P.x + sy * back, P.y + 2.8, P.z + cy * back), Math.min(1, dt * 3));
      camera.lookAt(this.look);
      return;
    }
    const inside = this.inside();
    const dist = (inside ? 7.5 : 11) * this.zoom;
    const height = (inside ? 9.5 : 8.5) * this.zoom;
    this.look.lerp(new THREE.Vector3(P.x, P.y + 0.8, P.z), Math.min(1, dt * 6));
    const want = new THREE.Vector3(this.look.x + Math.sin(this.yaw) * dist, this.look.y + height, this.look.z + Math.cos(this.yaw) * dist);
    camera.position.lerp(want, Math.min(1, dt * 5));
    camera.lookAt(this.look);
  }

  placeSun(sun: THREE.DirectionalLight) {
    const P = this.player;
    sun.position.set(P.x + 14, 26, P.z + 10);
    sun.target.position.set(P.x, 0, P.z);
    sun.target.updateMatrixWorld();
  }

  // Hướng nhìn của camera trên mặt đất (để bắn pháo hoa ra phía trước tầm nhìn).
  viewAhead(dist: number): [number, number] {
    const P = this.player;
    return [P.x - Math.sin(this.yaw) * dist, P.z - Math.cos(this.yaw) * dist];
  }

  // Bảng tên là thẻ DOM nằm đè lên canvas, mỗi khung hình chiếu toạ độ đỉnh đầu ra màn hình.
  private labels = new Map<string, HTMLElement>();
  setLabel(key: string, el: HTMLElement | null) {
    if (el) this.labels.set(key, el);
    else this.labels.delete(key);
  }
  placeLabels(camera: THREE.Camera, w: number, h: number) {
    const v = new THREE.Vector3();
    for (const [key, el] of this.labels) {
      let pos: [number, number, number] | null = null;
      if (key === "nam" || key === "nu") {
        const b = this.bodies[key];
        if (b.visible) pos = [b.x, b.y + (SPOT_BY_ID.get(b.action ?? "")?.kind === "lie" ? 1.0 : 1.9), b.z];
      } else if (key.startsWith("dog")) {
        const d = this.dogs[Number(key.slice(3))];
        if (d?.visible) pos = [d.x, 1.05, d.z];
      }
      if (!pos) {
        el.style.display = "none";
        continue;
      }
      v.set(pos[0], pos[1], pos[2]).project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) {
        el.style.display = "none";
        continue;
      }
      el.style.display = "";
      el.style.transform = `translate(-50%, -100%) translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
    }
  }

  head() {
    const P = this.player;
    return new THREE.Vector3(P.x, P.y + (SPOT_BY_ID.get(P.action ?? "")?.kind === "lie" ? 0.4 : 1.1), P.z);
  }

  locationChange(): Loc | null {
    const P = this.player;
    const loc = locate(P.x, P.z, P.floor);
    const key = `${loc.id}|${P.floor}`;
    if (key === this.lastLoc) return null;
    this.lastLoc = key;
    return { ...loc, floor: P.floor };
  }

  partnerLocation(): Loc {
    const Q = this.partner;
    return { ...locate(Q.x, Q.z, Q.floor), floor: Q.floor };
  }
}
