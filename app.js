// 인생네컷 · Life Four Cuts — online photo booth
// Scaffold by Muse; core booth logic implemented by Claude Code,
// reviewed and tested by Codex.

"use strict";

// ---- Config (timer default lives here so it is easy to adjust later) ----
const CONFIG = {
  defaultCuts: 4,
  cutOptions: [4, 6, 8],
  defaultTimerSeconds: 3,
  timerOptions: [3, 5, 10],
  defaultTheme: "christmas",
  defaultFilter: "natural",
  shotWidth: 900, // each stored cut, 3:4
  shotHeight: 1200,
  poses: [
    "준비~ 자연스럽게 😊",
    "김치! 😁",
    "브이 ✌️",
    "하트 🫶",
    "윙크 😉",
    "꽃받침 🌸",
    "볼 콕 ☝️",
    "만세 🙌",
  ],
};

// Strip geometry in canvas pixels. Two columns, always.
const STRIP = { margin: 72, gap: 28, cellW: 600, cellH: 800, header: 256, footer: 280 };

const FONT = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';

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

function verticalGradient(ctx, height, colors) {
  const g = ctx.createLinearGradient(0, 0, 0, height);
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  return g;
}

// ctx.roundRect is missing on older iOS, so build the path by hand.
function roundedPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fillCircle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawStar(ctx, x, y, r, color, points = 5, inner = 0.45) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 ? r * inner : r;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();
}

function drawHeart(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + r);
  ctx.bezierCurveTo(x - r * 1.6, y - r * 0.1, x - r * 0.8, y - r * 1.2, x, y - r * 0.4);
  ctx.bezierCurveTo(x + r * 0.8, y - r * 1.2, x + r * 1.6, y - r * 0.1, x, y + r);
  ctx.fill();
}

function drawSnowflake(ctx, x, y, r, color, rotation) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.12);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(-r * 0.28, -r * 0.88);
    ctx.lineTo(0, -r * 0.6);
    ctx.lineTo(r * 0.28, -r * 0.88);
  }
  ctx.stroke();
  ctx.restore();
}

function drawFlower(ctx, x, y, r, petal, center) {
  for (let i = 0; i < 5; i++) {
    const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    fillCircle(ctx, x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.46, petal);
  }
  fillCircle(ctx, x, y, r * 0.32, center);
}

function drawTree(ctx, x, baseY, h) {
  ctx.fillStyle = "#6b3f1d";
  ctx.fillRect(x - h * 0.06, baseY - h * 0.16, h * 0.12, h * 0.16);
  const tiers = [
    [0.12, 0.62, 0.36],
    [0.36, 0.82, 0.29],
    [0.58, 1, 0.21],
  ];
  tiers.forEach(([bottom, top, half], i) => {
    ctx.fillStyle = ["#14532d", "#1b6b3a", "#238049"][i];
    ctx.beginPath();
    ctx.moveTo(x, baseY - h * top);
    ctx.lineTo(x + h * half, baseY - h * bottom);
    ctx.lineTo(x - h * half, baseY - h * bottom);
    ctx.closePath();
    ctx.fill();
  });
  const baubles = [
    [-0.18, 0.2, "#e63946"], [0.05, 0.25, "#f2c14e"], [0.2, 0.18, "#ffffff"],
    [-0.08, 0.44, "#f2c14e"], [0.12, 0.47, "#e63946"], [0, 0.68, "#ffffff"],
  ];
  baubles.forEach(([dx, dy, color]) => fillCircle(ctx, x + h * dx, baseY - h * dy, h * 0.032, color));
  drawStar(ctx, x, baseY - h, h * 0.1, "#ffd76a");
}

// Calls draw(x, y, random) down both side margins.
function scatterMargins(L, seed, step, draw) {
  const random = seededRandom(seed);
  for (let y = L.header - 20; y < L.height - L.footer + 20; y += step) {
    for (const side of [0, 1]) {
      const x = STRIP.margin * (0.3 + random() * 0.4);
      draw(side ? L.width - x : x, y + random() * step * 0.6, random);
    }
  }
}

function glowing(ctx, color, blur, draw) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  draw();
  ctx.restore();
}

