// Photoria (포토리아) — online photo booth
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
  developMs: 1500, // same length as the develop animation in styles.css
};

// ---- Languages ----

const LANGUAGES = ["en", "ko"];
const LANGUAGE_KEY = "photoria-language"; // localStorage

// Every text in the interface: [English, Korean]. index.html refers to these
// keys in its data-i18n attributes; names of themes, frames, filters,
// backgrounds and poses are looked up as "theme.<id>", "frame.<id>" and so on.
const STRINGS = {
  description: [
    "Photoria is a photo booth for your phone. Follow the pose guide, then pick a frame and save, share or text your photo strip.",
    "포토리아는 휴대폰으로 즐기는 포토부스예요. 포즈 가이드를 따라 찍고, 프레임을 골라 저장하거나 공유하고 문자로 보내 보세요.",
  ],

  // Header
  language: ["Language", "언어"],
  theme: ["Theme", "테마"],

  // Booth
  booth: ["Photo booth", "포토부스"],
  placeholderTitle: ["strike a pose", "포즈를 준비하세요"],
  placeholderText: ["Press start when ready", "준비되면 촬영 시작"],
  start: ["Start shooting", "촬영 시작"],
  cancel: ["Cancel", "취소"],
  retakeAll: ["Retake all", "전체 다시 찍기"],
  progress: ["Shooting progress: {done} of {total} cuts done", "촬영 진행: 총 {total}컷 중 {done}컷 완료"],
  progressTaking: [
    "Shooting progress: {done} of {total} cuts done, taking cut {cut}",
    "촬영 진행: 총 {total}컷 중 {done}컷 완료, {cut}번째 컷 촬영 중",
  ],
  progressRetaking: [
    "Shooting progress: retaking cut {cut} of {total}",
    "촬영 진행: 총 {total}컷 중 {cut}번째 컷 다시 찍는 중",
  ],
  ownPose: ["Cut {cut}: your own pose", "{cut}번째 컷: 자유 포즈"],

  // Setup
  setup: ["Strip setup", "촬영 설정"],
  cuts: ["Cuts", "컷 수"],
  cutsLabel: ["Number of cuts", "컷 수 선택"],
  poses: ["Poses", "포즈"],
  shuffle: ["Shuffle poses", "포즈 섞기"],
  guideToggle: ["Show the pose guide beside the camera", "카메라 옆에 포즈 가이드 보기"],

  // Result
  result: ["Your finished strip", "완성된 사진"],
  resultTitle: ["Your strip", "완성된 사진"],
  developing: ["developing…", "인화 중…"],
  save: ["Save & send", "저장 · 보내기"],
  share: ["Share", "공유하기"],
  shareIOS: ["Share or save to Photos", "공유 또는 사진 앱에 저장"],
  textToPhone: ["Text to a phone", "문자로 보내기"],
  downloadStrip: ["Download strip", "사진 저장"],
  downloadPhotos: ["Download photos", "한 컷씩 저장"],
  shareFallback: [
    "This browser can’t share images directly. Save the strip to send it yourself, or copy a link to the booth. The link does not include your photos.",
    "이 브라우저에서는 이미지를 바로 공유할 수 없어요. 사진을 저장해서 직접 보내거나 포토부스 링크를 복사해 주세요. 링크에는 사진이 포함되지 않아요.",
  ],
  saveImage: ["Save image", "이미지 저장"],
  copyLink: ["Copy booth link", "포토부스 링크 복사"],
  frame: ["Frame", "프레임"],
  frameLabel: ["Strip frame", "프레임 선택"],
  frameHint: ["For more frames, change the theme at the top of the page.", "맨 위에서 테마를 바꾸면 다른 프레임도 볼 수 있어요."],
  filter: ["Filter", "필터"],
  filterLabel: ["Photo filter", "사진 필터 선택"],
  background: ["Background", "배경"],
  backgroundLabel: ["Strip background color", "사진 배경색 선택"],
  caption: ["Caption", "문구"],
  captionPlaceholder: ["Optional", "넣고 싶은 문구 (선택)"],
  references: ["Include pose references", "포즈 사진도 함께 넣기"],
  referencesReady: ["Poses on the left, your photos on the right.", "왼쪽에는 포즈 사진, 오른쪽에는 내 사진이 들어가요."],
  referencesFailed: ["The pose pictures couldn’t be loaded.", "포즈 사진을 불러오지 못했어요."],
  referencesLoading: ["Loading the pose pictures…", "포즈 사진을 불러오는 중…"],
  photos: ["Photos", "컷별 사진"],
  photosHint: ["Tap a photo to retake just that cut.", "사진을 누르면 그 컷만 다시 찍을 수 있어요."],
  retakeCut: ["Retake cut {cut}", "{cut}번째 컷 다시 찍기"],
  shareCut: ["Share", "공유"],
  shareCutLabel: ["Share photo {cut}", "{cut}번째 사진 공유하기"],
  stripLabel: ["{theme} photo strip, {cuts} cuts", "{theme} 테마 {cuts}컷 사진"],
  stripLabelReferences: [
    "{theme} photo strip, {cuts} cuts with pose references",
    "{theme} 테마 {cuts}컷 사진, 포즈 사진 포함",
  ],

  // Status messages
  startingCamera: [
    "Starting the camera. If your browser asks, choose Allow.",
    "카메라를 켜고 있어요. 권한 요청이 뜨면 ‘허용’을 눌러 주세요.",
  ],
  cutOf: ["Cut {cut} of {total}", "총 {total}컷 중 {cut}번째 컷"],
  retakingCut: ["Retaking cut {cut}", "{cut}번째 컷 다시 찍는 중"],
  done: ["All done. Now pick a frame, filter and background.", "촬영이 끝났어요! 프레임, 필터, 배경을 골라 보세요."],
  nextCuts: ["Your next strip will have {cuts} cuts. Retake all to use it.", "다음 촬영은 {cuts}컷이에요. ‘전체 다시 찍기’를 누르면 적용돼요."],
  shootCancelled: ["Shooting cancelled.", "촬영을 취소했어요."],
  shootStopped: ["Shooting stopped.", "촬영이 중단됐어요."],
  shootHidden: [
    "Shooting stopped because you left the page. Start again when you’re ready.",
    "페이지를 벗어나서 촬영이 중단됐어요. 준비되면 다시 시작해 주세요.",
  ],
  preparing: ["Preparing your photos…", "사진을 준비하고 있어요…"],
  tapAgain: ["Your photos are ready. Tap the button once more.", "사진이 준비됐어요. 버튼을 한 번 더 눌러 주세요."],
  stripDownloaded: ["Strip downloaded.", "사진을 저장했어요."],
  photosDownloaded: ["{count} photos downloaded.", "사진 {count}장을 저장했어요."],
  shareUnavailable: [
    "Sharing isn’t available here. Save the image or copy the booth link instead.",
    "여기서는 바로 공유할 수 없어요. 이미지를 저장하거나 포토부스 링크를 복사해 주세요.",
  ],
  photoDownloadedInstead: [
    "Sharing isn’t available here, so photo {cut} was downloaded instead.",
    "여기서는 바로 공유할 수 없어서 {cut}번째 사진을 저장했어요.",
  ],
  textFallback: [
    "Strip downloaded. Attach it to the text message that opens. If nothing opens, send the saved image from your phone.",
    "사진을 저장했어요. 문자 창이 열리면 저장된 사진을 첨부해 주세요. 창이 열리지 않으면 휴대폰에서 직접 보내 주세요.",
  ],
  textBody: ["I made a photo strip at Photoria! Try it too: {link}", "포토리아에서 사진 찍었어! 너도 찍어 봐: {link}"],
  linkCopied: ["Booth link copied.", "포토부스 링크를 복사했어요."],
  copyThisLink: ["Copy this link: {link}", "이 링크를 복사해 주세요: {link}"],

  // Errors
  cameraDenied: [
    "Camera access is off. Allow the camera for this site in your browser settings, then try again.",
    "카메라 권한이 꺼져 있어요. 브라우저 설정에서 이 사이트의 카메라를 허용한 뒤 다시 시도해 주세요.",
  ],
  cameraMissing: [
    "No usable camera was found. Connect one, or open Photoria on your phone.",
    "사용할 수 있는 카메라가 없어요. 카메라를 연결하거나 휴대폰에서 열어 주세요.",
  ],
  cameraBusy: [
    "Another app may be using the camera. Close it and try again.",
    "다른 앱에서 카메라를 쓰고 있을 수 있어요. 그 앱을 닫고 다시 시도해 주세요.",
  ],
  cameraFailed: ["The camera couldn’t be started. Please try again.", "카메라를 켜지 못했어요. 다시 시도해 주세요."],
  cameraInsecure: [
    "The camera only works over HTTPS. Open the https:// address of this page.",
    "카메라는 HTTPS에서만 쓸 수 있어요. https:// 주소로 접속해 주세요.",
  ],
  cameraUnsupported: [
    "This browser can’t use the camera. Try Safari or Chrome.",
    "이 브라우저에서는 카메라를 쓸 수 없어요. Safari나 Chrome에서 열어 주세요.",
  ],
  cameraFroze: [
    "The camera picture froze, so the photo wasn’t taken. Please try again.",
    "카메라 화면이 멈춰서 사진을 찍지 못했어요. 다시 시도해 주세요.",
  ],
  cameraDisconnected: ["Shooting stopped because the camera disconnected.", "카메라 연결이 끊겨서 촬영이 중단됐어요."],
  shootFailed: ["Something went wrong while shooting. Please try again.", "촬영 중 문제가 생겼어요. 다시 시도해 주세요."],
  renderFailed: [
    "The strip couldn’t be drawn. Close other apps or tabs, then pick a frame or filter again.",
    "사진을 완성하지 못했어요. 다른 앱이나 탭을 닫고 프레임이나 필터를 다시 골라 주세요.",
  ],
  actionFailed: ["That didn’t work. Please try again.", "잘 안 됐어요. 다시 시도해 주세요."],

  "theme.christmas": ["Christmas", "크리스마스"],
  "theme.newyear": ["New Year's", "새해"],
  "theme.bw": ["B/W", "흑백"],
  "theme.fujifilm": ["Fujifilm Camera Aesthetic", "후지필름 감성"],

  "frame.creamcard": ["Cream Card", "크림 카드"],
  "frame.pinstripe": ["Pinstripe", "핀스트라이프"],
  "frame.evergreen": ["Evergreen", "에버그린"],
  "frame.goldrule": ["Gold Rule", "골드 라인"],
  "frame.midnight": ["Midnight", "미드나이트"],
  "frame.champagne": ["Champagne", "샴페인"],
  "frame.contactsheet": ["Contact Sheet", "밀착 인화"],
  "frame.noir": ["Noir", "누아르"],
  "frame.newsprint": ["Newsprint", "신문지"],
  "frame.filmedge": ["Film Edge", "필름 테두리"],
  "frame.deepgreen": ["Deep Green", "딥 그린"],
  "frame.datestamp": ["Date Stamp", "날짜 스탬프"],

  "filter.natural": ["Natural", "내추럴"],
  "filter.soft": ["Soft", "소프트"],
  "filter.vivid": ["Vivid", "선명하게"],
  "filter.film": ["Warm Film", "따뜻한 필름"],
  "filter.mono": ["B/W", "흑백"],

  "background.theme": ["Theme", "테마색"],
  "background.cream": ["Cream", "크림"],
  "background.white": ["White", "화이트"],
  "background.stone": ["Stone", "스톤"],
  "background.sand": ["Sand", "샌드"],
  "background.rose": ["Dusty Rose", "더스티 로즈"],
  "background.sage": ["Sage", "세이지"],
  "background.slate": ["Slate Blue", "슬레이트 블루"],
  "background.burgundy": ["Burgundy", "버건디"],
  "background.black": ["Black", "블랙"],

  "pose.cheeks": ["Cup your cheeks", "꽃받침"],
  "pose.silly": ["Silly faces", "웃긴 표정"],
  "pose.kissy": ["Kissy face", "뽀뽀 입술"],
  "pose.tongues": ["Tongues out", "메롱"],
  "pose.heart": ["Heart frame", "손으로 하트"],
  "pose.peacewink": ["Peace and wink", "브이하고 윙크"],
  "pose.peaceeye": ["Peace over one eye", "한쪽 눈에 브이"],
  "pose.thumbs": ["Double thumbs up", "쌍따봉"],
};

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

