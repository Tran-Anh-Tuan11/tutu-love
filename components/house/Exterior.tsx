"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { B, BX, Cyl, FadeMesh, GEO, Heart, Sph, grassTexture, mat, roofTexture, taper, useTexture } from "./kit";
import { FLOOR_H, FRONT_DOOR, GARDEN, GARDEN_BEDS, GATE_X, HOUSE, TOWERS, TOWER_R, TREES, YARD } from "./layout";
import { WINDOWS, windowPose } from "./windows";

const WHITE = "#fbf8f2";
const ROOF = "#5a3322";
const TOTAL_H = FLOOR_H * 2 + 0.2;

export function Ground() {
  const grass = useTexture("grass", () => grassTexture([40, 40]));
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[160, 160]} />
        <meshStandardMaterial map={grass} color="#ffffff" roughness={1} />
      </mesh>
      {/* Lối đi lát đá từ cổng tới cửa chính */}
      {Array.from({ length: 16 }, (_, i) => (
        <Cyl key={i} p={[GATE_X + (i % 2 ? 0.25 : -0.25), 0.02, 9.2 + i * 1.05]} rad={0.48} h={0.04} c="#ddd6cc" shadow={false} />
      ))}
      <Fence />
      <Garden />
      {TREES.map(([x, z, s], i) => (
        <Tree key={i} x={x} z={z} s={s} kind={i % 3} />
      ))}
      <Pond />
      <Flowers />
      {/* Ghế đá + đèn sân */}
      <group position={[8, 0, 14]}>
        <BX x={[-1, 1]} y={[0.4, 0.5]} z={[-0.3, 0.3]} c="#c79a6b" />
        <BX x={[-0.9, -0.7]} y={[0, 0.4]} z={[-0.25, 0.25]} c="#8a6a4a" />
        <BX x={[0.7, 0.9]} y={[0, 0.4]} z={[-0.25, 0.25]} c="#8a6a4a" />
        <BX x={[-1, 1]} y={[0.5, 1]} z={[0.25, 0.32]} c="#c79a6b" />
      </group>
      {[-1.2, 4.2].map((x) => (
        <group key={x} position={[x, 0, 12]}>
          <Cyl p={[0, 1.1, 0]} rad={0.06} h={2.2} c="#3b3b3b" />
          <Sph p={[0, 2.3, 0]} rad={0.2} c="#fff6d8" glow="#ffe9a8" glowI={0.8} />
        </group>
      ))}
    </>
  );
}