// ---- Themes ----
// background() paints under the photos; overlay() paints above them.
// L = { width, height, header, footer, footerY, cells }
const THEMES = {
  christmas: {
    label: "크리스마스", emoji: "🎄", headline: "메리 크리스마스",
    footerText: "메리 크리스마스 🎄", metaColor: "#0f3b2c",
    title: "#fff6e0", sub: "#f5cf73", caption: "#fff6e0", date: "#f5cf73",
    border: "#e7b84b", borderWidth: 8, radius: 14, stickers: ["🎁", "⛄", "🔔", "🎅"],
    background(ctx, L) {
      ctx.fillStyle = verticalGradient(ctx, L.height, ["#a3142d", "#7d0c20", "#5f0718"]);
      ctx.fillRect(0, 0, L.width, L.height);
      scatterMargins(L, 24, 130, (x, y, random) => {
        drawSnowflake(ctx, x, y, 13 + random() * 13, random() > 0.35 ? "#ffffffcc" : "#f5cf73", random() * 2);
      });
      [[150, 150, 34], [270, 205, 20], [L.width - 150, 150, 34], [L.width - 270, 205, 20]].forEach(
        ([x, y, r]) => drawSnowflake(ctx, x, y, r, "#ffffffdd", 0.2)
      );
      // Snowy ground
      ctx.fillStyle = "#fbfdff";
      ctx.beginPath();
      ctx.moveTo(0, L.height);
      ctx.lineTo(0, L.height - 72);
      ctx.quadraticCurveTo(L.width * 0.25, L.height - 20, L.width * 0.5, L.height - 48);
      ctx.quadraticCurveTo(L.width * 0.75, L.height - 80, L.width, L.height - 56);
      ctx.lineTo(L.width, L.height);
      ctx.fill();
      drawTree(ctx, 125, L.height - 42, 185);
      drawTree(ctx, L.width - 125, L.height - 42, 185);
    },
    overlay(ctx, L) {
      // String lights
      const swags = 6;
      const w = L.width / swags;
      const bulbs = ["#ff5d5d", "#ffd76a", "#5fd38d", "#7cc4ff"];
      ctx.strokeStyle = "#1f7a45";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(0, 26);
      for (let i = 0; i < swags; i++) ctx.quadraticCurveTo((i + 0.5) * w, 88, (i + 1) * w, 26);
      ctx.stroke();
      for (let i = 0; i < swags * 4; i++) {
        const t = (i % 4) / 4 + 0.125;
        const color = bulbs[i % bulbs.length];
        const y = 26 + 2 * t * (1 - t) * 62;
        glowing(ctx, color, 22, () => fillCircle(ctx, (Math.floor(i / 4) + t) * w, y + 12, 11, color));
      }
    },
  },

  seoul: {
    label: "서울 네온", emoji: "🌃", headline: "서울의 밤 · SEOUL NIGHT",
    footerText: "오늘 밤, 서울에서 🌙", metaColor: "#120a2e",
    title: "#ffffff", sub: "#6ff3ff", caption: "#ffe6fb", date: "#6ff3ff", glow: "#ff3fc5",
    border: "#ff4fcb", borderAlt: "#3ce7ff", borderWidth: 7, radius: 10, stickers: ["💜", "🎤", "✨", "🍜"],
    background(ctx, L) {
      ctx.fillStyle = verticalGradient(ctx, L.height, ["#0c0726", "#1d0b46", "#3b0f5c"]);
      ctx.fillRect(0, 0, L.width, L.height);
      scatterMargins(L, 7, 90, (x, y, random) => {
        drawStar(ctx, x, y, 5 + random() * 11, random() > 0.5 ? "#ff9be6" : "#a6f6ff", 4, 0.25);
      });
      // Skyline: tall at the edges, low behind the caption
      const random = seededRandom(88);
      for (let x = 0; x < L.width; ) {
        const w = 52 + random() * 40;
        const edge = Math.abs(x + w / 2 - L.width / 2) / (L.width / 2);
        const h = edge > 0.62 ? 110 + random() * 95 : 34 + random() * 22;
        ctx.fillStyle = "#0a0520";
        ctx.fillRect(x, L.height - h, w, h);
        for (let wy = L.height - h + 14; wy < L.height - 12; wy += 22) {
          for (let wx = x + 10; wx < x + w - 14; wx += 18) {
            if (random() > 0.5) {
              ctx.fillStyle = random() > 0.4 ? "#ffd66e" : "#6ff3ff";
              ctx.fillRect(wx, wy, 8, 10);
            }
          }
        }
        x += w + 4;
      }
      // N Seoul Tower and moon
      const tx = L.width - 190;
      glowing(ctx, "#ff3fc5", 24, () => {
        ctx.fillStyle = "#ff7ad9";
        ctx.fillRect(tx - 5, 74, 10, 156);
        ctx.fillRect(tx - 24, 126, 48, 26);
        ctx.fillRect(tx - 2, 40, 4, 40);
      });
      glowing(ctx, "#fff2b0", 40, () => fillCircle(ctx, 190, 120, 40, "#fff2b0"));
      fillCircle(ctx, 208, 108, 35, "#0f0830");
    },
    overlay(ctx, L) {
      glowing(ctx, "#3ce7ff", 26, () => {
        ctx.strokeStyle = "#3ce7ff";
        ctx.lineWidth = 5;
        roundedPath(ctx, 20, 20, L.width - 40, L.height - 40, 26);
        ctx.stroke();
      });
    },
  },

  hanok: {
    label: "한옥", emoji: "🏯", headline: "고운 날, 한옥에서",
    footerText: "고운 날의 우리 🌸", metaColor: "#3c4a45",
    title: "#2f2a26", sub: "#9c3b2e", caption: "#2f2a26", date: "#7a6048",
    border: "#5a3a24", borderWidth: 12, radius: 2, stickers: ["🌸", "🏮"],
    background(ctx, L) {
      ctx.fillStyle = "#f5ead3"; // hanji paper
      ctx.fillRect(0, 0, L.width, L.height);
      const random = seededRandom(5);
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 420; i++) {
        const x = random() * L.width;
        const y = random() * L.height;
        ctx.strokeStyle = random() > 0.5 ? "#d9c49a66" : "#ffffff99";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + random() * 44 - 22, y + random() * 24 - 12);
        ctx.stroke();
      }
      // Plum branches in the footer corners
      for (const side of [1, -1]) {
        ctx.save();
        ctx.translate(side === 1 ? 0 : L.width, L.height);
        ctx.scale(side, 1);
        ctx.strokeStyle = "#5a3a24";
        ctx.lineCap = "round";
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(-10, -30);
        ctx.quadraticCurveTo(100, -60, 220, -170);
        ctx.moveTo(90, -72);
        ctx.quadraticCurveTo(110, -130, 90, -190);
        ctx.stroke();
        [[220, -172, 26], [160, -112, 22], [88, -192, 26], [104, -124, 18], [50, -50, 24]].forEach(
          ([x, y, r]) => drawFlower(ctx, x, y, r, "#e58a9b", "#f7d774")
        );
        ctx.restore();
      }
    },
    overlay(ctx, L) {
      // Tiled roof with upturned eaves
      ctx.fillStyle = "#39433f";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(L.width, 0);
      ctx.lineTo(L.width, 40);
      ctx.quadraticCurveTo(L.width * 0.82, 82, L.width / 2, 82);
      ctx.quadraticCurveTo(L.width * 0.18, 82, 0, 40);
      ctx.fill();
      const colors = ["#2f7d6b", "#c0392b", "#2c5aa0", "#e0a92e"]; // dancheong
      const tiles = 34;
      for (let i = 0; i <= tiles; i++) {
        const t = i / tiles;
        const x = t * L.width;
        const y = 82 - 42 * Math.pow(Math.abs(t - 0.5) * 2, 2.4);
        ctx.strokeStyle = "#57645e";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, y - 8);
        ctx.stroke();
        fillCircle(ctx, x, y, 14, "#222a27");
        fillCircle(ctx, x, y, 8, colors[i % colors.length]);
      }
      // Red seal
      const s = 76;
      const x = L.width - 210;
      ctx.fillStyle = "#b8352a";
      roundedPath(ctx, x, 128, s, s, 10);
      ctx.fill();
      drawText(ctx, "인생", x + s / 2, 128 + s / 2 + 1, 32, "#fff4e2", s - 10);
    },
  },

  pastel: {
    label: "파스텔", emoji: "🎀", headline: "오늘도 반짝반짝 · Y2K",
    footerText: "우리 사이 반짝반짝 💖", metaColor: "#ffd9ec",
    title: "#8a5be0", sub: "#e0559c", caption: "#7a4bd0", date: "#e0559c", glow: "#ffffff",
    border: "#ffffff", borderWidth: 14, radius: 44, stickers: ["🎀", "💖", "🫧", "🍓"],
    background(ctx, L) {
      ctx.fillStyle = verticalGradient(ctx, L.height, ["#ffd1e8", "#e5d4ff", "#cdeeff", "#d6f8e4"]);
      ctx.fillRect(0, 0, L.width, L.height);
      // Checker bands
      const n = 28;
      const s = L.width / n;
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = "#ffffffaa";
        ctx.fillRect(i * s, (i % 2) * 24, s, 24);
        ctx.fillRect(i * s, L.height - 48 + (i % 2) * 24, s, 24);
      }
      const colors = ["#ff8fc4", "#b18cff", "#7fd0ff", "#ffd45e"];
      scatterMargins(L, 99, 115, (x, y, random) => {
        const color = colors[Math.floor(random() * colors.length)];
        const r = 11 + random() * 11;
        if (random() > 0.5) drawHeart(ctx, x, y, r, color);
        else drawStar(ctx, x, y, r * 1.3, color, 4, 0.32);
      });
      for (const side of [1, -1]) {
        const at = (x) => (side === 1 ? x : L.width - x);
        drawFlower(ctx, at(140), 150, 48, "#ffffff", "#ffd45e");
        drawStar(ctx, at(255), 195, 26, "#ff8fc4", 4, 0.32);
        drawFlower(ctx, at(130), L.footerY + 135, 62, "#ffffff", "#ffd45e");
        // Smile on the big flower
        fillCircle(ctx, at(130) - 7, L.footerY + 131, 3, "#7a4bd0");
        fillCircle(ctx, at(130) + 7, L.footerY + 131, 3, "#7a4bd0");
        ctx.strokeStyle = "#7a4bd0";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(at(130), L.footerY + 136, 7, 0.2, Math.PI - 0.2);
        ctx.stroke();
        drawHeart(ctx, at(225), L.footerY + 190, 20, "#ff8fc4");
      }
    },
  },

  classic: {
    label: "클래식", emoji: "🎞️", headline: "흑백 포토부스 · SINCE TODAY",
    footerText: "우리의 인생네컷", metaColor: "#f3f1ec",
    title: "#111111", sub: "#555555", caption: "#111111", date: "#555555",
    border: "#111111", borderWidth: 6, radius: 0, stickers: [],
    background(ctx, L) {
      ctx.fillStyle = "#faf9f6";
      ctx.fillRect(0, 0, L.width, L.height);
      // Film edges
      ctx.fillStyle = "#111111";
      ctx.fillRect(0, 0, 48, L.height);
      ctx.fillRect(L.width - 48, 0, 48, L.height);
      ctx.fillStyle = "#faf9f6";
      for (let y = 22; y < L.height - 30; y += 56) {
        for (const x of [12, L.width - 36]) {
          roundedPath(ctx, x, y, 24, 32, 6);
          ctx.fill();
        }
      }
      ctx.fillStyle = "#111111";
      for (const y of [50, 60, L.height - 62, L.height - 52]) {
        ctx.fillRect(STRIP.margin, y, L.width - STRIP.margin * 2, y === 50 || y === L.height - 52 ? 5 : 2);
      }
      for (const dx of [-330, -285, 285, 330]) drawStar(ctx, L.width / 2 + dx, 146, 17, "#111111");
    },
  },
};