// Strip geometry in canvas pixels. The two-column version uses smaller cells,
// which keeps eight cuts well below the iOS canvas limit of 16.7 megapixels.
const STRIP = { margin: 66, gap: 24, cellW: 948, cellH: 711, footer: 240 };
const STRIP_WITH_REFERENCES = { margin: 54, gap: 20, cellW: 720, cellH: 540, footer: 240 };

// Footer text centres, measured down from the end of the last cut.
const FOOTER_ROWS = { mark: 58, caption: 110, date: 158, dateAlone: 124, wordmark: 200 };

const WORDMARK = "PHOTORIA (포토리아)";

const HANGUL = '"Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic"';
const SANS = `"Helvetica Neue", Helvetica, Arial, ${HANGUL}, sans-serif`;
const SERIF = `Georgia, "Times New Roman", ${HANGUL}, serif`;
const MONO = `ui-monospace, Menlo, Consolas, "Courier New", ${HANGUL}, monospace`;

// Reference photos, 800 x 600. status: idle, loading, ready or failed.
const POSES = ["cheeks", "silly", "kissy", "tongues", "heart", "peacewink", "peaceeye", "thumbs"].map((id, i) => ({
  id,
  src: (window.POSE_IMAGES || [])[i] || "",
  status: "idle",
  image: null,
}));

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

