// Life Four Cuts — online photo booth
// Scaffold by Muse; core booth logic implemented by Claude Code,
// reviewed and tested by Codex.

"use strict";

// ---- Config ----
const CONFIG = {
  cutOptions: [4, 6, 8],
  defaultCuts: 4,
  timerSeconds: 3,
  defaultTheme: "christmas",
  defaultFilter: "natural",
  defaultBackground: "theme",
  shotWidth: 1200, // each stored cut, 4:3
  shotHeight: 900,
};

// Strip geometry in canvas pixels. The two-column version uses smaller cells,
// which keeps eight cuts well below the iOS canvas limit of 16.7 megapixels.
const STRIP = { margin: 66, gap: 24, cellW: 948, cellH: 711, footer: 240 };
const STRIP_WITH_REFERENCES = { margin: 54, gap: 20, cellW: 720, cellH: 540, footer: 240 };

// Footer text centres, measured down from the end of the last cut.
const FOOTER_ROWS = { mark: 58, caption: 114, date: 168, dateAlone: 128 };

const SANS = '"Helvetica Neue", "Segoe UI", Roboto, Arial, sans-serif';
const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const MONO = '"Courier New", Courier, monospace';

// Illustrated references, 800 x 600. status: idle, loading, ready or failed.
const POSES = [
  "Hands over mouth",
  "Cover one eye",
  "Wave and whisper",
  "Point at each other",
  "Arm heart",
  "Peace and wink",
  "Thumbs up",
  "Cheek poke",
].map((name, i) => ({ name, src: (window.POSE_IMAGES || [])[i] || "", status: "idle", image: null }));

// ---- Canvas drawing helpers ----

// Seeded so decorations stay put when the strip re-renders.
function seededRandom(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function strokeBox(ctx, x, y, w, h, color, lineWidth) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.stroke();
}

function fillCircle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// Slim four-pointed star
function drawStar(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const radius = i % 2 ? r * 0.2 : r;
    const angle = (Math.PI * i) / 4 - Math.PI / 2;
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();
}

// Firework as a ring of fine lines, long and short in turn
function drawSpark(ctx, x, y, r, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.75;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const angle = (Math.PI * i) / 8;
    const outer = i % 2 ? r * 0.66 : r;
    ctx.moveTo(x + Math.cos(angle) * r * 0.36, y + Math.sin(angle) * r * 0.36);
    ctx.lineTo(x + Math.cos(angle) * outer, y + Math.sin(angle) * outer);
  }
  ctx.stroke();
}

function drawText(ctx, text, x, y, size, color, maxWidth, weight, family) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${family}`;
  const width = ctx.measureText(text).width;
  if (width > maxWidth) ctx.font = `${weight} ${Math.floor((size * maxWidth) / width)}px ${family}`;
  ctx.fillText(text, x, y);
}

let grainTile = null; // small canvas of film grain, made once
function drawGrain(ctx, L) {
  if (!grainTile) {
    const tile = makeCanvas(256, 256);
    const tileCtx = context2d(tile);
    const random = seededRandom(400);
    for (let y = 0; y < 256; y += 2) {
      for (let x = 0; x < 256; x += 2) {
        const n = random();
        if (n > 0.5) continue;
        tileCtx.fillStyle = n > 0.25 ? "rgba(255, 250, 235, 0.09)" : "rgba(40, 28, 16, 0.08)";
        tileCtx.fillRect(x, y, 2, 2);
      }
    }
    grainTile = tile;
  }
  ctx.fillStyle = ctx.createPattern(grainTile, "repeat");
  ctx.fillRect(0, 0, L.width, L.height);
}

// ---- Themes ----
// frame is the theme's own strip color. A background picked by the user
// replaces it, so every theme has inks for light and for dark frames.
// decorate() paints above the photos. L comes from stripLayout().

const THEMES = {
  christmas: {
    label: "Christmas", metaColor: "#f8f5ed", font: SERIF, filter: "natural",
    frame: "#1c3a2e", dark: true, rule: true,
    inks: {
      dark: { ink: "#f6f0e0", sub: "#e0d3ae", line: "#c2a35f" },
      light: { ink: "#1c3a2e", sub: "#33463b", line: "#94743a" },
    },
    decorate(ctx, L, ink) {
      // A little snow in the side margins, and one star
      const random = seededRandom(24);
      ctx.save();
      for (let y = 90; y < L.footerY; y += 118) {
        for (const side of [0, 1]) {
          const x = L.margin * (0.56 + random() * 0.26);
          ctx.globalAlpha = 0.35 + random() * 0.45;
          fillCircle(ctx, side ? L.width - x : x, y + random() * 80, 1.6 + random() * 1.8, ink.ink);
        }
      }
      ctx.restore();
      drawStar(ctx, L.width / 2, L.footerY + FOOTER_ROWS.mark, 15, ink.line);
    },
  },

  newyear: {
    label: "New Year's", metaColor: "#0e111c", font: SERIF, filter: "natural",
    frame: "#10131f", dark: true, rule: true,
    inks: {
      dark: { ink: "#f4ead2", sub: "#dccba3", line: "#c9a968" },
      light: { ink: "#171a2b", sub: "#363a50", line: "#80642e" },
    },
    decorate(ctx, L, ink, date) {
      const cx = L.width / 2;
      const y = L.footerY + 118;
      for (const side of [-1, 1]) {
        drawSpark(ctx, cx + side * 344, y - 12, 42, ink.line);
        drawSpark(ctx, cx + side * 412, y + 36, 20, ink.line);
      }
      drawText(ctx, String(newYearFor(date)), cx, L.footerY + FOOTER_ROWS.mark, 28, ink.line, 200, 400, SERIF);
    },
  },

  bw: {
    label: "B/W", metaColor: "#ffffff", font: SANS, filter: "mono",
    frame: "#ffffff", dark: false, rule: true,
    inks: {
      dark: { ink: "#ffffff", sub: "#f0f0f0", line: "#ffffff" },
      light: { ink: "#111111", sub: "#333333", line: "#111111" },
    },
  },

  fujifilm: {
    label: "Fujifilm Camera Aesthetic", metaColor: "#f7f0e1", font: SANS, filter: "film",
    frame: "#f3ead7", dark: false, rule: false,
    inks: {
      dark: { ink: "#f5efe0", sub: "#e6dcc6", line: "#b5aa90" },
      light: { ink: "#2b2a26", sub: "#474238", line: "#8f8468" },
    },
    decorate(ctx, L, ink, date) {
      drawGrain(ctx, L);
      const stamp = `'${formatDate(date, " ").slice(2)}`;
      const edge = L.width - L.margin / 2;
      L.cells.forEach((cell, i) => {
        // Burned-in date, on the photos only
        const size = Math.round(cell.h * 0.055);
        ctx.save();
        ctx.font = `700 ${size}px ${MONO}`;
        ctx.textAlign = "right";
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = "#ff9040";
        ctx.shadowColor = "rgba(226, 74, 12, 0.85)";
        ctx.shadowBlur = 9;
        ctx.fillText(stamp, cell.x + cell.w - size, cell.y + cell.h - size);
        ctx.restore();
        // Film-edge frame number
        ctx.fillStyle = ink.line;
        ctx.fillRect(edge - 7, cell.y + cell.h - 52, 14, 2);
        drawText(ctx, String(i + 1), edge, cell.y + cell.h - 26, 20, ink.line, 40, 500, SANS);
      });
      const cx = L.width / 2;
      const y = L.footerY + FOOTER_ROWS.mark;
      ctx.fillStyle = "#3f7d57";
      ctx.fillRect(cx - 24, y - 2, 22, 4);
      ctx.fillStyle = "#c0473b";
      ctx.fillRect(cx + 2, y - 2, 22, 4);
    },
  },
};