// ---- Filters ----
// One list of operations drives the CSS preview, ctx.filter, and the pixel fallback.
const FILTERS = {
  natural: { label: "자연스럽게", ops: [] },
  soft: { label: "뽀샤시", ops: [["brightness", 1.08], ["contrast", 0.94], ["saturate", 1.08]], glow: 0.38 },
  vivid: { label: "선명하게", ops: [["contrast", 1.14], ["saturate", 1.35], ["brightness", 1.03]] },
  mono: { label: "흑백", ops: [["saturate", 0], ["contrast", 1.12], ["brightness", 1.04]] },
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
      small = makeCanvas(60, 80);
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

function stripLayout(count) {
  const { margin, gap, cellW, cellH, header, footer } = STRIP;
  const rows = Math.ceil(count / 2);
  const cells = Array.from({ length: count }, (_, i) => ({
    x: margin + (i % 2) * (cellW + gap),
    y: header + Math.floor(i / 2) * (cellH + gap),
    w: cellW,
    h: cellH,
  }));
  const footerY = header + rows * cellH + (rows - 1) * gap;
  return { width: margin * 2 + cellW * 2 + gap, height: footerY + footer, header, footer, footerY, cells };
}

function drawText(ctx, text, x, y, size, color, maxWidth, weight = 700) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  const width = ctx.measureText(text).width;
  if (width > maxWidth) ctx.font = `${weight} ${Math.floor((size * maxWidth) / width)}px ${FONT}`;
  ctx.fillText(text, x, y);
}