// ---- Themes ----
// Each theme has three frames. A frame inherits everything from its theme and
// overrides what differs; the first one is the default.
//   frame       paper color, replaced when the user picks a background. That is
//               why every theme has inks for light and for dark paper.
//   underlay()  optional, paints on the paper, below the photos
//   decorate()  paints above the photos: one small motif over the footer text
// Dark paper gets a cream border around each photo, light paper a hairline; see
// paintFrame(). L comes from stripLayout().

const CREAM = "#f6f0e2";

function drawPinstripes(ctx, L, ink) {
  ctx.fillStyle = ink.stripe;
  for (let x = 9; x < L.width; x += 18) ctx.fillRect(x, 0, 2, L.height);
}

// A hairline just inside the edge of the paper
function drawInnerBorder(ctx, L, ink) {
  const inset = L.margin * 0.38;
  strokeBox(ctx, inset, inset, L.width - inset * 2, L.height - inset * 2, ink.line, 2.5);
}

// Sprocket holes down both margins
function drawSprockets(ctx, L, ink) {
  ctx.fillStyle = ink.line;
  for (const x of [L.margin / 2, L.width - L.margin / 2]) {
    for (let y = 26; y + 26 < L.height; y += 54) ctx.fillRect(x - 8, y, 16, 26);
  }
}

