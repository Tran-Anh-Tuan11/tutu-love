"use client";

import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { vnHourNow } from "@/lib/date";
import { NIGHT_MATS, useTexture } from "./kit";
import { BALCONY, FLOOR_H, FOUNTAIN, GAZEBO, SWING } from "./layout";
import type { Game } from "./game";

// Mức "tối" 0 (ban ngày) → 1 (ban đêm) theo giờ VN: sáng dần 5h–7h, tối dần 17h–19h.
function nightFromHour(h: number) {
  if (h >= 7 && h < 17) return 0;
  if (h >= 19 || h < 5) return 1;
  if (h < 7) return 1 - (h - 5) / 2;
  return (h - 17) / 2;
}

const DAY_SKY = new THREE.Color("#bfe6ff");
const DUSK_SKY = new THREE.Color("#f3a98f");
const NIGHT_SKY = new THREE.Color("#0b1033");
const SUN_DAY = new THREE.Color("#fff4e0");
const MOON = new THREE.Color("#9fb4ff");
const GLASS_DAY = new THREE.Color("#cfeeff");
const GLASS_NIGHT = new THREE.Color("#ffcf7a");

type SkyParts = {
  sun: THREE.DirectionalLight | null;
  hemi: THREE.HemisphereLight | null;
  amb: THREE.AmbientLight | null;
  stars: THREE.Points | null;
  moon: THREE.Mesh | null;
  lamps: (THREE.PointLight | null)[];
};

// Cập nhật ánh sáng/màu trời mỗi khung hình. Để ngoài component vì nó đột biến scene và đèn.
class SkyController {
  night = -1;
  private bg = new THREE.Color();
  stars = makeStars();

  update(scene: THREE.Scene, camera: THREE.Camera, dt: number, game: Game, parts: SkyParts) {
    const mode = game.skyMode;
    const target = mode === "day" ? 0 : mode === "night" ? 1 : nightFromHour(vnHourNow());
    this.night = this.night < 0 ? target : this.night + (target - this.night) * Math.min(1, dt * 1.5);
    const n = this.night;
    game.night = n;

    // Màu trời: ngày → hoàng hôn → đêm.
    if (n < 0.5) this.bg.copy(DAY_SKY).lerp(DUSK_SKY, n * 2);
    else this.bg.copy(DUSK_SKY).lerp(NIGHT_SKY, (n - 0.5) * 2);
    if (scene.background instanceof THREE.Color) scene.background.copy(this.bg);
    if (scene.fog) (scene.fog as THREE.Fog).color.copy(this.bg);

    const inside = game.inside();
    if (parts.sun) {
      game.placeSun(parts.sun);
      parts.sun.intensity = 2.1 * (1 - n) + 0.22 * n;
      parts.sun.color.copy(SUN_DAY).lerp(MOON, n);
    }
    if (parts.hemi) parts.hemi.intensity = 1.1 * (1 - n) + 0.28 * n;
    // Ban đêm trong nhà vẫn sáng (như đã bật đèn).
    if (parts.amb) parts.amb.intensity = 0.35 * (1 - n) + n * (inside ? 0.85 : 0.18);

    NIGHT_MATS.glass.emissive.copy(GLASS_DAY).lerp(GLASS_NIGHT, n);
    NIGHT_MATS.glass.emissiveIntensity = 0.2 + n * 1.3;
    NIGHT_MATS.bulb.emissiveIntensity = 0.4 + n * 3;
    NIGHT_MATS.fairy.emissiveIntensity = 0.6 + n * 3.5;

    if (parts.stars) {
      (parts.stars.material as THREE.PointsMaterial).opacity = Math.max(0, n - 0.3) / 0.7;
      parts.stars.visible = n > 0.3;
      parts.stars.position.set(camera.position.x, 0, camera.position.z);
    }
    if (parts.moon) {
      parts.moon.visible = n > 0.3;
      parts.moon.position.set(camera.position.x - 60, 70, camera.position.z - 110);
    }
    for (const l of parts.lamps) if (l) l.intensity = n * 14;
  }
}

