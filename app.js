import {
  WOOD_STYLES,
  STONE_STYLES,
  WOOD_PRESETS,
  STONE_PRESETS,
  renderTexture,
  patternDimensions,
} from './engine.js?v=20261217a';

/* ---------------- defaults & samples ---------------- */

const DEFAULTS = {
  wood: {
    layout: 'random', tileW: 180, tileH: 20, cols: 2, rows: 8,
    joint: 2, jointColor: '#2b2118',
    style: 'oak', preset: 'honey-oak', base: '#b98a56',
    variation: 9, intensity: 64, knots: 24, grainDir: 'horizontal',
  },
  stone: {
    layout: 'stack', tileW: 60, tileH: 60, cols: 4, rows: 4,
    joint: 4, jointColor: '#b7b0a1',
    style: 'flow', preset: 'calacatta', base: '#ece7dc', veinColor: '#b08d4f',
    variation: 4, intensity: 70, veinWidth: 48, specEdge: false, specStrength: 55,
  },
};

const SAMPLES = {
  oak:     { family: 'wood',  preset: 'honey-oak', layout: 'random',    tileW: 180, tileH: 22, cols: 2, rows: 7, joint: 2, jointColor: '#241b13', imperial: { tileW: 72, tileH: 9 } },
  carrara: { family: 'stone', preset: 'carrara',   layout: 'stack',     tileW: 60,  tileH: 60, cols: 3, rows: 3, joint: 5, jointColor: '#bcb6a8', imperial: { tileW: 24, tileH: 24 } },
  nero:    { family: 'stone', preset: 'nero',      layout: 'staggered', tileW: 60,  tileH: 30, cols: 4, rows: 6, joint: 4, jointColor: '#2b2b2d', specEdge: true, specStrength: 72, imperial: { tileW: 24, tileH: 12 } },
};

const LAYOUT_NAMES = { stack: 'Stack', staggered: 'Staggered', random: 'Random stack' };
const LAYOUT_HINTS = {
  stack: 'Rows and columns line up on a regular grid.',
  staggered: 'Every other row shifts by half a module, like brickwork.',
  random: 'Each row is cut into random lengths that add up to the full width.',
};
const FORMAT_LABEL = { png: 'PNG', jpeg: 'JPG', webp: 'WebP' };
const FORMAT_MIME = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' };
const FORMAT_EXT = { png: 'png', jpeg: 'jpg', webp: 'webp' };

// Module sizes are stored in the unit currently selected. Switching units
// converts both families so the physical size of the pattern is preserved.
// `factor` is what a value in the other unit is multiplied by to become this unit.
const UNITS = {
  metric:   { key: 'metric',   dim: 'cm', unitName: 'centimetres', step: 0.5, min: 0.5, max: 2000, round: 0.5, factor: 2.54 },
  imperial: { key: 'imperial', dim: 'in', unitName: 'inches',      step: 0.1, min: 0.1, max: 800,  round: 0.1, factor: 1 / 2.54 },
};
const unitInfo = () => UNITS[state.unit];

function roundTo(v, step) {
  return Math.round(Math.round(v / step) * step * 100) / 100;
}

function convertDim(v, to) {
  const u = UNITS[to];
  return roundTo(v * u.factor, u.round);
}

function dimTag(v) {
  return String(Math.round(v * 100) / 100);
}

// Downloads are named with the real-world size of one module and of the
// whole pattern, e.g. "...-24x12in - 72x48in-seed12.jpg".
function exportFileName(format = state.format) {
  const cfg = activeCfg();
  const u = unitInfo();
  const tile = `${dimTag(cfg.tileW)}x${dimTag(cfg.tileH)}${u.dim}`;
  const total = `${dimTag(cfg.tileW * cfg.cols)}x${dimTag(cfg.tileH * cfg.rows)}${u.dim}`;
  return `quicktextures-${state.family}-${cfg.style}-${tile} - ${total}-seed${state.seed}.${FORMAT_EXT[format]}`;
}

const state = {
  family: 'wood',
  unit: 'metric',
  wood: { ...DEFAULTS.wood },
  stone: { ...DEFAULTS.stone },
  seed: 12,
  size: 1024,
  format: 'png',
  quality: 92,
  repeat: 2,
};

/* ---------------- dom ---------------- */