function drawStarMark(ctx, L, ink) {
  drawStar(ctx, L.width / 2, L.footerY + FOOTER_ROWS.mark, 17, ink.line);
}

function drawRuleMark(ctx, L, ink) {
  ctx.fillStyle = ink.line;
  ctx.fillRect(L.width / 2 - 60, L.footerY + FOOTER_ROWS.mark, 120, 3);
}

// Thick and thin rule across the strip, like the top of a newspaper page
function drawDoubleRule(ctx, L, ink) {
  const y = L.footerY + FOOTER_ROWS.mark - 18;
  ctx.fillStyle = ink.line;
  ctx.fillRect(L.margin, y, L.width - L.margin * 2, 8);
  ctx.fillRect(L.margin, y + 14, L.width - L.margin * 2, 2);
}

function drawYear(ctx, L, ink, date) {
  drawText(ctx, String(newYearFor(date)), L.width / 2, L.footerY + FOOTER_ROWS.mark, 44, ink.line, 200, 700, SANS);
}

// Small numbers in the right margin, like on a contact sheet
function drawCutNumbers(ctx, L, ink) {
  L.cells.forEach((cell, i) => {
    drawText(ctx, twoDigits(i + 1), L.width - L.margin / 2, cell.y + 14, 22, ink.sub, L.margin, 400, MONO);
  });
}

