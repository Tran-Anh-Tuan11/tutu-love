"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import Character from "./Character";
import { Ground, HouseShell } from "./Exterior";
import { Floor0, Floor1, Stairs } from "./Interior";
import { FadeContext, FadeRegistry, Sph, StaticMerge } from "./kit";
import { GATE_X } from "./layout";
import { Game, type Loc, type Role } from "./game";

function World({ game, names, onLocation }: { game: Game; names: Record<Role, string>; onLocation: (l: Loc) => void }) {
  const fade = useMemo(() => new FadeRegistry(), []);
  const sun = useRef<THREE.DirectionalLight>(null);
  const [view, setView] = useState({ inside: false, upper: false });
  const camera = useThree((s) => s.camera);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    game.tick(dt);
    game.placeCamera(camera, dt);
    game.placeLabels(camera, state.size.width, state.size.height);
    if (sun.current) game.placeSun(sun.current);

    // Ẩn vỏ lâu đài khi vào nhà; chỉ hiện tầng 2 khi đang ở trên đó (kiểu nhìn cắt ngang).
    const inside = game.inside();
    const upper = game.upperVisible();
    if (inside !== view.inside || upper !== view.upper) setView({ inside, upper });

    fade.update(camera.position, game.head(), dt, inside);

    const loc = game.locationChange();
    if (loc) onLocation(loc);
  });

  return (
    <FadeContext.Provider value={fade}>
      <color attach="background" args={["#bfe6ff"]} />
      <fog attach="fog" args={["#d9f0ff", 45, 95]} />
      <hemisphereLight args={["#fff8f0", "#9cc58a", 1.1]} />
      <ambientLight intensity={0.35} />
      <directionalLight
        ref={sun}
        intensity={2.1}
        color="#fff4e0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
        shadow-camera-near={1}
        shadow-camera-far={70}
        shadow-bias={-0.0004}
      />
      <Clouds />
      <StaticMerge>
        <Ground />
      </StaticMerge>
      <group visible={!view.inside}>
        <StaticMerge>
          <HouseShell ownerLabel={`Nhà của ${names.nam} & ${names.nu}`} />
        </StaticMerge>
      </group>
      {/* Đang ở tầng 2 thì tầng 1 bị sàn che hết — ẩn luôn cho nhẹ, chỉ giữ cầu thang (nhìn qua lỗ cầu thang). */}
      <group visible={view.inside && !view.upper}>
        <StaticMerge>
          <Floor0 />
        </StaticMerge>
      </group>
      <group visible={view.inside}>
        <StaticMerge>
          <Stairs />
        </StaticMerge>
      </group>
      <group visible={view.upper}>
        <StaticMerge>
          <Floor1 />
        </StaticMerge>
      </group>
      <Character kind="nam" body={game.bodies.nam} />
      <Character kind="nu" body={game.bodies.nu} />
    </FadeContext.Provider>
  );
}

function Clouds() {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (g.current) g.current.position.x = ((g.current.position.x + dt * 0.6 + 60) % 120) - 60;
  });
  const puffs: [number, number, number][] = [
    [-20, 26, -40],
    [10, 30, -45],
    [35, 24, -30],
    [-45, 28, -20],
  ];
  return (
    <group ref={g}>
      {puffs.map(([x, y, z], i) => (
        <group key={i} position={[x, y, z]}>
          <Sph p={[0, 0, 0]} rad={3} c="#ffffff" shadow={false} />
          <Sph p={[3, -0.6, 0.5]} rad={2.2} c="#ffffff" shadow={false} />
          <Sph p={[-3, -0.8, 0]} rad={2} c="#ffffff" shadow={false} />
        </group>
      ))}
    </group>
  );
}

// ---------- Joystick cảm ứng ----------

const JOY_R = 44;

