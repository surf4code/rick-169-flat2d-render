import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import plan from "../data/first30_miko.json";
import { Cam, Layer, Defs, Vignette, Dust, Char, BabyImg, O, lerp, smooth, clamp01, Amphora, Table, Bowl, Goblet, Scroll, Cushion, Bucket } from "./FlatKit";
import { SETS, Item } from "./FlatSets";
import { MikoTag, MikoPlate, MikoStamp, Watermark } from "../components/Overlays";
import type { CharacterId } from "../components/CutoutCharacter";

type CharSpec = { id: CharacterId; x: number; foot: number; s?: number; turn?: number; flip?: boolean; collar?: boolean; baby?: { dx: number; dy: number; s: number }; hush?: boolean };
type Framing = {
  set: string; night?: boolean; big?: number; dof?: number; stamp?: { text: string; at: number };
  cam: { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number };
  chars: CharSpec[];
  items?: (t: number) => Item[];
  fg?: (t: number) => React.ReactNode;
  insertBaby?: { x: number; y: number; s: number };
  hideTags?: boolean;
};

const HORIZON: Record<string, number> = { palace_quarters_day: 650, palace_corridor_day: 560, banquet_hall_day: 600, palace_kitchen_day: 640, courtyard_day: 600 };
const BIG = 1.16;
const hOf = (set: string, foot: number, s = 1, big = BIG) => 2.0 * (foot - HORIZON[set]) * s * big;

/** Blurred over-the-shoulder foreground silhouette (Miko signature framing). */
const OtsSilhouette: React.FC<{ side: "left" | "right" }> = ({ side }) => {
  const x = side === "left" ? 130 : 1790;
  const rx = side === "left" ? 1 : -1;
  return (
    <g transform={`translate(${x} 900)`}>
      <path d={`M ${-220} 260 C ${-200} -40 ${-120} -140 0 -140 C 120 -140 200 -40 220 260 Z`} fill="#140E1A" />
      <circle cx={0} cy={-265} r={115} fill="#140E1A" />
      <path d={`M ${rx * 78} -352 A 115 115 0 0 ${rx > 0 ? 1 : 0} ${rx * 95} -175`} fill="none" stroke="#C98A4E" strokeOpacity={0.35} strokeWidth={8} strokeLinecap="round" />
    </g>
  );
};