const $ = (id) => document.getElementById(id);
const el = {
  layoutSeg: $('layoutSeg'), layoutHint: $('layoutHint'),
  unitSeg: $('unitSeg'), unitW: $('unitW'), unitH: $('unitH'),
  tileW: $('tileW'), tileH: $('tileH'), cols: $('cols'), rows: $('rows'), patternHint: $('patternHint'),
  jointRange: $('jointRange'), jointOut: $('jointOut'), jointColor: $('jointColor'), jointHex: $('jointHex'),
  familySeg: $('familySeg'), presetGrid: $('presetGrid'), styleGrid: $('styleGrid'), styleLabel: $('styleLabel'),
  baseColor: $('baseColor'), baseHex: $('baseHex'), veinColor: $('veinColor'), veinHex: $('veinHex'), veinField: $('veinField'),
  intensityLabel: $('intensityLabel'), intensityRange: $('intensityRange'), intensityOut: $('intensityOut'),
  knotsRange: $('knotsRange'), knotsOut: $('knotsOut'),
  veinWidthRange: $('veinWidthRange'), veinWidthOut: $('veinWidthOut'),
  variationRange: $('variationRange'), variationOut: $('variationOut'), variationHint: $('variationHint'),
  grainDirSeg: $('grainDirSeg'),
  specEdge: $('specEdge'), specStrengthRange: $('specStrengthRange'), specStrengthOut: $('specStrengthOut'),
  woodOnly: document.querySelectorAll('.wood-only'), stoneOnly: document.querySelectorAll('.stone-only'),
  workspace: document.querySelector('.workspace'), output: document.querySelector('.output'),
  exportPanel: document.querySelector('.export-panel'),
  stageMaterial: $('stageMaterial'), repeatSeg: $('repeatSeg'), stage: $('stage'),
  stageHide: $('stageHide'), previewRestore: $('previewRestore'),
  previewCanvas: $('previewCanvas'), stageChip: $('stageChip'), stageDims: $('stageDims'),
  stageSummary: $('stageSummary'), stageTime: $('stageTime'),
  sizeSeg: $('sizeSeg'), sizeHint: $('sizeHint'),
  formatSeg: $('formatSeg'), qualityRow: $('qualityRow'), qualityRange: $('qualityRange'), qualityOut: $('qualityOut'),
  seedInput: $('seedInput'), shuffleBtn: $('shuffleBtn'),
  downloadBtn: $('downloadBtn'), exportHint: $('exportHint'),
  liveStatus: $('liveStatus'),
};

/* ---------------- helpers ---------------- */

const presetsFor = (family) => (family === 'wood' ? WOOD_PRESETS : STONE_PRESETS);
const activeCfg = () => state[state.family];

function fmtNum(n) {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10);
}

function announce(msg) {
  el.liveStatus.textContent = '';
  requestAnimationFrame(() => { el.liveStatus.textContent = msg; });
}