function drawStrip(canvas, { shots, themeId, filterId, caption, date }) {
  const theme = THEMES[themeId];
  const L = stripLayout(shots.length);
  canvas.width = L.width; // also clears and resets the context
  canvas.height = L.height;
  const ctx = context2d(canvas);
  const isolated = (draw) => {
    ctx.save();
    draw();
    ctx.restore();
  };

  isolated(() => theme.background(ctx, L));

  L.cells.forEach((cell, i) => {
    const border = theme.borderAlt && (i % 2 ^ (i >> 1) % 2) ? theme.borderAlt : theme.border;
    isolated(() => {
      roundedPath(ctx, cell.x, cell.y, cell.w, cell.h, theme.radius);
      ctx.clip();
      ctx.drawImage(filteredCell(shots[i], filterId), cell.x, cell.y, cell.w, cell.h);
    });
    isolated(() => {
      if (theme.borderAlt) {
        ctx.shadowColor = border;
        ctx.shadowBlur = 24;
      }
      ctx.strokeStyle = border;
      ctx.lineWidth = theme.borderWidth;
      roundedPath(ctx, cell.x, cell.y, cell.w, cell.h, theme.radius);
      ctx.stroke();
    });
  });

  // Emoji stickers on the outer corners, clear of faces
  L.cells.forEach((cell, i) => {
    if (!theme.stickers.length) return;
    const left = i % 2 === 0;
    isolated(() => {
      ctx.translate(left ? cell.x + 14 : cell.x + cell.w - 14, left ? cell.y + cell.h - 30 : cell.y + 34);
      ctx.rotate(left ? -0.2 : 0.2);
      drawText(ctx, theme.stickers[i % theme.stickers.length], 0, 0, 80, "#000", 200);
    });
  });

  if (theme.overlay) isolated(() => theme.overlay(ctx, L));

  isolated(() => {
    if (theme.glow) {
      ctx.shadowColor = theme.glow;
      ctx.shadowBlur = 24;
    }
    const cx = L.width / 2;
    drawText(ctx, "인생네컷", cx, 146, 86, theme.title, 600, 900);
    drawText(ctx, `${theme.label} · ${theme.headline}`, cx, 214, 32, theme.sub, 760);
    drawText(ctx, caption || theme.footerText, cx, L.footerY + 98, 58, theme.caption, L.width - 540, 800);
    drawText(ctx, formatDate(date, "."), cx, L.footerY + 172, 36, theme.date, 400);
  });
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
  themePicker: $("themePicker"),
  cutsPicker: $("cutsPicker"),
  timerPicker: $("timerPicker"),
  filterPicker: $("filterPicker"),
  captionInput: $("captionInput"),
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
  downloadStripButton: $("downloadStripButton"),
  downloadPhotosButton: $("downloadPhotosButton"),
  shareButton: $("shareButton"),
  resultHint: $("resultHint"),
  thumbRow: $("thumbRow"),
};

