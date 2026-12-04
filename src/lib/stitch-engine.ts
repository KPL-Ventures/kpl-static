import { LAND_HEX } from "./land";

/*
 * The landing page story: ~N cross-stitches drawn on one canvas that re-form
 * into a spinning globe, words, a world map and a button as the reader scrolls.
 * Ported from the KPL "stitched" design reference; geometry and timing are the design's.
 */

type XY = { x: number; y: number };
type Region = "au" | "uk" | "us";

type Group = { k: number; kind: "big" | "small"; ax: number; ay: number; start: number };

type Target = XY & {
  bx: number;
  by: number;
  g: number;
  li: number;
  k?: number;
  globe?: boolean;
  ghost?: boolean;
  map?: boolean;
  dk?: number;
  lat?: number;
  lon?: number;
  late?: boolean;
};

type Seg = { a: number; b: number; from: XY; to: XY };

type Stitch = XY & {
  ph: number;
  segs: Seg[];
  k: number;
  isBtn?: boolean;
  g?: Group | null;
  li?: number;
  globe?: boolean;
  map?: boolean;
  dk?: number;
  lat?: number;
  lon?: number;
  ghost?: boolean;
  ghostAt?: number;
  arrive?: number;
  popIn?: boolean;
  hid?: boolean;
};

type MapInfo = {
  cells: [number, number, number, number][];
  pm: number;
  base: number;
  au: XY;
  uk: XY;
  us: XY;
};

export type ButtonRect = { x: number; y: number; w: number; h: number };

type Targets = {
  text: Target[];
  rest: Target[];
  btn: (ButtonRect & { n: number }) | null;
  groups: Omit<Group, "start">[];
};

export type StitchCallbacks = {
  onBeat: (beat: number) => void;
  onButton: (btn: ButtonRect | null) => void;
  onReady: (ready: boolean) => void;
  onTotal: (total: number) => void;
};

export const BEATS = 6;
export const WORDS = ["", "big ideas", "start small", "from here", "go global", "your turn"];

const LAND = LAND_HEX.split(",").map((h) => {
  let b = "";
  for (const ch of h) b += parseInt(ch, 16).toString(2).padStart(4, "0");
  return b;
});

// 5 x 9 stitch font: rows 0-1 ascender, 2-6 x-height, 7-8 descender
const FONT: Record<string, string[]> = {
  a: ["", "", ".###.", "....#", ".####", "#...#", ".####"],
  b: ["#....", "#....", "####.", "#...#", "#...#", "#...#", "####."],
  d: ["....#", "....#", ".####", "#...#", "#...#", "#...#", ".####"],
  e: ["", "", ".###.", "#...#", "#####", "#....", ".###."],
  g: ["", "", ".####", "#...#", "#...#", "#...#", ".####", "....#", ".###."],
  i: ["#", "", "#", "#", "#", "#", "#"],
  l: ["#", "#", "#", "#", "#", "#", "#"],
  m: ["", "", "####.", "#.#.#", "#.#.#", "#.#.#", "#.#.#"],
  n: ["", "", "####.", "#...#", "#...#", "#...#", "#...#"],
  o: ["", "", ".###.", "#...#", "#...#", "#...#", ".###."],
  r: ["", "", "#.##", "##..", "#...", "#...", "#..."],
  s: ["", "", ".####", "#....", ".###.", "....#", "####."],
  t: [".#..", ".#..", "####", ".#..", ".#..", ".#..", "..##"],
  f: ["..##", ".#..", "####", ".#..", ".#..", ".#..", ".#.."],
  h: ["#....", "#....", "####.", "#...#", "#...#", "#...#", "#...#"],
  u: ["", "", "#...#", "#...#", "#...#", "#...#", ".####"],
  y: ["", "", "#...#", "#...#", "#...#", "#...#", ".####", "....#", ".###."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
};
const GLYPH_FALLBACK = ["#####"];

// per-word sizes: big grows, small shrinks
const SIZES: Record<number, Record<string, number>> = { 1: { big: 1.9 }, 2: { small: 0.55 } };

// globe radius in stitches: the opening globe, then the smaller one on "from here"
const GR = 16;
const GR3 = 13;

const io = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function discCount(R: number) {
  let n = 0;
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (Math.round(Math.hypot(x, y)) <= R) n++;
  return n;
}

function disc(cx: number, cy: number, n: number, pitch: number): [number, number][] {
  const out: [number, number][] = [];
  let r = 0;
  while (out.length < n) {
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++)
        if (Math.round(Math.hypot(x, y)) === r && out.length < n) out.push([cx + x * pitch, cy + y * pitch]);
    r++;
  }
  return out;
}