function setSeg(container, key, value) {
  container.querySelectorAll('button').forEach((b) => {
    const on = b.dataset[key] === String(value);
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function markActive(container, key, value) {
  container.querySelectorAll('button').forEach((b) => {
    const on = b.dataset[key] === value;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function presetPatch(family, p) {
  if (family === 'wood') {
    return { style: p.style, base: p.base, variation: p.variation, intensity: p.intensity, knots: p.knots };
  }
  return { style: p.style, base: p.base, veinColor: p.vein, variation: p.variation, intensity: p.intensity, veinWidth: p.veinWidth };
}

function buildSampleCfg(key) {
  const s = SAMPLES[key];
  const cfg = { ...DEFAULTS[s.family] };
  const preset = presetsFor(s.family).find((p) => p.id === s.preset);
  const dims = state.unit === 'imperial' && s.imperial
    ? s.imperial
    : { tileW: s.tileW, tileH: s.tileH };
  Object.assign(cfg, presetPatch(s.family, preset), {
    layout: s.layout, tileW: dims.tileW, tileH: dims.tileH, cols: s.cols, rows: s.rows,
    joint: s.joint, jointColor: s.jointColor, preset: s.preset,
  });
  if (s.specEdge !== undefined) { cfg.specEdge = s.specEdge; cfg.specStrength = s.specStrength; }
  return cfg;
}

/* ---------------- rendering ---------------- */

const tileCanvas = document.createElement('canvas');
let current = null;
let queued = false;
let savedTimer = 0;

function scheduleRender() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    renderNow();
  });
}

function renderNow() {
  const cfg = activeCfg();
  // The live preview never exceeds 1024 px; larger exports are drawn at full
  // size only when downloading, so sliders stay responsive.
  const res = renderTexture(cfg, state.family, state.seed, Math.min(state.size, 1024));
  tileCanvas.width = res.width;
  tileCanvas.height = res.height;
  tileCanvas.getContext('2d').putImageData(res.image, 0, 0);
  current = res;
  window.clearTimeout(savedTimer);
  updateLabels(res);
  drawPreview();
  updatePreviewVisibility();
}

function updateLabels(res) {
  const family = state.family;
  const cfg = activeCfg();
  const presets = presetsFor(family);
  const styles = family === 'wood' ? WOOD_STYLES : STONE_STYLES;
  const preset = presets.find((p) => p.id === cfg.preset);
  const surfaceName = preset ? preset.name : (styles[cfg.style]?.label || cfg.style);

  el.stageMaterial.textContent = `${surfaceName} · ${LAYOUT_NAMES[cfg.layout]}`;
  el.layoutHint.textContent = LAYOUT_HINTS[cfg.layout];
  el.styleLabel.textContent = family === 'wood' ? 'Grain' : 'Veining';
  el.intensityLabel.textContent = family === 'wood' ? 'Grain intensity' : 'Vein intensity';
  el.variationHint.textContent = family === 'wood'
    ? 'Slight tone shifts between planks.'
    : 'Slight tone shifts between tiles.';

  el.woodOnly.forEach((node) => { node.hidden = family !== 'wood'; });
  el.stoneOnly.forEach((node) => { node.hidden = family !== 'stone'; });
  el.veinField.hidden = family !== 'stone';

  setSeg(el.repeatSeg, 'repeat', state.repeat);
  setSeg(el.sizeSeg, 'size', state.size);
  setSeg(el.formatSeg, 'format', state.format);

  const p = patternDimensions(cfg, state.size);
  el.sizeHint.textContent = p.W === p.H
    ? `${state.size} px square: the pattern closes on whole pieces both ways.`
    : `Longest side ${state.size} px. The short side is ${Math.min(p.W, p.H)} px so the pattern closes on whole pieces.`;

  el.stage.style.setProperty('--tile-aspect', `${p.W} / ${p.H}`);

  if (!res) return;

  el.stageDims.textContent = `${p.W} × ${p.H} px`;
  el.stageChip.textContent = `Seamless tile · shown ${state.repeat} × ${state.repeat}`;
  el.stageChip.classList.remove('is-busy');

  const pieces = cfg.cols * cfg.rows;
  const noun = family === 'wood' ? 'planks' : 'tiles';
  const divider = cfg.joint > 0 ? `divider ${fmtNum(cfg.joint)} px` : 'no divider';
  el.stageSummary.textContent = `${pieces} ${noun} · module ${Math.round(p.W / cfg.cols)} × ${Math.round(p.H / cfg.rows)} px · ${divider}`;
  el.stageTime.textContent = state.size > 1024
    ? `${state.size} px export · preview drawn in ${Math.max(1, Math.round(res.ms))} ms`
    : `${state.size} px long side · drawn in ${Math.max(1, Math.round(res.ms))} ms`;

  const u = unitInfo();
  const patW = cfg.tileW * cfg.cols, patH = cfg.tileH * cfg.rows;
  const feet = state.unit === 'imperial' ? ` (${fmtNum(patW / 12)} × ${fmtNum(patH / 12)} ft)` : '';
  let hint = `Pattern ${fmtNum(patW)} × ${fmtNum(patH)} ${u.dim}${feet} → ${p.W} × ${p.H} px tile from ${cfg.cols} × ${cfg.rows} modules.`;
  if (cfg.layout === 'random') hint += ' Across is the nominal number of planks per course.';
  el.patternHint.textContent = hint;

  const fileName = exportFileName();
  el.exportHint.textContent = `Saves as ${fileName}`;
  el.downloadBtn.title = fileName;
  el.downloadBtn.textContent = `Download ${FORMAT_LABEL[state.format]}`;
  el.downloadBtn.classList.remove('is-saved');
  el.qualityRow.hidden = state.format === 'png';
}

let previewDpr = 1;

function drawPreview() {
  const rect = el.stage.getBoundingClientRect();
  if (!rect.width || !rect.height || !current) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  previewDpr = dpr;
  const cw = Math.round(rect.width * dpr);
  const ch = Math.round(rect.height * dpr);
  if (el.previewCanvas.width !== cw || el.previewCanvas.height !== ch) {
    el.previewCanvas.width = cw;
    el.previewCanvas.height = ch;
  }
  const c = el.previewCanvas.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#0f0e0c';
  c.fillRect(0, 0, cw, ch);

  const rep = state.repeat;
  const tw = current.width, th = current.height;
  const totalW = tw * rep, totalH = th * rep;
  const pad = Math.round(22 * dpr);
  const scale = Math.min((cw - pad * 2) / totalW, (ch - pad * 2) / totalH);
  const dw = tw * scale, dh = th * scale;
  const ox = (cw - totalW * scale) / 2;
  const oy = (ch - totalH * scale) / 2;

  c.save();
  c.shadowColor = 'rgba(0, 0, 0, 0.6)';
  c.shadowBlur = 28 * dpr;
  c.shadowOffsetY = 12 * dpr;
  c.fillStyle = '#000';
  c.fillRect(ox, oy, totalW * scale, totalH * scale);
  c.restore();

  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  for (let j = 0; j < rep; j++) {
    for (let i = 0; i < rep; i++) {
      c.drawImage(tileCanvas, ox + i * dw, oy + j * dh, dw + 0.5, dh + 0.5);
    }
  }
}

/* ---------------- control sync ---------------- */

function buildPresets() {
  const family = state.family;
  el.presetGrid.innerHTML = presetsFor(family).map((p) => {
    const bg = family === 'wood' ? p.swatch : p.swatch;
    return `<button type="button" class="preset" data-preset="${p.id}" aria-pressed="false"><span class="preset-dot" style="background:${bg}"></span><span>${p.name}</span></button>`;
  }).join('');
}

function buildStyles() {
  const family = state.family;
  const styles = family === 'wood' ? WOOD_STYLES : STONE_STYLES;
  el.styleGrid.innerHTML = Object.entries(styles).map(([id, st]) =>
    `<button type="button" class="style-btn" data-style="${id}" aria-pressed="false"><b>${st.label}</b><small>${st.note}</small></button>`
  ).join('');
}

function syncOutputs() {
  const cfg = activeCfg();
  el.jointOut.textContent = `${fmtNum(cfg.joint)} px`;
  el.intensityOut.textContent = `${cfg.intensity}%`;
  el.knotsOut.textContent = `${cfg.knots}%`;
  el.veinWidthOut.textContent = `${cfg.veinWidth}%`;
  el.variationOut.textContent = `${cfg.variation}%`;
  el.specStrengthOut.textContent = `${cfg.specStrength}%`;
  el.qualityOut.textContent = `${state.quality}%`;
  el.specStrengthRange.disabled = !cfg.specEdge;
}

function syncSurfaceControls() {
  const family = state.family;
  const cfg = activeCfg();

  el.baseColor.value = cfg.base;
  el.baseHex.textContent = cfg.base.toUpperCase();
  if (family === 'stone') {
    el.veinColor.value = cfg.veinColor;
    el.veinHex.textContent = cfg.veinColor.toUpperCase();
  }

  el.intensityRange.value = cfg.intensity;
  el.knotsRange.value = cfg.knots;
  el.veinWidthRange.value = cfg.veinWidth;
  el.variationRange.value = cfg.variation;
  el.specStrengthRange.value = cfg.specStrength;
  el.specEdge.checked = !!cfg.specEdge;
  setSeg(el.grainDirSeg, 'dir', cfg.grainDir || 'horizontal');

  markActive(el.presetGrid, 'preset', cfg.preset || '');
  markActive(el.styleGrid, 'style', cfg.style);
  syncOutputs();
}

function syncUnitControls() {
  const u = unitInfo();
  setSeg(el.unitSeg, 'unit', state.unit);
  [el.tileW, el.tileH].forEach((input) => {
    input.step = String(u.step);
    input.min = String(u.min);
    input.max = String(u.max);
    input.setAttribute('aria-label', `Module ${input === el.tileW ? 'width' : 'height'} in ${u.unitName}`);
  });
  el.unitW.textContent = u.dim;
  el.unitH.textContent = u.dim;
}

function syncControls() {
  const family = state.family;
  const cfg = activeCfg();

  setSeg(el.familySeg, 'family', family);
  setSeg(el.layoutSeg, 'layout', cfg.layout);
  syncUnitControls();

  el.tileW.value = cfg.tileW;
  el.tileH.value = cfg.tileH;
  el.cols.value = cfg.cols;
  el.rows.value = cfg.rows;

  el.jointRange.value = cfg.joint;
  el.jointColor.value = cfg.jointColor;
  el.jointHex.textContent = cfg.jointColor.toUpperCase();

  buildPresets();
  buildStyles();
  syncSurfaceControls();

  el.seedInput.value = state.seed;
  el.qualityRange.value = state.quality;
}

/* ---------------- actions ---------------- */

function markCustom() {
  const cfg = activeCfg();
  cfg.preset = 'custom';
  markActive(el.presetGrid, 'preset', '');
}

function switchUnit(unit) {
  if (unit === state.unit || !UNITS[unit]) return;
  for (const family of ['wood', 'stone']) {
    const c = state[family];
    c.tileW = convertDim(c.tileW, unit);
    c.tileH = convertDim(c.tileH, unit);
  }
  state.unit = unit;
  syncControls();
  scheduleRender();
  announce(unit === 'imperial' ? 'Switched to imperial units: inches.' : 'Switched to metric units: centimetres.');
}

function switchFamily(family) {
  if (family === state.family) return;
  state.family = family;
  syncControls();
  scheduleRender();
  announce(`Switched to ${family === 'wood' ? 'wood' : 'stone and tile'}.`);
}

function loadSample(key) {
  const s = SAMPLES[key];
  state.family = s.family;
  state[s.family] = buildSampleCfg(key);
  syncControls();
  scheduleRender();
  announce(`Loaded ${key} example.`);
  el.stage.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function readDim(input) {
  if (input.value.trim() === '') return null;
  const v = Number(input.value);
  if (!Number.isFinite(v)) return null;
  const u = unitInfo();
  return Math.min(u.max, Math.max(u.min, roundTo(v, u.step)));
}

function readInt(input, min, max) {
  if (input.value.trim() === '') return null;
  const v = Math.round(Number(input.value));
  if (!Number.isFinite(v)) return null;
  return Math.min(max, Math.max(min, v));
}

async function download() {
  if (!current) return;
  const cfg = activeCfg();
  const fmt = state.format;
  const mime = FORMAT_MIME[fmt];
  const previewSize = Math.min(state.size, 1024);

  let source = tileCanvas;
  let outW = tileCanvas.width, outH = tileCanvas.height;
  if (state.size > previewSize) {
    // Draw the full-resolution tile for export.
    el.downloadBtn.disabled = true;
    el.stageChip.textContent = `Rendering ${state.size} px export…`;
    await new Promise((r) => setTimeout(r, 30));
    const full = renderTexture(cfg, state.family, state.seed, state.size);
    source = document.createElement('canvas');
    source.width = full.width;
    source.height = full.height;
    source.getContext('2d').putImageData(full.image, 0, 0);
    outW = full.width; outH = full.height;
    el.downloadBtn.disabled = false;
    if (current) el.stageChip.textContent = `Seamless tile · shown ${state.repeat} × ${state.repeat}`;
  }

  const blob = await new Promise((resolve) => {
    if (fmt === 'png') source.toBlob(resolve, mime);
    else source.toBlob(resolve, mime, state.quality / 100);
  });
  if (!blob) { announce('Export failed in this browser.'); return; }

  const name = exportFileName(fmt);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);

  el.downloadBtn.textContent = `Saved ${FORMAT_LABEL[fmt]} ✓`;
  el.downloadBtn.classList.add('is-saved');
  window.clearTimeout(savedTimer);
  savedTimer = window.setTimeout(() => {
    el.downloadBtn.classList.remove('is-saved');
    el.downloadBtn.textContent = `Download ${FORMAT_LABEL[state.format]}`;
  }, 1800);
  announce(`Downloaded ${name}.`);
}

/* ---------------- small-screen preview auto-hide ---------------- */

const stickyQuery = window.matchMedia('(max-width: 1020px)');
let previewNearBottom = false;
let previewPinned = false;
let previewManualHidden = false;
let previewHidden = false;

function setPreviewHidden(hidden) {
  if (hidden === previewHidden) return;
  previewHidden = hidden;
  el.workspace.classList.toggle('is-preview-hidden', hidden);
  el.previewRestore.hidden = !hidden;
}

function updatePreviewVisibility() {
  if (!stickyQuery.matches) {
    previewNearBottom = false;
    previewPinned = false;
    previewManualHidden = false;
    setPreviewHidden(false);
    return;
  }
  // Once the download panel climbs into the lower third of the screen the
  // pinned preview would be covering controls, so it slides out of the way.
  const vh = window.innerHeight || document.documentElement.clientHeight;
  previewNearBottom = el.exportPanel.getBoundingClientRect().top < vh * 0.7;
  if (!previewNearBottom) previewPinned = false;
  setPreviewHidden(previewManualHidden || (previewNearBottom && !previewPinned));
}

let previewVisQueued = false;
function queuePreviewVisibility() {
  if (previewVisQueued) return;
  previewVisQueued = true;
  requestAnimationFrame(() => {
    previewVisQueued = false;
    updatePreviewVisibility();
  });
}

el.stageHide.addEventListener('click', () => {
  if (!stickyQuery.matches) return;
  previewPinned = false;
  previewManualHidden = !previewNearBottom;
  updatePreviewVisibility();
  if (previewHidden) el.previewRestore.focus({ preventScroll: true });
});

el.previewRestore.addEventListener('click', () => {
  previewManualHidden = false;
  previewPinned = previewNearBottom;
  updatePreviewVisibility();
  if (!previewHidden) el.stageHide.focus({ preventScroll: true });
});

window.addEventListener('scroll', queuePreviewVisibility, { passive: true });
window.addEventListener('resize', queuePreviewVisibility);
if (stickyQuery.addEventListener) stickyQuery.addEventListener('change', queuePreviewVisibility);

/* ---------------- event wiring ---------------- */

el.layoutSeg.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-layout]');
  if (!btn) return;
  activeCfg().layout = btn.dataset.layout;
  setSeg(el.layoutSeg, 'layout', btn.dataset.layout);
  scheduleRender();
});