// Burned-in date, on the photos only
function drawDateStamps(ctx, L, date) {
  const stamp = `'${formatDate(date, " ").slice(2)}`;
  for (const cell of L.cells) {
    const size = Math.round(cell.h * 0.05);
    ctx.save();
    ctx.font = `700 ${size}px ${MONO}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#f08a3c";
    ctx.fillText(stamp, cell.x + cell.w - size, cell.y + cell.h - size);
    ctx.restore();
  }
}

const THEMES = {
  christmas: {
    metaColor: "#8c1620", filter: "natural", frame: CREAM, dark: false,
    inks: {
      dark: { ink: CREAM, sub: "#ecd9c6", line: CREAM, stripe: "rgba(246, 240, 226, 0.16)" },
      light: { ink: "#1d1715", sub: "#7a1a22", line: "#8c1620", stripe: "rgba(140, 22, 32, 0.14)" },
    },
    frames: [
      { id: "creamcard", decorate: drawStarMark },
      { id: "pinstripe", frame: "#8c1620", dark: true, underlay: drawPinstripes, decorate: drawStarMark },
      { id: "evergreen", frame: "#22392d", dark: true, decorate: drawRuleMark },
    ],
  },

  newyear: {
    metaColor: "#131210", filter: "natural", frame: "#f5eedd", dark: false,
    inks: {
      dark: { ink: "#f5eedd", sub: "#cfc3a8", line: "#cda85c" },
      light: { ink: "#171512", sub: "#5c5140", line: "#8f6a22" },
    },
    frames: [
      { id: "goldrule", underlay: drawInnerBorder, decorate: drawYear },
      { id: "midnight", frame: "#131210", dark: true, decorate: drawYear },
      { id: "champagne", frame: "#e3d3b0", decorate: drawYear },
    ],
  },

  bw: {
    metaColor: "#f6f1e7", filter: "mono", frame: "#ffffff", dark: false,
    inks: {
      dark: { ink: "#ffffff", sub: "#d2cec6", line: "#ffffff" },
      light: { ink: "#141210", sub: "#4d4841", line: "#141210" },
    },
    frames: [
      {
        id: "contactsheet",
        decorate(ctx, L, ink) {
          drawCutNumbers(ctx, L, ink);
          drawRuleMark(ctx, L, ink);
        },
      },
      { id: "noir", frame: "#141210", dark: true, decorate: drawStarMark },
      { id: "newsprint", frame: "#ebe4d5", decorate: drawDoubleRule },
    ],
  },

  fujifilm: {
    metaColor: "#f3eedf", filter: "film", frame: "#f6f1e2", dark: false,
    inks: {
      dark: { ink: "#f6f1e2", sub: "#c9d6c6", line: "#dfe6d2" },
      light: { ink: "#12392b", sub: "#3f5a4c", line: "#1c5a41" },
    },
    frames: [
      { id: "filmedge", underlay: drawSprockets, decorate: drawRuleMark },
      { id: "deepgreen", frame: "#17392c", dark: true, decorate: drawStarMark },
      {
        id: "datestamp", frame: "#fdfbf4",
        decorate(ctx, L, ink, date) {
          drawDateStamps(ctx, L, date);
          drawRuleMark(ctx, L, ink);
        },
      },
    ],
  },
};

const BACKGROUNDS = {
  theme: {}, // the frame's own paper color
  cream: { color: "#f4ecda", dark: false },
  white: { color: "#ffffff", dark: false },
  stone: { color: "#d8d2c6", dark: false },
  sand: { color: "#dcc9aa", dark: false },
  rose: { color: "#dcbcb3", dark: false },
  sage: { color: "#bdc8b1", dark: false },
  slate: { color: "#b3c0ca", dark: false },
  burgundy: { color: "#6b1a24", dark: true },
  black: { color: "#161412", dark: true },
};

// The year being welcomed: the next one from July on, otherwise this one.
const newYearFor = (date) => date.getFullYear() + (date.getMonth() >= 6 ? 1 : 0);

// ---- Filters ----
// One list of operations drives the CSS preview, ctx.filter, and the pixel fallback.
const FILTERS = {
  natural: { ops: [] },
  soft: { ops: [["brightness", 1.08], ["contrast", 0.94], ["saturate", 1.08]], glow: 0.38 },
  vivid: { ops: [["contrast", 1.14], ["saturate", 1.35], ["brightness", 1.03]] },
  film: { ops: [["sepia", 0.24], ["saturate", 1.16], ["contrast", 0.94], ["brightness", 1.05]] },
  mono: { ops: [["saturate", 0], ["contrast", 1.12], ["brightness", 1.04]] },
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

// The theme with the overrides of one of its frames
const frameStyle = (themeId, frameIndex) => ({ ...THEMES[themeId], ...THEMES[themeId].frames[frameIndex] });

// Everything on a strip except the pictures, which paintCells() adds.
function paintFrame(ctx, L, { themeId, frameIndex, backgroundId, caption, date }, paintCells) {
  const style = frameStyle(themeId, frameIndex);
  const background = BACKGROUNDS[backgroundId];
  const dark = background.color ? background.dark : style.dark;
  const ink = style.inks[dark ? "dark" : "light"];
  const cells = [...L.referenceCells, ...L.cells];

  ctx.fillStyle = background.color || style.frame;
  ctx.fillRect(0, 0, L.width, L.height);
  if (style.underlay) {
    ctx.save();
    style.underlay(ctx, L, ink);
    ctx.restore();
  }

  // The photos cover the inner half of these lines
  if (dark) for (const { x, y, w, h } of cells) strokeBox(ctx, x, y, w, h, CREAM, 18);
  paintCells();
  if (!dark) for (const { x, y, w, h } of cells) strokeBox(ctx, x, y, w, h, ink.line, 2.5);

  ctx.save();
  style.decorate(ctx, L, ink, date);
  ctx.restore();

  const cx = L.width / 2;
  const maxWidth = L.width - L.margin * 4;
  if (caption) drawText(ctx, caption, cx, L.footerY + FOOTER_ROWS.caption, 42, ink.ink, maxWidth, "italic 400", SERIF);
  const dateY = L.footerY + (caption ? FOOTER_ROWS.date : FOOTER_ROWS.dateAlone);
  drawText(ctx, formatDate(date, "."), cx, dateY, 26, ink.sub, maxWidth, 400, MONO);
  drawText(ctx, WORDMARK, cx, L.footerY + FOOTER_ROWS.wordmark, 24, ink.ink, maxWidth, 700, SANS);
}

// references: pose images in cut order, or null for the plain strip.
// look: the theme, frame, background, caption and date for paintFrame().
function drawStrip(canvas, { shots, references, filterId, ...look }) {
  const L = stripLayout(shots.length, Boolean(references));
  canvas.width = L.width; // also clears and resets the context
  canvas.height = L.height;
  const ctx = context2d(canvas);
  ctx.imageSmoothingQuality = "high";
  paintFrame(ctx, L, look, () => {
    L.referenceCells.forEach((cell, i) => ctx.drawImage(references[i], cell.x, cell.y, cell.w, cell.h));
    L.cells.forEach((cell, i) => ctx.drawImage(filteredCell(shots[i], filterId), cell.x, cell.y, cell.w, cell.h));
  });
}

// A two-cut miniature with blank pictures, for the frame picker
function drawFramePreview(canvas, look) {
  const scale = 0.2;
  const L = stripLayout(2);
  canvas.width = L.width * scale;
  canvas.height = L.height * scale;
  const ctx = context2d(canvas);
  ctx.scale(scale, scale);
  paintFrame(ctx, L, { ...look, caption: "" }, () => {
    for (const { x, y, w, h } of L.cells) {
      ctx.fillStyle = "#c9c4ba";
      ctx.fillRect(x, y, w, h);
      // A simple head and shoulders
      fillCircle(ctx, x + w / 2, y + h * 0.42, h * 0.17, "#ece8df");
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h, h * 0.34, Math.PI, 0);
      ctx.fill();
    }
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
  themeSelect: $("themeSelect"),
  cutsPicker: $("cutsPicker"),
  shuffleButton: $("shuffleButton"),
  poseList: $("poseList"),
  guideToggle: $("guideToggle"),
  boothFrame: $("boothFrame"),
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
  progressCount: $("progressCount"),
  statusMessage: $("statusMessage"),
  startButton: $("startButton"),
  retakeButton: $("retakeButton"),
  resultSection: $("resultSection"),
  stripPrint: $("stripPrint"),
  stripCanvas: $("stripCanvas"),
  shareButton: $("shareButton"),
  textButton: $("textButton"),
  downloadStripButton: $("downloadStripButton"),
  downloadPhotosButton: $("downloadPhotosButton"),
  shareFallback: $("shareFallback"),
  fallbackDownloadButton: $("fallbackDownloadButton"),
  copyLinkButton: $("copyLinkButton"),
  resultStatus: $("resultStatus"),
  referenceToggle: $("referenceToggle"),
  referenceHint: $("referenceHint"),
  framePicker: $("framePicker"),
  resultFilterPicker: $("resultFilterPicker"),
  resultBackgroundPicker: $("resultBackgroundPicker"),
  captionInput: $("captionInput"),
  thumbRow: $("thumbRow"),
};

const state = {
  language: detectLanguage(),
  status: { key: "", params: {}, tone: "info" }, // see setStatus()
  progress: { total: CONFIG.defaultCuts, done: 0, current: -1, retaking: false }, // see setProgress()
  cuts: CONFIG.defaultCuts, // for the next strip; the current one has shots.length
  theme: CONFIG.defaultTheme,
  frames: {}, // theme -> index of the frame picked for it, see frameIndex()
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
  canShare: false, // the browser can share image files
  stripReady: false, // stripCanvas holds a complete drawing of the current strip
  stripBlob: null, // promise of the PNG for the current strip
  stripEncoded: false, // stripBlob has resolved
  photos: null, // encoded individual cuts, see photoFiles()
};

const frameIndex = () => state.frames[state.theme] || 0;

const isIOS =
  /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isPhone = isIOS || /Android/.test(navigator.userAgent);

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
  THEMES[state.theme].frames.forEach(({ id }, i) => {
    framePreviews[i].name.textContent = t(`frame.${id}`);
  });
}

// Shows the frames of the current theme, on the chosen background
function renderFramePicker() {
  // Colors the "Theme" background swatch
  document.body.style.cssText = `--frame: ${frameStyle(state.theme, frameIndex()).frame}`;
  labelFrames();
  if (!state.shots.length) return; // not on screen yet
  framePreviews.forEach(({ canvas }, i) => {
    try {
      drawFramePreview(canvas, {
        themeId: state.theme,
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
  const slots = THEMES[CONFIG.defaultTheme].frames; // every theme has the same number
  createPicker(el.framePicker, slots.map((_, i) => ({ value: i })), frameIndex, applyFrame);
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
  state.frames[state.theme] = index;
  renderFramePicker();
  syncPickers();
  renderStrip();
}

function applyTheme(themeId) {
  const theme = THEMES[themeId];
  state.theme = themeId;
  el.themeSelect.value = themeId;
  document.body.dataset.theme = themeId;
  document.querySelector('meta[name="theme-color"]').content = theme.metaColor;
  renderFramePicker();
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
  renderFramePicker();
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
  if (state.run || cuts === state.cuts) return;
  state.cuts = cuts;
  state.poses = pickPoses(cuts, state.poses.slice(0, cuts));
  syncPickers();
  renderPoseList();
  syncControls();
  if (state.shots.length) setStatus("nextCuts", { cuts });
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
// The strip needs no redraw: nothing on it depends on the language.
function applyLanguage() {
  document.documentElement.lang = state.language;
  el.langEn.setAttribute("aria-pressed", String(state.language === "en"));
  el.langKo.setAttribute("aria-pressed", String(state.language === "ko"));

  for (const node of document.querySelectorAll("[data-i18n]")) node.textContent = t(node.dataset.i18n);
  for (const node of document.querySelectorAll("[data-i18n-label]")) {
    node.setAttribute("aria-label", t(node.dataset.i18nLabel));
  }
  document.querySelector('meta[name="description"]').content = t("description");
  el.captionInput.placeholder = t("captionPlaceholder");
  // On iOS only the share sheet can save to the Photos app.
  el.shareButton.textContent = t(state.canShare && isIOS ? "shareIOS" : "share");

  for (const option of el.themeSelect.children) option.textContent = t(`theme.${option.value}`);
  pickers.forEach((picker) => picker.relabel());
  labelFrames();
  labelThumbs();
  labelStrip();
  renderPoseList();
  renderProgress();
  renderStatus();
  syncReferenceToggle();
  syncControls();
}

// ---- Poses ----

const poseReady = (index) => POSES[index].status === "ready";
const poseName = (index) => t(`pose.${POSES[index].id}`);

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
  if (state.run) return;
  state.poses = pickPoses(state.cuts);
  loadPoses(); // retries failed pictures
  renderPoseList();
  updateGuide();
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
      name.textContent = `${i + 1}. ${poseName(index)}`;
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

// Shows the reference for the current cut beside the camera, or the first pose
// of the next strip between shoots. If it can't be shown while shooting, a text
// prompt appears on the preview instead.
function updateGuide() {
  const { run } = state;
  const pose = run ? run.pose : state.poses[0];
  const visible = state.guide && poseReady(pose);
  el.poseGuide.hidden = !visible;
  el.booth.classList.toggle("has-guide", visible);
  if (visible) {
    el.poseImage.src = POSES[pose].src;
    el.poseCaption.textContent = poseName(pose);
  }
  if (!run || run.index === null) {
    el.posePrompt.hidden = true;
    el.poseLive.textContent = "";
    return;
  }
  const text = state.guide ? poseName(run.pose) : t("ownPose", { cut: run.index + 1 });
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
  el.referenceHint.textContent = t(ready ? "referencesReady" : failed ? "referencesFailed" : "referencesLoading");
}

// ---- UI sync ----

// retaking: every cut but the current one is already finished.
function setProgress(total, done, current = -1, retaking = false) {
  state.progress = { total, done, current, retaking };
  renderProgress();
}

// One tick per cut, with a "01 / 04" counter next to them
function renderProgress() {
  const { total, done, current, retaking } = state.progress;
  const cut = current + 1;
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
  el.progressDots.setAttribute(
    "aria-label",
    t(retaking ? "progressRetaking" : cut > 0 ? "progressTaking" : "progress", { total, done, cut })
  );
  el.progressCount.textContent = `${twoDigits(cut > 0 ? cut : done)} / ${twoDigits(total)}`;
}

let thumbs = []; // the retake and share buttons of each cut

function labelThumbs() {
  thumbs.forEach(({ retake, share }, i) => {
    retake.setAttribute("aria-label", t("retakeCut", { cut: i + 1 }));
    share.textContent = t("shareCut");
    share.setAttribute("aria-label", t("shareCutLabel", { cut: i + 1 }));
  });
}

function syncControls() {
  const shooting = Boolean(state.run);
  const hasResult = state.shots.length > 0;

  cutsPicker.setDisabled(shooting);
  el.shuffleButton.disabled = shooting;

  el.startButton.textContent = t(shooting ? "cancel" : "start");
  el.startButton.classList.toggle("is-cancel", shooting);
  el.startButton.hidden = hasResult && !shooting;
  el.retakeButton.hidden = !hasResult || shooting;

  thumbs.forEach(({ retake }) => { retake.disabled = shooting; });

  el.stage.classList.toggle("is-live", shooting);
  el.stagePlaceholder.hidden = shooting;
  updateGuide();
  if (!shooting) {
    el.countdown.hidden = true;
    setProgress(state.shots.length || state.cuts, state.shots.length);
  }
}

// ---- Result ----

let renderTimer = 0;

// Throws if the browser cannot draw, leaving stripReady false so that saving
// retries instead of exporting a half-drawn strip.
function paintStrip() {
  clearTimeout(renderTimer);
  renderTimer = 0;
  state.stripReady = false;
  state.stripBlob = null;
  state.stripEncoded = false;
  try {
    drawStrip(el.stripCanvas, {
      shots: state.shots,
      references: referencesOn() ? state.shotPoses.map((i) => POSES[i].image) : null,
      themeId: state.theme,
      frameIndex: frameIndex(),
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
  labelStrip();
}

function labelStrip() {
  if (!state.shots.length) return;
  el.stripCanvas.setAttribute("role", "img");
  el.stripCanvas.setAttribute(
    "aria-label",
    t(referencesOn() ? "stripLabelReferences" : "stripLabel", {
      theme: t(`theme.${state.theme}`),
      cuts: state.shots.length,
    })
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

function renderThumbs() {
  thumbs = [];
  el.thumbRow.replaceChildren(
    ...state.shots.map((shot, i) => {
      const retake = document.createElement("button");
      retake.type = "button";
      retake.className = "thumb";
      const canvas = makeCanvas(240, 180);
      try {
        context2d(canvas).drawImage(filteredCell(shot, state.filter), 0, 0, 240, 180);
      } catch (error) {
        console.error(error); // the numbered button still works without its picture
      }
      const number = document.createElement("span");
      number.textContent = twoDigits(i + 1);
      retake.append(canvas, number);
      retake.disabled = Boolean(state.run);
      retake.addEventListener("click", () => retakeCut(i));

      const share = document.createElement("button");
      share.type = "button";
      share.className = "share-cut";
      onSaveClick(share, () => sharePhoto(i));
      thumbs.push({ retake, share });

      const cut = document.createElement("div");
      cut.className = "cut";
      cut.append(retake, share);
      return cut;
    })
  );
  labelThumbs();
}

function renderResult() {
  if (!state.shots.length) return;
  renderStrip();
  renderThumbs();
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

function showResult(shots, date, poses) {
  const previous = state.shots;
  state.shots = shots;
  state.shotDate = date;
  state.shotPoses = poses;
  releaseUnusedShots(previous);
  el.resultSection.hidden = false;
  el.shareFallback.hidden = true;
  syncReferenceToggle();
  renderFramePicker();
  renderResult();
  developStrip();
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

// Shoots the given cut positions, then swaps in the new strip. Existing shots
// stay untouched if the shoot is cancelled or fails.
async function shoot(indices, baseShots) {
  if (state.run) return;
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
  unlockAudio();
  syncControls();
  if (retaking) setProgress(total, total - 1, indices[0], true);
  else setProgress(total, 0);
  setStatus("startingCamera");
  scrollToElement(el.boothFrame, "start");

  try {
    await openCamera(run);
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
      setProgress(total, retaking ? total - 1 : n, index, retaking);
      setStatus(retaking ? "retakingCut" : "cutOf", { cut: index + 1, total });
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
    setStatus("done");
    showResult(shots, retaking ? state.shotDate : new Date(), poses);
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

function startShoot() {
  shoot(Array.from({ length: state.cuts }, (_, i) => i), []);
}

function retakeCut(index) {
  shoot([index], state.shots);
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
  const waited = Boolean(renderTimer) || !state.stripEncoded;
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

// The share sheet can text the picture itself. An sms: link can only carry
// words, so without a share sheet the strip is downloaded for the user to
// attach to the message.
async function textStrip() {
  if (await shareStripFile()) return;
  downloadBlob(await getStripBlob(), fileName("strip"));
  setStatus("textFallback");
  const link = document.createElement("a");
  link.href = `sms:?&body=${encodeURIComponent(t("textBody", { link: boothLink() }))}`;
  if (!isPhone) {
    // Some desktop browsers show an error page when no app handles sms: links.
    // In a tab of its own that can't replace the booth and lose the photos.
    link.target = "_blank";
    link.rel = "noopener";
  }
  document.body.append(link);
  link.click();
  link.remove();
}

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
// filter, so theme, frame, background and caption changes keep them.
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

async function sharePhoto(index) {
  const { files, waited } = await photosForSave();
  const file = files[index];
  if (await shareFiles([file], waited)) {
    clearPreparing();
    return;
  }
  downloadBlob(file, file.name);
  setStatus("photoDownloadedInstead", { cut: index + 1 });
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

const cutsPicker = createPicker(
  el.cutsPicker,
  CONFIG.cutOptions.map((value) => ({ value, text: String(value) })),
  () => state.cuts,
  applyCuts
);

function init() {
  for (const themeId of Object.keys(THEMES)) {
    const option = document.createElement("option");
    option.value = themeId;
    el.themeSelect.append(option);
  }
  el.themeSelect.addEventListener("change", () => applyTheme(el.themeSelect.value));
  el.langEn.addEventListener("click", () => chooseLanguage("en"));
  el.langKo.addEventListener("click", () => chooseLanguage("ko"));

  createFramePicker();
  createPicker(
    el.resultFilterPicker,
    Object.keys(FILTERS).map((id) => ({ value: id, labelKey: `filter.${id}` })),
    () => state.filter,
    chooseFilter
  );
  createPicker(
    el.resultBackgroundPicker,
    Object.entries(BACKGROUNDS).map(([id, { color }]) => ({
      value: id,
      labelKey: `background.${id}`,
      color: color || "var(--frame)",
    })),
    () => state.background,
    applyBackground
  );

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
    if (state.run) cancelRun(state.run, "shootCancelled");
    else startShoot();
  });
  el.retakeButton.addEventListener("click", startShoot);

  onSaveClick(el.shareButton, shareStrip);
  onSaveClick(el.textButton, textStrip);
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

  state.poses = pickPoses(state.cuts);
  loadPoses();
  applyBackground(state.background);
  applyFilter(state.filter);
  applyTheme(state.theme);
  applyLanguage();
}

init();