// Swatch and page colors live in styles.css; keep both lists in step.
const BACKGROUNDS = {
  theme: { label: "Theme" }, // the theme's own frame
  lavender: { label: "Lavender", color: "#cfc6e8", dark: false },
  sky: { label: "Sky Blue", color: "#bcd7ea", dark: false },
  blush: { label: "Blush Pink", color: "#f0cfd0", dark: false },
  magenta: { label: "Magenta", color: "#b0366f", dark: true },
  mint: { label: "Mint", color: "#c4e0d0", dark: false },
  cream: { label: "Cream", color: "#f4ead5", dark: false },
  gray: { label: "Gray", color: "#bdbdba", dark: false },
  black: { label: "Black", color: "#141414", dark: true },
  white: { label: "White", color: "#ffffff", dark: false },
};

// The year being welcomed: the next one from July on, otherwise this one.
const newYearFor = (date) => date.getFullYear() + (date.getMonth() >= 6 ? 1 : 0);

// ---- Filters ----
// One list of operations drives the CSS preview, ctx.filter, and the pixel fallback.
const FILTERS = {
  natural: { label: "Natural", ops: [] },
  soft: { label: "Soft", ops: [["brightness", 1.08], ["contrast", 0.94], ["saturate", 1.08]], glow: 0.38 },
  vivid: { label: "Vivid", ops: [["contrast", 1.14], ["saturate", 1.35], ["brightness", 1.03]] },
  film: { label: "Warm Film", ops: [["sepia", 0.24], ["saturate", 1.16], ["contrast", 0.94], ["brightness", 1.05]] },
  mono: { label: "B/W", ops: [["saturate", 0], ["contrast", 1.12], ["brightness", 1.04]] },
};

const filterCss = (filter) => filter.ops.map(([name, k]) => `${name}(${k})`).join(" ") || "none";

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// getContext returns null when the browser is out of canvas memory.
function context2d(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  return ctx;
}

// Frees the pixels now; iOS caps total canvas memory and collects late.
function releaseCanvas(canvas) {
  canvas.width = 0;
  canvas.height = 0;
}

// Tests real output: on browsers without support, ctx.filter is a plain
// property that accepts any value and does nothing.
let canvasFilterSupport = null;
function supportsCanvasFilter() {
  if (canvasFilterSupport === null) {
    try {
      const ctx = makeCanvas(1, 1).getContext("2d");
      ctx.filter = "saturate(0)";
      ctx.fillStyle = "#ff0000";
      ctx.fillRect(0, 0, 1, 1);
      const [r, g] = ctx.getImageData(0, 0, 1, 1).data;
      canvasFilterSupport = Math.abs(r - g) < 8;
    } catch {
      canvasFilterSupport = false;
    }
  }
  return canvasFilterSupport;
}

function applyOpsToPixels(data, ops) {
  const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];
    for (const [name, k] of ops) {
      if (name === "brightness") {
        r *= k; g *= k; b *= k;
      } else if (name === "contrast") {
        r = (r - 127.5) * k + 127.5;
        g = (g - 127.5) * k + 127.5;
        b = (b - 127.5) * k + 127.5;
      } else if (name === "sepia") {
        const sr = 0.393 * r + 0.769 * g + 0.189 * b;
        const sg = 0.349 * r + 0.686 * g + 0.168 * b;
        const sb = 0.272 * r + 0.534 * g + 0.131 * b;
        r += (sr - r) * k;
        g += (sg - g) * k;
        b += (sb - b) * k;
      } else {
        const luma = 0.213 * r + 0.715 * g + 0.072 * b;
        r = luma + (r - luma) * k;
        g = luma + (g - luma) * k;
        b = luma + (b - luma) * k;
      }
      r = clamp(r); g = clamp(g); b = clamp(b);
    }
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}

function renderFiltered(shot, filterId, width, height) {
  const filter = FILTERS[filterId];
  const canvas = makeCanvas(width, height);
  let small = null;
  try {
    const ctx = context2d(canvas);
    ctx.imageSmoothingQuality = "high";
    const native = filter.ops.length > 0 && supportsCanvasFilter();
    if (native) ctx.filter = filterCss(filter);
    ctx.drawImage(shot, 0, 0, width, height);
    if (native) {
      ctx.filter = "none";
    } else if (filter.ops.length) {
      const image = ctx.getImageData(0, 0, width, height);
      applyOpsToPixels(image.data, filter.ops);
      ctx.putImageData(image, 0, 0);
    }
    if (filter.glow) {
      // Blur by shrinking and enlarging, which works without ctx.filter. The
      // fixed small size gives every output size the same relative blur;
      // .soft-glow in styles.css is the live-preview equivalent.
      small = makeCanvas(80, 60);
      const smallCtx = context2d(small);
      smallCtx.imageSmoothingQuality = "high";
      smallCtx.drawImage(canvas, 0, 0, small.width, small.height);
      ctx.globalAlpha = filter.glow;
      ctx.drawImage(small, 0, 0, width, height);
      ctx.globalAlpha = 1;
    }
    return canvas;
  } catch (error) {
    releaseCanvas(canvas);
    throw error;
  } finally {
    if (small) releaseCanvas(small);
  }
}

