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
// keys in its data-i18n attributes; names of themes, frames, filters and
// backgrounds are looked up as "theme.<id>", "frame.<id>" and so on.
const STRINGS = {
  description: ["Online photo booth with 4, 6 or 8 cuts.", "4컷, 6컷, 8컷 온라인 포토부스."],

  // Header
  language: ["Language", "언어"],
  theme: ["Theme", "테마"],

  // Booth
  booth: ["Photo booth", "포토부스"],
  start: ["Start", "촬영 시작"],
  cancel: ["Cancel", "취소"],
  retakeAll: ["Retake all", "전체 다시 찍기"],
  progress: ["{done} of {total} cuts done", "{total}컷 중 {done}컷 완료"],
  progressTaking: ["Taking cut {cut} of {total}", "{total}컷 중 {cut}번째 컷 촬영 중"],
  progressRetaking: ["Retaking cut {cut} of {total}", "{total}컷 중 {cut}번째 컷 다시 찍는 중"],

  // Setup
  setup: ["Setup", "촬영 설정"],
  cuts: ["Cuts", "컷 수"],

  // Result
  resultTitle: ["Your strip", "완성된 사진"],
  developing: ["Developing…", "인화 중…"],
  save: ["Save", "저장"],
  share: ["Share", "공유"],
  shareIOS: ["Share or save", "공유 · 저장"],
  textToPhone: ["Text to phone", "문자로 보내기"],
  downloadStrip: ["Download strip", "사진 저장"],
  downloadPhotos: ["Download photos", "한 컷씩 저장"],
  shareFallback: [
    "This browser can’t share images. Save the image, or copy the booth link (without photos).",
    "이 브라우저는 이미지 공유가 안 돼요. 이미지를 저장하거나 포토부스 링크(사진 제외)를 복사하세요.",
  ],
  saveImage: ["Save image", "이미지 저장"],
  copyLink: ["Copy booth link", "링크 복사"],
  frame: ["Frame", "프레임"],
  frameHint: ["Each theme has its own frames.", "테마마다 프레임이 달라요."],
  filter: ["Filter", "필터"],
  background: ["Background", "배경"],
  caption: ["Caption", "문구"],
  captionPlaceholder: ["Optional", "선택"],
  phrases: ["Pose phrases", "포즈 문구"],
  photos: ["Photos", "컷별 사진"],
  photosHint: ["Tap a photo to retake it.", "사진을 누르면 다시 찍어요."],
  retakeCut: ["Retake cut {cut}", "{cut}번째 컷 다시 찍기"],
  shareCut: ["Share", "공유"],
  shareCutLabel: ["Share photo {cut}", "{cut}번째 사진 공유"],
  stripLabel: ["{theme} strip, {cuts} cuts", "{theme} {cuts}컷 사진"],
  stripLabelPhrases: ["{theme} strip, {cuts} cuts, with pose phrases", "{theme} {cuts}컷 사진, 포즈 문구 포함"],

  // Status messages
  ready: ["Ready", "준비 완료"],
  startingCamera: ["Allow the camera if asked", "카메라를 허용해 주세요"],
  shooting: ["Shooting… {cut}/{total}", "촬영 중… {cut}/{total}"],
  done: ["Done", "완료"],
  nextCuts: ["Next strip: {cuts} cuts", "다음 촬영: {cuts}컷"],
  shootCancelled: ["Cancelled", "취소됨"],
  shootStopped: ["Stopped", "중단됨"],
  shootHidden: ["Stopped because you left the page.", "페이지를 벗어나 중단됐어요."],
  preparing: ["Preparing photos…", "사진 준비 중…"],
  tapAgain: ["Photos ready. Tap again.", "사진 준비 완료. 다시 눌러 주세요."],
  stripDownloaded: ["Strip saved", "사진 저장 완료"],
  photosDownloaded: ["{count} photos saved", "사진 {count}장 저장 완료"],
  shareUnavailable: ["Sharing isn’t available here.", "여기서는 공유할 수 없어요."],
  photoDownloadedInstead: [
    "Sharing isn’t available here. Photo {cut} was saved instead.",
    "여기서는 공유할 수 없어 {cut}번째 사진을 저장했어요.",
  ],
  textFallback: ["Strip saved. Attach it to your text message.", "사진을 저장했어요. 문자에 첨부해 주세요."],
  textBody: ["Photoria photo booth: {link}", "포토리아 포토부스: {link}"],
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

  "theme.christmas": ["Christmas", "크리스마스"],
  "theme.newyear": ["New Year's", "새해"],
  "theme.bw": ["B/W", "흑백"],
  "theme.fujifilm": ["Fujifilm Camera Aesthetic", "후지필름 감성"],

  // Short labels for the phone header.
  "menu.newyear": ["New Year", "새해"],
  "menu.fujifilm": ["Fujifilm", "후지필름"],

  "frame.facadearch": ["Facade Arch", "파사드 아치"],
  "frame.garland": ["Garland", "갈런드"],
  "frame.marquee": ["Marquee Lights", "전구 장식"],
  "frame.champagnelights": ["Champagne Lights", "샴페인 전구"],
  "frame.midnightarch": ["Midnight Arch", "미드나이트 아치"],
  "frame.goldgarland": ["Gold Garland", "골드 갈런드"],
  "frame.silverscreen": ["Silver Screen", "실버 스크린"],
  "frame.blackcurtain": ["Black Curtain", "블랙 커튼"],
  "frame.contactsheet": ["Contact Sheet", "밀착 인화"],
  "frame.cinemalights": ["Cinema Lights", "시네마 전구"],
  "frame.filmedge": ["Film Edge", "필름 테두리"],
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

// Strip geometry in canvas pixels. The version with a phrase column uses smaller
// cells, which keeps eight cuts well below the iOS canvas limit of 16.7 megapixels.
const STRIP = { margin: 66, gap: 24, cellW: 948, cellH: 711, footer: 240, phraseW: 0 };
const STRIP_WITH_PHRASES = { margin: 54, gap: 20, cellW: 720, cellH: 540, footer: 240, phraseW: 380 };

// Footer text centres, measured down from the end of the last cut. They leave
// room for lights along the bottom edge.
const FOOTER_ROWS = { mark: 54, caption: 106, date: 150, dateAlone: 122, wordmark: 186 };

const WORDMARK = "PHOTORIA (포토리아)";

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

// Breaks a text between words, for the font set on the context
function wrapText(ctx, text, maxWidth) {
  const lines = [];
  for (const word of text.split(" ")) {
    const last = lines.length - 1;
    const joined = last < 0 ? word : `${lines[last]} ${word}`;
    if (last >= 0 && ctx.measureText(joined).width <= maxWidth) lines[last] = joined;
    else lines.push(word);
  }
  return lines;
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

// ---- Themes ----
// Each theme has three frames. A frame inherits everything from its theme and
// overrides what differs; the first one is the default.
//   frame       paper color, replaced when the user picks a background. That is
//               why every theme has inks for light and for dark paper.
//   arch        optional, true shows the photos as arched windows
//   underlay()  optional, paints on the paper, below the photos
//   decorate()  paints above the photos, including one motif over the footer text
// Every photo gets a gold (or silver) double line; see paintFrame(). L comes
// from stripLayout().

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
const TINSEL = { leaves: ["#5e4820", "#a88a52"], lights: "#fff3cf" };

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

// Velvet folds down both margins, with a light edge towards the photos
function drawCurtains(ctx, L, ink) {
  const width = L.margin * 0.72;
  const fold = width / 3;
  for (const start of [0, L.width - width]) {
    for (let i = 0; i < 3; i++) {
      const x = start + i * fold;
      const gradient = ctx.createLinearGradient(x, 0, x + fold, 0);
      gradient.addColorStop(0, "#0b0b0c");
      gradient.addColorStop(0.5, "#2c2c31");
      gradient.addColorStop(1, "#0b0b0c");
      ctx.fillStyle = gradient;
      ctx.fillRect(x, 0, fold + 0.5, L.height);
    }
    ctx.fillStyle = ink.line;
    ctx.fillRect(start ? start - 2 : width, 0, 2, L.height);
  }
}

// Sprocket holes down both margins
function drawSprockets(ctx, L, ink) {
  ctx.fillStyle = ink.line;
  for (const x of [L.margin * 0.42, L.width - L.margin * 0.42]) {
    for (let y = 26; y + 22 < L.height; y += 54) ctx.fillRect(x - 6, y, 12, 22);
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

function drawYear(ctx, L, ink, date) {
  drawText(ctx, String(newYearFor(date)), L.width / 2, L.footerY + FOOTER_ROWS.mark, 46, ink.sub, 200, 700, SERIF);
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
    metaColor: "#07100c", filter: "natural", frame: "#0a1d14", dark: true,
    inks: {
      dark: { ink: "#f6eedc", sub: "#e4c98e", line: "#d4b273", bulb: "#ffe9b8", halo: "rgba(255, 196, 110, 0.24)" },
      light: { ink: "#2a0b10", sub: "#5e1220", line: "#9c7a3e", bulb: "#d9a94e", halo: "rgba(190, 140, 60, 0.2)" },
    },
    frames: [
      {
        id: "facadearch", arch: true, decorate: drawWindowMark,
        underlay(ctx, L, ink) {
          drawColumns(ctx, L, ink);
          drawGiltFrame(ctx, L, ink);
          drawCornerScrolls(ctx, L, ink);
        },
      },
      {
        id: "garland", frame: "#f5ecd8", dark: false,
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
        id: "marquee", frame: "#4a0c19", decorate: drawStarMark,
        underlay(ctx, L, ink) {
          drawLightBorder(ctx, L, ink);
          drawCornerScrolls(ctx, L, ink);
        },
      },
    ],
  },

  newyear: {
    metaColor: "#080b17", filter: "natural", frame: "#0a0d1c", dark: true,
    inks: {
      dark: { ink: "#f3ead8", sub: "#d9c48e", line: "#c9b070", bulb: "#fff6dc", halo: "rgba(255, 230, 170, 0.18)" },
      light: { ink: "#141a33", sub: "#5f4a1c", line: "#9a7730", bulb: "#d9b25a", halo: "rgba(196, 154, 66, 0.2)" },
    },
    frames: [
      { id: "champagnelights", underlay: drawLightBorder, decorate: drawYear },
      { id: "midnightarch", frame: "#080a14", arch: true, underlay: drawColumns, decorate: drawYear },
      {
        id: "goldgarland", frame: "#efe5cc", dark: false,
        decorate(ctx, L, ink, date) {
          drawGarland(ctx, L, ink, TINSEL);
          drawYear(ctx, L, ink, date);
        },
      },
    ],
  },

  bw: {
    metaColor: "#0a0a0b", filter: "mono", frame: "#0e0e10", dark: true,
    inks: {
      dark: { ink: "#f3f1ec", sub: "#cfcdc8", line: "#bdbdc2", bulb: "#ffffff", halo: "rgba(255, 255, 255, 0.14)" },
      light: { ink: "#111112", sub: "#48484b", line: "#2b2b2d", bulb: "#8d8d92", halo: "rgba(60, 60, 66, 0.12)" },
    },
    frames: [
      { id: "silverscreen", underlay: drawLightBorder, decorate: drawStarMark },
      { id: "blackcurtain", frame: "#161618", underlay: drawCurtains, decorate: drawStarMark },
      {
        id: "contactsheet", frame: "#ffffff", dark: false,
        decorate(ctx, L, ink) {
          drawCutNumbers(ctx, L, ink);
          drawStarMark(ctx, L, ink);
        },
      },
    ],
  },

  fujifilm: {
    metaColor: "#0a1811", filter: "film", frame: "#0d1f17", dark: true,
    inks: {
      dark: { ink: "#f3ead8", sub: "#e0b57a", line: "#c9914a", bulb: "#ffd58f", halo: "rgba(255, 170, 70, 0.2)" },
      light: { ink: "#12392b", sub: "#3a5546", line: "#1c5a41", bulb: "#e09a3a", halo: "rgba(214, 136, 40, 0.2)" },
    },
    frames: [
      { id: "cinemalights", underlay: drawLightBorder, decorate: drawStarMark },
      { id: "filmedge", frame: "#0b1712", underlay: drawSprockets, decorate: drawStarMark },
      {
        id: "datestamp", frame: "#f6f0e2", dark: false,
        decorate(ctx, L, ink, date) {
          drawDateStamps(ctx, L, date);
          drawStarMark(ctx, L, ink);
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

// One row per cut. With phrases there are two columns: the pose phrases on the
// left (phraseCells), the photos on the right (cells).
function stripLayout(cuts, withPhrases = false) {
  const { margin, gap, cellW, cellH, footer, phraseW } = withPhrases ? STRIP_WITH_PHRASES : STRIP;
  const column = (x, w) =>
    Array.from({ length: cuts }, (_, i) => ({ x, y: margin + i * (cellH + gap), w, h: cellH }));
  const photoX = withPhrases ? margin + phraseW + gap : margin;
  const footerY = margin + cuts * cellH + (cuts - 1) * gap;
  return {
    width: photoX + cellW + margin,
    height: footerY + footer,
    margin,
    footerY,
    cells: column(photoX, cellW),
    phraseCells: withPhrases ? column(margin, phraseW) : [],
  };
}

// The theme with the overrides of one of its frames
const frameStyle = (themeId, frameIndex) => ({ ...THEMES[themeId], ...THEMES[themeId].frames[frameIndex] });

// The pose phrases in their column, each beside its photo
function drawPhrases(ctx, L, ink, phrases) {
  const size = 60;
  const lineHeight = 74;
  L.phraseCells.forEach(({ x, y, w, h }, i) => {
    const cx = x + w / 2;
    const maxWidth = w - 40;
    ctx.font = `400 ${size}px ${SERIF}`;
    const lines = wrapText(ctx, phrases[i], maxWidth);
    const first = y + h / 2 - ((lines.length - 1) * lineHeight) / 2 + 24;
    drawText(ctx, twoDigits(i + 1), cx, first - 92, 30, ink.sub, maxWidth, 400, SERIF);
    ctx.fillStyle = ink.line;
    ctx.fillRect(cx - 28, first - 62, 56, 2);
    lines.forEach((line, n) => drawText(ctx, line, cx, first + n * lineHeight, size, ink.ink, maxWidth, 400, SERIF));
  });
}

// Everything on a strip except the pictures. paintCell(cell, i) adds those,
// clipped to the shape of the frame.
function paintFrame(ctx, L, { themeId, frameIndex, backgroundId, caption, phrases, date }, paintCell) {
  const style = frameStyle(themeId, frameIndex);
  const background = BACKGROUNDS[backgroundId];
  const dark = background.color ? background.dark : style.dark;
  const ink = style.inks[dark ? "dark" : "light"];

  ctx.fillStyle = background.color || style.frame;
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
  if (phrases) drawPhrases(ctx, L, ink, phrases);

  ctx.save();
  style.decorate(ctx, L, ink, date);
  ctx.restore();

  const cx = L.width / 2;
  const maxWidth = L.width - L.margin * 4;
  if (caption) drawText(ctx, caption, cx, L.footerY + FOOTER_ROWS.caption, 42, ink.ink, maxWidth, "italic 400", SERIF);
  const dateY = L.footerY + (caption ? FOOTER_ROWS.date : FOOTER_ROWS.dateAlone);
  drawText(ctx, formatDate(date, "."), cx, dateY, 26, ink.sub, maxWidth, 400, MONO);
  drawText(ctx, WORDMARK, cx, L.footerY + FOOTER_ROWS.wordmark, 24, ink.ink, maxWidth, 700, SERIF);
}

// look: the theme, frame, background, caption, phrases and date for
// paintFrame(). phrases are in cut order, or null for the plain strip.
function drawStrip(canvas, { shots, filterId, ...look }) {
  const L = stripLayout(shots.length, Boolean(look.phrases));
  canvas.width = L.width; // also clears and resets the context
  canvas.height = L.height;
  const ctx = context2d(canvas);
  ctx.imageSmoothingQuality = "high";
  paintFrame(ctx, L, look, ({ x, y, w, h }, i) => {
    ctx.drawImage(filteredCell(shots[i], filterId), x, y, w, h);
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
  themeSelect: $("themeSelect"),
  cutsPicker: $("cutsPicker"),
  boothFrame: $("boothFrame"),
  poseNumber: $("poseNumber"),
  posePhrase: $("posePhrase"),
  stage: $("stage"),
  camera: $("camera"),
  softGlow: $("softGlow"),
  stagePlaceholder: $("stagePlaceholder"),
  countdown: $("countdown"),
  flash: $("flash"),
  poseLive: $("poseLive"),
  progressDots: $("progressDots"),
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
  phraseToggle: $("phraseToggle"),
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
  includePhrases: false, // pose phrases beside the photos on the strip
  shots: [], // raw, unfiltered 4:3 canvases of the finished strip
  shotPoses: [], // poses belonging to those shots
  shotDate: new Date(),
  run: null, // active shoot: { controller, signal, stream, wakeLock, message, pose, index, total }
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
  state.poses = pickPoses(cuts, state.poses);
  syncPickers();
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
// The strip is redrawn only if it shows the pose phrases.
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

  for (const option of el.themeSelect.children) {
    const key = `menu.${option.value}`;
    option.textContent = t(STRINGS[key] ? key : `theme.${option.value}`);
  }
  pickers.forEach((picker) => picker.relabel());
  labelFrames();
  labelThumbs();
  labelStrip();
  renderProgress();
  renderStatus();
  syncControls();
  if (state.includePhrases) renderStrip();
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

// The phrase card beside the camera: the current cut while shooting, otherwise
// the first cut of the next strip.
function updateGuide() {
  const { run } = state;
  const phrase = poseName(run ? run.pose : state.poses[0]);
  el.poseNumber.textContent = `${twoDigits(run ? run.index + 1 : 1)}/${twoDigits(run ? run.total : state.cuts)}`;
  el.posePhrase.textContent = phrase;
  el.poseLive.textContent = run ? phrase : ""; // the card itself is hidden from screen readers
}

// ---- UI sync ----

// retaking: every cut but the current one is already finished.
function setProgress(total, done, current = -1, retaking = false) {
  state.progress = { total, done, current, retaking };
  renderProgress();
}

// One bulb per cut, lit once the cut is done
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

  el.startButton.textContent = t(shooting ? "cancel" : "start");
  el.startButton.classList.toggle("is-cancel", shooting);
  el.startButton.hidden = hasResult && !shooting;
  el.retakeButton.hidden = !hasResult || shooting;

  thumbs.forEach(({ retake }) => { retake.disabled = shooting; });

  el.stage.classList.toggle("is-live", shooting);
  el.stagePlaceholder.hidden = Boolean(state.run?.cameraReady);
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
      phrases: state.includePhrases ? state.shotPoses.map(poseName) : null,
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
    t(state.includePhrases ? "stripLabelPhrases" : "stripLabel", {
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

// Shoots the given cut positions, then swaps in the new strip. Existing shots
// stay untouched if the shoot is cancelled or fails.
async function shoot(indices, baseShots) {
  if (state.run) return;
  const retaking = indices.length === 1;
  const total = retaking ? baseShots.length : indices.length;
  let poses = state.poses;
  if (retaking) {
    // A new pose for this cut, different from all the others on the strip
    poses = state.shotPoses.slice();
    [poses[indices[0]]] = pickPoses(1, state.shotPoses);
  } else {
    state.poses = pickPoses(state.cuts, poses); // already the set after this one
  }
  const shots = baseShots.slice();
  const controller = new AbortController();
  const run = {
    controller,
    signal: controller.signal,
    stream: null,
    wakeLock: null,
    message: "",
    pose: poses[indices[0]], // of the current cut, also shown while the camera starts
    index: indices[0],
    total,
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
    run.cameraReady = true;
    el.stagePlaceholder.hidden = true;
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
      setStatus("shooting", { cut: index + 1, total });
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
  // The room behind the booth: assets/backdrop.js is loaded before this file
  if (window.PHOTORIA_BACKDROP) {
    const art = `url("${window.PHOTORIA_BACKDROP}")`;
    $("backdropArt").style.backgroundImage = art;
    $("backdropFill").style.backgroundImage = art;
  }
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

  el.phraseToggle.checked = state.includePhrases; // browsers may restore an old value on reload
  el.phraseToggle.addEventListener("change", () => {
    state.includePhrases = el.phraseToggle.checked;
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
  setStatus("ready");
  applyBackground(state.background);
  applyFilter(state.filter);
  applyTheme(state.theme);
  applyLanguage();
}

init();