function makeStars() {
  const n = 700;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    // Rải đều trên nửa trên của một mặt cầu lớn bao quanh camera.
    const th = Math.random() * Math.PI * 2;
    const r = 160;
    const y = (Math.random() * 0.9 + 0.08) * r;
    const rr = Math.sqrt(r * r - y * y);
    pos.set([Math.cos(th) * rr, y, Math.sin(th) * rr], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  return g;
}

export default function Sky({ game }: { game: Game }) {
  const [ctl] = useState(() => new SkyController());
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const amb = useRef<THREE.AmbientLight>(null);
  const stars = useRef<THREE.Points>(null);
  const moon = useRef<THREE.Mesh>(null);
  const lamps = useRef<(THREE.PointLight | null)[]>([]);

  useFrame((state, dt) => {
    ctl.update(state.scene, state.camera, dt, game, {
      sun: sun.current,
      hemi: hemi.current,
      amb: amb.current,
      stars: stars.current,
      moon: moon.current,
      lamps: lamps.current,
    });
  });

  const lampPos: [number, number, number][] = [
    [FOUNTAIN.x, 3, FOUNTAIN.z],
    [GAZEBO.x, 3.2, GAZEBO.z],
    [(BALCONY.x0 + BALCONY.x1) / 2, FLOOR_H + 2.4, (BALCONY.z0 + BALCONY.z1) / 2],
    [SWING.x, 3, SWING.z],
  ];

  return (
    <>
      <hemisphereLight ref={hemi} args={["#fff8f0", "#9cc58a", 1.1]} />
      <ambientLight ref={amb} intensity={0.35} />
      <directionalLight
        ref={sun}
        intensity={2.1}
        color="#fff4e0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-camera-near={1}
        shadow-camera-far={70}
        shadow-bias={-0.0004}
      />
      {lampPos.map((p, i) => (
        <pointLight
          key={i}
          ref={(l) => {
            lamps.current[i] = l;
          }}
          position={p}
          color="#ffd59a"
          intensity={0}
          distance={13}
          decay={1.4}
        />
      ))}
      <points ref={stars} geometry={ctl.stars} frustumCulled={false}>
        <pointsMaterial color="#ffffff" size={2} sizeAttenuation={false} transparent opacity={0} depthWrite={false} />
      </points>
      <mesh ref={moon}>
        <sphereGeometry args={[5, 24, 16]} />
        <meshBasicMaterial color="#fff8dc" fog={false} />
      </mesh>
      <Fireworks game={game} />
    </>
  );
}

// ---------- Pháo hoa ----------

const MAX = 4000;
const PALETTE = ["#ff5c8a", "#ffd166", "#7fd3ff", "#c77dff", "#ffffff", "#ff8fb1", "#8affc1"].map((c) => new THREE.Color(c));

type Rocket = { x: number; y: number; z: number; vy: number; top: number; color: THREE.Color; heart: boolean };

// Hệ hạt pháo hoa: tên lửa bay lên để lại vệt sáng, tới độ cao thì nổ thành chùm (đôi khi hình trái tim).
class FireworkSim {
  pos = new Float32Array(MAX * 3).fill(-9999);
  col = new Float32Array(MAX * 3);
  vel = new Float32Array(MAX * 3);
  base = new Float32Array(MAX * 3);
  life = new Float32Array(MAX);
  maxLife = new Float32Array(MAX).fill(1);
  geo = new THREE.BufferGeometry();
  private next = 0;
  private rockets: Rocket[] = [];
  private timer = 1;

  constructor() {
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
  }

  private emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, c: THREE.Color, life: number) {
    const i = this.next;
    this.next = (this.next + 1) % MAX;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.base.set([c.r, c.g, c.b], i * 3);
    this.life[i] = life;
    this.maxLife[i] = life;
  }

  private explode(r: Rocket, camera: THREE.Camera) {
    if (r.heart) {
      // Trái tim nằm trên mặt phẳng quay về phía camera.
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      for (let k = 0; k < 140; k++) {
        const t = (k / 140) * Math.PI * 2;
        const hx = 16 * Math.sin(t) ** 3;
        const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        const s = 0.42;
        this.emit(r.x, r.y, r.z, right.x * hx * s, hy * s, right.z * hx * s, r.color, 2.4);
      }
      return;
    }
    const c2 = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    const speed = 8 + Math.random() * 4;
    for (let k = 0; k < 120; k++) {
      const u = Math.random() * 2 - 1;
      const th = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const sp = speed * (0.85 + Math.random() * 0.15);
      this.emit(r.x, r.y, r.z, Math.cos(th) * s * sp, u * sp, Math.sin(th) * s * sp, k % 3 === 0 ? c2 : r.color, 1.8 + Math.random() * 0.8);
    }
  }

  update(dt: number, camera: THREE.Camera, game: Game) {
    // Chỉ bắn khi trời tối hẳn, ra phía trước tầm nhìn camera.
    if (game.night > 0.75) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 0.5 + Math.random() * 1.3;
        const [ax, az] = game.viewAhead(26 + Math.random() * 14);
        const count = Math.random() < 0.3 ? 2 : 1;
        for (let k = 0; k < count; k++) {
          this.rockets.push({
            x: ax + (Math.random() - 0.5) * 30,
            y: 0,
            z: az + (Math.random() - 0.5) * 12,
            vy: 22 + Math.random() * 6,
            top: 18 + Math.random() * 12,
            color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
            heart: Math.random() < 0.22,
          });
        }
      }
    }
    this.rockets = this.rockets.filter((r) => {
      r.y += r.vy * dt;
      r.vy *= 1 - dt * 0.6;
      this.emit(r.x, r.y, r.z, (Math.random() - 0.5) * 0.4, -1, (Math.random() - 0.5) * 0.4, r.color, 0.5);
      if (r.y >= r.top || r.vy < 4) {
        this.explode(r, camera);
        return false;
      }
      return true;
    });
    const { pos, vel, col, base, life, maxLife } = this;
    const drag = 1 - dt * 1.2;
    for (let i = 0; i < MAX; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      const j = i * 3;
      if (life[i] <= 0) {
        pos[j + 1] = -9999;
        col[j] = col[j + 1] = col[j + 2] = 0;
        continue;
      }
      vel[j] *= drag;
      vel[j + 1] = vel[j + 1] * drag - 5 * dt;
      vel[j + 2] *= drag;
      pos[j] += vel[j] * dt;
      pos[j + 1] += vel[j + 1] * dt;
      pos[j + 2] += vel[j + 2] * dt;
      // Mờ dần + lấp lánh (blend cộng màu nên giảm màu = giảm độ sáng).
      const k = Math.pow(life[i] / maxLife[i], 1.4) * (0.7 + Math.random() * 0.3);
      col[j] = base[j] * k;
      col[j + 1] = base[j + 1] * k;
      col[j + 2] = base[j + 2] * k;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

function Fireworks({ game }: { game: Game }) {
  const [sim] = useState(() => new FireworkSim());
  const sprite = useTexture("firework-dot", () => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const ctx = cv.getContext("2d")!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.3, "rgba(255,255,255,0.8)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  });
  useFrame((state, dt) => sim.update(Math.min(dt, 0.05), state.camera, game));
  return (
    <points geometry={sim.geo} frustumCulled={false}>
      <pointsMaterial size={0.9} map={sprite} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation fog={false} />
    </points>
  );
}