[[el.tileW, 'tileW'], [el.tileH, 'tileH']].forEach(([input, key]) => {
  input.addEventListener('input', () => {
    const v = readDim(input);
    if (v === null) return;
    activeCfg()[key] = v;
    scheduleRender();
  });
  input.addEventListener('change', () => {
    const v = readDim(input);
    if (v !== null) activeCfg()[key] = v;
    input.value = activeCfg()[key];
    scheduleRender();
  });
});

[[el.cols, 'cols', 1, 40], [el.rows, 'rows', 1, 40]].forEach(([input, key, min, max]) => {
  input.addEventListener('input', () => {
    const v = readInt(input, min, max);
    if (v === null) return;
    activeCfg()[key] = v;
    scheduleRender();
  });
  input.addEventListener('change', () => {
    const v = readInt(input, min, max);
    if (v !== null) activeCfg()[key] = v;
    input.value = activeCfg()[key];
    scheduleRender();
  });
});

el.unitSeg.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-unit]');
  if (btn) switchUnit(btn.dataset.unit);
});

el.jointRange.addEventListener('input', () => {
  activeCfg().joint = Number(el.jointRange.value);
  el.jointOut.textContent = `${fmtNum(activeCfg().joint)} px`;
  scheduleRender();
});

el.jointColor.addEventListener('input', () => {
  const cfg = activeCfg();
  cfg.jointColor = el.jointColor.value;
  el.jointHex.textContent = cfg.jointColor.toUpperCase();
  scheduleRender();
});