function land(lat: number, lon: number) {
  const j = Math.min(59, Math.max(0, Math.floor((90 - lat) / 3)));
  const i = ((Math.floor((lon + 180) / 3) % 120) + 120) % 120;
  return LAND[j][i] === "1";
}

function region(lat: number, lon: number): Region | null {
  if (lat < -9 && lat > -45 && lon > 111 && lon < 156) return "au";
  if (lat > 48 && lat < 61 && lon > -12 && lon < 4) return "uk";
  if (lat > 23 && lat < 50 && lon > -126 && lon < -65) return "us";
  return null;
}

// size change of a word, per letter, as a factor of the size it landed at
function scaleAt(g: Group, t: number) {
  const e3 = (u: number) => 1 - Math.pow(1 - u, 3);
  const i3 = (u: number) => u * u * u;
  if (t <= 0) return 1;
  if (g.kind === "big") {
    if (t < 110) return 1 - 0.1 * e3(t / 110); // anticipation: dip
    if (t < 400) return 0.9 + (2.12 - 0.9) * e3((t - 110) / 290); // grow past the mark
    const u = t - 400;
    return 1.9 + 0.22 * Math.exp(-u / 95) * Math.cos(u / 62); // settle
  }
  if (t < 120) return 1 + 0.14 * e3(t / 120); // anticipation: breathe in
  if (t < 360) return 1.14 + (0.5 - 1.14) * i3((t - 120) / 240); // shrink, speeding up
  const u = t - 360;
  return 0.55 - 0.05 * Math.exp(-u / 85) * Math.cos(u / 55); // small rebound
}

function wordCols(w: string) {
  let c = 0;
  for (const ch of w) c += ch === " " ? 3 : Math.max(...(FONT[ch] || GLYPH_FALLBACK).map((r) => r.length)) + 1;
  return c;
}

export class StitchEngine {
  beat = 0;
  hover = false;

  private readonly reduce: boolean;
  private readonly cb: StitchCallbacks;
  private readonly labelFont: string;
  private story: HTMLElement;
  private stage: HTMLElement;
  private cv: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;

  private N = 220;
  private W = 0;
  private H = 0;
  private dpr = 1;
  private cell = 0;
  private cg = 0;
  private stack = false;
  private total = 0;
  private st: Stitch[] | null = null;
  private groups: Group[] = [];
  private btn: Targets["btn"] = null;
  private btnReady = 0;
  private ready = false;
  private settled = 0;
  private mapInfo: MapInfo | null = null;
  private t0 = 0;

  constructor(
    els: { story: HTMLElement; stage: HTMLElement; canvas: HTMLCanvasElement },
    cb: StitchCallbacks,
    labelFont: string,
  ) {
    this.story = els.story;
    this.stage = els.stage;
    this.cv = els.canvas;
    this.ctx = els.canvas.getContext("2d");
    this.cb = cb;
    this.labelFont = labelFont;
    this.reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.layout();
    this.form(0, true);
    this.readScroll();
  }

  readScroll() {
    const total = this.story.offsetHeight - this.stage.offsetHeight;
    if (total !== this.total) {
      this.total = total;
      this.cb.onTotal(total);
    }
    const p = Math.min(1, Math.max(0, -this.story.getBoundingClientRect().top / (total || 1)));
    const beat = p < 0.02 ? 0 : Math.min(BEATS - 1, 1 + Math.floor(((p - 0.02) / 0.98) * (BEATS - 1) * 0.9999));
    if (beat !== this.beat) {
      this.beat = beat;
      this.cb.onBeat(beat);
      this.form(beat, false);
    }
  }