function Fence() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const posts = useMemo(() => {
    const pts: [number, number, number][] = []; // x, z, rotY
    const step = 0.6;
    for (let x = YARD.x0; x <= YARD.x1; x += step) {
      pts.push([x, YARD.z0, 0]);
      if (Math.abs(x - GATE_X) > 1.6) pts.push([x, YARD.z1, 0]);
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
  const rail = "#ffffff";
  const w = YARD.x1 - YARD.x0;
  const d = YARD.z1 - YARD.z0;
  const leftLen = GATE_X - 1.6 - YARD.x0;
  const rightLen = YARD.x1 - (GATE_X + 1.6);
  return (
    <group>
      <instancedMesh ref={ref} args={[GEO.box, mat(rail), posts.length]} castShadow receiveShadow />
      {[0.35, 0.75].map((y) => (
        <group key={y}>
          <B p={[0, y, YARD.z0]} s={[w, 0.08, 0.04]} c={rail} />
          <B p={[YARD.x0, y, (YARD.z0 + YARD.z1) / 2]} s={[0.04, 0.08, d]} c={rail} />
          <B p={[YARD.x1, y, (YARD.z0 + YARD.z1) / 2]} s={[0.04, 0.08, d]} c={rail} />
          <B p={[YARD.x0 + leftLen / 2, y, YARD.z1]} s={[leftLen, 0.08, 0.04]} c={rail} />
          <B p={[YARD.x1 - rightLen / 2, y, YARD.z1]} s={[rightLen, 0.08, 0.04]} c={rail} />
        </group>
      ))}
      {/* Cổng vòm hoa */}
      {[-1.6, 1.6].map((dx) => (
        <Cyl key={dx} p={[GATE_X + dx, 1.3, YARD.z1]} rad={0.12} h={2.6} c="#ffffff" />
      ))}
      <mesh position={[GATE_X, 2.6, YARD.z1]} rotation={[0, 0, 0]} castShadow>
        <torusGeometry args={[1.6, 0.1, 10, 32, Math.PI]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8) * Math.PI;
        return <Sph key={i} p={[GATE_X + Math.cos(a) * 1.6, 2.6 + Math.sin(a) * 1.6, YARD.z1]} rad={0.16} c={i % 2 ? "#ff8fb1" : "#ffffff"} />;
      })}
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
    <group position={[17, 0, 13]}>
      <Cyl p={[0, 0.03, 0]} rad={3} h={0.06} c="#b9b1a5" shadow={false} />
      <Cyl p={[0, 0.07, 0]} rad={2.7} h={0.04} c="#6ec3e8" rough={0.1} metal={0.2} shadow={false} />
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
    // Bồn hoa dọc mặt tiền nhà, chừa cửa.
    for (let x = -9; x <= 9; x += 0.7) {
      if (x > FRONT_DOOR.x0 - 1.2 && x < FRONT_DOOR.x1 + 1.2) continue;
      out.push({ p: [x, 0.35, HOUSE.z1 + 0.7], c: colors[Math.abs(Math.round(x * 3)) % colors.length] });
    }
    // Dọc lối đi
    for (let z = 10; z < 25; z += 1.2) {
      out.push({ p: [GATE_X - 1.4, 0.25, z], c: colors[Math.round(z) % colors.length] });
      out.push({ p: [GATE_X + 1.4, 0.25, z + 0.6], c: colors[(Math.round(z) + 2) % colors.length] });
    }
    return out;
  }, []);
  return (
    <group>
      <BX x={[-9.3, FRONT_DOOR.x0 - 1.2]} y={[0, 0.22]} z={[HOUSE.z1 + 0.35, HOUSE.z1 + 1.05]} c="#7a5236" />
      <BX x={[FRONT_DOOR.x1 + 1.2, 9.3]} y={[0, 0.22]} z={[HOUSE.z1 + 0.35, HOUSE.z1 + 1.05]} c="#7a5236" />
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
      {/* Lối đi đất quanh vườn + hàng rào gỗ thấp */}
      <BX x={[GARDEN.x0, GARDEN.x1]} y={[0, 0.02]} z={[GARDEN.z0, GARDEN.z1]} c="#d8c39c" shadow={false} />
      {GARDEN_BEDS.map((bed, i) => (
        <group key={i}>
          <BX x={[bed.x0, bed.x1]} y={[0, 0.3]} z={[bed.z0, bed.z1]} c="#8b5e3c" />
          <BX x={[bed.x0 + 0.08, bed.x1 - 0.08]} y={[0.3, 0.34]} z={[bed.z0 + 0.08, bed.z1 - 0.08]} c="#5b3a26" shadow={false} />
          {Array.from({ length: 12 }, (_, k) => {
            const x = bed.x0 + 0.5 + k * ((bed.x1 - bed.x0 - 1) / 11);
            const z = (bed.z0 + bed.z1) / 2;
            return <Veg key={k} kind={i} x={x} z={z + (k % 2 ? 0.25 : -0.25)} />;
          })}
        </group>
      ))}
      {/* Bù nhìn dễ thương */}
      <group position={[-14.8, 0, 21]}>
        <Cyl p={[0, 0.8, 0]} rad={0.05} h={1.6} c="#8a5a3b" />
        <B p={[0, 1.25, 0]} s={[1.2, 0.08, 0.08]} c="#8a5a3b" />
        <Cyl p={[0, 1.1, 0]} rad={0.25} top={0.8} h={0.6} c="#e76f51" />
        <Sph p={[0, 1.65, 0]} rad={0.22} c="#f4d9a8" />
        <Cyl p={[0, 1.86, 0]} rad={0.4} h={0.04} c="#e9c46a" />
        <Cyl p={[0, 1.95, 0]} rad={0.2} top={0.8} h={0.2} c="#e9c46a" />
        <Sph p={[-0.07, 1.68, 0.19]} rad={0.03} c="#222" />
        <Sph p={[0.07, 1.68, 0.19]} rad={0.03} c="#222" />
      </group>
      {/* Bình tưới */}
      <group position={[-14.6, 0, 11]}>
        <Cyl p={[0, 0.2, 0]} rad={0.18} h={0.4} c="#4cb3a8" metal={0.3} rough={0.4} />
        <Cyl p={[0.25, 0.3, 0]} rad={0.03} h={0.4} c="#4cb3a8" r={[0, 0, -0.9]} />
      </group>
      {/* Biển vườn */}
      <group position={[-14, 0, 9.4]}>
        <Cyl p={[0, 0.5, 0]} rad={0.05} h={1} c="#8a5a3b" />
        <B p={[0, 1.05, 0]} s={[1.1, 0.45, 0.06]} c="#f2e2c0" />
        <Heart p={[0, 1.05, 0.05]} size={0.25} c="#6cc266" />
      </group>
    </group>
  );
}