function Joystick({ onMove }: { onMove: (x: number, y: number, run: boolean) => void }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [pointer, setPointer] = useState<number | null>(null);

  function update(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    let dx = e.clientX - (rect.left + rect.width / 2);
    let dy = e.clientY - (rect.top + rect.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > JOY_R) {
      dx = (dx / d) * JOY_R;
      dy = (dy / d) * JOY_R;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / JOY_R, -dy / JOY_R, d > JOY_R * 0.95);
  }

  function end() {
    setPointer(null);
    setKnob({ x: 0, y: 0 });
    onMove(0, 0, false);
  }

  return (
    <div
      className="absolute bottom-4 left-4 w-28 h-28 rounded-full bg-white/35 backdrop-blur border border-white/60 touch-none select-none"
      onPointerDown={(e) => {
        setPointer(e.pointerId);
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e);
      }}
      onPointerMove={(e) => {
        if (pointer === e.pointerId) update(e);
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div
        className="absolute left-1/2 top-1/2 w-12 h-12 -ml-6 -mt-6 rounded-full bg-white/90 shadow-md flex items-center justify-center text-lg"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      >
        💗
      </div>
    </div>
  );
}

// ---------- Khung game + HUD ----------

export default function HouseGame({ myRole, names }: { myRole: Role | null; names: Record<Role, string> }) {
  const [game] = useState(() => new Game(myRole ?? "nam"));
  const [controlled, setControlled] = useState<Role>(myRole ?? "nam");
  const [loc, setLoc] = useState<Loc>({ id: "san", name: "Sân nhà", emoji: "🌳", floor: 0 });
  const [toast, setToast] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number } | null>(null);

  useEffect(() => {
    const pressed = new Set<string>();
    const isTyping = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
    };
    const recompute = () => {
      const has = (...k: string[]) => k.some((x) => pressed.has(x));
      game.setKeys(
        (has("d", "arrowright") ? 1 : 0) - (has("a", "arrowleft") ? 1 : 0),
        (has("w", "arrowup") ? 1 : 0) - (has("s", "arrowdown") ? 1 : 0),
        has("shift")
      );
    };
    const down = (e: KeyboardEvent) => {
      if (isTyping(e)) return;
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      if (k === "q") game.rotate(Math.PI / 4);
      if (k === "e") game.rotate(-Math.PI / 4);
      pressed.add(k);
      recompute();
    };
    const up = (e: KeyboardEvent) => {
      pressed.delete(e.key.toLowerCase());
      recompute();
    };
    const blur = () => {
      pressed.clear();
      recompute();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [game]);

  // Cuộn chuột để zoom (cần passive: false để chặn cuộn trang).
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      game.zoomBy(e.deltaY > 0 ? 1.08 : 0.93);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [game]);

  useEffect(() => {
    const onFs = () => setFull(document.fullscreenElement === wrap.current);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const onLocation = useCallback((l: Loc) => {
    setLoc(l);
    setToast(`${l.emoji} ${l.name}`);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(t);
  }, [toast]);

  const onJoy = useCallback((x: number, y: number, run: boolean) => game.setJoy(x, y, run), [game]);

  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else wrap.current?.requestFullscreen?.().catch(() => {});
  }

  function switchCharacter() {
    const next: Role = controlled === "nam" ? "nu" : "nam";
    game.setControlled(next);
    setControlled(next);
  }

  const btn = "rounded-full bg-white/85 hover:bg-white shadow px-3 py-1.5 text-sm font-medium text-[var(--ink)] backdrop-blur";

  return (
    <div
      ref={wrap}
      className={`relative w-full overflow-hidden ${full ? "h-screen" : "h-[calc(100dvh-210px)] min-h-[460px] rounded-2xl"} bg-[#bfe6ff]`}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ fov: 45, near: 0.3, far: 200, position: [GATE_X, 10, 33] }}
        gl={{ antialias: true }}
        // Kéo chuột / vuốt trên khung hình để xoay camera.
        onPointerDown={(e) => {
          drag.current = { id: e.pointerId, x: e.clientX };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          game.rotate(-(e.clientX - d.x) * 0.006);
          d.x = e.clientX;
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerLeave={() => {
          drag.current = null;
        }}
        style={{ touchAction: "none" }}
      >
        <World game={game} names={names} onLocation={onLocation} />
      </Canvas>

      {/* Bảng tên trên đầu 2 nhân vật — Game.placeLabels() dời vị trí mỗi khung hình */}
      {(["nam", "nu"] as Role[]).map((r) => (
        <div
          key={r}
          ref={(el) => game.setLabel(r, el)}
          className="pointer-events-none absolute left-0 top-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-semibold text-white"
          style={{
            background: r === "nu" ? "rgba(236,72,128,0.9)" : "rgba(52,120,210,0.9)",
            boxShadow: r === controlled ? "0 0 0 2px #fff, 0 2px 8px rgba(0,0,0,.25)" : "0 2px 6px rgba(0,0,0,.2)",
          }}
        >
          {r === "nu" ? "🎀 " : "💙 "}
          {names[r]}
        </div>
      ))}

      {/* Vị trí hiện tại */}
      <div className="absolute top-3 left-3 rounded-full bg-white/85 shadow px-3 py-1.5 text-sm font-medium backdrop-blur">
        📍 {loc.name}
        {loc.id !== "san" && loc.id !== "vuon" && <span className="text-[var(--ink-soft)]"> · Tầng {loc.floor + 1}</span>}
      </div>

      {/* Thông báo khi bước vào phòng mới */}
      {toast && (
        <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 rounded-2xl bg-white/90 px-5 py-2 text-lg font-display italic shadow-lg">
          {toast}
        </div>
      )}

      <div className="absolute top-3 right-3 flex flex-wrap justify-end gap-2 max-w-[70%]">
        <button className={btn} onClick={switchCharacter} title="Đổi nhân vật đang điều khiển">
          🔄 Điều khiển: {names[controlled]}
        </button>
        <button className={btn} onClick={toggleFull} title="Toàn màn hình">
          {full ? "↙" : "⛶"}
        </button>
      </div>

      <div className="absolute bottom-4 right-4 flex flex-col gap-2 items-end">
        <div className="flex gap-2">
          <button className={btn} onClick={() => game.rotate(Math.PI / 4)} aria-label="Xoay trái">
            ⟲
          </button>
          <button className={btn} onClick={() => game.rotate(-Math.PI / 4)} aria-label="Xoay phải">
            ⟳
          </button>
        </div>
        <div className="flex gap-2">
          <button className={btn} onClick={() => game.zoomBy(0.85)} aria-label="Phóng to">
            ＋
          </button>
          <button className={btn} onClick={() => game.zoomBy(1.15)} aria-label="Thu nhỏ">
            －
          </button>
        </div>
      </div>

      <Joystick onMove={onJoy} />

      <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 hidden md:block rounded-full bg-black/35 text-white text-xs px-3 py-1">
        WASD / mũi tên để đi · giữ Shift để chạy · Q/E hoặc kéo chuột để xoay · cuộn để zoom
      </div>
    </div>
  );
}
