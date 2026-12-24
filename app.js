// Photoria — online photo booth
// Scaffold by Muse; core booth logic implemented by Claude Code,
// reviewed and tested by Codex.

"use strict";

// ---- Config ----
const CONFIG = {
  cuts: 4, // always four
  timerSeconds: 3,
  caption: "Merry Christmas", // fixed under the photos on every strip
  defaultFilter: "natural",
  defaultBackground: "midnight",
  shotWidth: 1200, // each stored cut, 4:3
  shotHeight: 900,
  developMs: 1500, // same length as the develop animation in styles.css
};

// ---- Languages ----

const LANGUAGES = ["en", "ko"];
const LANGUAGE_KEY = "photoria-language"; // localStorage

// Every text in the interface: [English, Korean]. index.html refers to these
// keys in its data-i18n attributes; names of frames, filters and backgrounds
// are looked up as "frame.<id>", "filter.<id>" and "background.<id>".
const STRINGS = {
  description: ["Online photo booth with 4 cuts.", "4컷 온라인 포토부스."],

  // Header
  language: ["Language", "언어"],

  // Booth
  booth: ["Photo booth", "포토부스"],
  start: ["Shoot", "촬영"],
  cancel: ["Cancel", "취소"],
  progress: ["{done} of {total} cuts done", "{total}컷 중 {done}컷 완료"],
  progressTaking: ["Taking cut {cut} of {total}", "{total}컷 중 {cut}번째 컷 촬영 중"],

  // Result
  resultLabel: ["Your strip", "완성된 사진"],
  developing: ["Developing…", "인화 중…"],
  save: ["Save", "저장"],
  share: ["Share", "공유"],
  downloadStrip: ["Download strip", "사진 저장"],
  downloadPhotos: ["Download photos", "한 컷씩 저장"],
  shareFallback: [
    "This browser can’t share images. Save the image, or copy the booth link (without photos).",
    "이 브라우저는 이미지 공유가 안 돼요. 이미지를 저장하거나 포토부스 링크(사진 제외)를 복사하세요.",
  ],
  saveImage: ["Save image", "이미지 저장"],
  copyLink: ["Copy booth link", "링크 복사"],
  frame: ["Frame", "프레임"],
  filter: ["Filter", "필터"],
  background: ["Background", "배경"],
  retakePhotos: ["Retake photos", "사진 다시 찍기"],
  stripLabel: ["Photo strip, {cuts} cuts", "{cuts}컷 사진"],

  // Status messages
  startingCamera: ["Allow the camera if asked", "카메라를 허용해 주세요"],
  done: ["Done", "완료"],
  shootCancelled: ["Cancelled", "취소됨"],
  shootStopped: ["Stopped", "중단됨"],
  shootHidden: ["Stopped because you left the page.", "페이지를 벗어나 중단됐어요."],
  preparing: ["Preparing photos…", "사진 준비 중…"],
  tapAgain: ["Photos ready. Tap again.", "사진 준비 완료. 다시 눌러 주세요."],
  stripDownloaded: ["Strip saved", "사진 저장 완료"],
  photosDownloaded: ["{count} photos saved", "사진 {count}장 저장 완료"],
  shareUnavailable: ["Sharing isn’t available here.", "여기서는 공유할 수 없어요."],
  linkCopied: ["Link copied", "링크 복사 완료"],
  copyThisLink: ["Copy this link: {link}", "이 링크를 복사하세요: {link}"],

  // Errors
  cameraDenied: [
    "Camera access is off. Allow it in your browser settings.",
    "카메라 권한이 꺼져 있어요. 브라우저 설정에서 허용해 주세요.",
  ],
  cameraMissing: ["No camera found. Connect one or use your phone.", "카메라가 없어요. 카메라를 연결하거나 휴대폰에서 열어 주세요."],
  cameraBusy: ["Another app may be using the camera. Close it and try again.", "다른 앱이 카메라를 쓰는 중일 수 있어요. 닫고 다시 시도해 주세요."],
  cameraFailed: ["The camera didn’t start. Try again.", "카메라를 켜지 못했어요. 다시 시도해 주세요."],
  cameraInsecure: ["The camera needs HTTPS. Open the https:// address.", "카메라는 HTTPS에서만 돼요. https:// 주소로 열어 주세요."],
  cameraUnsupported: ["This browser can’t use the camera. Try Safari or Chrome.", "이 브라우저는 카메라를 쓸 수 없어요. Safari나 Chrome에서 열어 주세요."],
  cameraFroze: ["The camera froze. Try again.", "카메라가 멈췄어요. 다시 시도해 주세요."],
  cameraDisconnected: ["The camera disconnected.", "카메라 연결이 끊겼어요."],
  shootFailed: ["Shooting failed. Try again.", "촬영하지 못했어요. 다시 시도해 주세요."],
  renderFailed: ["The strip couldn’t be drawn. Close other tabs, then pick a frame again.", "사진을 만들지 못했어요. 다른 탭을 닫고 프레임을 다시 골라 주세요."],
  actionFailed: ["That didn’t work. Try again.", "실패했어요. 다시 시도해 주세요."],

  "frame.facadearch": ["Facade Arch", "파사드 아치"],
  "frame.garland": ["Garland", "갈런드"],
  "frame.marquee": ["Marquee Lights", "전구 장식"],

  "filter.natural": ["Normal", "일반"],
  "filter.fuji": ["Fujifilm", "후지 필름"],
  "filter.mono": ["B/W", "B/W"],
  "filter.paint": ["Painting", "그림 스타일"],

  "background.evergreen": ["Evergreen", "에버그린"],
  "background.cranberry": ["Cranberry", "크랜베리"],
  "background.cream": ["Cream", "크림"],
  "background.champagne": ["Champagne Gold", "샴페인 골드"],
  "background.midnight": ["Midnight Navy", "미드나이트 네이비"],
};