/** Shot composition (screen coordinates at zoom 1, canvas 1920x1080, safe area y 120..1010). */
const FRAMING: Record<string, Framing> = {
  S01: { set: "palace_quarters_day", cam: { x0: -34, y0: 8, z0: 1.0, x1: 34, y1: -8, z1: 1.12 },
    chars: [{ id: "mother", x: 960, foot: 860, s: 0.8, turn: -0.22, baby: { dx: -0.1, dy: 0.48, s: 0.0023 } }, { id: "servant_b", x: 470, foot: 760, s: 0.9, turn: 0.25 }] },
  S02: { big: 1, set: "courtyard_day", dof: 1.4, cam: { x0: 12, y0: 0, z0: 1.01, x1: -8, y1: -2, z1: 1.04 },
    chars: [{ id: "mother", x: 900, foot: 1250, s: 0.78, turn: 0.18 }],
    fg: () => <OtsSilhouette side="right" /> },
  S03: { set: "palace_corridor_day", cam: { x0: -20, y0: 0, z0: 1.0, x1: 8, y1: 0, z1: 1.03 },
    chars: [{ id: "father", x: 800, foot: 930, s: 0.76, turn: -0.22 }],
    fg: () => <OtsSilhouette side="right" /> },
  S04: { set: "banquet_hall_day", cam: { x0: 12, y0: 14, z0: 1.0, x1: -10, y1: 4, z1: 1.03 },
    chars: [{ id: "palace_guard", x: 350, foot: 760, s: 0.8, turn: 0.22 }, { id: "palace_guard", x: 1570, foot: 760, s: 0.8, turn: 0.22, flip: true }, { id: "emperor", x: 960, foot: 940, s: 0.85, turn: -0.14 }] },
  S05: { set: "palace_kitchen_day", night: true, cam: { x0: -44, y0: 0, z0: 1.0, x1: 22, y1: 0, z1: 1.08 },
    chars: [{ id: "servant_a", x: 1200, foot: 790, s: 0.9, turn: -0.24 }, { id: "mother", x: 800, foot: 930, s: 0.74, turn: 0.26, collar: true }],
    items: () => [{ y: 935, node: <Bucket x={1000} y={950} s={1.5} /> }],
    fg: () => <OtsSilhouette side="left" /> },
  S06: { set: "palace_quarters_day", dof: 1.8, cam: { x0: -16, y0: 0, z0: 1.48, x1: 16, y1: 10, z1: 1.62 }, chars: [],
    items: () => [{ y: 800, node: <Cushion x={960} y={850} s={2.1} /> }], insertBaby: { x: 960, y: 690, s: 1.22 } },
  S07: { big: 1, set: "palace_corridor_day", dof: 1.5, cam: { x0: -14, y0: 0, z0: 1.01, x1: 12, y1: -4, z1: 1.04 },
    chars: [{ id: "mother", x: 1010, foot: 1190, s: 0.72, turn: -0.22, baby: { dx: -0.1, dy: 0.48, s: 0.0023 } }] },
  S08: { set: "palace_quarters_day", night: true, cam: { x0: 40, y0: 0, z0: 1.0, x1: -20, y1: 0, z1: 1.08 },
    chars: [{ id: "servant_b", x: 1160, foot: 750, s: 0.85, turn: -0.24 }, { id: "mother", x: 760, foot: 890, s: 0.8, turn: 0.22, collar: true }],
    fg: () => <Amphora x={1790} y={1320} s={3.6} c="#17101D" band="#17101D" /> },
  S09: { set: "courtyard_day", dof: 1.2, cam: { x0: -16, y0: 0, z0: 1.0, x1: 16, y1: 0, z1: 1.05 },
    chars: [{ id: "scribe", x: 1250, foot: 890, s: 0.82, turn: -0.28 }, { id: "mother", x: 620, foot: 940, s: 0.74, turn: 0.26, collar: true }] },
  S10: { set: "palace_quarters_day", dof: 1.6, stamp: { text: "PROPERTY", at: 0.45 }, hideTags: true, cam: { x0: -18, y0: -6, z0: 1.24, x1: 18, y1: -6, z1: 1.30 }, chars: [],
    items: (t) => [
      { y: 880, node: <Amphora x={440} y={910} s={1.65} /> },
      { y: 920, node: <Table x={980} y={1020} w={760} h={250}><Bowl x={230} y={0} s={1.4} fruit /><Goblet x={-290} y={0} s={1.55} /></Table> },
      { y: 960, node: (
        <g transform={`translate(970 ${818 + Math.sin(t * 3.1) * 10}) rotate(${-4 + Math.sin(t * 3.1) * 4.2})`}>
          <ellipse cx={6} cy={42} rx={155} ry={18} fill="#000" opacity={0.28} />
          <path d="M -110 -22 C -170 -56 -190 24 -140 32 C -100 38 -118 -2 -84 -10" fill="none" stroke="#6B4A2E" strokeWidth={7} strokeLinecap="round" />
          <path d="M -130 -18 L 130 -18 L 150 22 L 130 62 L -130 62 L -150 22 Z" fill="#B88A56" {...O} />
          <path d="M -112 -6 L 112 -6 L 128 22 L 112 50 L -112 50 L -128 22 Z" fill="none" stroke="#7A5232" strokeWidth={3} />
          <text x={0} y={16} textAnchor="middle" fontFamily="Georgia, serif" fontWeight={800} fontSize={24} fill="#3A2318" letterSpacing={2}>PROPERTY OF</text>
          <text x={0} y={42} textAnchor="middle" fontFamily="Georgia, serif" fontWeight={800} fontSize={24} fill="#3A2318" letterSpacing={2}>THE EMPEROR</text>
        </g>) },
    ] },
  S11: { big: 1, set: "palace_corridor_day", dof: 1.6, cam: { x0: 6, y0: 0, z0: 1.02, x1: -4, y1: 0, z1: 1.04 },
    chars: [{ id: "mother", x: 990, foot: 1320, s: 0.72, turn: 0.16 }] },
};