  private layout() {
    const s = this.stage;
    const W = s.clientWidth;
    const H = s.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.cv.width = Math.round(W * dpr);
    this.cv.height = Math.round(H * dpr);
    this.dpr = dpr;
    this.W = W;
    this.H = H;
    // the widest line, at its final sizes, sets the stitch pitch; on narrow screens each word gets its own line
    this.stack = W < 700;
    let cols = 0;
    for (let b = 1; b < BEATS; b++) cols = Math.max(cols, this.lineCols(b));
    this.cell = Math.max(6, Math.min(17, Math.floor((W * (this.stack ? 0.86 : 0.8)) / (cols + (this.stack ? 2 : 6)))));
    this.cg = this.cell * 0.72;
    const oldN = this.N;
    this.N = 1;
    let need = discCount(GR);
    for (const b of [1, 2, 5]) need = Math.max(need, this.targets(b, true).text.length + 9);
    need = Math.max(need, this.targets(3, true).text.length + discCount(GR3));
    need = Math.max(need, this.targets(4, true).text.length + this.mapCells().cells.length);
    this.N = need;
    if (need !== oldN) this.st = null;
  }

  // where each globe sits: spinning in the opening, still and smaller on "from here"
  private view(beat: number) {
    if (beat === 0) return { cx: this.W / 2, cy: this.H / 2, R: GR, spin: true };
    if (beat === 3) return { cx: this.W / 2, cy: this.H * 0.4, R: GR3, spin: false };
    return null;
  }

  // a flat stitched world, centred on Australia (150E), 5 degree cells, 80N to 60S
  private mapCells(): MapInfo {
    const c = this.cell;
    const W = this.W;
    const H = this.H;
    const MW = 72;
    const MH = 28;
    const lonL = -30;
    const pm = Math.min(c * 0.85, (W * 0.84) / MW, (H * 0.58) / MH);
    const tH = this.textH(4);
    const blockH = tH + 2.5 * c + MH * pm;
    const top = (H - blockH) / 2 + c;
    const mx = W / 2 - (MW * pm) / 2;
    const my = top + tH + 2.5 * c;
    const cells: MapInfo["cells"] = [];
    for (let j = 0; j < MH; j++)
      for (let i = 0; i < MW; i++) {
        const lon = lonL + (i + 0.5) * 5;
        const lat = 80 - (j + 0.5) * 5;
        const lw = lon > 180 ? lon - 360 : lon;
        if (land(lat, lw)) cells.push([mx + i * pm, my + j * pm, lat, lw]);
      }
    const at = (lat: number, lon: number) => ({
      x: mx + (((((lon - lonL) % 360) + 360) % 360) / 5) * pm,
      y: my + ((80 - lat) / 5) * pm,
    });
    return { cells, pm, base: top + 6 * c, au: at(-25, 134), uk: at(54, -2), us: at(39, -98) };
  }

  private lineCols(beat: number) {
    const sz = SIZES[beat] || {};
    const ws = WORDS[beat].split(" ");
    if (this.stack) return Math.max(...ws.map((w) => wordCols(w) * (sz[w] || 1)));
    return ws.reduce((t, w, i) => t + (i ? 3 : 0) + wordCols(w) * (sz[w] || 1), 0);
  }

  private textH(beat: number) {
    const sz = SIZES[beat] || {};
    const ws = WORDS[beat].split(" ");
    const c = this.cell;
    if (!this.stack) return 9 * c;
    return ws.reduce((t, w, i) => t + (i ? 2 * c : 0) + 9 * c * (sz[w] || 1), 0);
  }