// The pose phrases: [English, Korean]
const POSES = [
  ["Cup your cheeks", "꽃받침"],
  ["Peace sign", "브이"],
  ["Wink", "윙크"],
  ["Heart hands", "손 하트"],
  ["Tongue out", "메롱"],
  ["Kissy face", "뽀뽀 입술"],
  ["Two thumbs up", "쌍따봉"],
  ["Silly face", "웃긴 표정"],
  ["Cheek heart", "볼 하트"],
  ["Heart overhead", "머리 위 하트"],
  ["Finger heart", "손가락 하트"],
  ["Double peace", "양쪽 브이"],
  ["Peek-a-boo", "까꿍"],
  ["Poke your cheek", "볼 찌르기"],
  ["Chin on hand", "턱 괴기"],
  ["Tilt your head", "고개 기울이기"],
  ["Surprised", "놀란 표정"],
  ["Sleepy", "졸린 표정"],
  ["Fake angry", "화난 척"],
  ["Deadpan", "무표정"],
  ["Big laugh", "크게 웃기"],
  ["Hand over mouth", "입 가리기"],
  ["Shrug", "어깨 으쓱"],
  ["Arms crossed", "팔짱"],
  ["Wave", "손 흔들기"],
  ["Clap", "박수"],
  ["Fist pump", "주먹 불끈"],
  ["Finger guns", "손가락 총"],
  ["Call me", "전화 받는 척"],
  ["Finger glasses", "손가락 안경"],
  ["Bunny ears", "토끼 귀"],
  ["Cat paws", "고양이 발"],
];

function t(key, params = {}) {
  return STRINGS[key][LANGUAGES.indexOf(state.language)].replace(/\{(\w+)\}/g, (_, name) => params[name]);
}

// localStorage throws where the browser blocks site data.
function detectLanguage() {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (LANGUAGES.includes(saved)) return saved;
  } catch {
    // fall through to the browser language
  }
  return /^ko\b/i.test(navigator.language || "") ? "ko" : "en";
}

// ---- Strip geometry and type ----

// Strip geometry in canvas pixels, for four stacked cuts: 1080 x 3222.
const STRIP = { margin: 66, gap: 24, cellW: 948, cellH: 711, footer: 240 };

// Footer text centres, measured down from the end of the last cut. They leave
// room for lights along the bottom edge.
const FOOTER_ROWS = { mark: 54, caption: 106, date: 150, wordmark: 186 };

const WORDMARK = "PHOTORIA";

const HANGUL = '"Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic"';
const SERIF = `Didot, "Bodoni 72", Georgia, "Times New Roman", "AppleMyungjo", "Nanum Myeongjo", "Noto Serif KR", Batang, ${HANGUL}, serif`;
const MONO = `ui-monospace, Menlo, Consolas, "Courier New", ${HANGUL}, monospace`;

// ---- Canvas drawing helpers ----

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

function drawStar(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 ? r * 0.4 : r;
    const angle = (Math.PI * i) / 5 - Math.PI / 2;
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();
}