el.familySeg.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-family]');
  if (btn) switchFamily(btn.dataset.family);
});

el.presetGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-preset]');
  if (!btn) return;
  const cfg = activeCfg();
  const preset = presetsFor(state.family).find((p) => p.id === btn.dataset.preset);
  if (!preset) return;
  Object.assign(cfg, presetPatch(state.family, preset), { preset: preset.id });
  syncSurfaceControls();
  scheduleRender();
  announce(`${preset.name} mix applied.`);
});

el.styleGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-style]');
  if (!btn) return;
  const cfg = activeCfg();
  cfg.style = btn.dataset.style;
  markCustom();
  markActive(el.styleGrid, 'style', cfg.style);
  scheduleRender();
});

el.baseColor.addEventListener('input', () => {
  const cfg = activeCfg();
  cfg.base = el.baseColor.value;
  el.baseHex.textContent = cfg.base.toUpperCase();
  markCustom();
  scheduleRender();
});

el.veinColor.addEventListener('input', () => {
  const cfg = activeCfg();
  cfg.veinColor = el.veinColor.value;
  el.veinHex.textContent = cfg.veinColor.toUpperCase();
  markCustom();
  scheduleRender();
});

function bindSurfaceRange(input, key, out, suffix, invalidatesPreset) {
  input.addEventListener('input', () => {
    const cfg = activeCfg();
    cfg[key] = Number(input.value);
    out.textContent = `${cfg[key]}${suffix}`;
    if (invalidatesPreset) markCustom();
    scheduleRender();
  });
}