const filteredCells = new WeakMap(); // raw shot -> { filterId, canvas }
function filteredCell(shot, filterId) {
  const cached = filteredCells.get(shot);
  if (cached && cached.filterId === filterId) return cached.canvas;
  if (cached) {
    filteredCells.delete(shot);
    releaseCanvas(cached.canvas);
  }
  const canvas = renderFiltered(shot, filterId, STRIP.cellW, STRIP.cellH);
  filteredCells.set(shot, { filterId, canvas });
  return canvas;
}

function releaseShot(shot) {
  const cached = filteredCells.get(shot);
  if (cached) releaseCanvas(cached.canvas);
  filteredCells.delete(shot);
  releaseCanvas(shot);
}

// ---- Strip compositing ----

// One row per cut. With references there are two columns: poses on the left
// (referenceCells), photos on the right (cells).
function stripLayout(cuts, withReferences = false) {
  const { margin, gap, cellW, cellH, footer } = withReferences ? STRIP_WITH_REFERENCES : STRIP;
  const column = (x) =>
    Array.from({ length: cuts }, (_, i) => ({ x, y: margin + i * (cellH + gap), w: cellW, h: cellH }));
  const photoX = withReferences ? margin + cellW + gap : margin;
  const footerY = margin + cuts * cellH + (cuts - 1) * gap;
  return {
    width: photoX + cellW + margin,
    height: footerY + footer,
    margin,
    footerY,
    cells: column(photoX),
    referenceCells: withReferences ? column(margin) : [],
  };
}

// references: pose images in cut order, or null for the plain strip.
function drawStrip(canvas, { shots, references, themeId, backgroundId, filterId, caption, date }) {
  const theme = THEMES[themeId];
  const background = BACKGROUNDS[backgroundId];
  const frame = background.color || theme.frame;
  const ink = theme.inks[(background.color ? background.dark : theme.dark) ? "dark" : "light"];
  const L = stripLayout(shots.length, Boolean(references));
  canvas.width = L.width; // also clears and resets the context
  canvas.height = L.height;
  const ctx = context2d(canvas);
  ctx.imageSmoothingQuality = "high";

  ctx.fillStyle = frame;
  ctx.fillRect(0, 0, L.width, L.height);

  L.referenceCells.forEach((cell, i) => ctx.drawImage(references[i], cell.x, cell.y, cell.w, cell.h));
  L.cells.forEach((cell, i) => ctx.drawImage(filteredCell(shots[i], filterId), cell.x, cell.y, cell.w, cell.h));
  for (const cell of [...L.referenceCells, ...L.cells]) strokeBox(ctx, cell.x, cell.y, cell.w, cell.h, ink.line, 1.5);
  if (theme.rule) {
    const inset = L.margin * 0.38;
    strokeBox(ctx, inset, inset, L.width - inset * 2, L.height - inset * 2, ink.line, 1.5);
  }

  if (theme.decorate) {
    ctx.save();
    theme.decorate(ctx, L, ink, date);
    ctx.restore();
  }

  const cx = L.width / 2;
  if (caption) drawText(ctx, caption, cx, L.footerY + FOOTER_ROWS.caption, 38, ink.ink, 560, 400, theme.font);
  const dateRow = caption ? FOOTER_ROWS.date : FOOTER_ROWS.dateAlone;
  drawText(ctx, formatDate(date, "."), cx, L.footerY + dateRow, 26, ink.sub, 400, 400, theme.font);
}

function formatDate(date, separator) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join(separator);
}

// ---- App state and elements ----

const $ = (id) => document.getElementById(id);

const el = {
  cutsPicker: $("cutsPicker"),
  setupStyle: $("setupStyle"),
  themePicker: $("themePicker"),
  backgroundPicker: $("backgroundPicker"),
  filterPicker: $("filterPicker"),
  shuffleButton: $("shuffleButton"),
  poseList: $("poseList"),
  guideToggle: $("guideToggle"),
  booth: $("booth"),
  poseGuide: $("poseGuide"),
  poseImage: $("poseImage"),
  poseCaption: $("poseCaption"),
  stage: $("stage"),
  camera: $("camera"),
  softGlow: $("softGlow"),
  stagePlaceholder: $("stagePlaceholder"),
  countdown: $("countdown"),
  flash: $("flash"),
  posePrompt: $("posePrompt"),
  poseLive: $("poseLive"),
  progressDots: $("progressDots"),
  statusMessage: $("statusMessage"),
  startButton: $("startButton"),
  retakeButton: $("retakeButton"),
  uploadLabel: $("uploadLabel"),
  uploadInput: $("uploadInput"),
  cancelReplaceButton: $("cancelReplaceButton"),
  resultSection: $("resultSection"),
  stripCanvas: $("stripCanvas"),
  shareButton: $("shareButton"),
  downloadStripButton: $("downloadStripButton"),
  downloadPhotosButton: $("downloadPhotosButton"),
  shareFallback: $("shareFallback"),
  fallbackDownloadButton: $("fallbackDownloadButton"),
  copyLinkButton: $("copyLinkButton"),
  resultStatus: $("resultStatus"),
  referenceToggle: $("referenceToggle"),
  referenceHint: $("referenceHint"),
  resultFilterPicker: $("resultFilterPicker"),
  resultThemePicker: $("resultThemePicker"),
  resultBackgroundPicker: $("resultBackgroundPicker"),
  captionInput: $("captionInput"),
  resultHint: $("resultHint"),
  thumbRow: $("thumbRow"),
};

const state = {
  cuts: CONFIG.defaultCuts, // for the next strip; the current one has shots.length
  theme: CONFIG.defaultTheme,
  background: CONFIG.defaultBackground,
  filter: CONFIG.defaultFilter,
  filterChosen: false, // picked by hand, so themes stop suggesting one
  poses: [], // indices into POSES for the next strip, one per cut
  guide: true, // show the reference beside the camera
  includeReferences: false, // two-column strip
  shots: [], // raw, unfiltered 4:3 canvases of the finished strip
  shotPoses: [], // poses belonging to those shots
  shotDate: new Date(),
  run: null, // active shoot: { controller, signal, stream, wakeLock, message, pose, index }
  loading: false, // decoding uploads
  replaceIndex: null, // cut waiting for a replacement upload
  cameraBlocked: false, // thumbnails open the file picker directly
  fromUpload: false, // strip was made from uploads, so thumbnails do the same
  canShare: false, // the browser can share image files
  stripReady: false, // stripCanvas holds a complete drawing of the current strip
  stripBlob: null, // promise of the PNG for the current strip
  stripEncoded: false, // stripBlob has resolved
  photos: null, // encoded individual cuts, see photoFiles()
};

