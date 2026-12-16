/* ---------------------------------------------------------
   Quicktextures — procedural tile generator
   Everything is drawn in one pass into an ImageData buffer.
   Elements that straddle the pattern edge are wrapped copies
   of the same logical plank/tile, so the result tiles exactly.
   --------------------------------------------------------- */

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/* ---------------- material catalogue ---------------- */

export const WOOD_STYLES = {
  oak:    { label: 'Oak',    note: 'Cathedral rings', rings: 4.6, curve: 0.26, wave: 1.00, fine: 0.60, pores: 0.90, contrast: 0.80, ringWeight: 1.0,  inside: 0.24 },
  ash:    { label: 'Ash',    note: 'Straight · fine', rings: 7.2, curve: 0.05, wave: 0.50, fine: 0.80, pores: 0.25, contrast: 0.58, ringWeight: 0.85, inside: 0.03 },
  walnut: { label: 'Walnut', note: 'Flowing waves',  rings: 4.0, curve: 0.20, wave: 1.50, fine: 0.50, pores: 0.50, contrast: 0.95, ringWeight: 1.0,  inside: 0.18 },
  pine:   { label: 'Pine',   note: 'Broad bands',    rings: 2.5, curve: 0.22, wave: 0.80, fine: 0.36, pores: 0.20, contrast: 0.66, ringWeight: 1.22, inside: 0.24 },
  cedar:  { label: 'Cedar',  note: 'Weathered fibre', rings: 5.6, curve: 0.10, wave: 0.90, fine: 1.00, pores: 1.20, contrast: 0.78, ringWeight: 0.62, inside: 0.08 },
};

export const STONE_STYLES = {
  flow:    { label: 'Flowing veins', note: 'Marble sweep' },
  network: { label: 'Fine network',  note: 'Lacy marble' },
  breccia: { label: 'Brecciated',    note: 'Angular fragments' },
  banded:  { label: 'Vein-cut',      note: 'Travertine bands' },
  slate:   { label: 'Cleft',         note: 'Slate layers' },
};

export const WOOD_PRESETS = [
  { id: 'honey-oak',       name: 'Honey oak',       style: 'oak',    base: '#b98a56', variation: 9,  intensity: 64, knots: 24, swatch: '#b98a56' },
  { id: 'smoked-walnut',   name: 'Smoked walnut',   style: 'walnut', base: '#5f4231', variation: 13, intensity: 70, knots: 12, swatch: '#5f4231' },
  { id: 'pale-ash',        name: 'Pale ash',        style: 'ash',    base: '#d6bf96', variation: 7,  intensity: 54, knots: 8,  swatch: '#d6bf96' },
  { id: 'knotty-pine',     name: 'Knotty pine',     style: 'pine',   base: '#d9aa66', variation: 10, intensity: 62, knots: 64, swatch: '#d9aa66' },
  { id: 'weathered-cedar', name: 'Weathered cedar', style: 'cedar',  base: '#8c7a68', variation: 17, intensity: 68, knots: 22, swatch: '#8c7a68' },
];

export const STONE_PRESETS = [
  { id: 'calacatta',  name: 'Calacatta',     style: 'flow',    base: '#ece7dc', vein: '#b08d4f', variation: 4, intensity: 70, veinWidth: 48, swatch: 'linear-gradient(118deg, #ece7dc 0 40%, #b08d4f 46% 52%, #ece7dc 58% 100%)' },
  { id: 'carrara',    name: 'Carrara',       style: 'network', base: '#e4e4e1', vein: '#7d838b', variation: 5, intensity: 62, veinWidth: 40, swatch: 'linear-gradient(140deg, #e4e4e1 0 42%, #8790a0 49%, #e4e4e1 54% 70%, #9aa0ae 76%, #e4e4e1 82%)' },
  { id: 'nero',       name: 'Nero Marquina', style: 'flow',    base: '#1d1e22', vein: '#e2ded4', variation: 10, intensity: 82, veinWidth: 38, swatch: 'linear-gradient(125deg, #1d1e22 0 42%, #e2ded4 48% 53%, #1d1e22 59% 100%)' },
  { id: 'verde',      name: 'Verde Alpi',    style: 'network', base: '#24463a', vein: '#c2d8c4', variation: 8,  intensity: 68, veinWidth: 46, swatch: 'linear-gradient(135deg, #24463a 0 40%, #b9d4bd 47%, #24463a 53% 72%, #8fb89b 79%, #24463a 85%)' },
  { id: 'rosso',      name: 'Rosso Levanto', style: 'breccia', base: '#6b2a25', vein: '#e0cbb5', variation: 9,  intensity: 72, veinWidth: 44, swatch: 'linear-gradient(135deg, #6b2a25 0 44%, #e0cbb5 49% 52%, #7b352e 57% 74%, #e0cbb5 79% 82%, #6b2a25 87%)' },
  { id: 'travertine', name: 'Travertine',    style: 'banded',  base: '#d7c4a2', vein: '#a78a63', variation: 6,  intensity: 64, veinWidth: 50, swatch: 'repeating-linear-gradient(180deg, #d7c4a2 0 6px, #c2aa84 8px 10px, #d7c4a2 12px 18px)' },
  { id: 'bluestone',  name: 'Bluestone',     style: 'slate',   base: '#4f5a60', vein: '#9aa6aa', variation: 8,  intensity: 58, veinWidth: 50, swatch: 'repeating-linear-gradient(176deg, #4f5a60 0 7px, #647076 9px 11px, #4f5a60 13px 19px)' },
];