function Veg({ kind, x, z }: { kind: number; x: number; z: number }) {
  if (kind === 0) {
    // Bắp cải
    return (
      <group position={[x, 0.42, z]}>
        <Sph p={[0, 0, 0]} rad={0.2} c="#9bd77a" />
        <Sph p={[0, 0.03, 0]} rad={0.24} sc={[1, 0.5, 1]} c="#6fbf55" />
      </group>
    );
  }
  if (kind === 1) {
    // Cà rốt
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
    // Cà chua trên cọc
    return (
      <group position={[x, 0.34, z]}>
        <Cyl p={[0, 0.45, 0]} rad={0.02} h={0.9} c="#b08458" />
        <Sph p={[0, 0.4, 0]} rad={0.2} sc={[1, 1.6, 1]} c="#5aa64a" />
        <Sph p={[0.1, 0.35, 0.12]} rad={0.07} c="#e63946" />
        <Sph p={[-0.1, 0.55, 0.08]} rad={0.06} c="#e63946" />
      </group>
    );
  }
  // Xà lách / dâu tây
  return (
    <group position={[x, 0.38, z]}>
      <Sph p={[0, 0, 0]} rad={0.18} sc={[1, 0.45, 1]} c="#7ccf5c" />
      <Sph p={[0.08, 0.07, 0.06]} rad={0.05} c="#ff4d6d" />
    </group>
  );
}

// ---------- Vỏ ngoài lâu đài (chỉ hiện khi đứng ngoài sân) ----------