const replacesByUpload = () => state.fromUpload || state.cameraBlocked;

const isIOS =
  /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function scrollToElement(element, block) {
  element.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block });
}

function setStatus(message, tone = "info") {
  for (const element of [el.statusMessage, el.resultStatus]) {
    element.textContent = message;
    element.dataset.tone = tone;
  }
}

// ---- Pickers ----

const pickers = []; // every picker, so that the setup and result copies stay in step

// options: { value, label, swatch }. current() reads the selected value.
function createPicker(container, options, current, onSelect) {
  const chips = options.map(({ value, label, swatch }) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = swatch ? "swatch" : "chip";
    if (swatch) chip.dataset.background = value;
    chip.textContent = label;
    chip.setAttribute("role", "radio");
    chip.addEventListener("click", () => onSelect(value));
    container.append(chip);
    return chip;
  });

  container.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    const focused = chips.indexOf(document.activeElement);
    if (!step || focused < 0) return;
    event.preventDefault();
    const next = (focused + step + chips.length) % chips.length;
    chips[next].focus();
    onSelect(options[next].value);
  });

  const picker = {
    sync() {
      chips.forEach((chip, i) => {
        const checked = options[i].value === current();
        chip.setAttribute("aria-checked", String(checked));
        chip.tabIndex = checked ? 0 : -1;
      });
    },
    setDisabled(disabled) {
      chips.forEach((chip) => { chip.disabled = disabled; });
    },
  };
  pickers.push(picker);
  return picker;
}

const syncPickers = () => pickers.forEach((picker) => picker.sync());

function applyTheme(themeId) {
  const theme = THEMES[themeId];
  state.theme = themeId;
  document.body.dataset.theme = themeId;
  document.querySelector('meta[name="theme-color"]').content = theme.metaColor;
  // Each theme suggests a filter until the user picks one.
  if (!state.filterChosen && theme.filter !== state.filter) {
    applyFilter(theme.filter);
    return;
  }
  syncPickers();
  renderStrip();
}

function applyBackground(backgroundId) {
  state.background = backgroundId;
  document.body.dataset.background = backgroundId;
  syncPickers();
  renderStrip();
}

function applyFilter(filterId) {
  state.filter = filterId;
  const filter = FILTERS[filterId];
  el.camera.style.filter = filterCss(filter);
  el.softGlow.hidden = !filter.glow;
  el.softGlow.style.opacity = String(filter.glow || 0);
  syncPickers();
  renderResult();
}

function chooseFilter(filterId) {
  state.filterChosen = true;
  applyFilter(filterId);
}

function applyCuts(cuts) {
  if (state.run || state.loading || cuts === state.cuts) return;
  state.cuts = cuts;
  state.poses = pickPoses(cuts, state.poses.slice(0, cuts));
  syncPickers();
  renderPoseList();
  syncControls();
  if (state.shots.length) setStatus(`Your next strip will have ${cuts} cuts. Retake all or upload to use it.`);
}

// ---- Poses ----

const poseReady = (index) => POSES[index].status === "ready";

