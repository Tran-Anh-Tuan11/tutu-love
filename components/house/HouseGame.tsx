"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import Character from "./Character";
import Dogs from "./Dogs";
import { Balcony, Car, Fountain, GarageRoof, Ground, HouseShell, SwingSeat } from "./Exterior";
import { Floor0, Floor1, Stairs } from "./Interior";
import Photos from "./Photos";
import Sky from "./Sky";
import { FadeContext, FadeRegistry, Sph, StaticMerge } from "./kit";
import { GATE_X } from "./layout";
import { Game, type Loc, type Prompt, type Role, type SkyMode } from "./game";

type Photo = { slot: string; dataUrl: string };

function World({
  game,
  names,
  photos,
  onLocation,
  onPrompt,
}: {
  game: Game;
  names: Record<Role, string>;
  photos: Record<string, string>;
  onLocation: (l: Loc) => void;
  onPrompt: (p: Prompt | null) => void;
}) {
  const fade = useMemo(() => new FadeRegistry(), []);
  const [view, setView] = useState({ inside: false, upper: false, fp: false });
  const camera = useThree((s) => s.camera);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    game.tick(dt);
    game.placeCamera(camera, dt);
    game.placeLabels(camera, state.size.width, state.size.height);

    // Ẩn vỏ lâu đài khi vào nhà; chỉ hiện tầng 2 khi đang ở trên đó (kiểu nhìn cắt ngang).
    // Góc nhìn thứ nhất thì giữ nguyên vỏ nhà + tầng trên để có trần nhà, mái nhà như thật.
    const inside = game.inside();
    const upper = game.upperVisible();
    const fp = game.firstPerson;
    if (inside !== view.inside || upper !== view.upper || fp !== view.fp) setView({ inside, upper, fp });

    // Góc nhìn thứ nhất: không cắt/mờ tường phía trước mặt.
    fade.update(camera.position, game.head(), dt, inside && !fp);

    const loc = game.locationChange();
    if (loc) onLocation(loc);
    const p = game.promptChange();
    if (p !== undefined) onPrompt(p);
  });

  return (
    <FadeContext.Provider value={fade}>
      <color attach="background" args={["#bfe6ff"]} />
      <fog attach="fog" args={["#d9f0ff", 55, 120]} />
      <Sky game={game} />
      <Clouds />
      <StaticMerge>
        <Ground />
      </StaticMerge>
      <GarageRoof />
      <Car car={game.car} />
      <Fountain />
      <SwingSeat />
      <Balcony sign={`Nhà của ${names.nam} & ${names.nu}`} />
      <group visible={!view.inside || view.fp}>
        <StaticMerge>
          <HouseShell />
        </StaticMerge>
      </group>
      {/* Đang ở tầng 2 thì tầng 1 bị sàn che hết — ẩn luôn cho nhẹ, chỉ giữ cầu thang. */}
      <group visible={view.inside && !view.upper}>
        <StaticMerge>
          <Floor0 />
        </StaticMerge>
        <Photos floor={0} photos={photos} />
      </group>
      <group visible={view.inside}>
        <StaticMerge>
          <Stairs />
        </StaticMerge>
      </group>
      <group visible={view.upper || (view.inside && view.fp)}>
        <StaticMerge>
          <Floor1 />
        </StaticMerge>
        <Photos floor={1} photos={photos} />
      </group>
      <Character kind="nam" body={game.bodies.nam} />
      <Character kind="nu" body={game.bodies.nu} />
      <Dogs game={game} />
    </FadeContext.Provider>
  );
}

function Clouds() {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (g.current) g.current.position.x = ((g.current.position.x + dt * 0.6 + 60) % 120) - 60;
  });
  const puffs: [number, number, number][] = [
    [-20, 30, -50],
    [10, 34, -55],
    [35, 28, -40],
    [-45, 32, -30],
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

// Thu nhỏ + cắt ảnh về 4:3 (960×720) rồi nén JPEG ngay trên máy trước khi gửi lên.
async function compressImage(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const W = 960;
  const H = 720;
  const scale = Math.max(W / img.width, H / img.height);
  const sw = W / scale;
  const sh = H / scale;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  cv.getContext("2d")!.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, W, H);
  img.close();
  return cv.toDataURL("image/jpeg", 0.85);
}

const SKY_LABEL: Record<SkyMode, string> = { auto: "🌗 Giờ VN", day: "☀️ Ban ngày", night: "🌙 Ban đêm" };
const SKY_NEXT: Record<SkyMode, SkyMode> = { auto: "day", day: "night", night: "auto" };

// ---------- Khung game + HUD ----------

