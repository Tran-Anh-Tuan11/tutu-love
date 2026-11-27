"use client";

// Khối dựng dùng chung cho cả ngôi nhà: hình khối + vật liệu dùng lại (đỡ tốn bộ nhớ GPU),
// texture vẽ bằng canvas (không cần file ảnh), và cơ chế làm mờ tường đang che nhân vật.

import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type V3 = [number, number, number];

export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(1, 16, 12),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
  cone: new THREE.ConeGeometry(1, 1, 16),
};

const coneCache = new Map<string, THREE.CylinderGeometry>();
// Hình trụ có bán kính đỉnh/đáy khác nhau (váy, chao đèn, thân cây...).
export function taper(top: number, bottom: number, seg = 16): THREE.CylinderGeometry {
  const key = `${top}|${bottom}|${seg}`;
  let g = coneCache.get(key);
  if (!g) {
    g = new THREE.CylinderGeometry(top, bottom, 1, seg);
    coneCache.set(key, g);
  }
  return g;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, opts: { emissive?: string; intensity?: number; rough?: number; metal?: number } = {}) {
  const key = `${color}|${opts.emissive ?? ""}|${opts.intensity ?? 0}|${opts.rough ?? 0.8}|${opts.metal ?? 0}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: opts.rough ?? 0.8,
      metalness: opts.metal ?? 0,
      emissive: opts.emissive ?? "#000000",
      emissiveIntensity: opts.intensity ?? (opts.emissive ? 1 : 0),
    });
    matCache.set(key, m);
  }
  return m;
}

// Vật liệu đổi theo ngày/đêm — Sky cập nhật độ phát sáng mỗi khung hình.
export const NIGHT_MATS = {
  glass: new THREE.MeshStandardMaterial({ color: "#9fd4f2", roughness: 0.15, emissive: "#cfeeff", emissiveIntensity: 0.2 }),
  bulb: new THREE.MeshStandardMaterial({ color: "#fff6d8", emissive: "#ffd98a", emissiveIntensity: 0.4 }),
  fairy: new THREE.MeshStandardMaterial({ color: "#fff6c8", emissive: "#ffe58a", emissiveIntensity: 0.6 }),
};

type Common = {
  p: V3;
  m?: THREE.Material;
  c: string;
  r?: V3;
  glow?: string;
  glowI?: number;
  rough?: number;
  metal?: number;
  shadow?: boolean;
};

// Hộp: p = tâm, s = kích thước.
export function B({ p, s, c, m, r, glow, glowI, rough, metal, shadow = true }: Common & { s: V3 }) {
  return (
    <mesh
      geometry={GEO.box}
      material={m ?? mat(c, { emissive: glow, intensity: glowI, rough, metal })}
      position={p}
      scale={s}
      rotation={r}
      castShadow={shadow}
      receiveShadow
    />
  );
}

// Hộp cho theo toạ độ góc (x0..x1, y0..y1, z0..z1) — tiện cho đồ sát tường.
export function BX({ x, y, z, c, ...rest }: Omit<Common, "p"> & { x: [number, number]; y: [number, number]; z: [number, number] }) {
  return (
    <B
      p={[(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2]}
      s={[x[1] - x[0], y[1] - y[0], z[1] - z[0]]}
      c={c}
      {...rest}
    />
  );
}

export function Sph({ p, rad, c, m, sc, r, glow, glowI, rough, metal, shadow = true }: Common & { rad: number; sc?: V3 }) {
  const s: V3 = sc ? [rad * sc[0], rad * sc[1], rad * sc[2]] : [rad, rad, rad];
  return (
    <mesh
      geometry={GEO.sphere}
      material={m ?? mat(c, { emissive: glow, intensity: glowI, rough, metal })}
      position={p}
      scale={s}
      rotation={r}
      castShadow={shadow}
      receiveShadow
    />
  );
}

// Trụ: rad = bán kính, h = cao, top/bottom để làm hình côn.
export function Cyl({ p, rad, h, c, m, top, r, glow, glowI, rough, metal, shadow = true, seg }: Common & { rad: number; h: number; top?: number; seg?: number }) {
  const geo = top !== undefined || seg ? taper(top ?? 1, 1, seg ?? 16) : GEO.cyl;
  return (
    <mesh
      geometry={geo}
      material={m ?? mat(c, { emissive: glow, intensity: glowI, rough, metal })}
      position={p}
      scale={[rad, h, rad]}
      rotation={r}
      castShadow={shadow}
      receiveShadow
    />
  );
}

// Trái tim nhỏ (2 cầu + 1 nón) — dùng làm gối, trang trí, đèn neon...
export function Heart({ p, size = 0.3, c, r, glow }: { p: V3; size?: number; c: string; r?: V3; glow?: string }) {
  const m = mat(c, { emissive: glow, intensity: glow ? 1.4 : 0, rough: 0.5 });
  return (
    <group position={p} rotation={r} scale={size}>
      <mesh geometry={GEO.sphere} material={m} position={[-0.27, 0.2, 0]} scale={[0.36, 0.36, 0.3]} castShadow />
      <mesh geometry={GEO.sphere} material={m} position={[0.27, 0.2, 0]} scale={[0.36, 0.36, 0.3]} castShadow />
      <mesh geometry={GEO.cone} material={m} position={[0, -0.22, 0]} rotation={[Math.PI, 0, 0]} scale={[0.6, 0.66, 0.29]} castShadow />
    </group>
  );
}

// ---------- Texture vẽ bằng canvas ----------

function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d")!;
  draw(ctx);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

export function useTexture(key: string, make: () => THREE.Texture) {
  // Chỉ dựng lại texture khi key đổi (make là hàm inline, đổi mỗi lần render).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tex = useMemo(() => make(), [key]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

// Ngói: các hàng ngói xếp lớp, xanh biển.
export function roofTexture(repeat: [number, number]) {
  return canvasTex(
    128,
    128,
    (ctx) => {
      ctx.fillStyle = "#1f4a78";
      ctx.fillRect(0, 0, 128, 128);
      for (let row = 0; row < 8; row++) {
        const y = row * 16;
        const shift = row % 2 ? 8 : 0;
        for (let col = -1; col < 9; col++) {
          const x = col * 16 + shift;
          const g = ctx.createLinearGradient(0, y, 0, y + 16);
          g.addColorStop(0, "#3d7cc0");
          g.addColorStop(1, "#1d4673");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 16, y);
          ctx.lineTo(x + 16, y + 10);
          ctx.quadraticCurveTo(x + 8, y + 18, x, y + 10);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.fillRect(0, y + 15, 128, 1);
      }
    },
    repeat
  );
}

export function checkerTexture(a: string, b: string, repeat: [number, number]) {
  return canvasTex(
    64,
    64,
    (ctx) => {
      ctx.fillStyle = a;
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = b;
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillRect(32, 32, 32, 32);
      ctx.strokeStyle = "rgba(0,0,0,0.06)";
      ctx.strokeRect(0, 0, 64, 64);
    },
    repeat
  );
}

export function plankTexture(base: string, repeat: [number, number]) {
  return canvasTex(
    128,
    128,
    (ctx) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = `rgba(${i % 2 ? "255,255,255" : "0,0,0"},0.05)`;
        ctx.fillRect(0, i * 16, 128, 16);
        ctx.fillStyle = "rgba(0,0,0,0.18)";
        ctx.fillRect(0, i * 16, 128, 1);
        ctx.fillRect(((i * 37) % 100) + 10, i * 16, 1, 16);
      }
    },
    repeat
  );
}

export function grassTexture(repeat: [number, number]) {
  return canvasTex(
    128,
    128,
    (ctx) => {
      ctx.fillStyle = "#8ccf6a";
      ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 500; i++) {
        const x = (i * 73) % 128;
        const y = (i * 151) % 128;
        ctx.fillStyle = i % 3 ? "rgba(70,140,60,0.25)" : "rgba(200,240,160,0.25)";
        ctx.fillRect(x, y, 2, 3);
      }
    },
    repeat
  );
}

// Màn hình TV / karaoke: nền gradient + chữ.
export function screenTexture(lines: string[], from: string, to: string) {
  return canvasTex(512, 288, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 512, 288);
    g.addColorStop(0, from);
    g.addColorStop(1, to);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 288);
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath();
      ctx.arc((i * 97) % 512, (i * 53) % 288, (i % 3) + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    lines.forEach((line, i) => {
      ctx.font = i === 0 ? "bold 44px sans-serif" : "28px sans-serif";
      ctx.fillText(line, 256, 144 + (i - (lines.length - 1) / 2) * 56);
    });
  });
}

// ---------- Làm mờ vật che khuất ----------
// Mỗi bức tường đăng ký vào registry; mỗi khung hình World bắn 1 đoạn thẳng từ camera tới đầu nhân vật,
// bức nào cắt đoạn đó thì mờ dần đi để luôn nhìn thấy nhân vật.

// Hai loại vật đăng ký:
//  - có mat: tường/mái — mờ dần khi che nhân vật (tia từ camera tới đầu nhân vật cắt qua).
//  - không mat: nhóm đồ gắn tường (cửa sổ) — ẩn hẳn khi bức tường của nó đang bị cắt.
// cut = true: kiểu The Sims, mọi bức tường nằm giữa camera và người chơi (trong vài mét) đều mờ đi
// để nhìn rõ cả căn phòng, kể cả đồ kê sát tường phía camera.
type FadeItem = {
  obj: THREE.Object3D;
  mat: THREE.MeshStandardMaterial | null;
  box: THREE.Box3 | null;
  cut: boolean;
};

const CUT_ALONG = 9;
const CUT_SIDE = 6.5;

export class FadeRegistry {
  items = new Set<FadeItem>();
  add(item: FadeItem) {
    this.items.add(item);
    return () => {
      this.items.delete(item);
    };
  }
  update(from: THREE.Vector3, to: THREE.Vector3, dt: number, cutaway: boolean) {
    const dir = new THREE.Vector3().subVectors(to, from);
    // Hướng nằm ngang từ người chơi về phía camera.
    const cx = from.x - to.x;
    const cz = from.z - to.z;
    const cl = Math.hypot(cx, cz) || 1;
    const ux = cx / cl;
    const uz = cz / cl;
    for (const it of this.items) {
      if (!visibleInTree(it.obj.parent)) continue;
      if (!it.box) {
        it.obj.updateWorldMatrix(true, true);
        it.box = new THREE.Box3().setFromObject(it.obj);
      }
      let hit = false;
      if (cutaway && it.cut) {
        // Điểm gần người chơi nhất của hộp, chiếu lên hướng camera.
        const px = Math.max(it.box.min.x, Math.min(to.x, it.box.max.x)) - to.x;
        const pz = Math.max(it.box.min.z, Math.min(to.z, it.box.max.z)) - to.z;
        const along = px * ux + pz * uz;
        const side = Math.abs(px * uz - pz * ux);
        hit = along > 0.25 && along < CUT_ALONG && side < CUT_SIDE && it.box.max.y > to.y - 0.5 && it.box.min.y < to.y + 2;
      }
      if (!hit) hit = segmentHitsBox(from, dir, it.box);

      if (!it.mat) {
        it.obj.visible = !hit;
        continue;
      }
      const target = hit ? 0.2 : 1;
      const cur = it.mat.opacity;
      if (cur === target) continue;
      const next = cur + (target - cur) * Math.min(1, dt * 10);
      it.mat.opacity = Math.abs(next - target) < 0.01 ? target : next;
      const transparent = it.mat.opacity < 0.999;
      if (transparent !== it.mat.transparent) {
        it.mat.transparent = transparent;
        it.mat.depthWrite = !transparent;
        it.mat.needsUpdate = true;
      }
      it.obj.castShadow = !hit;
    }
  }
}

function visibleInTree(o: THREE.Object3D | null): boolean {
  while (o) {
    if (!o.visible) return false;
    o = o.parent;
  }
  return true;
}

function segmentHitsBox(o: THREE.Vector3, d: THREE.Vector3, b: THREE.Box3): boolean {
  let t0 = 0;
  let t1 = 1;
  for (const ax of ["x", "y", "z"] as const) {
    const inv = 1 / d[ax];
    let tn = (b.min[ax] - o[ax]) * inv;
    let tf = (b.max[ax] - o[ax]) * inv;
    if (tn > tf) [tn, tf] = [tf, tn];
    if (Number.isNaN(tn) || Number.isNaN(tf)) {
      if (o[ax] < b.min[ax] || o[ax] > b.max[ax]) return false;
      continue;
    }
    t0 = Math.max(t0, tn);
    t1 = Math.min(t1, tf);
    if (t0 > t1) return false;
  }
  // Bỏ qua phần sát nhân vật (t gần 1) để không làm mờ sàn/vật ngay dưới chân.
  return t0 < 0.97;
}

export const FadeContext = createContext<FadeRegistry | null>(null);

// Khối có thể làm mờ (tường, mái, tháp). geometry tuỳ chọn để dùng cho mái/tháp.
export function FadeMesh({
  p,
  s,
  c,
  r,
  geometry = GEO.box,
  map,
  cut = false,
}: {
  p: V3;
  s: V3;
  c: string;
  r?: V3;
  geometry?: THREE.BufferGeometry;
  map?: THREE.Texture;
  cut?: boolean;
}) {
  const reg = useContext(FadeContext);
  const ref = useRef<THREE.Mesh>(null);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, map: map ?? null }), [c, map]);
  useEffect(() => {
    if (!reg || !ref.current) return;
    return reg.add({ obj: ref.current, mat: material, box: null, cut });
  }, [reg, material, cut]);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <mesh
      ref={ref}
      geometry={geometry}
      material={material}
      position={p}
      scale={s}
      rotation={r}
      castShadow
      receiveShadow
      userData={{ noMerge: true }}
    />
  );
}

// Nhóm đồ gắn tường (cửa sổ, khung ảnh): ẩn đi khi bức tường chứa nó đang bị cắt.
// box: vùng dùng để kiểm tra che khuất thay cho hộp bao của cả nhóm (VD chỉ sàn ban công).
export function CutGroup({ p, ry, children, box, cut = true }: { p: V3; ry: number; children: ReactNode; box?: THREE.Box3; cut?: boolean }) {
  const reg = useContext(FadeContext);
  const ref = useRef<THREE.Group>(null);
  useEffect(() => {
    if (!reg || !ref.current) return;
    return reg.add({ obj: ref.current, mat: null, box: box ?? null, cut });
  }, [reg, box, cut]);
  return (
    <group ref={ref} position={p} rotation={[0, ry, 0]} userData={{ noMerge: true }}>
      {children}
    </group>
  );
}

// ---------- Gộp lưới tĩnh ----------
// Ngôi nhà có hàng nghìn khối nhỏ; vẽ riêng từng khối = hàng nghìn draw call, điện thoại sẽ giật.
// Khi dựng xong, gộp mọi mesh tĩnh bên trong theo vật liệu thành vài mesh lớn rồi ẩn bản gốc.
// Vật có userData.noMerge (tường mờ được, cửa sổ, vật chuyển động) được giữ nguyên.
export function StaticMerge({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    root.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const buckets = new Map<string, { mat: THREE.Material; cast: boolean; geos: THREE.BufferGeometry[] }>();
    const hidden: THREE.Object3D[] = [];
    const rel = new THREE.Matrix4();
    const visit = (o: THREE.Object3D) => {
      if (o.userData.noMerge) return;
      const m = o as THREE.Mesh;
      if (m.isMesh && !(o as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(m.material)) {
        let g = m.geometry.clone();
        if (g.index) g = g.toNonIndexed();
        for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") g.deleteAttribute(k);
        if (g.attributes.position && g.attributes.normal && g.attributes.uv) {
          g.applyMatrix4(rel.multiplyMatrices(inv, m.matrixWorld));
          const key = `${m.material.uuid}|${m.castShadow}`;
          let b = buckets.get(key);
          if (!b) {
            b = { mat: m.material, cast: m.castShadow, geos: [] };
            buckets.set(key, b);
          }
          b.geos.push(g);
          m.visible = false;
          hidden.push(m);
        }
      }
      for (const c of o.children) visit(c);
    };
    for (const c of root.children) visit(c);
    const created: THREE.Mesh[] = [];
    for (const b of buckets.values()) {
      const merged = mergeGeometries(b.geos, false);
      b.geos.forEach((g) => g.dispose());
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, b.mat);
      mesh.castShadow = b.cast;
      mesh.receiveShadow = true;
      mesh.userData.noMerge = true;
      root.add(mesh);
      created.push(mesh);
    }
    return () => {
      for (const m of created) {
        root.remove(m);
        m.geometry.dispose();
      }
      for (const m of hidden) m.visible = true;
    };
  }, []);
  return <group ref={ref}>{children}</group>;
}