function shuffled(items) {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Random poses without repeats, after the ones to keep. Poses whose picture
// failed to load are used only when there are not enough others.
function pickPoses(count, keep = []) {
  const rest = shuffled(POSES.map((_, i) => i).filter((i) => !keep.includes(i)));
  const failed = (i) => POSES[i].status === "failed";
  return [...keep, ...rest.filter((i) => !failed(i)), ...rest.filter(failed)].slice(0, count);
}

function shufflePoses() {
  if (state.run || state.loading) return;
  state.poses = pickPoses(state.cuts);
  loadPoses(); // retries failed pictures
  renderPoseList();
}

async function loadPose(pose) {
  if (pose.status === "loading" || pose.status === "ready") return;
  pose.status = "loading";
  try {
    const image = new Image();
    image.src = pose.src;
    await image.decode();
    pose.image = image;
    pose.status = "ready";
  } catch {
    pose.status = "failed";
  }
  renderPoseList();
  updateGuide();
  syncReferenceToggle();
  // The last picture a two-column strip was waiting for
  if (referencesOn() && state.shotPoses.some((i) => POSES[i] === pose)) renderStrip();
}

const loadPoses = () => POSES.forEach(loadPose);

function renderPoseList() {
  el.poseList.replaceChildren(
    ...state.poses.map((index, i) => {
      const item = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = `${i + 1}. ${POSES[index].name}`;
      if (poseReady(index)) {
        const image = document.createElement("img");
        image.src = POSES[index].src;
        image.alt = "";
        item.append(image);
      }
      item.append(name);
      return item;
    })
  );
}

// Shows the reference for the current cut beside the camera. Without it, a
// text prompt appears on the preview instead.
function updateGuide() {
  const { run } = state;
  const visible = Boolean(run) && state.guide && poseReady(run.pose);
  el.poseGuide.hidden = !visible;
  el.booth.classList.toggle("has-guide", visible);
  if (visible) {
    el.poseImage.src = POSES[run.pose].src;
    el.poseCaption.textContent = POSES[run.pose].name;
  }
  if (!run || run.index === null) {
    el.posePrompt.hidden = true;
    el.poseLive.textContent = "";
    return;
  }
  const text = state.guide ? POSES[run.pose].name : `Cut ${run.index + 1}: your own pose`;
  el.posePrompt.textContent = text;
  el.posePrompt.hidden = visible;
  el.poseLive.textContent = text; // always rendered, so screen readers catch the change
}

const referencesReady = () => state.shotPoses.length > 0 && state.shotPoses.every(poseReady);
const referencesOn = () => state.includeReferences && referencesReady();

function syncReferenceToggle() {
  const ready = referencesReady();
  const failed = state.shotPoses.some((i) => POSES[i].status === "failed");
  el.referenceToggle.disabled = !ready;
  el.referenceToggle.checked = referencesOn();
  el.referenceHint.textContent = ready
    ? "Poses on the left, your photos on the right."
    : failed
      ? "The pose pictures couldn’t be loaded."
      : "Loading the pose pictures…";
}

// ---- UI sync ----

// retaking: every cut but the current one is already finished.
function renderDots(total, done, current = -1, retaking = false) {
  let label = "Shooting progress: ";
  if (retaking) label += `retaking cut ${current + 1} of ${total}`;
  else label += `${done} of ${total} cuts done${current >= 0 ? `, taking cut ${current + 1}` : ""}`;
  el.progressDots.replaceChildren(
    ...Array.from({ length: total }, (_, i) => {
      const dot = document.createElement("span");
      dot.className = "dot";
      if (i === current) dot.classList.add("current");
      else if (retaking || i < done) dot.classList.add("done");
      return dot;
    })
  );
  el.progressDots.setAttribute("role", "img");
  el.progressDots.setAttribute("aria-label", label);
}

let thumbs = []; // the retake button of each cut
const thumbLabel = (i) => `${replacesByUpload() ? "Replace" : "Retake"} cut ${i + 1}`;

function syncControls() {
  const shooting = Boolean(state.run);
  const busy = shooting || state.loading;
  const hasResult = state.shots.length > 0;

  cutsPicker.setDisabled(busy);
  el.shuffleButton.disabled = busy;
  el.setupStyle.hidden = hasResult;

  el.startButton.textContent = shooting ? "Cancel" : "Start shooting";
  el.startButton.classList.toggle("is-cancel", shooting);
  el.startButton.hidden = hasResult && !shooting;
  el.startButton.disabled = state.loading;
  el.retakeButton.hidden = !hasResult || shooting;
  el.retakeButton.disabled = busy;

  thumbs.forEach((thumb, i) => {
    thumb.disabled = busy;
    thumb.setAttribute("aria-label", thumbLabel(i));
  });
  if (hasResult) {
    el.resultHint.textContent = replacesByUpload()
      ? "Tap a photo to replace just that cut."
      : "Tap a photo to retake just that cut.";
  }

  el.uploadInput.disabled = busy;
  el.uploadInput.multiple = state.replaceIndex === null;
  el.uploadLabel.classList.toggle("is-disabled", busy);
  el.uploadLabel.textContent =
    state.replaceIndex === null ? `Upload ${state.cuts} photos` : `Upload cut ${state.replaceIndex + 1}`;
  el.cancelReplaceButton.hidden = state.replaceIndex === null || busy;

  el.stage.classList.toggle("is-live", shooting);
  el.stagePlaceholder.hidden = shooting;
  updateGuide();
  if (!shooting) {
    el.countdown.hidden = true;
    renderDots(state.shots.length || state.cuts, state.shots.length);
  }
}

function setReplaceIndex(index) {
  state.replaceIndex = index;
  syncControls();
}

function exitReplaceMode() {
  const index = state.replaceIndex;
  if (index === null || state.run || state.loading) return;
  setReplaceIndex(null);
  setStatus("Replacement cancelled. Your photo is unchanged.");
  const thumb = thumbs[index];
  if (thumb) thumb.focus(); // also scrolls back to the cut
}

// ---- Result ----

const RENDER_ERROR = "The strip couldn’t be drawn. Close other apps or tabs, then pick a theme or filter again.";

let renderTimer = 0;

// Throws if the browser cannot draw, leaving stripReady false so that saving
// retries instead of exporting a half-drawn strip.
function paintStrip() {
  clearTimeout(renderTimer);
  renderTimer = 0;
  state.stripReady = false;
  state.stripBlob = null;
  state.stripEncoded = false;
  const withReferences = referencesOn();
  try {
    drawStrip(el.stripCanvas, {
      shots: state.shots,
      references: withReferences ? state.shotPoses.map((i) => POSES[i].image) : null,
      themeId: state.theme,
      backgroundId: state.background,
      filterId: state.filter,
      caption: el.captionInput.value.trim(),
      date: state.shotDate,
    });
  } catch (error) {
    releaseCanvas(el.stripCanvas);
    throw error;
  }
  state.stripReady = true;
  el.stripCanvas.dataset.cuts = String(state.shots.length);
  el.stripCanvas.setAttribute("role", "img");
  el.stripCanvas.setAttribute(
    "aria-label",
    `${THEMES[state.theme].label} photo strip, ${state.shots.length} cuts${withReferences ? " with pose references" : ""}`
  );
}

function renderStrip() {
  if (!state.shots.length) return;
  try {
    paintStrip();
  } catch (error) {
    console.error(error);
    setStatus(RENDER_ERROR, "error");
    return;
  }
  if (el.statusMessage.textContent === RENDER_ERROR) setStatus("");
  // Encode early: browsers only open the share sheet shortly after a tap.
  if (!state.canShare) return;
  const encoding = getStripBlob();
  encoding.catch(() => { if (state.stripBlob === encoding) state.stripBlob = null; });
  photoFiles();
}

function renderThumbs() {
  thumbs = [];
  el.thumbRow.replaceChildren(
    ...state.shots.map((shot, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "thumb";
      button.setAttribute("aria-label", thumbLabel(i));
      const canvas = makeCanvas(240, 180);
      try {
        context2d(canvas).drawImage(filteredCell(shot, state.filter), 0, 0, 240, 180);
      } catch (error) {
        console.error(error); // the numbered button still works without its picture
      }
      const number = document.createElement("span");
      number.textContent = String(i + 1);
      button.append(canvas, number);
      button.disabled = Boolean(state.run) || state.loading;
      button.addEventListener("click", () => retakeCut(i));
      thumbs.push(button);

      const share = document.createElement("button");
      share.type = "button";
      share.className = "share-cut";
      share.textContent = "Share";
      share.setAttribute("aria-label", `Share photo ${i + 1}`);
      onSaveClick(share, () => sharePhoto(i));

      const cut = document.createElement("div");
      cut.className = "cut";
      cut.append(button, share);
      return cut;
    })
  );
}

function renderResult() {
  if (!state.shots.length) return;
  renderStrip();
  renderThumbs();
}

function showResult(shots, date, poses) {
  const previous = state.shots;
  state.shots = shots;
  state.shotDate = date;
  state.shotPoses = poses;
  releaseUnusedShots(previous);
  el.resultSection.hidden = false;
  el.shareFallback.hidden = true;
  syncReferenceToggle();
  renderResult();
  syncControls();
  el.resultSection.tabIndex = -1;
  el.resultSection.focus({ preventScroll: true });
  scrollToElement(el.resultSection, "start");
}

// ---- Sound ----

let audio = null;

// Must run inside a tap so mobile browsers allow sound.
function unlockAudio() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!audio && AudioContextClass) audio = new AudioContextClass();
    if (audio && audio.state !== "running") audio.resume().catch(() => {});
  } catch {
    audio = null;
  }
}