bindSurfaceRange(el.intensityRange, 'intensity', el.intensityOut, '%', true);
bindSurfaceRange(el.knotsRange, 'knots', el.knotsOut, '%', true);
bindSurfaceRange(el.veinWidthRange, 'veinWidth', el.veinWidthOut, '%', true);
bindSurfaceRange(el.variationRange, 'variation', el.variationOut, '%', true);
bindSurfaceRange(el.specStrengthRange, 'specStrength', el.specStrengthOut, '%', false);

el.grainDirSeg.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-dir]');
  if (!btn) return;
  activeCfg().grainDir = btn.dataset.dir;
  setSeg(el.grainDirSeg, 'dir', btn.dataset.dir);
  scheduleRender();
});

el.specEdge.addEventListener('change', () => {
  activeCfg().specEdge = el.specEdge.checked;
  el.specStrengthRange.disabled = !activeCfg().specEdge;
  scheduleRender();
});

el.repeatSeg.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-repeat]');
  if (!btn) return;
  state.repeat = Number(btn.dataset.repeat);
  setSeg(el.repeatSeg, 'repeat', state.repeat);
  if (current) el.stageChip.textContent = `Seamless tile · shown ${state.repeat} × ${state.repeat}`;
  drawPreview();
});

el.sizeSeg.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-size]');
  if (!btn) return;
  const size = Number(btn.dataset.size);
  if (size === state.size) return;
  state.size = size;
  setSeg(el.sizeSeg, 'size', size);
  scheduleRender();
});