const state = {
  theme: CONFIG.defaultTheme,
  cuts: CONFIG.defaultCuts,
  timer: CONFIG.defaultTimerSeconds,
  filter: CONFIG.defaultFilter,
  shots: [], // raw, unfiltered 3:4 canvases of the finished strip
  shotDate: new Date(),
  run: null, // active shoot: { controller, signal, stream, wakeLock, message }
  loading: false, // decoding uploads
  replaceIndex: null, // cut waiting for a replacement upload
  cameraBlocked: false, // thumbnails open the file picker directly
  fromUpload: false, // strip was made from uploads, so thumbnails do the same
  stripReady: false, // stripCanvas holds a complete drawing of the current strip
  stripBlob: null, // promise of the PNG for the current strip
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
  el.statusMessage.textContent = message;
  el.statusMessage.dataset.tone = tone;
}

// ---- Pickers ----

function createPicker(container, options, selected, onSelect) {
  const chips = options.map(({ value, label }) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.textContent = label;
    chip.setAttribute("role", "radio");
    chip.addEventListener("click", () => select(value));
    container.append(chip);
    return chip;
  });

  function mark(value) {
    chips.forEach((chip, i) => {
      const checked = options[i].value === value;
      chip.setAttribute("aria-checked", String(checked));
      chip.tabIndex = checked ? 0 : -1;
    });
  }

  function select(value) {
    mark(value);
    onSelect(value);
  }

  container.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    const current = chips.indexOf(document.activeElement);
    if (!step || current < 0) return;
    event.preventDefault();
    const next = (current + step + chips.length) % chips.length;
    chips[next].focus();
    select(options[next].value);
  });

  mark(selected);
}

function setPickerDisabled(container, disabled) {
  for (const chip of container.children) chip.disabled = disabled;
}

function applyTheme(themeId) {
  state.theme = themeId;
  const theme = THEMES[themeId];
  document.body.dataset.theme = themeId;
  document.querySelector(".placeholder-emoji").textContent = theme.emoji;
  document.querySelector('meta[name="theme-color"]').content = theme.metaColor;
  el.captionInput.placeholder = `예: ${theme.footerText}`;
  renderStrip();
}

function applyFilter(filterId) {
  state.filter = filterId;
  const filter = FILTERS[filterId];
  el.camera.style.filter = filterCss(filter);
  el.softGlow.hidden = !filter.glow;
  el.softGlow.style.opacity = String(filter.glow || 0);
  renderResult();
}

function applyCuts(cuts) {
  state.cuts = cuts;
  if (!state.shots.length) {
    renderDots(cuts, 0);
  } else if (cuts !== state.shots.length) {
    setStatus(`다음 촬영부터 ${cuts}컷으로 찍어요.`);
  }
}

// ---- UI sync ----