  // target positions for a beat, in px. bx/by is where a stitch lands before its word changes size
  private targets(beat: number, countOnly = false): Targets {
    const c = this.cell;
    const W = this.W;
    const H = this.H;
    const line = WORDS[beat];
    const P = (x: number, y: number, extra?: Partial<Target>): Target => ({ x, y, bx: x, by: y, g: -1, li: 0, ...extra });
    const ghostOut = (cx: number, cy: number, R: number) => (q: [number, number]) =>
      P(q[0], q[1], { globe: true, ghost: Math.hypot(q[0] - cx, q[1] - cy) > (R + 0.5) * this.cg });
    if (!line) return { text: [], rest: disc(W / 2, H / 2, this.N, this.cg).map(ghostOut(W / 2, H / 2, GR)), btn: null, groups: [] };
    const V = this.view(beat);
    const M = beat === 4 ? this.mapCells() : null;
    const sz = SIZES[beat] || {};
    const pts: Target[] = [];
    const groups: Targets["groups"] = [];
    const words = line.split(" ");
    const kOf = (w: string) => sz[w] || 1;
    // where each word sits: one line on wide screens, stacked and centred on narrow ones
    let base = M
      ? M.base
      : V
        ? V.cy + (V.R + 0.5) * this.cg + (this.stack ? 2 * c + 6 * c * kOf(words[0]) : 8 * c)
        : H / 2 + (beat === 1 && !this.stack ? 3 * c : 0) - (beat === 5 ? 2.2 * c : 0);
    let top = 0;
    if (this.stack && !M && !V) top = H / 2 - this.textH(beat) / 2 - (beat === 5 ? 3 * c : 0);
    let x = W / 2 - ((this.lineCols(beat) - 1) * c) / 2;
    words.forEach((word, wi) => {
      const k = kOf(word);
      if (this.stack) {
        if (!M && !V) {
          base = top + 6 * c * k;
          top += 9 * c * k + 2 * c;
        } else if (wi) base += 3 * c + 6 * c * k;
        x = W / 2 - ((wordCols(word) - 1) * k * c) / 2;
      } else if (wi) x += 3 * c;
      const wStart = x;
      const wEnd = x + wordCols(word) * k * c - k * c;
      let gi = -1;
      if (k !== 1) {
        gi = groups.length;
        groups.push({ k, kind: k > 1 ? "big" : "small", ax: k > 1 ? wEnd : wStart, ay: base });
      }
      let li = 0;
      for (const ch of word) {
        const g = FONT[ch] || GLYPH_FALLBACK;
        const w = Math.max(...g.map((r) => r.length));
        g.forEach((row, j) => {
          for (let i = 0; i < row.length; i++)
            if (row[i] === "#") {
              const fx = x + i * c * k;
              const fy = base + (j - 6) * c * k;
              const G = groups[gi];
              pts.push(P(fx, fy, gi < 0 ? {} : { g: gi, li, bx: G.ax + (fx - G.ax) / k, by: G.ay + (fy - G.ay) / k, k }));
            }
        });
        x += (w + 1) * c * k;
        li++;
      }
    });
    if (countOnly) return { text: pts, rest: [], btn: null, groups };
    if (V) {
      // the rest make the globe; stitches beyond its edge stay hidden
      const g = disc(V.cx, V.cy, Math.max(0, this.N - pts.length), this.cg).map(ghostOut(V.cx, V.cy, V.R));
      return { text: pts, rest: g, btn: null, groups };
    }
    if (M) {
      const m = M.cells.map((q) => P(q[0], q[1], { map: true, dk: M.pm / c, lat: q[2], lon: q[3] }));
      const left = Math.max(0, this.N - pts.length - m.length);
      for (let i = 0; i < left; i++) m.push({ ...m[(i * 7) % M.cells.length], ghost: true });
      this.mapInfo = M;
      return { text: pts, rest: m, btn: null, groups };
    }
    let btn: Targets["btn"] = null;
    const extra: Target[] = [];
    if (beat === 5) {
      const bw = 15;
      const bh = 4;
      const bx = W / 2 - (bw * c) / 2;
      const by = base + 5 * c;
      for (let i = 0; i <= bw; i++) {
        extra.push(P(bx + i * c, by));
        extra.push(P(bx + i * c, by + bh * c));
      }
      for (let j = 1; j < bh; j++) {
        extra.push(P(bx, by + j * c));
        extra.push(P(bx + bw * c, by + j * c));
      }
      btn = { x: bx, y: by, w: bw * c, h: bh * c, n: extra.length };
    }
    const used = pts.length + extra.length;
    const leftN = Math.max(0, this.N - used);
    // the button beat has no full stop: the spare stitches fade out at the centre
    if (beat === 5) {
      const rest5: Target[] = [];
      for (let i = 0; i < leftN; i++) rest5.push(P(W / 2, H / 2, { ghost: true }));
      return { text: pts.concat(extra), rest: rest5, btn, groups };
    }
    // the rest is the dot: a small full stop on the baseline
    const dotPitch = beat === 2 ? c * 0.55 : c;
    const dot = disc(0, 0, Math.min(leftN, 9), dotPitch);
    let rest: Target[] = [];
    if (dot.length) {
      const minX = Math.min(...dot.map((q) => q[0]));
      const maxY = Math.max(...dot.map((q) => q[1]));
      const ox = x + (beat === 2 ? 0.2 : 1) * c - minX;
      const oy = base - maxY;
      rest = dot.map((q) => P(q[0] + ox, q[1] + oy, { late: beat === 2, dk: dotPitch / c }));
      const base9 = rest.slice();
      while (rest.length < leftN) rest.push({ ...base9[rest.length % base9.length], ghost: true });
    }
    return { text: pts.concat(extra), rest, btn, groups };
  }