el.formatSeg.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-format]');
  if (!btn) return;
  state.format = btn.dataset.format;
  setSeg(el.formatSeg, 'format', state.format);
  el.qualityRow.hidden = state.format === 'png';
  el.downloadBtn.textContent = `Download ${FORMAT_LABEL[state.format]}`;
  if (current) {
    const fileName = exportFileName();
    el.exportHint.textContent = `Saves as ${fileName}`;
    el.downloadBtn.title = fileName;
  }
});

el.qualityRange.addEventListener('input', () => {
  state.quality = Number(el.qualityRange.value);
  el.qualityOut.textContent = `${state.quality}%`;
});

el.seedInput.addEventListener('input', () => {
  const v = readInt(el.seedInput, 1, 999999);
  if (v === null) return;
  state.seed = v;
  scheduleRender();
});
el.seedInput.addEventListener('change', () => {
  const v = readInt(el.seedInput, 1, 999999);
  if (v !== null) state.seed = v;
  el.seedInput.value = state.seed;
  scheduleRender();
});

el.shuffleBtn.addEventListener('click', () => {
  let next = state.seed;
  while (next === state.seed) next = 1 + Math.floor(Math.random() * 99999);
  state.seed = next;
  el.seedInput.value = next;
  scheduleRender();
  announce(`New seed ${next}.`);
});

el.downloadBtn.addEventListener('click', download);

$('controls').addEventListener('submit', (e) => e.preventDefault());

document.querySelectorAll('[data-sample]').forEach((btn) => {
  btn.addEventListener('click', () => loadSample(btn.dataset.sample));
});

/* ---------------- hero specimens ---------------- */

function renderHeroSpecimens() {
  document.querySelectorAll('canvas[data-sample-canvas]').forEach((canvas) => {
    const key = canvas.dataset.sampleCanvas;
    const s = SAMPLES[key];
    const res = renderTexture(buildSampleCfg(key), s.family, 12, 360);
    canvas.width = res.width;
    canvas.height = res.height;
    canvas.getContext('2d').putImageData(res.image, 0, 0);
  });
}

/* ---------------- boot ---------------- */

renderHeroSpecimens();
syncControls();
renderNow();

if ('ResizeObserver' in window) {
  const ro = new ResizeObserver(() => drawPreview());
  ro.observe(el.stage);
} else {
  window.addEventListener('resize', drawPreview);
}