// retaking: every cut but the current one is already finished.
function renderDots(total, done, current = -1, retaking = false) {
  let label = `촬영 진행 상황: ${total}컷 중 `;
  if (retaking) label += `${current + 1}번째 컷 다시 찍는 중`;
  else label += `${done}컷 완료${current >= 0 ? `, ${current + 1}번째 컷 찍는 중` : ""}`;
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

const thumbLabel = (i) => `${i + 1}번째 컷 ${replacesByUpload() ? "다른 사진으로 바꾸기" : "다시 찍기"}`;

function syncControls() {
  const shooting = Boolean(state.run);
  const busy = shooting || state.loading;
  const hasResult = state.shots.length > 0;

  el.startButton.textContent = shooting ? "취소" : "촬영 시작 📸";
  el.startButton.classList.toggle("is-cancel", shooting);
  el.startButton.hidden = hasResult && !shooting;
  el.startButton.disabled = state.loading;
  el.retakeButton.hidden = !hasResult || shooting;
  el.retakeButton.disabled = busy;

  setPickerDisabled(el.cutsPicker, busy);
  setPickerDisabled(el.timerPicker, busy);
  Array.from(el.thumbRow.children).forEach((thumb, i) => {
    thumb.disabled = busy;
    thumb.setAttribute("aria-label", thumbLabel(i));
  });
  if (hasResult) {
    const count = state.shots.length;
    el.resultSection.setAttribute("aria-label", `완성된 ${count}컷 사진`);
    el.downloadStripButton.textContent = `${count}컷 다운로드 ⬇️`;
    el.resultHint.textContent = replacesByUpload()
      ? "사진을 누르면 그 컷만 다른 사진으로 바꿀 수 있어요."
      : "사진을 눌러 한 컷만 다시 찍을 수도 있어요.";
  }

  el.uploadInput.disabled = busy;
  el.uploadInput.multiple = state.replaceIndex === null;
  el.uploadLabel.classList.toggle("is-disabled", busy);
  el.uploadLabel.textContent =
    state.replaceIndex === null ? "사진 올리기" : `${state.replaceIndex + 1}번째 컷 올리기`;
  el.cancelReplaceButton.hidden = state.replaceIndex === null || busy;

  el.stage.classList.toggle("is-live", shooting);
  el.stagePlaceholder.hidden = shooting;
  if (!shooting) {
    el.countdown.hidden = true;
    el.posePrompt.hidden = true;
    el.poseLive.textContent = "";
    renderDots(hasResult ? state.shots.length : state.cuts, state.shots.length);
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
  setStatus("사진 바꾸기를 취소했어요. 원래 사진은 그대로예요.");
  const thumb = el.thumbRow.children[index];
  if (thumb) thumb.focus(); // also scrolls back to the cut
}

// ---- Result ----

const RENDER_ERROR = "사진을 그리지 못했어요. 다른 앱이나 탭을 닫고 테마나 필터를 다시 골라 주세요.";

let renderTimer = 0;

// Throws if the browser cannot draw, leaving stripReady false so that saving
// retries instead of exporting a half-drawn strip.
function paintStrip() {
  clearTimeout(renderTimer);
  renderTimer = 0;
  state.stripReady = false;
  state.stripBlob = null;
  try {
    drawStrip(el.stripCanvas, {
      shots: state.shots,
      themeId: state.theme,
      filterId: state.filter,
      caption: el.captionInput.value.trim(),
      date: state.shotDate,
    });
  } catch (error) {
    releaseCanvas(el.stripCanvas);
    throw error;
  }
  state.stripReady = true;
  el.stripCanvas.setAttribute("role", "img");
  el.stripCanvas.setAttribute("aria-label", `${THEMES[state.theme].label} 테마 인생네컷, ${state.shots.length}컷`);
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
  // Encode early: iOS only opens the share sheet shortly after a tap.
  if (el.shareButton.hidden) return;
  getStripBlob().catch(() => { state.stripBlob = null; });
  if (isIOS) photoFiles();
}

function renderThumbs() {
  el.thumbRow.replaceChildren(
    ...state.shots.map((shot, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "thumb";
      button.setAttribute("aria-label", thumbLabel(i));
      const canvas = makeCanvas(180, 240);
      try {
        context2d(canvas).drawImage(filteredCell(shot, state.filter), 0, 0, 180, 240);
      } catch (error) {
        console.error(error); // the numbered button still works without its picture
      }
      const number = document.createElement("span");
      number.textContent = String(i + 1);
      button.append(canvas, number);
      button.disabled = Boolean(state.run) || state.loading;
      button.addEventListener("click", () => retakeCut(i));
      return button;
    })
  );
}

function renderResult() {
  if (!state.shots.length) return;
  renderStrip();
  renderThumbs();
}

function showResult(shots, date) {
  const previous = state.shots;
  state.shots = shots;
  state.shotDate = date;
  releaseUnusedShots(previous);
  el.resultSection.hidden = false;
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

const UPLOAD_HINT = "아래 ‘사진 올리기’로도 인생네컷을 만들 수 있어요.";
const HIDDEN_MESSAGE = "화면을 벗어나서 촬영을 멈췄어요. 다시 시작해 주세요.";

function cameraError(error) {
  switch (error && error.name) {
    case "NotAllowedError":
    case "SecurityError":
      return new BoothError(`카메라 권한이 꺼져 있어요. 브라우저 설정에서 허용해 주세요. ${UPLOAD_HINT}`, true);
    case "NotFoundError":
    case "OverconstrainedError":
      return new BoothError(`사용할 수 있는 카메라를 찾지 못했어요. ${UPLOAD_HINT}`, true);
    case "NotReadableError":
    case "AbortError":
      return new BoothError(`다른 앱이 카메라를 쓰고 있는 것 같아요. 닫고 다시 시도해 주세요. ${UPLOAD_HINT}`);
    default:
      return new BoothError(`카메라를 켜지 못했어요. ${UPLOAD_HINT}`);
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
    throw new BoothError(`카메라는 HTTPS 주소에서만 켤 수 있어요. ${UPLOAD_HINT}`, true);
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new BoothError(`이 브라우저에서는 카메라를 쓸 수 없어요. Safari나 Chrome에서 열어 주세요. ${UPLOAD_HINT}`, true);
  }

  const request = navigator.mediaDevices
    .getUserMedia({
      audio: false,
      video: { facingMode: "user", width: { ideal: 1080 }, height: { ideal: 1440 } },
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
      track.addEventListener("ended", () => cancelRun(run, "카메라 연결이 끊겨서 촬영을 멈췄어요."));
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
    throw new BoothError(`카메라 화면이 멈춰서 찍지 못했어요. 다시 시도해 주세요. ${UPLOAD_HINT}`);
  }
}

// Center-crops to 3:4, the same framing as the object-fit: cover preview.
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

async function shootCut(index, seconds, run) {
  const { signal } = run;
  const pose = CONFIG.poses[index % CONFIG.poses.length];
  el.posePrompt.textContent = pose;
  el.posePrompt.hidden = false;
  el.poseLive.textContent = pose; // always rendered, so screen readers catch the change
  await pause(900, signal);

  el.countdown.hidden = false;
  for (let left = seconds; left > 0; left--) {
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
  const controller = new AbortController();
  const run = { controller, signal: controller.signal, stream: null, wakeLock: null, message: "" };
  const seconds = state.timer;
  const shots = baseShots.slice();
  const total = Math.max(baseShots.length, indices.length);
  const retaking = indices.length === 1;
  let failure = null;

  state.run = run;
  state.replaceIndex = null;
  unlockAudio();
  syncControls();
  if (retaking) renderDots(total, total - 1, indices[0], true);
  else renderDots(total, 0);
  setStatus("카메라를 켜는 중이에요. 권한을 물어보면 ‘허용’을 눌러 주세요.");
  scrollToElement(el.stage, "start");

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
      setStatus(retaking ? `${index + 1}번째 컷을 다시 찍어요!` : `${total}컷 중 ${index + 1}번째 컷`);
      shots[index] = await shootCut(index, seconds, run);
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
    setStatus("완성! 마음에 드는 테마와 필터로 바꿔 보세요. ✨");
    if (!retaking) state.fromUpload = false;
    showResult(shots, retaking ? state.shotDate : new Date());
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
      `${known ? failure.message.replace(UPLOAD_HINT, "") : "촬영 중 문제가 생겼어요. "}` +
        `‘${indices[0] + 1}번째 컷 올리기’를 눌러 사진으로 바꿀 수 있어요.`,
      "error"
    );
  } else {
    setStatus(known ? failure.message : `촬영 중 문제가 생겼어요. 다시 시도해 주세요. ${UPLOAD_HINT}`, "error");
  }
}

function startShoot() {
  shoot(Array.from({ length: state.cuts }, (_, i) => i), []);
}

function retakeCut(index) {
  if (state.run || state.loading) return;
  if (replacesByUpload()) {
    setReplaceIndex(index);
    setStatus(`${index + 1}번째 컷을 바꿀 사진을 한 장 골라 주세요. 그만두려면 ‘바꾸기 취소’를 눌러 주세요.`);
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
  if (files.length < needed) {
    const fits = CONFIG.cutOptions.filter((n) => n <= files.length).pop();
    setStatus(
      `사진을 ${files.length}장 골랐어요. ${needed}컷에는 ${needed}장이 필요해요. ` +
        (fits ? `사진을 더 고르거나 컷 수를 ${fits}컷으로 줄여 주세요.` : `한 번에 ${needed}장을 골라 주세요.`),
      "error"
    );
    return;
  }

  state.loading = true;
  syncControls();
  setStatus("사진을 불러오는 중이에요…");
  let shots = null;
  const loaded = [];
  try {
    for (const file of files.slice(0, needed)) loaded.push(await shotFromFile(file)); // one at a time to save memory
    shots = replacing ? state.shots.map((shot, i) => (i === replaceIndex ? loaded[0] : shot)) : loaded;
  } catch (error) {
    console.error(error);
    loaded.forEach(releaseShot);
  }
  state.loading = false;

  if (!shots) {
    syncControls();
    setStatus("열 수 없는 사진이 있어요. JPG나 PNG 사진으로 다시 골라 주세요.", "error");
    return;
  }
  state.replaceIndex = null;
  if (!replacing) state.fromUpload = true;
  setStatus(
    files.length > needed ? `앞에서부터 ${needed}장으로 완성했어요! ✨` : "완성! 마음에 드는 테마와 필터로 바꿔 보세요. ✨"
  );
  showResult(shots, replacing ? state.shotDate : new Date());
}

// ---- Downloads and sharing ----

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("PNG encoding failed"))), "image/png");
  });
}