function beep(frequency, seconds) {
  if (!audio || audio.state !== "running") return;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const now = audio.currentTime;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + seconds);
}

// ---- Camera ----

class BoothError extends Error {
  constructor(message, blocked = false) {
    super(message);
    this.blocked = blocked; // retrying the camera right away will not help
  }
}

const UPLOAD_HINT = "You can also make a strip by uploading photos below.";
const HIDDEN_MESSAGE = "Shooting stopped because you left the page. Start again when you’re ready.";
const DONE_MESSAGE = "All done. Try another theme, background or filter.";

function cameraError(error) {
  switch (error && error.name) {
    case "NotAllowedError":
    case "SecurityError":
      return new BoothError(`Camera access is off. Allow it in your browser settings. ${UPLOAD_HINT}`, true);
    case "NotFoundError":
    case "OverconstrainedError":
      return new BoothError(`No usable camera was found. ${UPLOAD_HINT}`, true);
    case "NotReadableError":
    case "AbortError":
      return new BoothError(`Another app may be using the camera. Close it and try again. ${UPLOAD_HINT}`);
    default:
      return new BoothError(`The camera couldn’t be started. ${UPLOAD_HINT}`);
  }
}

// Settles with the promise, or rejects as soon as the shoot is cancelled.
function abortable(promise, signal) {
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(new Error("cancelled"));
    if (signal.aborted) return onAbort();
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const pause = (ms, signal) => abortable(wait(ms), signal);

const stopStream = (stream) => stream.getTracks().forEach((track) => track.stop());

async function openCamera(run) {
  if (!window.isSecureContext) {
    throw new BoothError(`The camera only works over HTTPS. ${UPLOAD_HINT}`, true);
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new BoothError(`This browser can’t use the camera. Try Safari or Chrome. ${UPLOAD_HINT}`, true);
  }

  const request = navigator.mediaDevices
    .getUserMedia({
      audio: false,
      video: { facingMode: "user", width: { ideal: 1920 }, height: { ideal: 1440 } },
    })
    .then((stream) => {
      // Permission may be granted after the user has cancelled or left the page.
      if (document.hidden) cancelRun(run, HIDDEN_MESSAGE);
      if (run.signal.aborted) stopStream(stream);
      else run.stream = stream;
    });

  try {
    await abortable(request, run.signal);
    for (const track of run.stream.getVideoTracks()) {
      track.addEventListener("ended", () => cancelRun(run, "Shooting stopped because the camera disconnected."));
    }
    el.camera.srcObject = run.stream;
    await abortable(el.camera.play(), run.signal);
    for (let i = 0; !el.camera.videoWidth || el.camera.readyState < 2; i++) {
      if (i > 100) throw new Error("no video frames");
      await pause(60, run.signal);
    }
  } catch (error) {
    throw run.signal.aborted ? error : cameraError(error);
  }
}

// A call or another app can mute or freeze the camera mid-shoot, which would
// otherwise capture a black or stale picture.
function assertCameraReady(run) {
  const [track] = run.stream.getVideoTracks();
  const live = track && track.readyState !== "ended" && !track.muted && track.enabled !== false;
  const { videoWidth, videoHeight, readyState, paused } = el.camera;
  if (!live || !videoWidth || !videoHeight || readyState < 2 || paused) {
    throw new BoothError(`The camera picture froze, so the photo wasn’t taken. Please try again. ${UPLOAD_HINT}`);
  }
}

// Center-crops to 4:3, the same framing as the object-fit: cover preview.
function cropToShot(source, width, height, mirror) {
  const { shotWidth, shotHeight } = CONFIG;
  const canvas = makeCanvas(shotWidth, shotHeight);
  try {
    const ctx = context2d(canvas);
    const scale = Math.min(width / shotWidth, height / shotHeight);
    const sw = shotWidth * scale;
    const sh = shotHeight * scale;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#ffffff"; // behind transparent uploads
    ctx.fillRect(0, 0, shotWidth, shotHeight);
    if (mirror) {
      ctx.translate(shotWidth, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(source, (width - sw) / 2, (height - sh) / 2, sw, sh, 0, 0, shotWidth, shotHeight);
    return canvas;
  } catch (error) {
    releaseCanvas(canvas);
    throw error;
  }
}

function restartAnimation(element) {
  element.style.animation = "none";
  void element.offsetWidth;
  element.style.animation = "";
}

async function shootCut(index, pose, run) {
  const { signal } = run;
  run.pose = pose;
  run.index = index;
  updateGuide();
  await pause(900, signal);

  el.countdown.hidden = false;
  for (let left = CONFIG.timerSeconds; left > 0; left--) {
    el.countdown.textContent = String(left);
    restartAnimation(el.countdown);
    beep(880, 0.09);
    await pause(1000, signal);
  }
  el.countdown.hidden = true;

  assertCameraReady(run);
  const shot = cropToShot(el.camera, el.camera.videoWidth, el.camera.videoHeight, true);
  beep(1320, 0.16);
  el.flash.hidden = false;
  restartAnimation(el.flash);
  try {
    await pause(500, signal);
  } catch (error) {
    releaseCanvas(shot);
    throw error;
  } finally {
    el.flash.hidden = true;
  }
  return shot;
}

function cancelRun(run, message) {
  if (state.run !== run || run.signal.aborted) return;
  run.message = message;
  run.controller.abort();
}

// Shoots the given cut positions, then swaps in the new strip. Existing shots
// stay untouched if the shoot is cancelled or fails.
async function shoot(indices, baseShots) {
  if (state.run || state.loading) return;
  const retaking = indices.length === 1;
  const total = retaking ? baseShots.length : indices.length;
  const poses = retaking ? state.shotPoses : state.poses.slice();
  const shots = baseShots.slice();
  const controller = new AbortController();
  const run = {
    controller,
    signal: controller.signal,
    stream: null,
    wakeLock: null,
    message: "",
    pose: poses[indices[0]], // shown while the camera starts
    index: null, // set once the cut begins
  };
  let failure = null;

  state.run = run;
  state.replaceIndex = null;
  unlockAudio();
  syncControls();
  if (retaking) renderDots(total, total - 1, indices[0], true);
  else renderDots(total, 0);
  setStatus("Starting the camera. If your browser asks, choose Allow.");
  scrollToElement(el.booth, "start");

  try {
    await openCamera(run);
    state.cameraBlocked = false;
    if (navigator.wakeLock) {
      navigator.wakeLock.request("screen").then(
        (lock) => {
          if (state.run === run) run.wakeLock = lock;
          else lock.release().catch(() => {});
        },
        () => {}
      );
    }
    for (const [n, index] of indices.entries()) {
      renderDots(total, retaking ? total - 1 : n, index, retaking);
      setStatus(retaking ? `Retaking cut ${index + 1}` : `Cut ${index + 1} of ${total}`);
      shots[index] = await shootCut(index, poses[index], run);
    }
  } catch (error) {
    failure = error;
    shots.filter((shot) => !baseShots.includes(shot)).forEach(releaseShot);
  } finally {
    if (run.stream) stopStream(run.stream);
    if (run.wakeLock) run.wakeLock.release().catch(() => {});
    el.camera.srcObject = null;
    state.run = null;
  }

  if (!failure) {
    setStatus(DONE_MESSAGE);
    if (!retaking) state.fromUpload = false;
    showResult(shots, retaking ? state.shotDate : new Date(), poses);
    return;
  }

  if (run.signal.aborted) {
    syncControls();
    setStatus(run.message);
    return;
  }
  const known = failure instanceof BoothError;
  if (!known) console.error(failure);
  state.cameraBlocked = known && failure.blocked;
  syncControls();
  if (retaking) {
    setReplaceIndex(indices[0]);
    setStatus(
      `${known ? failure.message.replace(UPLOAD_HINT, "") : "Something went wrong while shooting. "}` +
        `Tap “Upload cut ${indices[0] + 1}” to use a photo instead.`,
      "error"
    );
  } else {
    setStatus(known ? failure.message : `Something went wrong while shooting. Please try again. ${UPLOAD_HINT}`, "error");
  }
}

function startShoot() {
  shoot(Array.from({ length: state.cuts }, (_, i) => i), []);
}

function retakeCut(index) {
  if (state.run || state.loading) return;
  if (replacesByUpload()) {
    setReplaceIndex(index);
    setStatus(`Choose one photo to replace cut ${index + 1}, or tap “Cancel replacement”.`);
    el.uploadInput.click();
    // Not every browser reports a closed picker, so leave the way out in view.
    scrollToElement(el.cancelReplaceButton, "center");
    return;
  }
  shoot([index], state.shots);
}

// ---- Uploads ----

async function shotFromFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return cropToShot(image, image.naturalWidth, image.naturalHeight, false);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function handleUpload() {
  const files = Array.from(el.uploadInput.files);
  el.uploadInput.value = ""; // allow choosing the same files again
  if (!files.length || state.run || state.loading) return;

  const replaceIndex = state.replaceIndex;
  const replacing = replaceIndex !== null;
  const needed = replacing ? 1 : state.cuts;
  if (files.length !== needed) {
    setStatus(`You chose ${files.length} photo${files.length === 1 ? "" : "s"}, but ${needed} ${needed === 1 ? "is" : "are"} needed. Please select exactly ${needed} at once.`, "error");
    return;
  }

  state.loading = true;
  syncControls();
  setStatus("Loading your photos…");
  let shots = null;
  const loaded = [];
  try {
    for (const file of files) loaded.push(await shotFromFile(file)); // one at a time to save memory
    shots = replacing ? state.shots.map((shot, i) => (i === replaceIndex ? loaded[0] : shot)) : loaded;
  } catch (error) {
    console.error(error);
    loaded.forEach(releaseShot);
  }
  state.loading = false;

  if (!shots) {
    syncControls();
    setStatus("One of the photos couldn’t be opened. Please choose JPG or PNG files.", "error");
    return;
  }
  state.replaceIndex = null;
  if (!replacing) state.fromUpload = true;
  setStatus(DONE_MESSAGE);
  if (replacing) showResult(shots, state.shotDate, state.shotPoses);
  else showResult(shots, new Date(), state.poses.slice());
}

// ---- Downloads and sharing ----

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("PNG encoding failed"))), "image/png");
  });
}