export default function HouseGame({ myRole, names }: { myRole: Role | null; names: Record<Role, string> }) {
  const [game] = useState(() => new Game(myRole ?? "nam"));
  const [controlled, setControlled] = useState<Role>(myRole ?? "nam");
  const [loc, setLoc] = useState<Loc>({ id: "san", name: "Sân nhà", emoji: "🌳", floor: 0 });
  const [toast, setToast] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [partnerOnline, setPartnerOnline] = useState(false);
  const [partnerLoc, setPartnerLoc] = useState<string | null>(null);
  const [skyMode, setSkyMode] = useState<SkyMode>("auto");
  const [together, setTogether] = useState(false);
  const other: Role = (myRole ?? "nam") === "nam" ? "nu" : "nam";

  // Mỗi nhân vật di chuyển riêng: đổi người điều khiển thì người kia đứng yên tại chỗ.
  const switchCharacter = useCallback(() => {
    if (game.partnerOnline) return;
    const next: Role = game.controlled === "nam" ? "nu" : "nam";
    game.setControlled(next);
    setControlled(next);
  }, [game]);

  // Chế độ chung. Người kia chưa online: người kia đi theo + ngồi/nằm cùng mình.
  // Đang online: mình đi theo người kia (bấm đi là tự thôi theo).
  const toggleTogether = useCallback(() => {
    const on = !game.together;
    game.setTogether(on);
    setTogether(on);
    if (game.partnerOnline) setToast(on ? `🤝 Đang đi theo ${names[other]}` : "🚶 Tự đi");
    else setToast(on ? "👫 Đi cùng nhau" : "🚶 Mỗi người đi riêng");
  }, [game, names, other]);

  useEffect(() => {
    game.listenTogether((on) => {
      setTogether(on);
      if (!on) setToast("🚶 Đã thôi đi theo");
    });
    return () => game.listenTogether(undefined);
  }, [game]);

  // Góc nhìn thứ nhất (nhìn bằng mắt nhân vật) ↔ góc nhìn thứ ba.
  const [firstPerson, setFirstPerson] = useState(false);
  const toggleView = useCallback(() => {
    const on = !game.firstPerson;
    game.setFirstPerson(on);
    setFirstPerson(on);
    setToast(on ? "👀 Góc nhìn thứ nhất" : "🎥 Góc nhìn thứ ba");
  }, [game]);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [full, setFull] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const pendingSlot = useRef<string | null>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  // ---------- Ảnh treo tường ----------
  const loadPhotos = useCallback(async () => {
    try {
      const res = await fetch("/api/house/photos");
      if (!res.ok) return;
      const d = (await res.json()) as { photos: Photo[] };
      const map: Record<string, string> = {};
      for (const p of d.photos) map[p.slot] = p.dataUrl;
      game.setPhotosFilled(Object.keys(map));
      setPhotos(map);
    } catch {
      // Lỗi mạng: giữ ảnh cũ.
    }
  }, [game]);

  useEffect(() => {
    let active = true;
    fetch("/api/house/photos")
      .then((r) => (r.ok ? r.json() : { photos: [] }))
      .then((d: { photos: Photo[] }) => {
        if (!active) return;
        const map: Record<string, string> = {};
        for (const p of d.photos) map[p.slot] = p.dataUrl;
        game.setPhotosFilled(Object.keys(map));
        setPhotos(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [game]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const slot = pendingSlot.current;
    e.target.value = "";
    if (!file || !slot) return;
    setToast("⏳ Đang treo ảnh…");
    try {
      const dataUrl = await compressImage(file);
      const res = await fetch("/api/house/photos", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slot, dataUrl }),
      });
      if (!res.ok) throw new Error();
      setPhotos((p) => ({ ...p, [slot]: dataUrl }));
      game.markPhoto(slot);
      setToast("🖼️ Đã treo ảnh lên tường");
    } catch {
      setToast("😢 Không đọc được ảnh này, thử ảnh khác nhé");
    }
  }

  // ---------- Đồng bộ vị trí với người kia ----------
  useEffect(() => {
    if (!myRole) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastSent = "";
    let lastRemote = "";
    let photosVersion: string | null = null;
    let wasOnline = false;

    const tickNet = async () => {
      if (stopped) return;
      let delay = 3000;
      if (document.hidden) {
        timer = setTimeout(tickNet, 2000);
        return;
      }
      if (game.controlled === myRole) {
        const s = game.snapshot();
        const sig = `${s.x.toFixed(2)}|${s.z.toFixed(2)}|${s.floor}|${s.action}`;
        const meMoving = sig !== lastSent;
        lastSent = sig;
        try {
          const res = await fetch("/api/house/presence", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(s),
          });
          if (res.ok && !stopped) {
            const d = await res.json();
            game.setRemote(d.partner);
            const online = !!d.partner;
            if (online !== wasOnline) {
              wasOnline = online;
              setPartnerOnline(online);
              // Người kia online thì mỗi người chỉ điều khiển nhân vật của mình.
              if (online && game.controlled !== myRole) {
                game.setControlled(myRole);
                setControlled(myRole);
              }
              // "Đi cùng" đổi nghĩa khi online/offline (người kia theo mình ↔ mình theo người kia) → tắt đi cho rõ.
              game.setTogether(false);
              setTogether(false);
              setToast(online ? `💞 ${names[other]} vừa vào nhà` : `👋 ${names[other]} đã rời nhà`);
            }
            if (online) {
              const l = game.partnerLocation();
              setPartnerLoc(`${l.emoji} ${l.name}`);
            }
            const rsig = d.partner ? `${d.partner.x.toFixed(2)}|${d.partner.z.toFixed(2)}|${d.partner.action}` : "";
            const partnerMoving = rsig !== lastRemote;
            lastRemote = rsig;
            if (photosVersion !== null && d.photosVersion !== photosVersion) loadPhotos();
            photosVersion = d.photosVersion;
            // Có người đang đi thì cập nhật dày (~4 lần/giây), đứng yên thì thưa ra cho đỡ tốn request.
            delay = online ? (meMoving || partnerMoving ? 250 : 900) : meMoving ? 1500 : 3000;
          }
        } catch {
          delay = 3000;
        }
      }
      timer = setTimeout(tickNet, delay);
    };
    tickNet();

    const leave = () => {
      navigator.sendBeacon?.("/api/house/presence", new Blob([JSON.stringify({ leave: true })], { type: "application/json" }));
    };
    window.addEventListener("pagehide", leave);
    return () => {
      stopped = true;
      clearTimeout(timer);
      leave();
      window.removeEventListener("pagehide", leave);
      game.setRemote(null);
    };
  }, [game, myRole, names, other, loadPhotos]);


  // ---------- Bàn phím ----------
  const doAct = useCallback(() => {
    const r = game.act();
    if (r?.photo) {
      pendingSlot.current = r.photo;
      fileInput.current?.click();
    }
  }, [game]);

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
      if (k === "c" && !e.repeat) switchCharacter();
      if (k === "t" && !e.repeat) toggleTogether();
      if (k === "v" && !e.repeat) toggleView();
      if (k === "e") game.rotate(-Math.PI / 4);
      if ((k === "f" || k === " " || k === "enter") && !e.repeat) doAct();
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
  }, [game, doAct, switchCharacter, toggleTogether, toggleView]);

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
    const t = setTimeout(() => setToast(null), 2000);
    return () => clearTimeout(t);
  }, [toast]);

  const onJoy = useCallback((x: number, y: number, run: boolean) => game.setJoy(x, y, run), [game]);

  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else wrap.current?.requestFullscreen?.().catch(() => {});
  }


  function cycleSky() {
    const next = SKY_NEXT[skyMode];
    game.setSkyMode(next);
    setSkyMode(next);
  }

  // Nút ngắm trời chỉ hiện khi trời tối (kiểm tra thưa, không cần mỗi khung hình).
  const [isNight, setIsNight] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setIsNight(game.night > 0.5), 1000);
    return () => clearInterval(t);
  }, [game]);

  const btn = "rounded-full bg-white/85 hover:bg-white shadow px-3 py-1.5 text-sm font-medium text-[var(--ink)] backdrop-blur";

  return (
    <div
      ref={wrap}
      className={`relative w-full overflow-hidden ${full ? "h-screen" : "h-[calc(100dvh-210px)] min-h-[460px] rounded-2xl"} bg-[#bfe6ff]`}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ fov: 45, near: 0.3, far: 400, position: [GATE_X, 10, 47] }}
        gl={{ antialias: true }}
        // Kéo chuột / vuốt trên khung hình để xoay camera.
        onPointerDown={(e) => {
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          game.rotate(-(e.clientX - d.x) * 0.006);
          // Góc nhìn thứ nhất: kéo lên/xuống để ngước lên / cúi xuống.
          game.tilt(-(e.clientY - d.y) * 0.005);
          d.x = e.clientX;
          d.y = e.clientY;
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerLeave={() => {
          drag.current = null;
        }}
        style={{ touchAction: "none" }}
      >
        <World game={game} names={names} photos={photos} onLocation={onLocation} onPrompt={setPrompt} />
      </Canvas>

      {/* Bảng tên trên đầu nhân vật + chó — Game.placeLabels() dời vị trí mỗi khung hình */}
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
      {game.dogs.map((d, i) => (
        <div
          key={d.name}
          ref={(el) => game.setLabel(`dog${i}`, el)}
          className="pointer-events-none absolute left-0 top-0 whitespace-nowrap rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-medium text-[var(--ink)]"
        >
          🐶 {d.name}
        </div>
      ))}

      {/* Vị trí hiện tại + trạng thái người kia */}
      <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5">
        <div className="rounded-full bg-white/85 shadow px-3 py-1.5 text-sm font-medium backdrop-blur">
          📍 {loc.name}
          {loc.id !== "san" && loc.id !== "vuon" && <span className="text-[var(--ink-soft)]"> · Tầng {loc.floor + 1}</span>}
        </div>
        {myRole && (
          <div className="rounded-full bg-white/75 shadow px-3 py-1 text-xs backdrop-blur">
            {partnerOnline ? (
              <>
                🟢 {names[other]} đang ở nhà{partnerLoc ? ` · ${partnerLoc}` : ""}
              </>
            ) : (
              <>⚪ {names[other]} chưa vào nhà</>
            )}
          </div>
        )}
      </div>

      {toast && (
        <div className="pointer-events-none absolute top-24 left-1/2 -translate-x-1/2 rounded-2xl bg-white/90 px-5 py-2 text-lg font-display italic shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}

      <div className="absolute top-3 right-3 flex flex-wrap justify-end gap-2 max-w-[60%]">
        <button className={btn} onClick={cycleSky} title="Đổi trời: theo giờ Việt Nam / ngày / đêm">
          {SKY_LABEL[skyMode]}
        </button>
        {isNight && (
          <button className={btn} onClick={() => game.toggleSkyLook()} title="Ngước nhìn bầu trời xem pháo hoa">
            🎆 Ngắm trời
          </button>
        )}
        <button
          className={`${btn} ${firstPerson ? "!bg-[var(--nu)] !text-white" : ""}`}
          onClick={toggleView}
          title="Đổi góc nhìn: thứ nhất (nhìn bằng mắt nhân vật, kéo để nhìn quanh) / thứ ba (phím V)"
        >
          {firstPerson ? "👀 Thứ nhất" : "🎥 Thứ ba"}
        </button>
        {partnerOnline ? (
          <button
            className={`${btn} ${together ? "!bg-[var(--nu)] !text-white" : ""}`}
            onClick={toggleTogether}
            title={`Bật: tự đi theo ${names[other]}, ${names[other]} ngồi đâu / lên xe / cầm mic thì mình vào chỗ bên cạnh. Bấm đi là tự thôi theo (phím T)`}
          >
            {together ? `🤝 Đang theo ${names[other]}` : `🤝 Đi theo ${names[other]}`}
          </button>
        ) : (
          <>
            <button
              className={`${btn} ${together ? "!bg-[var(--nu)] !text-white" : ""}`}
              onClick={toggleTogether}
              title="Bật: người kia đi theo và ngồi/nằm/lên xe cùng. Tắt: mỗi người di chuyển riêng (phím T)"
            >
              {together ? "👫 Đi cùng nhau" : "🚶 Đi riêng"}
            </button>
            <button className={btn} onClick={switchCharacter} title="Đổi nhân vật đang điều khiển (phím C)">
              🔄 {names[controlled]}
            </button>
          </>
        )}
        <button className={btn} onClick={toggleFull} title="Toàn màn hình">
          {full ? "↙" : "⛶"}
        </button>
      </div>

      {/* Nút tương tác theo ngữ cảnh: ngồi, nằm, hát, tưới rau, treo ảnh... */}
      {prompt && (
        <button
          onClick={doAct}
          className="absolute bottom-24 md:bottom-14 left-1/2 -translate-x-1/2 rounded-full bg-[var(--nu)] text-white shadow-lg px-5 py-2.5 text-base font-semibold hover:brightness-110 active:scale-95 transition"
        >
          {prompt.label} <span className="hidden md:inline text-xs opacity-80">(F)</span>
        </button>
      )}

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
      <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={onFile} />

      <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 hidden md:block rounded-full bg-black/35 text-white text-xs px-3 py-1 whitespace-nowrap">
        WASD đi/lái xe · Shift chạy · F tương tác/dừng · V góc nhìn · C đổi người · T đi cùng · Q/E xoay · cuộn zoom
      </div>
    </div>
  );
}