async function getStripBlob() {
  // Include a caption typed just now, or retry a drawing that failed.
  if (renderTimer || !state.stripReady) paintStrip();
  if (!state.stripBlob) state.stripBlob = canvasToBlob(el.stripCanvas);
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

// Returns false when the caller should fall back to a download. waited: the
// files were still encoding at the tap, so the browser may want a fresh one.
async function shareFiles(files, waited = false) {
  if (!canShareFiles(files)) return false;
  try {
    await navigator.share({ files });
    return true;
  } catch (error) {
    if (waited && error.name === "NotAllowedError") {
      setStatus("사진 준비가 끝났어요. 버튼을 한 번 더 눌러 주세요.");
      return true;
    }
    return error.name === "AbortError"; // closed the sheet on purpose
  }
}

const pngFile = (blob, name) => new File([blob], name, { type: "image/png" });

async function downloadStrip() {
  downloadBlob(await getStripBlob(), fileName());
  setStatus(`${state.shots.length}컷 사진을 저장했어요! 💾`);
}

async function shareStrip() {
  const blob = await getStripBlob();
  if (await shareFiles([pngFile(blob, fileName())])) return;
  downloadBlob(blob, fileName());
  setStatus("공유할 수 없어서 대신 다운로드했어요.");
}

// Entries a tapped download is waiting for. They are tracked apart from
// state.photos, which a filter change replaces while the download still runs.
const photoSaves = new Set();

// Frees the given cuts, except those on the current strip or still needed by a
// download; that download calls this again once it is done with them.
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
// filter, so theme and caption changes keep them.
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

async function downloadPhotos() {
  const entry = photoFiles();
  const waited = !entry.ready;
  let files;
  photoSaves.add(entry);
  try {
    if (waited) setStatus("사진을 준비하는 중이에요…");
    files = await entry.files;
  } finally {
    photoSaves.delete(entry);
    releaseUnusedShots(entry.shots); // cuts replaced while encoding
  }
  // iOS handles several downloads in a row poorly; its share sheet saves them all.
  if (isIOS && (await shareFiles(files, waited))) {
    if (el.statusMessage.textContent === "사진을 준비하는 중이에요…") setStatus("");
    return;
  }
  for (const file of files) {
    downloadBlob(file, file.name);
    await wait(400); // browsers drop downloads fired back to back
  }
  setStatus(`사진 ${files.length}장을 저장했어요! 💾`);
}

function onSaveClick(button, action) {
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      await action();
    } catch (error) {
      console.error(error);
      state.stripBlob = null;
      state.photos = null;
      setStatus("저장하지 못했어요. 다시 시도해 주세요.", "error");
    } finally {
      button.disabled = false;
    }
  });
}