function getStripBlob() {
  // Include a caption typed just now, or retry a drawing that failed.
  if (renderTimer || !state.stripReady) paintStrip();
  if (!state.stripBlob) {
    const encoding = canvasToBlob(el.stripCanvas);
    state.stripBlob = encoding;
    encoding.then(
      () => { if (state.stripBlob === encoding) state.stripEncoded = true; },
      () => { if (state.stripBlob === encoding) state.stripBlob = null; }
    );
  }
  return state.stripBlob;
}

function fileName(suffix = "") {
  return `life-four-cuts-${formatDate(state.shotDate, "")}${suffix}.png`;
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000); // iOS reads the blob late
}

function canShareFiles(files) {
  try {
    return Boolean(navigator.share && navigator.canShare && navigator.canShare({ files }));
  } catch {
    return false;
  }
}

// Returns false when the caller should fall back. waited: the files were still
// encoding at the tap, so the browser may want a fresh one.
async function shareFiles(files, waited = false) {
  if (!canShareFiles(files)) return false;
  try {
    await navigator.share({ files });
    return true;
  } catch (error) {
    if (waited && error.name === "NotAllowedError") {
      setStatus("Your photos are ready. Tap the button once more.");
      return true;
    }
    return error.name === "AbortError"; // closed the sheet on purpose
  }
}

const pngFile = (blob, name) => new File([blob], name, { type: "image/png" });

async function downloadStrip() {
  downloadBlob(await getStripBlob(), fileName());
  setStatus("Strip downloaded.");
}

async function shareStrip() {
  if (state.canShare) {
    const waited = Boolean(renderTimer) || !state.stripEncoded;
    const blob = await getStripBlob();
    if (await shareFiles([pngFile(blob, fileName())], waited)) return;
  }
  el.shareFallback.hidden = false;
  setStatus("Sharing isn’t available here. Save the image or copy the booth link instead.");
  scrollToElement(el.shareFallback, "nearest");
}

// Copies the address of the booth itself; the photos exist only on this device.
async function copyLink() {
  const link = window.location.href.split("#")[0];
  try {
    await navigator.clipboard.writeText(link);
    setStatus("Booth link copied.");
  } catch {
    setStatus(`Copy this link: ${link}`);
  }
}