  private form(beat: number, snap: boolean) {
    if (!this.W) return;
    const now = performance.now();
    const T = this.targets(beat);
    const all = T.text.concat(T.rest);
    this.btn = T.btn;
    if (!this.st) this.st = all.map((p) => ({ x: p.x, y: p.y, ph: Math.random() * 6.28, segs: [], k: 1 }));
    const cur = this.st
      .map((s) => ({ s, p: this.pos(s, now) }))
      .sort((a, b) => a.p.x - b.p.x || a.p.y - b.p.y);
    const tg = all.map((p, i) => ({ i, ...p })).sort((a, b) => a.bx - b.bx || a.by - b.by);
    const instant = snap || this.reduce;
    const gStart = instant ? now - 5000 : now + 1080;
    this.groups = T.groups.map((g) => ({ start: gStart, ...g }));
    let last = now;
    const btnN = T.btn ? T.btn.n : 0;
    cur.forEach((c, k) => {
      const s = c.s;
      const t = tg[k];
      const to = { x: t.bx, y: t.by };
      const from = c.p;
      s.isBtn = t.i >= T.text.length - btnN && t.i < T.text.length;
      s.g = t.g >= 0 ? this.groups[t.g] : null;
      s.li = t.li;
      s.globe = !!t.globe;
      s.map = !!t.map;
      s.dk = t.dk || 1;
      s.lat = t.lat;
      s.lon = t.lon;
      const wasGhost = s.ghost;
      s.ghost = !!t.ghost;
      if (instant) {
        s.segs = [];
        s.x = to.x;
        s.y = to.y;
        s.arrive = now - 1000;
        s.ghostAt = now - 1000;
        return;
      }
      if (s.ghost) {
        s.segs = [];
        s.x = from.x;
        s.y = from.y;
        s.ghostAt = wasGhost ? s.ghostAt || now - 1000 : now;
        s.arrive = now - 1000;
        return;
      }
      if (wasGhost) {
        s.segs = [];
        s.x = to.x;
        s.y = to.y;
        s.arrive = now + 300 + Math.random() * 500;
        s.popIn = true;
        return;
      }
      // the full stop after "small" waits until the word has shrunk
      const d = (k / cur.length) * 420 + (t.late ? 1500 : 0);
      s.segs = [{ a: now + d, b: now + d + 620, from, to }];
      s.arrive = s.segs[0].b;
      last = Math.max(last, s.arrive);
    });
    this.settled = last + 200;
    this.btnReady = instant ? now : now + 1100;
    this.cb.onButton(T.btn ? { x: T.btn.x, y: T.btn.y, w: T.btn.w, h: T.btn.h } : null);
  }

  private pos(s: Stitch, now: number): XY & { moving: boolean } {
    let p = { x: s.x, y: s.y, moving: false };
    const g = s.segs[0];
    if (g && now < g.b) {
      if (now < g.a) p = { x: g.from.x, y: g.from.y, moving: false };
      else {
        // thread: along the row first, then down into place, like a running stitch
        const t = (now - g.a) / (g.b - g.a);
        const e1 = io(Math.min(1, t / 0.6));
        const e2 = io(Math.max(0, (t - 0.45) / 0.55));
        p = { x: g.from.x + (g.to.x - g.from.x) * e1, y: g.from.y + (g.to.y - g.from.y) * e2, moving: true };
      }
    } else {
      if (g) {
        s.x = g.to.x;
        s.y = g.to.y;
      }
      p = { x: s.x, y: s.y, moving: false };
    }
    s.k = 1;
    if (s.g && !p.moving) {
      const t = now - s.g.start - (s.li || 0) * 60;
      // the stretch leads: height changes a beat before width
      const sy = scaleAt(s.g, t + 35);
      const sx = scaleAt(s.g, t - 35);
      p = { x: s.g.ax + (p.x - s.g.ax) * sx, y: s.g.ay + (p.y - s.g.ay) * sy, moving: false };
      s.k = (sx + sy) / 2;
    }
    return p;
  }