export function HouseShell({ ownerLabel }: { ownerLabel: string }) {
  const roofTex = useTexture("roof", () => roofTexture([6, 3]));
  const towerTex = useTexture("roof-tower", () => roofTexture([3, 2]));
  const w = HOUSE.x1 - HOUSE.x0 + 0.2;
  const d = HOUSE.z1 - HOUSE.z0 + 0.2;
  const pyramid = useMemo(() => new THREE.ConeGeometry(1, 1, 4, 1, false, Math.PI / 4), []);
  const doorX = (FRONT_DOOR.x0 + FRONT_DOOR.x1) / 2;
  return (
    <group>
      {/* Tường trắng 2 tầng (chia 4 mặt để mặt nào che nhân vật thì mờ riêng mặt đó) */}
      <FadeMesh p={[0, TOTAL_H / 2, HOUSE.z0]} s={[w, TOTAL_H, 0.2]} c={WHITE} />
      <FadeMesh p={[0, TOTAL_H / 2, HOUSE.z1]} s={[w, TOTAL_H, 0.2]} c={WHITE} />
      <FadeMesh p={[HOUSE.x0, TOTAL_H / 2, 0]} s={[0.2, TOTAL_H, d]} c={WHITE} />
      <FadeMesh p={[HOUSE.x1, TOTAL_H / 2, 0]} s={[0.2, TOTAL_H, d]} c={WHITE} />
      {/* Nắp trên + gờ ngăn tầng */}
      <B p={[0, TOTAL_H - 0.05, 0]} s={[w, 0.1, d]} c={WHITE} />
      <B p={[0, FLOOR_H, HOUSE.z1 + 0.12]} s={[w, 0.18, 0.1]} c="#e9e2d6" />
      {/* Mái hông dạng kim tự tháp, ngói nâu đậm */}
      <FadeMesh
        geometry={pyramid}
        map={roofTex}
        p={[0, TOTAL_H + 2.6, 0]}
        s={[((w / 2 + 0.8) * Math.SQRT2), 5.2, ((d / 2 + 0.8) * Math.SQRT2)]}
        c="#ffffff"
      />
      <B p={[0, TOTAL_H + 0.08, 0]} s={[w + 1.4, 0.16, d + 1.4]} c={ROOF} />
      {/* Ống khói */}
      <BX x={[5, 6]} y={[TOTAL_H, TOTAL_H + 5]} z={[-3, -2]} c="#c9b8a6" />
      <BX x={[4.9, 6.1]} y={[TOTAL_H + 5, TOTAL_H + 5.25]} z={[-3.1, -1.9]} c="#8a7562" />

      {/* Tháp tròn 4 góc như lâu đài */}
      {TOWERS.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <FadeMesh geometry={GEO.cyl} p={[0, 4.6, 0]} s={[TOWER_R, 9.2, TOWER_R]} c={WHITE} />
          <Cyl p={[0, 9.3, 0]} rad={TOWER_R + 0.25} h={0.3} c="#ece5d9" />
          {/* Lỗ châu mai */}
          {Array.from({ length: 10 }, (_, k) => {
            const a = (k / 10) * Math.PI * 2;
            return <B key={k} p={[Math.cos(a) * (TOWER_R + 0.1), 9.65, Math.sin(a) * (TOWER_R + 0.1)]} s={[0.45, 0.45, 0.45]} r={[0, -a, 0]} c={WHITE} />;
          })}
          <FadeMesh geometry={taper(0, 1, 24)} map={towerTex} p={[0, 11.9, 0]} s={[TOWER_R + 0.5, 4.2, TOWER_R + 0.5]} c="#ffffff" />
          <Cyl p={[0, 14.4, 0]} rad={0.04} h={0.9} c="#888" />
          {i < 2 ? <Heart p={[0.25, 14.7, 0]} size={0.5} c="#ff6b9a" /> : <Sph p={[0, 14.1, 0]} rad={0.12} c="#e8c45a" metal={0.6} rough={0.3} />}
          {/* Cửa sổ vòm trên tháp */}
          {[2.2, 5.6].map((y) => {
            const a = i === 0 ? -Math.PI * 0.75 : i === 1 ? -Math.PI * 0.25 : i === 2 ? Math.PI * 0.75 : Math.PI * 0.25;
            return (
              <group key={y} position={[Math.cos(a) * (TOWER_R + 0.02), y, Math.sin(a) * (TOWER_R + 0.02)]} rotation={[0, Math.PI / 2 - a, 0]}>
                <B p={[0, 0, 0]} s={[0.7, 1.1, 0.06]} c="#9fd4f2" glow="#bfe6ff" glowI={0.15} rough={0.2} />
                <Cyl p={[0, 0.55, 0]} rad={0.35} h={0.06} c="#9fd4f2" r={[Math.PI / 2, 0, 0]} />
              </group>
            );
          })}
        </group>
      ))}

      {/* Cửa sổ có rèm + bồn hoa */}
      {WINDOWS.map((win, i) => {
        const pose = windowPose(win, "out");
        return (
          <group key={i} position={pose.p} rotation={[0, pose.ry, 0]}>
            <B p={[0, 0, 0]} s={[1.6, 1.5, 0.06]} c="#ffffff" />
            <B p={[0, 0, 0.03]} s={[1.3, 1.2, 0.04]} c="#9fd4f2" glow="#cfeeff" glowI={0.2} rough={0.15} />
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

      {/* Cửa chính vòm + mái hiên */}
      <group position={[doorX, 0, HOUSE.z1 + 0.11]}>
        <B p={[0, 1.15, 0]} s={[1.8, 2.3, 0.08]} c="#6b3f26" />
        <Cyl p={[0, 2.3, 0]} rad={0.9} h={0.08} c="#6b3f26" r={[Math.PI / 2, 0, 0]} />
        <B p={[0, 1.15, 0.05]} s={[0.04, 2.3, 0.02]} c="#4a2a18" />
        <Sph p={[0.25, 1.1, 0.08]} rad={0.06} c="#e8c45a" metal={0.7} rough={0.3} />
        <Sph p={[-0.25, 1.1, 0.08]} rad={0.06} c="#e8c45a" metal={0.7} rough={0.3} />
        <Heart p={[0, 2.5, 0.08]} size={0.4} c="#ff6b9a" />
        {/* Cột + mái hiên */}
        <Cyl p={[-1.6, 1.6, 1.4]} rad={0.15} h={3.2} c="#ffffff" />
        <Cyl p={[1.6, 1.6, 1.4]} rad={0.15} h={3.2} c="#ffffff" />
        <B p={[0, 3.25, 0.8]} s={[4, 0.15, 1.6]} c={WHITE} />
        <mesh position={[0, 3.9, 0.8]} rotation={[0, 0, 0]} scale={[2.3 * Math.SQRT2, 1.2, 1.1 * Math.SQRT2]} castShadow>
          <coneGeometry args={[1, 1, 4, 1, false, Math.PI / 4]} />
          <meshStandardMaterial color={ROOF} map={roofTex} />
        </mesh>
        <BX x={[-2, 2]} y={[0, 0.12]} z={[0, 1.9]} c="#e9e2d6" />
        <BX x={[-2.2, 2.2]} y={[0, 0.06]} z={[1.9, 2.4]} c="#ddd6cc" />
      </group>

      {/* Biển tên nhà */}
      <group position={[doorX, 4.3, HOUSE.z1 + 0.15]}>
        <B p={[0, 0, 0]} s={[4.2, 0.7, 0.08]} c="#fff4e6" />
        <B p={[0, 0, -0.02]} s={[4.4, 0.85, 0.06]} c="#c79a44" />
        <Heart p={[-1.75, 0, 0.06]} size={0.35} c="#ff6b9a" />
        <Heart p={[1.75, 0, 0.06]} size={0.35} c="#ff6b9a" />
      </group>
      <SignText text={ownerLabel} />
    </group>
  );
}

// Chữ tên nhà vẽ lên texture để dán đúng lên biển (không cần tải font 3D).
function SignText({ text }: { text: string }) {
  const tex = useTexture(`sign-${text}`, () => {
    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = 80;
    const ctx = cv.getContext("2d")!;
    ctx.fillStyle = "#fff4e6";
    ctx.fillRect(0, 0, 512, 80);
    ctx.fillStyle = "#8a3b52";
    ctx.font = "italic bold 40px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 42, 470);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  const doorX = (FRONT_DOOR.x0 + FRONT_DOOR.x1) / 2;
  return (
    <mesh position={[doorX, 4.3, HOUSE.z1 + 0.2]} userData={{ noMerge: true }}>
      <planeGeometry args={[3.2, 0.5]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}