/** screen position of a point in the character plane (zoom origin 960,760, parallax 1) */
const project = (x: number, y: number, cam: { x: number; y: number; z: number }) => ({ x: 960 + (x - 960) * cam.z - cam.x, y: 760 + (y - 760) * cam.z - cam.y });

export const Flat30: React.FC<{ plan?: any }> = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const shots = (plan as any).shots.map((s: any) => ({ ...s, start: s.startFrame / 30, end: (s.startFrame + s.durFrames) / 30 }));
  const shot = shots.find((s: any) => t >= s.start && t < s.end) || shots[shots.length - 1];
  const fr = FRAMING[shot.id];
  const local = t - shot.start, dur = shot.end - shot.start;
  const u = lerp(local / dur, smooth(local / dur), 0.45);
  const cam = { x: lerp(fr.cam.x0, fr.cam.x1, u), y: lerp(fr.cam.y0, fr.cam.y1, u), z: lerp(fr.cam.z0, fr.cam.z1, u), dof: fr.dof ?? 1 };
  const night = !!fr.night;
  const setOut = SETS[fr.set](t, night);

  // characters (with smooth gesture entry & crossfade)
  const tracks = (shot.characters || []).concat(shot.crowd || []);
  const trackFor = (id: string): any => tracks.find((c: any) => c.id === id);
  const emoAt = (e: any, lt: number): [string, string | null, number] => {
    if (!Array.isArray(e)) return [e || "neutral", null, 1];
    let idx = 0; e.forEach(([ts]: [number, string], i: number) => { if (lt >= ts) idx = i; });
    const cur = e[idx][1]; const since = idx > 0 ? lt - e[idx][0] : lt;
    if (idx === 0 && cur !== "neutral" && cur !== "cradle_calm" && cur !== "scrub" && lt < 0.42) {
      return [cur, "neutral", clamp01(lt / 0.42)];
    }
    return [cur, idx > 0 && since < 0.42 ? e[idx - 1][1] : null, clamp01(since / 0.42)];
  };

  const charItems: Item[] = fr.chars.map((c, i) => {
    const tr = trackFor(c.id) || tracks[i];
    const [cur, prev, a] = emoAt(tr?.emotion ?? "neutral", local);
    const h = hOf(fr.set, c.foot, c.s ?? 1, fr.big);
    const turn = (c.turn ?? 0) + Math.sin(t * 0.55 + i) * 0.03;
    const talk = 0.04 + 0.14 * Math.max(0, Math.sin(t * 9.5 + i * 2.1) * Math.sin(t * 2.4 + i));
    const mk = (emo: string, op: number, k: string) => (
      <g key={k} opacity={op}><Char id={c.id} emotion={emo} x={c.x} foot={c.foot} h={h} frame={frame} fps={fps} turn={turn} flip={c.flip} collar={c.collar} swayPhase={i * 1.7} talking={talk} /></g>
    );
    const body = prev ? (<>{mk(prev, 1, "p")}{mk(cur, smooth(a), "c")}</>) : mk(cur, 1, "c");
    const baby = c.baby ? <BabyImg x={c.x + c.baby.dx * h} y={c.foot - c.baby.dy * h} s={c.baby.s * h} t={t} rock={0.5} rot={-8} /> : null;
    const isBgChar = shot.id === "S04" && c.id === "palace_guard";
    return { y: c.foot, node: <g key={"ch" + i} style={isBgChar ? { filter: "blur(1.8px)" } : undefined}>{body}{baby}</g> };
  });
  const insertBaby = fr.insertBaby ? [{ y: 900, node: <BabyImg key="ib" x={fr.insertBaby.x} y={fr.insertBaby.y} s={fr.insertBaby.s} t={t} rock={0.3} /> }] : [];
  const fgItems: Item[] = [...(fr.items ? fr.items(t) : []), ...charItems, ...insertBaby].sort((a, b) => a.y - b.y);

  // tags (anchored well above hair/buns)
  const tags = fr.hideTags ? null : (shot.tags || []).map((tg: any, i: number) => {
    const ci = tg.who != null ? fr.chars.findIndex((c) => c.id === (shot.characters?.[tg.who]?.id)) : -1;
    let ax = 960, ay = 300;
    if (ci >= 0) { const c = fr.chars[ci]; ax = c.x; ay = c.foot - hOf(fr.set, c.foot, c.s ?? 1, fr.big) - 34; }
    else if (fr.insertBaby) { ax = fr.insertBaby.x; ay = fr.insertBaby.y - 260 * fr.insertBaby.s; }
    const p = project(ax, ay, cam);
    return <MikoTag key={i} x={p.x} y={Math.max(p.y, 185)} text={tg.text} color={tg.color} frame={frame} appearFrame={Math.round((shot.start + tg.at) * fps)} fps={fps} />;
  });

  // Hard cuts between shots; quick 0.1s fade only at video opening and 0.2s at ending
  const idx = shots.indexOf(shot);
  const fadeA = Math.max(idx === 0 ? 1 - clamp01(local / 0.08) : 0, idx === shots.length - 1 ? clamp01((local - (dur - 0.2)) / 0.2) : 0);
  const tint = night ? "rgba(48,38,94,0.22)" : "rgba(62,44,116,0.16)";

  return (
    <AbsoluteFill style={{ backgroundColor: "#120B18", overflow: "hidden" }}>
      <Audio src={staticFile("audio/voice.wav")} />
      <Defs />
      <Cam.Provider value={cam}>
        {/* Defocused background sets & props */}
        {setOut.bg}
        <Layer p={1} blur={4.4}>
          {setOut.items.map((it, i) => <g key={i}>{it.node}</g>)}
          {shot.id === "S09" && <Table x={1250} y={990} w={440} h={200}><Scroll x={-40} y={0} s={1.5} /><Goblet x={120} y={0} s={1.4} /></Table>}
        </Layer>
        {/* Background mood grade + vignette behind focal characters so characters stay luminous */}
        <div style={{ position: "absolute", inset: 0, background: tint, mixBlendMode: "multiply", pointerEvents: "none" }} />
        <Vignette strength={night ? 0.68 : 0.58} />
        {/* Crisp focal characters & hero inserts */}
        <Layer p={1}>{fgItems.map((it, i) => <g key={i}>{it.node}</g>)}</Layer>
        <Layer p={0.9}>{setOut.light}</Layer>
        {fr.fg && <Layer p={1.5} zk={1.25} blur={14}>{fr.fg(t)}</Layer>}
      </Cam.Provider>
      <div style={{ position: "absolute", inset: 0, background: night ? "radial-gradient(ellipse at 50% 70%, rgba(255,155,80,0.16), rgba(0,0,0,0) 60%)" : "radial-gradient(ellipse at 30% 25%, rgba(255,200,130,0.18), rgba(0,0,0,0) 55%)", mixBlendMode: "screen", pointerEvents: "none" }} />
      <Dust t={t} />
      <Vignette strength={night ? 0.34 : 0.26} />
      {tags}
      {fr.stamp && <MikoStamp text={fr.stamp.text} frame={frame} appearFrame={Math.round((shot.start + fr.stamp.at) * fps)} fps={fps} />}
      {(shot.plates || []).map((pl: any, i: number) => (
        <MikoPlate key={i} text={pl.text} sub={pl.sub} frame={frame} appearFrame={Math.round((shot.start + pl.at) * fps)} fps={fps} fadeOutAt={Math.round((shot.end - 0.2) * fps)} />
      ))}
      {fadeA > 0 && <AbsoluteFill style={{ backgroundColor: "#07040A", opacity: fadeA * fadeA * (3 - 2 * fadeA) }} />}
      <Watermark />
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 70, background: "#000" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 70, background: "#000" }} />
    </AbsoluteFill>
  );
};