// weight may include a style, as in "italic 400"
function drawText(ctx, text, x, y, size, color, maxWidth, weight, family) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${family}`;
  const width = ctx.measureText(text).width;
  if (width > maxWidth) ctx.font = `${weight} ${Math.floor((size * maxWidth) / width)}px ${family}`;
  ctx.fillText(text, x, y);
}

// The outline of a picture, grown by `outset`. rise is the height of the arch
// at its top; 0 makes a rectangle.
function tracePicture(ctx, { x, y, w, h }, rise, outset = 0) {
  const left = x - outset;
  const right = x + w + outset;
  const top = y - outset;
  const bottom = y + h + outset;
  ctx.beginPath();
  ctx.moveTo(left, bottom);
  if (rise) {
    // Half an ellipse, as two Bézier curves
    const middle = (left + right) / 2;
    const shoulder = y + rise;
    const bendX = ((right - left) / 2) * 0.448;
    const bendY = (shoulder - top) * 0.448;
    ctx.lineTo(left, shoulder);
    ctx.bezierCurveTo(left, top + bendY, left + bendX, top, middle, top);
    ctx.bezierCurveTo(right - bendX, top, right, top + bendY, right, shoulder);
  } else {
    ctx.lineTo(left, top);
    ctx.lineTo(right, top);
  }
  ctx.lineTo(right, bottom);
  ctx.closePath();
}

// A lit bulb: two soft rings of light and a bright core
function drawBulb(ctx, x, y, r, ink) {
  fillCircle(ctx, x, y, r * 2.8, ink.halo);
  fillCircle(ctx, x, y, r * 1.8, ink.halo);
  fillCircle(ctx, x, y, r, ink.bulb);
}

// ---- Frame ornaments ----
// The painters used by FRAMES below. Every photo gets a gold double line; see
// paintFrame(). L comes from stripLayout().

const ARCH_RISE = 0.2; // of the picture height

// Hairline rules down each margin, like the pilasters of a grand facade
function drawColumns(ctx, L, ink) {
  const top = L.margin;
  const height = L.footerY - top;
  ctx.fillStyle = ink.line;
  for (const center of [L.margin * 0.42, L.width - L.margin * 0.42]) {
    ctx.fillRect(center - 0.75, top, 1.5, height);
  }
}

// A row of small arched windows over the footer text, drawn as hairlines
function drawWindowMark(ctx, L, ink) {
  for (let i = -2; i <= 2; i++) {
    const cell = { x: L.width / 2 + i * 44 - 6, y: L.footerY + FOOTER_ROWS.mark - 10, w: 12, h: 20 };
    tracePicture(ctx, cell, 4);
    ctx.strokeStyle = ink.line;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

// A fine double rule around the paper, with a few small lights set on it
function drawLightBorder(ctx, L, ink) {
  const outer = L.margin * 0.12;
  strokeBox(ctx, outer, outer, L.width - outer * 2, L.height - outer * 2, ink.line, 1.5);
  const inset = L.margin * 0.3;
  strokeBox(ctx, inset, inset, L.width - inset * 2, L.height - inset * 2, ink.line, 0.8);
  const points = [
    [inset, inset], [L.width - inset, inset], [L.width / 2, inset],
    [inset, L.height - inset], [L.width - inset, L.height - inset], [L.width / 2, L.height - inset],
  ];
  for (const [x, y] of points) drawBulb(ctx, x, y, 2.4, ink);
}

// Gilt rules: a heavier outer line and a fine inner one, with a small diamond at
// the middle of each side
function drawGiltFrame(ctx, L, ink) {
  const outer = L.margin * 0.12;
  strokeBox(ctx, outer, outer, L.width - outer * 2, L.height - outer * 2, ink.line, 2.2);
  const inset = L.margin * 0.3;
  strokeBox(ctx, inset, inset, L.width - inset * 2, L.height - inset * 2, ink.line, 0.9);
  const mids = [
    [L.width / 2, outer], [L.width / 2, L.height - outer],
    [outer, L.height / 2], [L.width - outer, L.height / 2],
  ];
  for (const [x, y] of mids) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = ink.line;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }
}

// A bracket with a curl at each end and a small ring at each corner of the rules
function drawCornerScrolls(ctx, L, ink) {
  const inset = L.margin * 0.3;
  const size = L.margin * 0.46;
  const corners = [
    [inset, inset, 1, 1], [L.width - inset, inset, -1, 1],
    [inset, L.height - inset, 1, -1], [L.width - inset, L.height - inset, -1, -1],
  ];
  ctx.strokeStyle = ink.line;
  ctx.lineWidth = 1.6;
  for (const [x, y, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x + sx * size, y);
    ctx.quadraticCurveTo(x, y, x, y + sy * size);
    ctx.stroke();
    fillCircle(ctx, x + sx * size, y, 2.2, ink.line);
    fillCircle(ctx, x, y + sy * size, 2.2, ink.line);
    ctx.beginPath();
    ctx.arc(x + sx * size * 0.3, y + sy * size * 0.3, size * 0.11, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// Greenery is a dark mass with warm lights on it: no outlines, no bows
const EVERGREEN = { leaves: ["#0b2418", "#1d4a33"], lights: "#ffe6a6" };

// One restrained swag along the top margin
function drawGarland(ctx, L, ink, { leaves, lights }) {
  const y0 = 12;
  const dip = 36;
  const control = { x: L.width / 2, y: y0 + dip * 2 };
  const point = (t) => ({
    x: L.width * t,
    y: (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * control.y + t * t * y0,
  });
  const drape = () => {
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.quadraticCurveTo(control.x, control.y, L.width, y0);
  };
  ctx.lineCap = "round";
  drape();
  ctx.strokeStyle = leaves[0];
  ctx.lineWidth = 16;
  ctx.stroke();
  ctx.strokeStyle = leaves[1];
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.lineCap = "butt";
  for (let i = 1; i < 12; i++) {
    const { x, y } = point(i / 12);
    drawBulb(ctx, x, y, 2, { bulb: lights, halo: ink.halo });
  }
}

// A star between two fine rules
function drawStarMark(ctx, L, ink) {
  const x = L.width / 2;
  const y = L.footerY + FOOTER_ROWS.mark;
  drawStar(ctx, x, y, 9, ink.line);
  ctx.fillRect(x - 120, y - 0.6, 84, 1.2);
  ctx.fillRect(x + 36, y - 0.6, 84, 1.2);
}

// The ink for dark or light paper. The background decides which one a strip uses.
const INKS = {
  dark: { ink: "#f6eedc", sub: "#e4c98e", line: "#d4b273", bulb: "#ffe9b8", halo: "rgba(255, 196, 110, 0.24)" },
  light: { ink: "#2a0b10", sub: "#5e1220", line: "#9c7a3e", bulb: "#d9a94e", halo: "rgba(190, 140, 60, 0.2)" },
};

// The three frames are ornaments only; the paper comes from BACKGROUNDS.
// Each has optionally arch, underlay() and decorate().
const FRAMES = [
  {
    id: "facadearch", arch: true, decorate: drawWindowMark,
    underlay(ctx, L, ink) {
      drawColumns(ctx, L, ink);
      drawGiltFrame(ctx, L, ink);
      drawCornerScrolls(ctx, L, ink);
    },
  },
  {
    id: "garland",
    underlay(ctx, L, ink) {
      drawGiltFrame(ctx, L, ink);
      drawCornerScrolls(ctx, L, ink);
    },
    decorate(ctx, L, ink) {
      drawGarland(ctx, L, ink, EVERGREEN);
      drawStarMark(ctx, L, ink);
    },
  },
  {
    id: "marquee", decorate: drawStarMark,
    underlay(ctx, L, ink) {
      drawLightBorder(ctx, L, ink);
      drawCornerScrolls(ctx, L, ink);
    },
  },
];

// Exactly five papers, all Christmas colours. dark: the paper is dark, so the ink is light.
const BACKGROUNDS = {
  evergreen: { color: "#1d4330", dark: true },
  cranberry: { color: "#7a1a2c", dark: true },
  cream: { color: "#f4ecda", dark: false },
  champagne: { color: "#e6cd98", dark: false },
  midnight: { color: "#17223a", dark: true },
};

// ---- Filters ----
// Four looks, in the order of the picker. Each has:
//   ops      CSS-style operations. The live camera preview uses them as CSS
//            filters; the capture uses ctx.filter, or the pixel fallback.
//   soften   (optional) shrink factor: the picture is shrunk by it and drawn
//            back up, which blurs the detail before the other steps.
//   pixels   (optional) a pass over the captured pixels, see fujiPixels and paintPixels.
// Filtered cuts are cached per cut and filter (filteredCell), so the pixel passes
// run once per change, not on every frame.
const FILTERS = {
  natural: { ops: [] },
  // Fujifilm, from the "Ilfordcolor 400 (Red shift)" recipe: Classic Negative, DR200,
  // Color Chrome strong, a warm red shift, clarity -2 and weak fine grain.
  fuji: { ops: [["contrast", 0.9], ["brightness", 1.04], ["saturate", 1.06], ["sepia", 0.06]], soften: 1.15, pixels: fujiPixels },
  mono: { ops: [["saturate", 0], ["contrast", 1.12], ["brightness", 1.04]] },
  paint: {
    ops: [["saturate", 1.4], ["contrast", 1.06], ["sepia", 0.22], ["brightness", 1.02]],
    soften: 5,
    pixels: paintPixels,
  },
};

const filterCss = (filter) => filter.ops.map(([name, k]) => `${name}(${k})`).join(" ") || "none";

// Fujifilm, per pixel:
//   DR200      lifted blacks (about 9 of 255) and a soft shoulder on the highlights
//   Color Chrome  chroma pushed hardest on blue, then red, for deep saturated colour
//   red shift  a warm lift in red and a drop in blue, strongest in the shadows
//   grain      fine, weak noise that shows most in the midtones
// Typed arrays clamp and round the result.
const FUJI_CHROMA = [1.12, 1.04, 1.2]; // red, green, blue
const FUJI_SHIFT = [6, 0, -8];
function fujiPixels(data) {
  const tone = (v) => 9 + v * 0.92 - 10 * (v / 255) ** 4;
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const warm = 1 - 0.5 * (lum / 255);
    const grain = (Math.random() - 0.5) * (4 + 4 * (1 - Math.abs(2 * (lum / 255) - 1)));
    const toned = tone(lum);
    for (let c = 0; c < 3; c++) {
      const v = data[i + c];
      data[i + c] = toned + (v - lum) * FUJI_CHROMA[c] + FUJI_SHIFT[c] * warm + grain;
    }
  }
}

// Painting: colours reduced to six steps per channel (blended 75% with the
// original so it stays soft), a warm amber cast and a gentle vignette. The
// softening comes from FILTERS.paint.soften in renderFiltered().
function paintPixels(data, width, height) {
  const step = 255 / 5;
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const far = cx * cx + cy * cy || 1; // squared distance from centre to a corner
  for (let p = 0, i = 0; i < data.length; p++, i += 4) {
    const x = p % width;
    const y = (p - x) / width;
    const edge = ((x - cx) ** 2 + (y - cy) ** 2) / far; // 0 at the centre, 1 at a corner
    const vignette = 1 - 0.3 * edge;
    for (let c = 0; c < 3; c++) {
      const v = data[i + c];
      const posterized = Math.round(v / step) * step;
      data[i + c] = (v * 0.25 + posterized * 0.75) * vignette;
    }
    data[i] += 10;
    data[i + 1] += 4;
    data[i + 2] -= 12;
  }
}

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
    let source = shot;
    if (filter.soften) {
      // Shrink and let the picture grow back: the detail goes soft, as in a painting.
      small = makeCanvas(Math.max(1, Math.round(width / filter.soften)), Math.max(1, Math.round(height / filter.soften)));
      const smallCtx = context2d(small);
      smallCtx.imageSmoothingQuality = "high";
      smallCtx.drawImage(shot, 0, 0, small.width, small.height);
      source = small;
    }
    const native = filter.ops.length > 0 && supportsCanvasFilter();
    if (native) ctx.filter = filterCss(filter);
    ctx.drawImage(source, 0, 0, width, height);
    if (native) {
      ctx.filter = "none";
    } else if (filter.ops.length) {
      const image = ctx.getImageData(0, 0, width, height);
      applyOpsToPixels(image.data, filter.ops);
      ctx.putImageData(image, 0, 0);
    }
    if (filter.pixels) {
      const image = ctx.getImageData(0, 0, width, height);
      filter.pixels(image.data, width, height);
      ctx.putImageData(image, 0, 0);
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

// One stacked column of cuts. cuts is CONFIG.cuts, except for the two-cut frame
// picker miniatures.
function stripLayout(cuts = CONFIG.cuts) {
  const { margin, gap, cellW, cellH, footer } = STRIP;
  const footerY = margin + cuts * cellH + (cuts - 1) * gap;
  return {
    width: margin + cellW + margin,
    height: footerY + footer,
    margin,
    footerY,
    cells: Array.from({ length: cuts }, (_, i) => ({ x: margin, y: margin + i * (cellH + gap), w: cellW, h: cellH })),
  };
}

// Everything on a strip except the pictures. paintCell(cell, i) adds those,
// clipped to the shape of the frame. caption: the text under the photos, or "" for none.
function paintFrame(ctx, L, { frameIndex, backgroundId, caption, date }, paintCell) {
  const style = FRAMES[frameIndex];
  const background = BACKGROUNDS[backgroundId];
  const ink = INKS[background.dark ? "dark" : "light"];

  ctx.fillStyle = background.color;
  ctx.fillRect(0, 0, L.width, L.height);
  if (style.underlay) {
    ctx.save();
    style.underlay(ctx, L, ink);
    ctx.restore();
  }

  L.cells.forEach((cell, i) => {
    const rise = style.arch ? cell.h * ARCH_RISE : 0;
    ctx.save();
    tracePicture(ctx, cell, rise);
    ctx.clip();
    paintCell(cell, i);
    ctx.restore();
    ctx.strokeStyle = ink.line;
    ctx.lineWidth = 2;
    tracePicture(ctx, cell, rise);
    ctx.stroke();
    ctx.lineWidth = 1;
    tracePicture(ctx, cell, rise, 6);
    ctx.stroke();
  });

  ctx.save();
  style.decorate(ctx, L, ink, date);
  ctx.restore();

  const cx = L.width / 2;
  const maxWidth = L.width - L.margin * 4;
  if (caption) drawText(ctx, caption, cx, L.footerY + FOOTER_ROWS.caption, 42, ink.ink, maxWidth, "italic 400", SERIF);
  drawText(ctx, formatDate(date, "."), cx, L.footerY + FOOTER_ROWS.date, 26, ink.sub, maxWidth, 400, MONO);
  drawText(ctx, WORDMARK, cx, L.footerY + FOOTER_ROWS.wordmark, 24, ink.ink, maxWidth, 700, SERIF);
}

// look: the frame, background, caption and date for paintFrame().
function drawStrip(canvas, { shots, filterId, ...look }) {
  const L = stripLayout();
  canvas.width = L.width; // also clears and resets the context
  canvas.height = L.height;
  const ctx = context2d(canvas);
  ctx.imageSmoothingQuality = "high";
  paintFrame(ctx, L, look, ({ x, y, w, h }, i) => {
    ctx.drawImage(filteredCell(shots[i], filterId), x, y, w, h);
  });
}

// A two-cut miniature with blank pictures and no caption, for the frame picker
function drawFramePreview(canvas, look) {
  const scale = 0.2;
  const L = stripLayout(2);
  canvas.width = L.width * scale;
  canvas.height = L.height * scale;
  const ctx = context2d(canvas);
  ctx.scale(scale, scale);
  paintFrame(ctx, L, { ...look, caption: "" }, ({ x, y, w, h }) => {
    ctx.fillStyle = "#c9c4ba";
    ctx.fillRect(x, y, w, h);
    // A simple head and shoulders
    fillCircle(ctx, x + w / 2, y + h * 0.42, h * 0.17, "#ece8df");
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h, h * 0.34, Math.PI, 0);
    ctx.fill();
  });
}

const twoDigits = (number) => String(number).padStart(2, "0");

function formatDate(date, separator) {
  return [date.getFullYear(), twoDigits(date.getMonth() + 1), twoDigits(date.getDate())].join(separator);
}

// ---- App state and elements ----

const $ = (id) => document.getElementById(id);

const el = {
  langEn: $("langEn"),
  langKo: $("langKo"),
  booth: $("booth"),
  boothFrame: $("boothFrame"),
  posePhrase: $("posePhrase"),
  stage: $("stage"),
  camera: $("camera"),
  stagePlaceholder: $("stagePlaceholder"),
  countdown: $("countdown"),
  flash: $("flash"),
  poseLive: $("poseLive"),
  progressDots: $("progressDots"),
  statusMessage: $("statusMessage"),
  startButton: $("startButton"),
  cancelButton: $("cancelButton"),
  retakeButton: $("retakeButton"),
  resultSection: $("resultSection"),
  stripPrint: $("stripPrint"),
  stripCanvas: $("stripCanvas"),
  shareButton: $("shareButton"),
  downloadStripButton: $("downloadStripButton"),
  downloadPhotosButton: $("downloadPhotosButton"),
  shareFallback: $("shareFallback"),
  fallbackDownloadButton: $("fallbackDownloadButton"),
  copyLinkButton: $("copyLinkButton"),
  resultStatus: $("resultStatus"),
  framePicker: $("framePicker"),
  resultFilterPicker: $("resultFilterPicker"),
  resultBackgroundPicker: $("resultBackgroundPicker"),
};

const state = {
  language: detectLanguage(),
  status: { key: "", params: {}, tone: "info" }, // see setStatus()
  progress: { done: 0, current: -1 }, // see setProgress()
  frame: 0, // index into FRAMES
  background: CONFIG.defaultBackground,
  filter: CONFIG.defaultFilter,
  poses: [], // indices into POSES for the next strip, one per cut
  shots: [], // raw, unfiltered 4:3 canvases of the finished strip
  shotDate: new Date(),
  run: null, // active shoot: { controller, signal, stream, wakeLock, message, pose, index }
  canShare: false, // the browser can share image files
  stripReady: false, // stripCanvas holds a complete drawing of the current strip
  stripBlob: null, // promise of the PNG for the current strip
  stripEncoded: false, // stripBlob has resolved
  photos: null, // encoded individual cuts, see photoFiles()
};

const isIOS =
  /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function scrollToElement(element, block) {
  element.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block });
}

// Keeps the key rather than the text, so that a language change can redo it.
// An empty key clears the message.
function setStatus(key, params = {}, tone = "info") {
  state.status = { key, params, tone };
  renderStatus();
}

function renderStatus() {
  const { key, params, tone } = state.status;
  for (const element of [el.statusMessage, el.resultStatus]) {
    element.textContent = key ? t(key, params) : "";
    element.dataset.tone = tone;
  }
}

// ---- Pickers ----

const pickers = []; // every picker, for syncPickers() and applyLanguage()

// options: { value, text } or { value, labelKey }, plus color for a swatch.
// current() reads the selected value.
function createPicker(container, options, current, onSelect) {
  const chips = options.map(({ value, text, color }) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = color ? "swatch" : "chip";
    if (color) chip.style.cssText = `--swatch: ${color}`;
    if (text) chip.textContent = text;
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
    relabel() {
      chips.forEach((chip, i) => {
        if (options[i].labelKey) chip.textContent = t(options[i].labelKey);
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

let framePreviews = []; // the canvas and name on each chip

function labelFrames() {
  FRAMES.forEach(({ id }, i) => {
    framePreviews[i].name.textContent = t(`frame.${id}`);
  });
}

// Shows the three frames, on the chosen background
function renderFramePicker() {
  labelFrames();
  if (!state.shots.length) return; // not on screen yet
  framePreviews.forEach(({ canvas }, i) => {
    try {
      drawFramePreview(canvas, {
        frameIndex: i,
        backgroundId: state.background,
        date: state.shotDate,
      });
    } catch (error) {
      console.error(error); // the named chip still works without its picture
    }
  });
}

function createFramePicker() {
  createPicker(el.framePicker, FRAMES.map((_, i) => ({ value: i })), () => state.frame, applyFrame);
  framePreviews = Array.from(el.framePicker.children, (chip) => {
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const name = document.createElement("span");
    chip.className = "frame-chip";
    chip.append(canvas, name);
    return { canvas, name };
  });
}

function applyFrame(index) {
  state.frame = index;
  renderFramePicker();
  syncPickers();
  renderStrip();
}

function applyBackground(backgroundId) {
  state.background = backgroundId;
  renderFramePicker();
  syncPickers();
  renderStrip();
}

function applyFilter(filterId) {
  state.filter = filterId;
  const filter = FILTERS[filterId];
  el.camera.style.filter = filterCss(filter);
  syncPickers();
  renderStrip();
}

// ---- Language switch ----

function chooseLanguage(language) {
  state.language = language;
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
  } catch {
    // the choice still lasts until the page is closed
  }
  applyLanguage();
}

// Rewrites every label from the current state, which itself stays untouched.
function applyLanguage() {
  document.documentElement.lang = state.language;
  el.langEn.setAttribute("aria-pressed", String(state.language === "en"));
  el.langKo.setAttribute("aria-pressed", String(state.language === "ko"));

  for (const node of document.querySelectorAll("[data-i18n]")) node.textContent = t(node.dataset.i18n);
  for (const node of document.querySelectorAll("[data-i18n-label]")) {
    node.setAttribute("aria-label", t(node.dataset.i18nLabel));
  }
  document.querySelector('meta[name="description"]').content = t("description");
  el.shareButton.textContent = t("share");

  pickers.forEach((picker) => picker.relabel());
  labelFrames();
  labelStrip();
  renderProgress();
  renderStatus();
  syncControls();
}

// ---- Poses ----

const poseName = (index) => POSES[index][LANGUAGES.indexOf(state.language)];

function shuffled(items) {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Random poses without repeats, and none of the excluded ones. There are 32, so
// up to 8 always remain after excluding a whole strip.
function pickPoses(count, exclude = []) {
  return shuffled(POSES.map((_, i) => i).filter((i) => !exclude.includes(i))).slice(0, count);
}

// The phrase under the camera: the current cut while shooting, otherwise the
// first cut of the next strip.
function updateGuide() {
  const { run } = state;
  const phrase = poseName(run ? run.pose : state.poses[0]);
  el.posePhrase.textContent = phrase;
  el.poseLive.textContent = run ? phrase : ""; // the card itself is hidden from screen readers
}

// ---- UI sync ----

function setProgress(done, current = -1) {
  state.progress = { done, current };
  renderProgress();
}

// One bulb per cut, lit once the cut is done
function renderProgress() {
  const { done, current } = state.progress;
  const total = CONFIG.cuts;
  const cut = current + 1;
  el.progressDots.replaceChildren(
    ...Array.from({ length: total }, (_, i) => {
      const dot = document.createElement("span");
      dot.className = "dot";
      if (i === current) dot.classList.add("current");
      else if (i < done) dot.classList.add("done");
      return dot;
    })
  );
  el.progressDots.setAttribute("role", "img");
  el.progressDots.setAttribute("aria-label", t(cut > 0 ? "progressTaking" : "progress", { total, done, cut }));
}

// The booth shows while shooting, and until the first strip exists. After that the
// result replaces it: the page cannot scroll back up to the booth.
function syncControls() {
  const shooting = Boolean(state.run);
  const showResult = state.shots.length > 0 && !shooting;

  el.booth.hidden = showResult;
  el.resultSection.hidden = !showResult;
  el.startButton.hidden = shooting;
  el.cancelButton.hidden = !shooting;
  el.retakeButton.disabled = shooting;

  el.stage.classList.toggle("is-live", shooting);
  el.stagePlaceholder.hidden = Boolean(state.run?.cameraReady);
  updateGuide();
  if (!shooting) {
    el.countdown.hidden = true;
    setProgress(state.shots.length);
  }
}

// ---- Result ----

// Throws if the browser cannot draw, leaving stripReady false so that saving
// retries instead of exporting a half-drawn strip.
function paintStrip() {
  state.stripReady = false;
  state.stripBlob = null;
  state.stripEncoded = false;
  try {
    drawStrip(el.stripCanvas, {
      shots: state.shots,
      frameIndex: state.frame,
      backgroundId: state.background,
      filterId: state.filter,
      caption: CONFIG.caption,
      date: state.shotDate,
    });
  } catch (error) {
    releaseCanvas(el.stripCanvas);
    throw error;
  }
  state.stripReady = true;
  labelStrip();
}

function labelStrip() {
  if (!state.shots.length) return;
  el.stripCanvas.setAttribute("role", "img");
  el.stripCanvas.setAttribute(
    "aria-label",
    t("stripLabel", { cuts: state.shots.length })
  );
}

function renderStrip() {
  if (!state.shots.length) return;
  try {
    paintStrip();
  } catch (error) {
    console.error(error);
    setStatus("renderFailed", {}, "error");
    return;
  }
  if (state.status.key === "renderFailed") setStatus("");
  // Encode early: browsers only open the share sheet shortly after a tap.
  if (!state.canShare) return;
  const encoding = getStripBlob();
  encoding.catch(() => { if (state.stripBlob === encoding) state.stripBlob = null; });
  photoFiles();
}

// Fades the new strip in like a print in the darkroom. The canvas is already
// complete, so saving works meanwhile.
let developTimer = 0;
function developStrip() {
  if (!state.stripReady || reducedMotion()) return;
  clearTimeout(developTimer);
  el.stripPrint.classList.add("is-developing");
  developTimer = setTimeout(() => el.stripPrint.classList.remove("is-developing"), CONFIG.developMs);
}

function showResult(shots, date) {
  const previous = state.shots;
  state.shots = shots;
  state.shotDate = date;
  releaseUnusedShots(previous);
  el.shareFallback.hidden = true;
  syncControls(); // shows the result, so the strip below develops on screen
  renderFramePicker();
  renderStrip();
  developStrip();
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

// An expected problem, with the STRINGS key of its message
class BoothError extends Error {
  constructor(key) {
    super(key);
    this.key = key;
  }
}

function cameraError(error) {
  switch (error && error.name) {
    case "NotAllowedError":
    case "SecurityError":
      return new BoothError("cameraDenied");
    case "NotFoundError":
    case "OverconstrainedError":
      return new BoothError("cameraMissing");
    case "NotReadableError":
    case "AbortError":
      return new BoothError("cameraBusy");
    default:
      return new BoothError("cameraFailed");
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
  if (!window.isSecureContext) throw new BoothError("cameraInsecure");
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new BoothError("cameraUnsupported");

  const request = navigator.mediaDevices
    .getUserMedia({
      audio: false,
      video: { facingMode: "user", width: { ideal: 1920 }, height: { ideal: 1440 } },
    })
    .then((stream) => {
      // Permission may be granted after the user has cancelled or left the page.
      if (document.hidden) cancelRun(run, "shootHidden");
      if (run.signal.aborted) stopStream(stream);
      else run.stream = stream;
    });

  try {
    await abortable(request, run.signal);
    for (const track of run.stream.getVideoTracks()) {
      track.addEventListener("ended", () => cancelRun(run, "cameraDisconnected"));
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
  if (!live || !videoWidth || !videoHeight || readyState < 2 || paused) throw new BoothError("cameraFroze");
}

// Center-crops to 4:3 and mirrors, the same picture as the live preview.
function cropToShot(source, width, height) {
  const { shotWidth, shotHeight } = CONFIG;
  const canvas = makeCanvas(shotWidth, shotHeight);
  try {
    const ctx = context2d(canvas);
    const scale = Math.min(width / shotWidth, height / shotHeight);
    const sw = shotWidth * scale;
    const sh = shotHeight * scale;
    ctx.imageSmoothingQuality = "high";
    ctx.translate(shotWidth, 0);
    ctx.scale(-1, 1);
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
  restartAnimation(el.posePhrase);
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
  const shot = cropToShot(el.camera, el.camera.videoWidth, el.camera.videoHeight);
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

// message: STRINGS key of the status to show
function cancelRun(run, message) {
  if (state.run !== run || run.signal.aborted) return;
  run.message = message;
  run.controller.abort();
}

// Shoots all four cuts with a new random set of phrases, then swaps in the new
// strip. The existing strip stays untouched if the shoot is cancelled or fails.
// No status text while shooting: the progress dots show it.
async function shoot() {
  if (state.run) return;
  const poses = state.poses;
  state.poses = pickPoses(CONFIG.cuts, poses); // the set for the next shoot, no repeats
  const shots = [];
  const controller = new AbortController();
  const run = {
    controller,
    signal: controller.signal,
    stream: null,
    wakeLock: null,
    message: "",
    pose: poses[0], // of the current cut, also shown while the camera starts
    index: 0,
  };
  let failure = null;

  state.run = run;
  unlockAudio();
  syncControls();
  setProgress(0);
  setStatus("startingCamera");
  scrollToElement(el.boothFrame, "start");

  try {
    await openCamera(run);
    run.cameraReady = true;
    el.stagePlaceholder.hidden = true;
    setStatus(""); // the permission prompt is over
    if (navigator.wakeLock) {
      navigator.wakeLock.request("screen").then(
        (lock) => {
          if (state.run === run) run.wakeLock = lock;
          else lock.release().catch(() => {});
        },
        () => {}
      );
    }
    for (let index = 0; index < CONFIG.cuts; index++) {
      setProgress(index, index);
      shots[index] = await shootCut(index, poses[index], run);
    }
  } catch (error) {
    failure = error;
    shots.forEach(releaseShot);
  } finally {
    if (run.stream) stopStream(run.stream);
    if (run.wakeLock) run.wakeLock.release().catch(() => {});
    el.camera.srcObject = null;
    state.run = null;
  }

  if (!failure) {
    setStatus("done");
    showResult(shots, new Date());
    return;
  }

  syncControls();
  if (run.signal.aborted) {
    setStatus(run.message);
  } else if (failure instanceof BoothError) {
    setStatus(failure.key, {}, "error");
  } else {
    console.error(failure);
    setStatus("shootFailed", {}, "error");
  }
}

// ---- Downloads and sharing ----

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("PNG encoding failed"))), "image/png");
  });
}

function getStripBlob() {
  // Retry a drawing that failed.
  if (!state.stripReady) paintStrip();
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

// photoria-strip-20261224.png, photoria-photo-20261224-1.png
function fileName(kind, suffix = "") {
  return `photoria-${kind}-${formatDate(state.shotDate, "")}${suffix}.png`;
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
      setStatus("tapAgain");
      return true;
    }
    return error.name === "AbortError"; // closed the sheet on purpose
  }
}

const pngFile = (blob, name) => new File([blob], name, { type: "image/png" });

async function downloadStrip() {
  downloadBlob(await getStripBlob(), fileName("strip"));
  setStatus("stripDownloaded");
}

// Opens the share sheet with the strip. Returns false like shareFiles().
async function shareStripFile() {
  if (!state.canShare) return false;
  const waited = !state.stripEncoded;
  const blob = await getStripBlob();
  return shareFiles([pngFile(blob, fileName("strip"))], waited);
}

async function shareStrip() {
  if (await shareStripFile()) return;
  el.shareFallback.hidden = false;
  setStatus("shareUnavailable");
  scrollToElement(el.shareFallback, "nearest");
}

// The address of the booth itself; the photos exist only on this device.
const boothLink = () => window.location.href.split("#")[0];

async function copyLink() {
  const link = boothLink();
  try {
    await navigator.clipboard.writeText(link);
    setStatus("linkCopied");
  } catch {
    setStatus("copyThisLink", { link });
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
      files.push(pngFile(await canvasToBlob(canvas), fileName("photo", `-${i + 1}`)));
    } finally {
      releaseCanvas(canvas);
    }
  }
  return files;
}

// Cached PNGs of the individual cuts. They depend only on the cuts and the
// filter, so frame and background changes keep them.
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

const clearPreparing = () => { if (state.status.key === "preparing") setStatus(""); };

// The PNGs for the cuts and filter at the time of the tap, whatever changes
// while they are being encoded.
async function photosForSave() {
  const entry = photoFiles();
  const waited = !entry.ready;
  photoSaves.add(entry);
  try {
    if (waited) setStatus("preparing");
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
  setStatus("photosDownloaded", { count: files.length });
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
      setStatus("actionFailed", {}, "error");
    } finally {
      button.disabled = false;
    }
  });
}

// ---- Wire up ----

function init() {
  // The painting behind the booth: assets/backdrop.js is loaded before this file
  if (window.PHOTORIA_BACKDROP) {
    const art = `url("${window.PHOTORIA_BACKDROP}")`;
    $("backdropArt").style.backgroundImage = art;
    $("backdropFill").style.backgroundImage = art;
  }
  el.langEn.addEventListener("click", () => chooseLanguage("en"));
  el.langKo.addEventListener("click", () => chooseLanguage("ko"));

  createFramePicker();
  createPicker(
    el.resultFilterPicker,
    Object.keys(FILTERS).map((id) => ({ value: id, labelKey: `filter.${id}` })),
    () => state.filter,
    applyFilter
  );
  createPicker(
    el.resultBackgroundPicker,
    Object.entries(BACKGROUNDS).map(([id, { color }]) => ({ value: id, labelKey: `background.${id}`, color })),
    () => state.background,
    applyBackground
  );

  el.startButton.addEventListener("click", () => shoot());
  el.cancelButton.addEventListener("click", () => {
    if (state.run) cancelRun(state.run, "shootCancelled");
  });
  el.retakeButton.addEventListener("click", () => shoot());

  onSaveClick(el.shareButton, shareStrip);
  onSaveClick(el.downloadStripButton, downloadStrip);
  onSaveClick(el.downloadPhotosButton, downloadPhotos);
  onSaveClick(el.fallbackDownloadButton, downloadStrip);
  onSaveClick(el.copyLinkButton, copyLink);
  state.canShare = typeof File === "function" && canShareFiles([pngFile(new Blob(["x"]), "test.png")]);

  // Phones freeze the camera in the background, so stop instead of capturing a stale frame.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.run) cancelRun(state.run, "shootHidden");
  });
  window.addEventListener("pagehide", () => {
    if (state.run) cancelRun(state.run, "shootStopped");
  });

  state.poses = pickPoses(CONFIG.cuts);
  applyBackground(state.background);
  applyFilter(state.filter);
  applyLanguage();
}

init();