/* ---------------- seeded randomness ---------------- */

export function hash3(a, b, c = 0) {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b) ^ Math.imul(c | 0, 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12; h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One 256 × 256 random lattice drives every noise lookup, which keeps
// per-pixel shading cheap (a few table reads instead of hashing corners).
const RT = new Float32Array(65536);
{
  const r = mulberry32(0x1a2b3c4d);
  for (let i = 0; i < RT.length; i++) RT[i] = r();
}

function vn(x, y, ox, oy) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const x0 = (xi + ox) & 255, x1 = (x0 + 1) & 255;
  const yb = (yi + oy) & 255, y0 = yb << 8, y1 = ((yb + 1) & 255) << 8;
  const a = RT[x0 | y0], b = RT[x1 | y0], c = RT[x0 | y1], d = RT[x1 | y1];
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y, ox, oy, oct) {
  let sum = 0, amp = 0.5, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * vn(x, y, ox + i * 41, oy + i * 67);
    norm += amp;
    x = x * 2.03 + 1.7;
    y = y * 2.03 + 9.2;
    amp *= 0.5;
  }
  return sum / norm;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/* ---------------- colour helpers ---------------- */

export function hexToRgb(hex) {
  let h = String(hex || '').trim().replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  if (!Number.isFinite(n)) return [128, 128, 128];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = h / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0, g = 0, b = 0;
  if (hp < 1) { r = c; g = x; }
  else if (hp < 2) { r = x; g = c; }
  else if (hp < 3) { g = c; b = x; }
  else if (hp < 4) { g = x; b = c; }
  else if (hp < 5) { r = x; b = c; }
  else { r = c; b = x; }
  const m = l - c / 2;
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

// Shift a colour slightly in HSL space. `variation` is a percentage (0–30):
// 9 gives roughly ±5° hue, ±0.045 saturation and ±0.06 lightness.
export function jitterRgb(hex, variation, rnd) {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const v = clamp(variation, 0, 40) / 100;
  const nh = h + (rnd() - 0.5) * 90 * v;
  const ns = clamp(s + (rnd() - 0.5) * 0.95 * v, 0, 1);
  const nl = clamp(l + (rnd() - 0.5) * 1.25 * v, 0, 1);
  return hslToRgb(nh, ns, nl);
}

/* ---------------- wood grain ---------------- */

function makeWoodShader(cfg, row, col, seed, tw, th) {
  const st = WOOD_STYLES[cfg.style] || WOOD_STYLES.oak;
  const rnd = mulberry32(hash3(seed, row * 7919 + 13, col * 131 + 7));
  const base = jitterRgb(cfg.base, cfg.variation, rnd);
  const horiz = cfg.grainDir !== 'vertical';
  const aspect = horiz ? tw / th : th / tw;
  const ringCount = st.rings * (0.86 + rnd() * 0.28);
  const curveCoef = aspect * st.curve;
  const a0 = 0.12 + rnd() * 0.76;
  // Most planks are flat-sawn from a pith outside the board (near-parallel
  // rings); a few keep the pith inside, which gives cathedral loops.
  const inside = rnd() < (st.inside ?? 0.25);
  const side = rnd() < 0.5 ? -1 : 1;
  const bc = inside ? 0.18 + rnd() * 0.64 : 0.5 + side * (1.35 + rnd() * 0.7);
  const phase0 = rnd() * 10;
  const ringBias = (rnd() - 0.5) * 1.2;
  const wave = st.wave * (0.85 + rnd() * 0.3);
  const ox = [], oy = [];
  for (let i = 0; i < 10; i++) { ox.push((rnd() * 256) | 0); oy.push((rnd() * 256) | 0); }

  const knots = [];
  const kp = clamp(cfg.knots / 100, 0, 1);
  if (kp > 0) {
    let n = rnd() < kp ? 1 : 0;
    if (rnd() < kp * 0.4) n++;
    for (let i = 0; i < n; i++) {
      knots.push({
        a: 0.14 + rnd() * 0.72,
        b: 0.26 + rnd() * 0.48,
        r: 0.07 + rnd() * 0.065,
        dir: rnd() < 0.5 ? -1 : 1,
        el: 1.4 + rnd() * 0.8,
      });
    }
  }

  const intensity = clamp(cfg.intensity / 100, 0, 1);
  const bR = base[0], bG = base[1], bB = base[2];

  return function (u, v, out) {
    const a = horiz ? u : v;
    const b = horiz ? v : u;

    // Low-frequency waves, stretched along the plank so grain flows lengthwise.
    const w1 = fbm(a * 1.25 + 0.7, b * 0.85 + 0.3, ox[0], oy[0], 3) - 0.5;
    const w2 = fbm(a * 3.4 + 1.1, b * 2.0 + 2.0, ox[1], oy[1], 2) - 0.5;

    const da = (a - a0) * curveCoef;
    const db = b - bc;
    let phase = Math.sqrt(da * da + db * db) * ringCount + phase0 + ringBias * b + w1 * wave * 2.4 + w2 * wave * 0.55;

    let knotMask = 0, knotRing = 0;
    for (let i = 0; i < knots.length; i++) {
      const kn = knots[i];
      const ka = ((a - kn.a) * aspect) / kn.el;
      const kb = b - kn.b;
      const d2 = ka * ka + kb * kb;
      const rr = kn.r;
      if (d2 < rr * rr * 24) {
        const q = Math.exp(-d2 / (2 * rr * rr * 1.8));
        phase += kn.dir * 3.8 * q;
        if (d2 < rr * rr) {
          const kd = Math.sqrt(d2) / rr;
          const edge = 1 - smoothstep(0.18, 1.0, kd);
          const ring = edge * (0.82 + 0.18 * Math.cos(kd * 9 + kn.dir * 2));
          if (ring > knotRing) knotRing = ring;
          if (edge > knotMask) knotMask = edge;
        }
      }
    }

    const rp = phase - Math.floor(phase);
    const ring = 0.38 * rp * rp + 0.62 * rp * rp * rp * rp * rp;

    const fib1 = vn(a * 1.8 + w1 * 1.4 + 1.3, b * 11 + w2 * 2.2, ox[2], oy[2]) - 0.5;
    const fib2 = vn(a * 4.2 + 0.4, b * 22 + w1 * 3.0, ox[3], oy[3]) - 0.5;
    const poreRaw = vn(a * 1.6 + 0.9, b * 18 + w1 * 1.6, ox[4], oy[4]);
    const pore = poreRaw > 0.82 ? (poreRaw - 0.82) * 5.5 : 0;

    let dark = intensity * st.contrast * (
      ring * st.ringWeight * 0.95 +
      (0.5 - fib1) * 2 * st.fine * 0.20 +
      (0.5 - fib2) * 2 * st.fine * 0.10 +
      pore * st.pores * 0.45
    );
    dark = clamp(dark, -0.4, 1.0);

    let r = bR * (1 - dark * 0.86);
    let g = bG * (1 - dark * 0.95);
    let bl = bB * (1 - dark * 1.06);

    if (knotMask > 0 || knotRing > 0) {
      const kd = Math.min(1, knotMask * 0.72 + knotRing * 0.34) * (0.6 + 0.4 * intensity);
      r *= 1 - kd * 0.64;
      g *= 1 - kd * 0.72;
      bl *= 1 - kd * 0.80;
    }

    out[0] = r < 0 ? 0 : r > 255 ? 255 : r;
    out[1] = g < 0 ? 0 : g > 255 ? 255 : g;
    out[2] = bl < 0 ? 0 : bl > 255 ? 255 : bl;
  };
}

/* ---------------- stone & tile ---------------- */

function makeStoneShader(cfg, row, col, seed, tw, th, size) {
  const style = STONE_STYLES[cfg.style] ? cfg.style : 'flow';
  const rnd = mulberry32(hash3(seed, row * 7919 + 29, col * 131 + 17));
  const base = jitterRgb(cfg.base, cfg.variation, rnd);
  const vein = hexToRgb(cfg.veinColor);
  const k = clamp(cfg.intensity / 100, 0, 1);
  const widthK = clamp(cfg.veinWidth / 100, 0, 1);
  const ew = 1.5 + (size / 1024) * 2.0;
  const spec = cfg.specEdge ? clamp(cfg.specStrength / 100, 0, 1) : 0;
  const bR = base[0], bG = base[1], bB = base[2];
  const vR = vein[0], vG = vein[1], vB = vein[2];
  const ox = [], oy = [];
  for (let i = 0; i < 12; i++) { ox.push((rnd() * 256) | 0); oy.push((rnd() * 256) | 0); }

  function finish(r, g, b, u, v, out) {
    if (spec > 0) {
      // Glossy bevel: light catches the top and left rims, the bottom and
      // right rims fall into shadow, and a soft sheen spills inward.
      const eL = u * tw, eR = tw - eL, eT = v * th, eB = th - eT;
      const hT = Math.exp(-eT / ew), hL = Math.exp(-eL / ew);
      const hB = Math.exp(-eB / ew), hR = Math.exp(-eR / ew);
      let hi = hT + hL * 0.72 + hT * hL * 0.55 + hB * 0.1 + hR * 0.06;
      if (hi > 1) hi = 1;
      const lo = hB * 0.62 + hR * 0.48 + hB * hR * 0.4;
      const ew2 = ew * 3.2;
      const glaze = (Math.exp(-eT / ew2) - Math.exp(-eB / ew2)) * 0.55 + (Math.exp(-eL / ew2) - Math.exp(-eR / ew2)) * 0.3;
      const h = hi * spec, s = lo * spec, gz = glaze * spec;
      r = r + (255 - r) * h * 0.96 + gz * 17 - r * s * 0.36;
      g = g + (254 - g) * h * 0.96 + gz * 16 - g * s * 0.36;
      b = b + (248 - b) * h * 0.96 + gz * 13 - b * s * 0.36;
    }
    out[0] = r < 0 ? 0 : r > 255 ? 255 : r;
    out[1] = g < 0 ? 0 : g > 255 ? 255 : g;
    out[2] = b < 0 ? 0 : b > 255 ? 255 : b;
  }

  const cloudRamp = 0.075;

  if (style === 'flow') {
    // A main family of directional veins plus a sparser crossing family.
    // Each vein pinches along its length, so the lines read as marble
    // rather than as evenly spaced contours.
    const ang = ((rnd() < 0.5 ? 1 : -1) * (16 + rnd() * 24)) * Math.PI / 180;
    const dU = Math.cos(ang), dV = Math.sin(ang);
    const freq = 1.3 + rnd() * 0.55;
    const warp = 2.3 + rnd() * 0.7;
    const thick0 = 0.028 + widthK * 0.05;

    const ang2 = ang + (rnd() < 0.5 ? 1 : -1) * (0.75 + rnd() * 0.35);
    const eU = Math.cos(ang2), eV = Math.sin(ang2);
    const freq2 = 1.45 + rnd() * 0.6;

    return function (u, v, out) {
      const w1 = fbm(u * 1.25 + 0.4, v * 1.25 + 0.8, ox[0], oy[0], 3) - 0.5;
      const w2 = fbm(u * 2.8 + 1.2, v * 2.8 + 0.2, ox[1], oy[1], 2) - 0.5;
      const w3 = fbm(u * 6.0 + 0.1, v * 6.0 + 1.7, ox[2], oy[2], 2) - 0.5;

      const s = u * dU + v * dV;
      const t = -u * dV + v * dU;
      const T = t * freq + s * freq * 0.22 + w1 * warp + w2 * 0.6 + w3 * 0.15 + 0.5;
      const ci = Math.round(T);
      const d = Math.abs(T - ci);
      const hi = RT[((ci * 73 + 19) & 255) | ((ox[3] & 255) << 8)];
      const amp = 0.32 + 0.68 * Math.pow(hi, 1.2);
      const m = smoothstep(0.3, 0.68, fbm(s * 2.4 + ci * 1.7 + 0.3, T * 0.9 + 0.5, ox[4], oy[4], 2));
      const th = thick0 * (0.24 + 1.55 * m) * (0.55 + 0.6 * amp);
      const main = (1 - smoothstep(0, th, d)) * amp;
      const halo = Math.exp(-(d * d) / (th * th * 14)) * amp;
      const haloWide = Math.exp(-(d * d) / (th * th * 60)) * amp;

      // crossing veins
      const s2 = u * eU + v * eV;
      const t2 = -u * eV + v * eU;
      const T2 = t2 * freq2 + w2 * 1.6 + w3 * 0.7 + 0.37;
      const c2 = Math.round(T2);
      const d2 = Math.abs(T2 - c2);
      const h2 = RT[((c2 * 57 + 7) & 255) | ((ox[5] & 255) << 8)];
      const amp2 = smoothstep(0.34, 0.78, h2);
      const m2 = smoothstep(0.34, 0.7, fbm(s2 * 2.6 + c2 * 1.3 + 0.7, T2 * 1.1 + 0.2, ox[6], oy[6], 2));
      const th2 = thick0 * 0.6 * (0.2 + 1.3 * m2) * (0.55 + 0.5 * amp2);
      const sec = (1 - smoothstep(0, th2, d2)) * amp2 * 0.7 + Math.exp(-(d2 * d2) / (th2 * th2 * 10)) * amp2 * 0.1;

      // hair-fine threads along the main direction
      const T3 = t * freq * 3.1 + w2 * 3.2 + w3 * 1.4 + 0.13;
      const fine = (1 - smoothstep(0, thick0 * 0.22, Math.abs(T3 - Math.round(T3)))) * 0.28;

      let mask = k * (main + sec + fine + halo * 0.2 + haloWide * 0.08);
      if (mask > 0.96) mask = 0.96;

      const cloud = (fbm(u * 2.0 + 2.0, v * 2.0 + 1.0, ox[7], oy[7], 3) - 0.5) * 2;
      const grain = (fbm(u * 5.0 + 0.6, v * 5.0 + 0.4, ox[8], oy[8], 2) - 0.5) * 2;
      const shade = 1 + cloud * cloudRamp + grain * 0.025;
      let r = bR * shade, g = bG * shade, b = bB * shade;
      r += (vR - r) * mask; g += (vG - g) * mask; b += (vB - b) * mask;
      finish(r, g, b, u, v, out);
    };
  }

  if (style === 'network') {
    // Two interwoven vein families with a fine web on top, for quieter stone.
    const ang = ((rnd() < 0.5 ? 1 : -1) * (14 + rnd() * 30)) * Math.PI / 180;
    const dU = Math.cos(ang), dV = Math.sin(ang);
    const eU = Math.cos(ang + 1.15 + rnd() * 0.35), eV = Math.sin(ang + 1.15 + rnd() * 0.35);
    const freqA = 1.75 + rnd() * 0.5;
    const freqB = 1.35 + rnd() * 0.45;
    const thick0 = 0.016 + widthK * 0.03;
    const warp = 2.4 + rnd() * 0.8;

    return function (u, v, out) {
      const w1 = fbm(u * 1.3 + 0.2, v * 1.3 + 0.6, ox[0], oy[0], 3) - 0.5;
      const w2 = fbm(u * 2.6 + 1.4, v * 2.6 + 0.9, ox[1], oy[1], 2) - 0.5;
      const w3 = fbm(u * 5.8 + 0.3, v * 5.8 + 1.1, ox[2], oy[2], 2) - 0.5;

      const s = u * dU + v * dV, t = -u * dV + v * dU;
      const T = t * freqA + w1 * warp + w2 * 0.7 + w3 * 0.2 + 0.21;
      const ci = Math.round(T);
      const d = Math.abs(T - ci);
      const h = RT[((ci * 73 + 19) & 255) | ((ox[3] & 255) << 8)];
      const amp = 0.4 + 0.6 * h;
      const m = smoothstep(0.28, 0.68, fbm(s * 2.2 + ci * 1.9 + 0.3, T * 0.9 + 0.5, ox[4], oy[4], 2));
      const th = thick0 * (0.35 + 1.25 * m) * (0.6 + 0.5 * amp);
      const lineA = (1 - smoothstep(0, th, d)) * amp;
      const haloA = Math.exp(-(d * d) / (th * th * 18)) * amp;

      const s2 = u * eU + v * eV, t2 = -u * eV + v * eU;
      const T2 = t2 * freqB + w2 * 1.5 + w3 * 0.8 + 0.63;
      const c2 = Math.round(T2);
      const d2 = Math.abs(T2 - c2);
      const h2 = RT[((c2 * 57 + 7) & 255) | ((ox[5] & 255) << 8)];
      const amp2 = 0.3 + 0.7 * h2;
      const m2 = smoothstep(0.3, 0.7, fbm(s2 * 2.4 + c2 * 1.3 + 0.7, T2 * 1.0 + 0.2, ox[6], oy[6], 2));
      const th2 = thick0 * 0.7 * (0.3 + 1.25 * m2) * (0.55 + 0.5 * amp2);
      const lineB = (1 - smoothstep(0, th2, d2)) * amp2 * 0.78;
      const haloB = Math.exp(-(d2 * d2) / (th2 * th2 * 16)) * amp2 * 0.6;

      const T3 = t * freqA * 2.7 + t2 * 1.3 + w2 * 3.6 + w3 * 2.0 + 0.13;
      const fine = (1 - smoothstep(0, thick0 * 0.34, Math.abs(T3 - Math.round(T3)))) * 0.36;

      let mask = k * (lineA + lineB + fine + (haloA + haloB) * 0.24);
      if (mask > 0.96) mask = 0.96;

      const cloud = (fbm(u * 2.2 + 0.1, v * 2.2 + 1.6, ox[7], oy[7], 3) - 0.5) * 2;
      const cloud2 = (fbm(u * 4.6 + 0.7, v * 4.6 + 0.3, ox[8], oy[8], 2) - 0.5) * 2;
      const shade = 1 + cloud * 0.085 + cloud2 * 0.03;
      let r = bR * shade, g = bG * shade, b = bB * shade;
      r += (vR - r) * mask; g += (vG - g) * mask; b += (vB - b) * mask;
      finish(r, g, b, u, v, out);
    };
  }

  if (style === 'breccia') {
    const n = 2.4 + rnd() * 1.3;
    const crack = 0.03 + widthK * 0.055;
    const warp = 0.26;

    return function (u, v, out) {
      const wx = (vn(u * 3.2 + 0.3, v * 3.2 + 0.7, ox[0], oy[0]) - 0.5) * warp;
      const wy = (vn(u * 3.2 + 2.0, v * 3.2 + 1.0, ox[1], oy[1]) - 0.5) * warp;
      const px = u * n + wx, py = v * n + wy;
      const ix = Math.floor(px), iy = Math.floor(py);

      let d1 = 9, d2 = 9, id = 0.5;
      for (let cj = -1; cj <= 1; cj++) {
        const cy = iy + cj;
        const yb2 = (cy + oy[2]) & 255, yj = (cy + oy[3]) & 255, yi = (cy + oy[4]) & 255;
        for (let ci = -1; ci <= 1; ci++) {
          const cx = ix + ci;
          const xb = (cx + ox[2]) & 255, xj = (cx + ox[3]) & 255, xi = (cx + ox[4]) & 255;
          const fx = cx + 0.14 + RT[xb | (yb2 << 8)] * 0.72;
          const fy = cy + 0.14 + RT[xj | (yj << 8)] * 0.72;
          const tx = px - fx, ty = py - fy;
          const dd = Math.sqrt(tx * tx + ty * ty);
          if (dd < d1) {
            d2 = d1; d1 = dd;
            id = RT[xi | (yi << 8)];
          } else if (dd < d2) {
            d2 = dd;
          }
        }
      }

      const border = d2 - d1;
      const veinMask = 1 - smoothstep(0, crack, border);
      const halo = Math.exp(-border * 26);
      const f = fbm(u * 5.0 + 0.3, v * 5.0 + 0.9, ox[5], oy[5], 2) - 0.5;
      const hair = (1 - smoothstep(0, 0.016, Math.abs(f))) * 0.3;

      let mask = k * (veinMask + hair) + halo * k * 0.1;
      if (mask > 0.96) mask = 0.96;

      const cloud = (fbm(u * 3.0 + 0.8, v * 3.0 + 0.2, ox[6], oy[6], 2) - 0.5) * 2;
      const shade = 1 + (id - 0.5) * 0.2 + cloud * 0.06;
      let r = bR * shade, g = bG * shade, b = bB * shade;
      r += (vR - r) * mask; g += (vG - g) * mask; b += (vB - b) * mask;
      finish(r, g, b, u, v, out);
    };
  }

  if (style === 'banded') {
    const freq = 3.2 + rnd() * 1.6;

    return function (u, v, out) {
      const w1 = fbm(u * 0.8 + 0.2, v * 2.2 + 0.6, ox[0], oy[0], 3) - 0.5;
      const w2 = fbm(u * 2.4 + 1.1, v * 4.5 + 0.3, ox[1], oy[1], 2) - 0.5;
      const phase = v * freq + w1 * 2.8 + w2 * 0.9 + 0.2;
      const band = 0.5 + 0.5 * Math.sin(phase * TAU);

      const sr = vn(u * 1.6 + 0.3, v * 30 + w1 * 5.0, ox[2], oy[2]);
      const ridged = 1 - Math.abs(2 * sr - 1);
      const st1 = ridged * ridged * ridged * ridged;
      const mott = fbm(u * 3.5 + 0.6, v * 6.0 + 1.2, ox[3], oy[3], 2) - 0.5;
      const pitR = vn(u * 64 + 0.5, v * 64 + 0.5, ox[4], oy[4]);
      const pit = pitR > 0.87 ? (pitR - 0.87) * 5 : 0;

      let mask = k * (Math.pow(band, 1.6) * 0.34 + st1 * 0.62 + (mott > 0 ? mott * 0.9 : mott * 0.3)) + pit * k * 0.35;
      if (mask > 0.96) mask = 0.96;

      const cloud = (fbm(u * 2.0 + 0.8, v * 3.0 + 0.2, ox[5], oy[5], 3) - 0.5) * 2;
      const shade = 1 + cloud * 0.06;
      let r = bR * shade, g = bG * shade, b = bB * shade;
      r += (vR - r) * mask; g += (vG - g) * mask; b += (vB - b) * mask;
      finish(r, g, b, u, v, out);
    };
  }

  // slate
  return function (u, v, out) {
    const wx = (vn(u * 1.1 + 0.2, v * 1.1 + 0.7, ox[4], oy[4]) - 0.5) * 0.55;
    const l1 = vn(u * 1.1 + 0.3, v * 6.8 + wx, ox[0], oy[0]);
    const l2 = vn(u * 2.3 + 0.7, v * 17.0 + wx * 1.7, ox[1], oy[1]);
    const l3 = vn(u * 4.6 + 0.1, v * 40.0 + wx * 2.4, ox[2], oy[2]);
    const e1 = Math.abs(2 * l1 - 1);
    const r1 = Math.pow(1 - e1, 3.2);
    const r2 = Math.pow(1 - Math.abs(2 * l2 - 1), 2.2);
    const r3 = Math.pow(1 - Math.abs(2 * l3 - 1), 2.0);
    const cleft = smoothstep(0.5, 0.96, e1);
    const mott = fbm(u * 2.4 + 0.4, v * 2.4 + 1.1, ox[3], oy[3], 3) - 0.5;
    const chipR = vn(u * 34 + 0.2, v * 34 + 0.6, ox[5], oy[5]);
    const chip = chipR > 0.86 ? (chipR - 0.86) * 6 : 0;

    let mask = k * (r1 * 0.66 + r2 * 0.36 + r3 * 0.18 + mott * 0.35) + chip * k * 0.3;
    if (mask > 0.96) mask = 0.96;

    const cloud = (fbm(u * 2.2 + 1.0, v * 2.2 + 0.4, ox[6], oy[6], 3) - 0.5) * 2;
    const shade = (1 + cloud * 0.07) * (1 - cleft * 0.2 * k);
    let r = bR * shade, g = bG * shade, b = bB * shade;
    r += (vR - r) * mask; g += (vG - g) * mask; b += (vB - b) * mask;
    finish(r, g, b, u, v, out);
  };
}

/* ---------------- pattern geometry ---------------- */

function buildRandomRows(rows, cols, W, seed) {
  const out = [];
  for (let r = 0; r < rows; r++) {
    const rng = mulberry32(hash3(seed, r * 977 + 3, 0x5eed));
    const lens = new Float64Array(cols);
    let sum = 0;
    for (let i = 0; i < cols; i++) {
      const l = 0.55 + rng() * 0.8 + (rng() < 0.3 ? rng() * 0.6 : 0);
      lens[i] = l; sum += l;
    }
    const offset = rng() * (W / cols) * 0.95;
    const segs = [];
    let x = -offset;
    for (let i = 0; i < cols; i++) {
      const len = (W * lens[i]) / sum;
      for (let s = -W; s <= W; s += W) {
        const vx = x + s, vx1 = vx + len;
        if (vx1 > 0 && vx < W) segs.push({ x0: vx, len, k: i });
      }
      x += len;
    }
    segs.sort((a, b) => a.x0 - b.x0);
    out.push(segs);
  }
  return out;
}

export function patternDimensions(cfg, size) {
  const pw = cfg.tileW * cfg.cols, ph = cfg.tileH * cfg.rows;
  if (pw >= ph) return { W: size, H: Math.max(8, Math.round((size * ph) / pw)), pw, ph };
  return { W: Math.max(8, Math.round((size * pw) / ph)), H: size, pw, ph };
}

/* ---------------- main render ---------------- */

export function renderTexture(cfg, family, seed, size) {
  const t0 = performance.now();
  const { W, H, pw, ph } = patternDimensions(cfg, size);
  const sx = W / pw, sy = H / ph;
  const tw = cfg.tileW * sx, th = cfg.tileH * sy;
  const cols = cfg.cols, rows = cfg.rows;
  const jointPx = Math.max(0, cfg.joint) * (size / 1024);
  const g = Math.min(jointPx / 2, tw * 0.42, th * 0.42);

  const randomRows = cfg.layout === 'random' ? buildRandomRows(rows, cols, W, seed) : null;

  const out = new ImageData(W, H);
  const data = out.data;
  const gr = hexToRgb(cfg.jointColor);
  const g0 = gr[0] | 0, g1 = gr[1] | 0, g2 = gr[2] | 0;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = g0; data[i + 1] = g1; data[i + 2] = g2; data[i + 3] = 255;
  }

  const cache = new Map();
  const getShader = (r, k) => {
    const key = r * 4096 + k;
    let s = cache.get(key);
    if (!s) {
      s = family === 'wood'
        ? makeWoodShader(cfg, r, k, seed, tw, th)
        : makeStoneShader(cfg, r, k, seed, tw, th, size);
      cache.set(key, s);
    }
    return s;
  };

  const col = [0, 0, 0];
  // Wood is supersampled on a 4-sample rotated grid so thin latewood lines,
  // knots and fibres come out smooth instead of stair-stepped, and samples
  // that land in the divider blend the grout colour in. Stone keeps a single
  // centre sample: its veins are already soft and it is four times dearer.
  const AA_GRID = [[0.375, 0.125], [0.875, 0.375], [0.625, 0.875], [0.125, 0.625]];
  const aaPts = family === 'wood' ? AA_GRID : [[0.5, 0.5]];
  const aaCount = aaPts.length;
  const aaInv = 1 / aaCount;

  const regularSegs = [];
  const oddSegs = [];
  for (let k = 0; k < cols; k++) regularSegs.push({ x0: k * tw, len: tw, k });
  for (let k = -1; k < cols; k++) oddSegs.push({ x0: k * tw + tw * 0.5, len: tw, k: (k + cols) % cols });

  for (let r = 0; r < rows; r++) {
    const y0 = r * th;
    const ys = Math.max(0, Math.ceil(y0 - 0.5));
    const ye = Math.min(H, Math.ceil(y0 + th - 0.5));
    if (ye <= ys) continue;

    const segs = randomRows
      ? randomRows[r]
      : (cfg.layout === 'staggered' && r % 2 === 1 ? oddSegs : regularSegs);

    for (let s = 0; s < segs.length; s++) {
      const seg = segs[s];
      const xs = Math.max(0, Math.ceil(seg.x0 - 0.5));
      const xe = Math.min(W, Math.ceil(seg.x0 + seg.len - 0.5));
      if (xe <= xs) continue;
      const shader = getShader(r, seg.k);
      const xStart = seg.x0;

      for (let y = ys; y < ye; y++) {
        let idx = (y * W + xs) * 4;
        for (let x = xs; x < xe; x++, idx += 4) {
          let sr = 0, sg = 0, sb = 0;
          for (let a = 0; a < aaCount; a++) {
            const px = x + aaPts[a][0], py = y + aaPts[a][1];
            const u = (px - xStart) / seg.len;
            const v = (py - y0) / th;
            let inGap = false;
            if (g > 0) {
              const ex = u * seg.len, ey = v * th;
              inGap = ex < g || seg.len - ex < g || ey < g || th - ey < g;
            }
            if (inGap) {
              sr += g0; sg += g1; sb += g2;
            } else {
              shader(u, v, col);
              sr += col[0]; sg += col[1]; sb += col[2];
            }
          }
          data[idx] = sr * aaInv;
          data[idx + 1] = sg * aaInv;
          data[idx + 2] = sb * aaInv;
        }
      }
    }
  }

  return {
    image: out,
    width: W,
    height: H,
    tileWpx: tw,
    tileHpx: th,
    jointPx,
    elements: cache.size,
    modules: { cols, rows },
    ms: performance.now() - t0,
  };
}