// Entries a tapped save or share is waiting for. They are tracked apart from
// state.photos, which a filter change replaces while the save still runs.
const photoSaves = new Set();

// Frees the given cuts, except those on the current strip or still needed by a
// save; that save calls this again once it is done with them.
function releaseUnusedShots(shots) {
  const inUse = new Set(state.shots);
  for (const entry of photoSaves) entry.shots.forEach((shot) => inUse.add(shot));
  shots.filter((shot) => !inUse.has(shot)).forEach(releaseShot);
}

async function encodePhotos(entry) {
  const files = [];
  for (const [i, shot] of entry.shots.entries()) {
    await wait(0); // let the page repaint between cuts
    if (state.photos !== entry && !photoSaves.has(entry)) throw new Error("photos outdated");
    const canvas = renderFiltered(shot, entry.filter, CONFIG.shotWidth, CONFIG.shotHeight);
    try {
      files.push(pngFile(await canvasToBlob(canvas), fileName(`-${i + 1}`)));
    } finally {
      releaseCanvas(canvas);
    }
  }
  return files;
}

// Cached PNGs of the individual cuts. They depend only on the cuts and the
// filter, so theme, background and caption changes keep them.
function photoFiles() {
  const { shots, filter, photos } = state;
  if (photos && photos.shots === shots && photos.filter === filter) return photos;
  const entry = { shots, filter, ready: false, files: null };
  state.photos = entry;
  entry.files = encodePhotos(entry);
  entry.files.then(
    () => { entry.ready = true; },
    () => { if (state.photos === entry) state.photos = null; }
  );
  return entry;
}

const PREPARING = "Preparing your photos…";
const clearPreparing = () => { if (el.statusMessage.textContent === PREPARING) setStatus(""); };

// The PNGs for the cuts and filter at the time of the tap, whatever changes
// while they are being encoded.
async function photosForSave() {
  const entry = photoFiles();
  const waited = !entry.ready;
  photoSaves.add(entry);
  try {
    if (waited) setStatus(PREPARING);
    return { files: await entry.files, waited };
  } finally {
    photoSaves.delete(entry);
    releaseUnusedShots(entry.shots); // cuts replaced while encoding
  }
}

async function downloadPhotos() {
  const { files, waited } = await photosForSave();
  // iOS handles several downloads in a row poorly; its share sheet saves them all.
  if (isIOS && (await shareFiles(files, waited))) {
    clearPreparing();
    return;
  }
  for (const file of files) {
    downloadBlob(file, file.name);
    await wait(400); // browsers drop downloads fired back to back
  }
  setStatus(`${files.length} photos downloaded.`);
}

async function sharePhoto(index) {
  const { files, waited } = await photosForSave();
  const file = files[index];
  if (await shareFiles([file], waited)) {
    clearPreparing();
    return;
  }
  downloadBlob(file, file.name);
  setStatus(`Sharing isn’t available here, so photo ${index + 1} was downloaded instead.`);
}

function onSaveClick(button, action) {
  button.addEventListener("click", async () => {
    button.disabled = true;
    const encoding = state.stripBlob;
    try {
      await action();
    } catch (error) {
      console.error(error);
      if (state.stripBlob === encoding) state.stripBlob = null;
      state.photos = null;
      setStatus("That didn’t work. Please try again.", "error");
    } finally {
      button.disabled = false;
    }
  });
}

// ---- Wire up ----

const optionsFrom = (map, swatch = false) =>
  Object.entries(map).map(([value, { label }]) => ({ value, label, swatch }));

const cutsPicker = createPicker(
  el.cutsPicker,
  CONFIG.cutOptions.map((value) => ({ value, label: String(value) })),
  () => state.cuts,
  applyCuts
);

function init() {
  for (const container of [el.themePicker, el.resultThemePicker]) {
    createPicker(container, optionsFrom(THEMES), () => state.theme, applyTheme);
  }
  for (const container of [el.backgroundPicker, el.resultBackgroundPicker]) {
    createPicker(container, optionsFrom(BACKGROUNDS, true), () => state.background, applyBackground);
  }
  for (const container of [el.filterPicker, el.resultFilterPicker]) {
    createPicker(container, optionsFrom(FILTERS), () => state.filter, chooseFilter);
  }

  el.shuffleButton.addEventListener("click", shufflePoses);
  el.guideToggle.checked = state.guide; // browsers may restore an old value on reload
  el.guideToggle.addEventListener("change", () => {
    state.guide = el.guideToggle.checked;
    updateGuide();
  });
  el.referenceToggle.addEventListener("change", () => {
    state.includeReferences = el.referenceToggle.checked;
    renderStrip();
  });

  el.captionInput.addEventListener("input", () => {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(renderStrip, 250);
  });
  el.captionInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) el.captionInput.blur();
  });

  el.startButton.addEventListener("click", () => {
    if (state.run) cancelRun(state.run, "Shooting cancelled.");
    else startShoot();
  });
  el.retakeButton.addEventListener("click", startShoot);
  el.uploadInput.addEventListener("change", handleUpload);
  el.uploadInput.addEventListener("cancel", exitReplaceMode);
  el.cancelReplaceButton.addEventListener("click", exitReplaceMode);

  onSaveClick(el.shareButton, shareStrip);
  onSaveClick(el.downloadStripButton, downloadStrip);
  onSaveClick(el.downloadPhotosButton, downloadPhotos);
  onSaveClick(el.fallbackDownloadButton, downloadStrip);
  onSaveClick(el.copyLinkButton, copyLink);
  state.canShare = typeof File === "function" && canShareFiles([pngFile(new Blob(["x"]), "test.png")]);
  // On iOS only the share sheet can save to the Photos app.
  if (state.canShare && isIOS) el.shareButton.textContent = "Share or save to Photos";

  // Phones freeze the camera in the background, so stop instead of capturing a stale frame.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.run) cancelRun(state.run, HIDDEN_MESSAGE);
  });
  window.addEventListener("pagehide", () => {
    if (state.run) cancelRun(state.run, "Shooting stopped.");
  });

  state.poses = pickPoses(state.cuts);
  renderPoseList();
  loadPoses();
  applyBackground(state.background);
  applyFilter(state.filter);
  applyTheme(state.theme);
  syncReferenceToggle();
  syncControls();
}

init();