// ---- Wire up ----

function init() {
  const fromMap = (map, label) => Object.entries(map).map(([value, item]) => ({ value, label: label(item) }));

  createPicker(el.themePicker, fromMap(THEMES, (t) => `${t.emoji} ${t.label}`), state.theme, applyTheme);
  createPicker(el.cutsPicker, CONFIG.cutOptions.map((n) => ({ value: n, label: `${n}컷` })), state.cuts, applyCuts);
  createPicker(
    el.timerPicker,
    CONFIG.timerOptions.map((n) => ({ value: n, label: `${n}초` })),
    state.timer,
    (seconds) => { state.timer = seconds; }
  );
  createPicker(el.filterPicker, fromMap(FILTERS, (f) => f.label), state.filter, applyFilter);

  el.captionInput.addEventListener("input", () => {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(renderStrip, 250);
  });
  el.captionInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) el.captionInput.blur();
  });

  el.startButton.addEventListener("click", () => {
    if (state.run) cancelRun(state.run, "촬영을 취소했어요.");
    else startShoot();
  });
  el.retakeButton.addEventListener("click", startShoot);
  el.uploadInput.addEventListener("change", handleUpload);
  el.uploadInput.addEventListener("cancel", exitReplaceMode);
  el.cancelReplaceButton.addEventListener("click", exitReplaceMode);

  onSaveClick(el.downloadStripButton, downloadStrip);
  onSaveClick(el.downloadPhotosButton, downloadPhotos);
  onSaveClick(el.shareButton, shareStrip);
  if (typeof File === "function" && canShareFiles([pngFile(new Blob(["x"]), "test.png")])) {
    el.shareButton.hidden = false;
    if (isIOS) {
      // On iOS only the share sheet can save to the Photos app.
      el.shareButton.textContent = "사진 앱에 저장 · 공유";
      el.shareButton.classList.add("btn-primary", "is-first");
      el.downloadStripButton.classList.remove("btn-primary");
    }
  }

  // Phones freeze the camera in the background, so stop instead of capturing a stale frame.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.run) cancelRun(state.run, HIDDEN_MESSAGE);
  });
  window.addEventListener("pagehide", () => {
    if (state.run) cancelRun(state.run, "촬영을 멈췄어요.");
  });

  applyTheme(state.theme);
  applyFilter(state.filter);
  syncControls();
}

init();