  draw(now: number) {
    const g = this.ctx;
    if (!g || !this.st) return;
    // the stage can settle to a new size after mount: re-measure rather than stretch the drawing
    if (this.stage.clientWidth !== this.W || this.stage.clientHeight !== this.H) {
      this.layout();
      this.form(this.beat, true);
      if (!this.st) return;
    }
    const dpr = this.dpr;
    const c = this.cell;
    const st = this.st;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, this.W, this.H);
    const size = c * 0.62;
    const lw = Math.max(2, c * 0.17);
    // the globe: Australia first, turning eastward, oceans left empty
    const V = this.view(this.beat);
    if (!this.t0) this.t0 = now;
    const tsec = (now - this.t0) / 1000;
    const lon0 = V && V.spin ? 134 - (this.reduce ? 0 : tsec * 20) : 128 + (this.reduce ? 0 : Math.sin(tsec * 0.7) * 6);
    const phi0 = ((V && !V.spin ? -14 : -12) * Math.PI) / 180;
    const Rpx = V ? (V.R + 0.5) * this.cg : 1;
    const gx = V ? V.cx : 0;
    const gy = V ? V.cy : 0;
    const M = this.mapInfo;
    g.lineCap = "square";
    for (let k = 0; k < st.length; k++) {
      const s = st[k];
      const p = this.pos(s, now);
      const x = p.x;
      const y = p.y;
      let sz = size;
      let rot = 0;
      let lit = false;
      let pop = 1;
      let dim = false;
      if (s.ghost) {
        const a = 1 - (now - (s.ghostAt || 0)) / 260;
        if (a <= 0 || s.hid) continue;
        sz *= a;
      }
      if (s.popIn) {
        if (now < (s.arrive || 0)) continue;
        s.popIn = false;
      }
      if (!(V && s.globe && !p.moving) && !s.ghost) s.hid = false;
      if (V && s.globe && !p.moving) {
        const u = (x - gx) / Rpx;
        const v = -(y - gy) / Rpx;
        const rho = Math.hypot(u, v);
        if (rho >= 1) {
          s.hid = true;
          continue;
        }
        const cc = Math.asin(rho);
        const sc = Math.sin(cc);
        const cs = Math.cos(cc);
        const lat = rho === 0 ? phi0 : Math.asin(cs * Math.sin(phi0) + (v * sc * Math.cos(phi0)) / rho);
        const lon = lon0 + (Math.atan2(u * sc, rho * cs * Math.cos(phi0) - v * sc * Math.sin(phi0)) * 180) / Math.PI;
        if (!land((lat * 180) / Math.PI, lon)) {
          s.hid = true;
          continue;
        }
        s.hid = false;
        if (!V.spin) {
          const lo = ((lon + 540) % 360) - 180;
          if (region((lat * 180) / Math.PI, lo) === "au") {
            const kk = (now - (this.settled || now) - (lo - 112) * 7) / 260;
            lit = kk > 0;
            pop = kk > 0 && kk < 1 ? 1 + 0.55 * Math.sin(Math.PI * kk) : 1;
          } else dim = true;
        }
        sz *= (this.cg / c) * (0.6 + 0.4 * Math.sqrt(cs));
      }
      if (s.map && !p.moving && this.beat === 4 && M) {
        const r = region(s.lat!, s.lon!);
        const tt = now - (this.settled || now);
        const hit = r === "au" ? { q: M.au, at: 0 } : r === "uk" ? { q: M.uk, at: 1360 } : r === "us" ? { q: M.us, at: 1460 } : null;
        if (hit) {
          const kk = (tt - hit.at - Math.hypot(x - hit.q.x, y - hit.q.y) * 1.6) / 260;
          lit = kk > 0;
          pop = kk > 0 && kk < 1 ? 1 + 0.55 * Math.sin(Math.PI * kk) : 1;
          if (!lit) dim = true;
        } else dim = true;
      }
      sz *= pop;
      if (p.moving) {
        rot = (((now - s.segs[0].a) / 380) * Math.PI) / 2;
        sz *= 0.82;
      }
      const since = now - (s.arrive || 0);
      if (since > 0 && since < 260 && !this.reduce) sz *= 1 + 0.4 * Math.sin((Math.PI * since) / 260);
      sz *= (s.k || 1) * (p.moving ? 1 : s.dk || 1);
      const btnHover = !!s.isBtn && this.hover;
      if (btnHover) sz *= 0.72;
      const h = sz / 2;
      const ca = Math.cos(rot + Math.PI / 4) * h * Math.SQRT2;
      const sa = Math.sin(rot + Math.PI / 4) * h * Math.SQRT2;
      const tw = !this.reduce && Math.sin(now / 900 + s.ph * 7) > 0.985;
      // shadow stitch for thread depth, then the stitch
      g.lineWidth = lw * Math.max(0.55, Math.min(1.6, (s.k || 1) * (p.moving ? 1 : s.globe ? this.cg / c : s.dk || 1)));
      g.strokeStyle = "rgba(120,10,12,.35)";
      g.beginPath();
      g.moveTo(x - ca + 1.5, y - sa + 1.5);
      g.lineTo(x + ca + 1.5, y + sa + 1.5);
      g.moveTo(x - sa + 1.5, y + ca + 1.5);
      g.lineTo(x + sa + 1.5, y - ca + 1.5);
      g.stroke();
      g.globalAlpha = dim && !lit ? 0.42 : 1;
      g.strokeStyle = lit || tw || btnHover ? "#FFFFFF" : "#F6E7CF";
      g.beginPath();
      g.moveTo(x - ca, y - sa);
      g.lineTo(x + ca, y + sa);
      g.moveTo(x - sa, y + ca);
      g.lineTo(x + sa, y - ca);
      g.stroke();
      g.globalAlpha = 1;
    }
    // a running-stitch outline so the globe reads as a sphere, slowly travelling
    if (V && now > this.settled) {
      const a = Math.min(1, (now - this.settled) / 600);
      g.save();
      g.globalAlpha = 0.5 * a;
      g.strokeStyle = "#F6E7CF";
      g.lineWidth = Math.max(1.5, lw * 0.6);
      g.setLineDash([this.cg * 0.45, this.cg * 0.55]);
      g.lineDashOffset = -now / 120;
      g.beginPath();
      g.arc(gx, gy, Rpx + this.cg * 0.7, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    // "go global": two running-stitch routes sew out from Australia, west to the UK and east to the US
    if (this.beat === 4 && M && now > this.settled) {
      const t = this.reduce ? 1e9 : now - this.settled;
      const route = (to: XY, t0: number, dur: number, lift: number) => {
        const k = Math.max(0, Math.min(1, (t - t0) / dur));
        if (k <= 0) return;
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const cxp = (M.au.x + to.x) / 2;
        const cyp = Math.min(M.au.y, to.y) - lift;
        const B = (u: number) => ({
          x: (1 - u) * (1 - u) * M.au.x + 2 * (1 - u) * u * cxp + u * u * to.x,
          y: (1 - u) * (1 - u) * M.au.y + 2 * (1 - u) * u * cyp + u * u * to.y,
        });
        g.save();
        g.strokeStyle = "#F6E7CF";
        g.lineWidth = Math.max(2, lw * 0.75);
        g.setLineDash([M.pm * 0.55, M.pm * 0.4]);
        g.beginPath();
        const n = 64;
        for (let i = 0; i <= n * e; i++) {
          const q = B(i / n);
          if (i) g.lineTo(q.x, q.y);
          else g.moveTo(q.x, q.y);
        }
        g.stroke();
        g.restore();
        if (k < 1) {
          const q = B(e);
          const h = M.pm * 0.35;
          g.strokeStyle = "#FFFFFF";
          g.lineWidth = Math.max(2, lw * 0.8);
          g.beginPath();
          g.moveTo(q.x - h, q.y - h);
          g.lineTo(q.x + h, q.y + h);
          g.moveTo(q.x + h, q.y - h);
          g.lineTo(q.x - h, q.y + h);
          g.stroke();
        }
      };
      route(M.uk, 260, 1100, M.pm * 7);
      route(M.us, 460, 1000, M.pm * 6);
      g.save();
      g.fillStyle = "#FFFFFF";
      g.font = `500 ${this.stack ? 13 : 17}px ${this.labelFont}`;
      g.textAlign = "center";
      g.fillText("australia", M.au.x, M.au.y + M.pm * 5.2);
      if (t > 1500)
        g.fillText("uk", this.stack ? M.uk.x + M.pm : M.uk.x - M.pm * 3.4, this.stack ? M.uk.y - M.pm * 2.4 : M.uk.y + 6);
      if (t > 1600) g.fillText("us", M.us.x, M.us.y + M.pm * 4.6);
      g.restore();
    }
    const ready = !!this.btn && now >= this.btnReady;
    if (ready !== this.ready) {
      this.ready = ready;
      this.cb.onReady(ready);
    }
  }
}
