// Photoria — online photo booth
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
const FOOTER_ROWS = { mark: 60, caption: 110, date: 156, dateAlone: 130, wordmark: 197 };

const SANS = '"Helvetica Neue", "Segoe UI", Roboto, Arial, sans-serif';
const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const MONO = '"Courier New", Courier, monospace';

// Metallic and multicolor runs for gradients, glitter and trims
const GOLD = ["#fff3b0", "#f0b429", "#b9770e", "#ffe58a", "#d99a1c"];
const CHROME = ["#ffffff", "#8d8d8d", "#3a3a3a", "#e9e9e9", "#6f6f6f"];
const HOLO = ["#7df9ff", "#b78bff", "#ff7ad9", "#ffe66d", "#7dffb2"];
const SUNSET = ["#ffcf3d", "#ff7a2f", "#f0386b", "#8a2be2"];

// Reference photos, 800 x 600. status: idle, loading, ready or failed.
const POSES = [
  "Cup your cheeks",
  "Silly faces",
  "Kissy face",
  "Tongues out",
  "Heart frame",
  "Peace and wink",
  "Peace over one eye",
  "Double thumbs up",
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

// Straight gradient through evenly spaced colors
function blend(ctx, x0, y0, x1, y1, colors) {
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}

// Slim four-pointed sparkle by default; five points and a wide waist make a
// classic star, twelve or more a comic burst.
function traceStar(ctx, x, y, r, points = 4, waist = 0.2) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 ? r * waist : r;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  ctx.closePath();
}
function drawStar(ctx, x, y, r, color, points, waist) {
  ctx.fillStyle = color;
  traceStar(ctx, x, y, r, points, waist);
  ctx.fill();
}

// Star with a thick outline, like a sticker
function drawSticker(ctx, x, y, r, fill, outline, points = 5, waist = 0.45) {
  traceStar(ctx, x, y, r, points, waist);
  ctx.lineJoin = "round";
  ctx.strokeStyle = outline;
  ctx.lineWidth = r * 0.2;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
}

// Sparkle with a halo and a white core
function drawGlint(ctx, x, y, r, color) {
  ctx.save();
  ctx.globalAlpha = 0.22;
  fillCircle(ctx, x, y, r * 0.62, color);
  fillCircle(ctx, x, y, r * 0.38, color);
  ctx.restore();
  drawStar(ctx, x, y, r, color);
  drawStar(ctx, x, y, r * 0.6, "#ffffff");
}

// Glowing tube along the path that trace() builds. Layered strokes instead of
// shadowBlur, which ignores the canvas scale and would differ in the previews.
function drawNeon(ctx, color, width, trace) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [spread, alpha, tint] of [[5, 0.14, color], [3, 0.24, color], [1.7, 0.95, color], [0.6, 1, "#ffffff"]]) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = tint;
    ctx.lineWidth = width * spread;
    ctx.beginPath();
    trace();
    ctx.stroke();
  }
  ctx.restore();
}

// Layered rays, one ring per color, with a dot at the end of each
function drawFirework(ctx, x, y, r, colors) {
  const rays = 18;
  ctx.lineCap = "round";
  colors.forEach((color, ring) => {
    const reach = r * (1 - ring * 0.27);
    const at = (i, d) => {
      const angle = (Math.PI * 2 * (i + ring / 2)) / rays;
      return [x + Math.cos(angle) * d, y + Math.sin(angle) * d];
    };
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2.5, r * 0.04);
    ctx.beginPath();
    for (let i = 0; i < rays; i++) {
      ctx.moveTo(...at(i, reach * 0.4));
      ctx.lineTo(...at(i, reach * 0.84));
    }
    ctx.stroke();
    for (let i = 0; i < rays; i++) fillCircle(ctx, ...at(i, reach), Math.max(2.5, r * 0.04), color);
  });
  drawStar(ctx, x, y, r * 0.3, "#ffffff");
}

// Glass ornament; shades run from lit to shadow
function drawBauble(ctx, x, y, r, shades) {
  ctx.strokeStyle = GOLD[1];
  ctx.lineWidth = r * 0.07;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.2);
  ctx.lineTo(x, y - r * 1.9);
  ctx.stroke();
  fillCircle(ctx, x, y, r, blend(ctx, x - r, y - r, x + r, y + r, shades));
  ctx.strokeStyle = GOLD[0];
  ctx.lineWidth = r * 0.12;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i < 9; i++) ctx.lineTo(x + r * (i * 0.21 - 0.84), y + r * (i % 2 ? -0.02 : 0.28));
  ctx.stroke();
  ctx.fillStyle = blend(ctx, x - r * 0.2, y, x + r * 0.2, y, GOLD);
  ctx.fillRect(x - r * 0.2, y - r * 1.22, r * 0.4, r * 0.28);
  fillCircle(ctx, x - r * 0.38, y - r * 0.42, r * 0.17, "rgba(255, 255, 255, 0.8)");
}

// Mirror tiles that narrow towards the rim of the ball
function drawDiscoBall(ctx, x, y, r, colors) {
  const random = seededRandom(54);
  const step = Math.PI / 10;
  ctx.strokeStyle = CHROME[1];
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x, y - r * 1.5);
  ctx.stroke();
  fillCircle(ctx, x, y, r * 1.03, "#1b1240");
  for (let row = -5; row < 5; row++) {
    const top = r * Math.sin(row * step);
    const bottom = r * Math.sin((row + 1) * step);
    const half = r * Math.cos((row + 0.5) * step);
    for (let column = -5; column < 5; column++) {
      const left = half * Math.sin(column * step);
      const right = half * Math.sin((column + 1) * step);
      ctx.fillStyle = colors[Math.floor(random() * colors.length)];
      ctx.fillRect(x + left, y + top, Math.max(1, right - left - 2), Math.max(1, bottom - top - 2));
    }
  }
  drawGlint(ctx, x - r * 0.4, y - r * 0.42, r * 0.5, "#ffffff");
}

// Champagne flute; tilt in radians
function drawFlute(ctx, x, y, s, tilt, outline) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-s * 0.25, -s);
  ctx.lineTo(s * 0.25, -s);
  ctx.quadraticCurveTo(s * 0.26, s * 0.1, 0, s * 0.22);
  ctx.quadraticCurveTo(-s * 0.26, s * 0.1, -s * 0.25, -s);
  ctx.closePath();
  ctx.fillStyle = blend(ctx, 0, -s, 0, s * 0.22, ["#fff6cf", "#ffc93c", "#ff8a1f"]);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = s * 0.06;
  ctx.moveTo(0, s * 0.22);
  ctx.lineTo(0, s * 0.85);
  ctx.moveTo(-s * 0.26, s * 0.85);
  ctx.lineTo(s * 0.26, s * 0.85);
  ctx.stroke();
  for (const [bx, by, br] of [[-0.08, -0.2, 0.04], [0.07, -0.45, 0.05], [-0.05, -0.7, 0.045]]) {
    fillCircle(ctx, s * bx, s * by, s * br, "#ffffff");
  }
  ctx.restore();
}

// Seventies sun: rays around rings that go from dark to light
function drawSun(ctx, x, y, r, colors) {
  drawStar(ctx, x, y, r, colors[0], 16, 0.72);
  colors.forEach((color, i) => fillCircle(ctx, x, y, r * 0.7 * (1 - i / colors.length), color));
}

function traceTree(ctx, x, y, s) {
  const side = [[0.36, -0.4], [0.18, -0.4], [0.56, 0.12], [0.3, 0.12], [0.76, 0.66], [0.13, 0.66], [0.13, 0.94]];
  ctx.moveTo(x, y - s);
  for (const [dx, dy] of side) ctx.lineTo(x + dx * s, y + dy * s);
  for (const [dx, dy] of side.reverse()) ctx.lineTo(x - dx * s, y + dy * s);
  ctx.closePath();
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

// Six-armed snowflake
function drawFlake(ctx, x, y, r, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.5, r * 0.13);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI * i) / 3 - Math.PI / 2;
    const at = (a, d) => [x + Math.cos(a) * d, y + Math.sin(a) * d];
    ctx.moveTo(x, y);
    ctx.lineTo(...at(angle, r));
    ctx.moveTo(...at(angle - 0.36, r * 0.86));
    ctx.lineTo(...at(angle, r * 0.56));
    ctx.lineTo(...at(angle + 0.36, r * 0.86));
  }
  ctx.stroke();
}

// Well inside a picture, so nothing painted below the photos would show there
const underPhoto = (L, x, y) =>
  [...L.cells, ...L.referenceCells].some(
    (cell) => x > cell.x + 26 && x < cell.x + cell.w - 26 && y > cell.y + 26 && y < cell.y + cell.h - 26
  );

// Random spots all over the visible paper
function scatter(L, seed, spacing, place) {
  const random = seededRandom(seed);
  for (let n = Math.round((L.width * L.height) / (spacing * spacing)); n > 0; n--) {
    const x = random() * L.width;
    const y = random() * L.height;
    if (!underPhoto(L, x, y)) place(x, y, random);
  }
}

// Sparkles and dots in random colors
function drawGlitter(ctx, L, seed, spacing, colors) {
  scatter(L, seed, spacing, (x, y, random) => {
    const color = colors[Math.floor(random() * colors.length)];
    if (random() < 0.4) drawStar(ctx, x, y, 9 + random() * 16, color);
    else fillCircle(ctx, x, y, 2 + random() * 4, color);
  });
}

// Diagonal stripes over the whole strip
function drawStripes(ctx, L, color, width, period, shift = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let x = shift - L.height; x < L.width; x += period) {
    ctx.moveTo(x, L.height);
    ctx.lineTo(x + width, L.height);
    ctx.lineTo(x + width + L.height, 0);
    ctx.lineTo(x + L.height, 0);
    ctx.closePath();
  }
  ctx.fill();
}

// Black film edges with punched holes down both sides
function drawSprockets(ctx, L, hole) {
  const band = L.margin * 0.74;
  for (const left of [0, L.width - band]) {
    ctx.fillStyle = blend(ctx, left, 0, left + band, 0, ["#140a12", "#2a1a26", "#140a12"]);
    ctx.fillRect(left, 0, band, L.height);
    ctx.fillStyle = hole;
    for (let y = 22; y + 34 < L.height; y += 62) ctx.fillRect(left + band / 2 - 12, y, 24, 34);
  }
}

// Outer edge of the strip at the two top corners and beside every gap. Motifs
// here overlap the photos a little, at the corners only.
function edgeSpots(L) {
  const rows = [L.margin * 0.7, ...L.cells.slice(1).map((cell) => cell.y - 11)];
  return rows.flatMap((y, row) =>
    [L.margin * 0.55, L.width - L.margin * 0.55].map((x, side) => ({ x, y, n: row * 2 + side }))
  );
}

// The free areas to the left and right of the footer text
const PLATE = { halfWidth: 310, top: 20, height: 202 };
function footerSpots(L) {
  const offset = (PLATE.halfWidth + L.width / 2) / 2;
  return [-1, 1].map((side) => ({ x: L.width / 2 + side * offset, y: L.footerY + 121, side }));
}

// Solid paper behind the footer text, so it stays readable on every pattern
function drawPlate(ctx, L, paper, trim) {
  const { halfWidth, top, height } = PLATE;
  const left = L.width / 2 - halfWidth;
  const right = L.width / 2 + halfWidth;
  const y = L.footerY + top;
  const r = 26;
  ctx.beginPath();
  ctx.moveTo(left + r, y);
  ctx.arcTo(right, y, right, y + height, r);
  ctx.arcTo(right, y + height, left, y + height, r);
  ctx.arcTo(left, y + height, left, y, r);
  ctx.arcTo(left, y, right, y, r);
  ctx.closePath();
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.strokeStyle = trim;
  ctx.lineWidth = 7;
  ctx.stroke();
}

// Set letter by letter, because ctx.letterSpacing is missing in older Safari
function drawWordmark(ctx, L, color) {
  [..."PHOTORIA"].forEach((letter, i) => {
    drawText(ctx, letter, L.width / 2 + (i - 3.5) * 22, L.footerY + FOOTER_ROWS.wordmark, 17, color, 40, 700, SANS);
  });
}

// Repeating textures, each drawn once on a small canvas. They only lighten and
// darken, so they work on any paper color.
const TEXTURES = {
  grain: {
    width: 256, height: 256,
    draw(ctx) {
      const random = seededRandom(400);
      for (let y = 0; y < 256; y += 2) {
        for (let x = 0; x < 256; x += 2) {
          const n = random();
          if (n > 0.5) continue;
          ctx.fillStyle = n > 0.25 ? "rgba(255, 250, 235, 0.09)" : "rgba(40, 28, 16, 0.08)";
          ctx.fillRect(x, y, 2, 2);
        }
      }
    },
  },
};
const textureTiles = new Map();
function drawTexture(ctx, L, name) {
  let tile = textureTiles.get(name);
  if (!tile) {
    const { width, height, draw } = TEXTURES[name];
    tile = makeCanvas(width, height);
    draw(context2d(tile));
    textureTiles.set(name, tile);
  }
  ctx.fillStyle = ctx.createPattern(tile, "repeat");
  ctx.fillRect(0, 0, L.width, L.height);
}

// ---- Themes ----
// Each theme has three frames. A frame inherits everything from its theme and
// overrides what differs; the first one is the default.
//   frame       paper color, replaced when the user picks a background. That is
//               why every theme has inks for light and for dark paper. The
//               footer text always sits on this plain color, see drawPlate().
//   gradient    optional colors painted over the paper, unless a background
//               color is picked
//   trim        colors of the shiny edges around photos and footer text
//   underlay()  paints on the paper, below the photos and the footer plate
//   decorate()  paints above the photos
//   footerDate  optional { size, weight, family, separator } for the footer
// L comes from stripLayout().

function drawYear(ctx, L, ink, date) {
  const y = L.footerY + FOOTER_ROWS.mark;
  drawText(ctx, String(newYearFor(date)), L.width / 2, y, 46, ink.ink, 200, 800, SANS);
  for (const side of [-1, 1]) {
    drawStar(ctx, L.width / 2 + side * 92, y, 22, ink.line);
    drawStar(ctx, L.width / 2 + side * 128, y, 13, ink.line);
  }
}

// Star between two sparkles, above the caption
function drawMark(ctx, L, ink) {
  const y = L.footerY + FOOTER_ROWS.mark;
  drawStar(ctx, L.width / 2, y, 24, ink.line, 5, 0.45);
  for (const side of [-1, 1]) drawStar(ctx, L.width / 2 + side * 56, y, 16, ink.line);
}

// Burned-in date, on the photos only. scale is relative to the photo height.
function drawDateStamps(ctx, L, date, scale) {
  const stamp = `'${formatDate(date, " ").slice(2)}`;
  for (const cell of L.cells) {
    const size = Math.round(cell.h * scale);
    ctx.save();
    ctx.font = `700 ${size}px ${MONO}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#ff8a1f";
    ctx.shadowColor = "rgba(214, 40, 0, 0.95)";
    ctx.shadowBlur = 12 * (L.scale || 1); // shadows ignore the canvas scale
    ctx.fillText(stamp, cell.x + cell.w - size, cell.y + cell.h - size);
    ctx.restore();
  }
}

// Colored bars, like the stripes on a film box
function drawFilmBars(ctx, L, colors) {
  const width = 44;
  const left = L.width / 2 - (colors.length * width) / 2;
  colors.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(left + i * width, L.footerY + FOOTER_ROWS.mark - 8, width - 4, 14);
  });
}

// Warm glow spilling into the photos from alternating sides
function drawLightLeaks(ctx, L) {
  L.cells.forEach(({ x, y, w, h }, i) => {
    const reach = w * 0.24;
    const [from, to] = i % 2 ? [x + w, x + w - reach] : [x, x + reach];
    ctx.fillStyle = blend(ctx, from, 0, to, 0, ["rgba(255, 92, 20, 0.62)", "rgba(255, 176, 46, 0.26)", "rgba(255, 200, 80, 0)"]);
    ctx.fillRect(Math.min(from, to), y, reach, h);
  });
}

const BAUBLES = [
  ["#ffe58a", "#f0a81c", "#8f5200"],
  ["#7dffb0", "#0fa35a", "#04502a"],
  ["#8fe3ff", "#1683e0", "#0a3a8a"],
  ["#ff9ad5", "#e0218a", "#7a0a4a"],
];
const LIGHTS = ["#ff3b4e", "#ffd23f", "#2bff88", "#35c9ff", "#ff5fd2"];

const THEMES = {
  christmas: {
    label: "Christmas", metaColor: "#0b3d24", font: SERIF, filter: "natural",
    frame: "#c8102e", dark: true, trim: GOLD,
    inks: {
      dark: { ink: "#fff8e7", sub: "#ffe9b0", line: "#ffd24a", stripe: "#ffffff" },
      light: { ink: "#8a0f24", sub: "#0d4a2b", line: "#c8102e", stripe: "#d8102f" },
    },
    frames: [
      {
        label: "Candy Cane",
        underlay(ctx, L, ink) {
          drawStripes(ctx, L, ink.stripe, 40, 96);
          drawStripes(ctx, L, "#0a7a3f", 8, 96, 64); // thin green line between the wide ones
          drawGlitter(ctx, L, 24, 52, GOLD);
        },
        decorate(ctx, L, ink) {
          for (const { x, y, n } of edgeSpots(L)) drawBauble(ctx, x, y, 42, BAUBLES[n % 4]);
          for (const { x, y, side } of footerSpots(L)) drawBauble(ctx, x, y + 24, 78, BAUBLES[side < 0 ? 1 : 0]);
          drawMark(ctx, L, ink);
        },
      },
      {
        label: "Neon Noel", frame: "#06140f", gradient: ["#0b4a2c", "#06140f", "#5a0a22", "#06140f", "#0b4a2c"],
        trim: ["#ff3b4e", "#ff8fa0", "#2bff88", "#b6ffd6"],
        underlay(ctx, L) {
          drawGlitter(ctx, L, 25, 46, LIGHTS);
        },
        decorate(ctx, L, ink) {
          // A string of lights down both sides
          for (const [edge, inward] of [[L.margin * 0.42, 1], [L.width - L.margin * 0.42, -1]]) {
            ctx.strokeStyle = "#0fa35a";
            ctx.lineWidth = 5;
            ctx.beginPath();
            for (let y = 0; y <= L.height; y += 12) ctx.lineTo(edge + Math.sin(y / 30) * 9, y);
            ctx.stroke();
            let n = 0;
            for (let y = 40; y < L.height - 20; y += 94) {
              const color = LIGHTS[n++ % LIGHTS.length];
              const x = edge + inward * 6;
              ctx.save();
              ctx.globalAlpha = 0.25;
              fillCircle(ctx, x, y, 34, color);
              fillCircle(ctx, x, y, 25, color);
              ctx.restore();
              fillCircle(ctx, x, y, 16, color);
              fillCircle(ctx, x - 4, y - 5, 5, "#ffffff");
            }
          }
          for (const { x, y, side } of footerSpots(L)) {
            drawNeon(ctx, side < 0 ? "#2bff88" : "#ff3b6b", 6, () => traceTree(ctx, x - side * 14, y + 8, 78));
            drawGlint(ctx, x - side * 14, y - 72, 26, "#ffd23f");
          }
          drawMark(ctx, L, ink);
        },
      },
      {
        label: "Glitter Blizzard", frame: "#0a3d91", gradient: ["#0a3d91", "#12a5e8", "#7b3ff2", "#12a5e8", "#0a3d91"],
        trim: ["#ffffff", "#7df9ff", "#b8d8ff", "#ffffff", "#c9a8ff"],
        underlay(ctx, L, ink) {
          drawGlitter(ctx, L, 1225, 34, [ink.ink, ink.ink, "#7df9ff", "#ffd24a"]);
        },
        decorate(ctx, L, ink) {
          for (const { x, y, n } of edgeSpots(L)) drawFlake(ctx, x, y, n % 3 ? 52 : 68, n % 2 ? "#7df9ff" : "#ffffff");
          for (const { x, y, side } of footerSpots(L)) {
            drawFlake(ctx, x, y, 88, ink.ink);
            drawGlint(ctx, x + side * 62, y - 72, 30, "#7df9ff");
          }
          drawMark(ctx, L, ink);
        },
      },
    ],
  },

  newyear: {
    label: "New Year's", metaColor: "#0a0524", font: SERIF, filter: "natural",
    frame: "#0d0b2b", dark: true, trim: HOLO,
    inks: {
      dark: { ink: "#ffffff", sub: "#ffe6a8", line: "#ffd24a", party: ["#ffd23f", "#ff4fb8", "#35e0ff", "#a6ff4d"] },
      light: { ink: "#1b0f52", sub: "#4a1470", line: "#c2187a", party: ["#e08a00", "#d6157f", "#0a7fd0", "#6a2be0"] },
    },
    frames: [
      {
        label: "Holo Midnight",
        gradient: ["#0d0b2b", "#5b1fb8", "#0c8fd6", "#e0339a", "#2a1170", "#0c8fd6", "#5b1fb8", "#0d0b2b"],
        underlay(ctx, L, ink) {
          drawStripes(ctx, L, "rgba(255, 255, 255, 0.2)", 46, 210);
          drawStripes(ctx, L, "rgba(125, 249, 255, 0.28)", 14, 210, 66);
          drawGlitter(ctx, L, 31, 38, ink.party);
        },
        decorate(ctx, L, ink, date) {
          for (const { x, y, n } of edgeSpots(L)) drawGlint(ctx, x, y, 58, HOLO[n % HOLO.length]);
          for (const { x, y } of footerSpots(L)) drawDiscoBall(ctx, x, y + 14, 80, ["#ffffff", "#d9d4ff", ...HOLO]);
          drawYear(ctx, L, ink, date);
        },
      },
      {
        label: "Mega Fireworks", frame: "#14082e", gradient: ["#14082e", "#3b0f7a", "#14082e", "#7a0f55", "#14082e"],
        trim: ["#ffd23f", "#ff4fb8", "#ffd23f", "#35e0ff"],
        underlay(ctx, L, ink) {
          drawGlitter(ctx, L, 12, 44, ink.party);
          // Big bursts half hidden behind the photos, on alternating sides
          L.cells.forEach((cell, i) => {
            const x = i % 2 ? L.width - L.margin * 0.5 : L.margin * 0.5;
            drawFirework(ctx, x, cell.y + cell.h * 0.32, 110, [ink.party[i % 4], ink.party[(i + 1) % 4]]);
            drawFirework(ctx, L.width - x, cell.y + cell.h * 0.68, 84, [ink.party[(i + 2) % 4], ink.party[(i + 3) % 4]]);
          });
        },
        decorate(ctx, L, ink, date) {
          const { party } = ink;
          for (const { x, y, n } of edgeSpots(L)) drawFirework(ctx, x, y, 72, [party[n % 4], party[(n + 1) % 4]]);
          for (const { x, y, side } of footerSpots(L)) {
            drawFirework(ctx, x, y, 98, side < 0 ? party.slice(0, 3) : party.slice(1, 4));
          }
          drawYear(ctx, L, ink, date);
        },
      },
      {
        label: "Champagne Pop", frame: "#fff0c2", dark: false, gradient: ["#fff0c2", "#ffc93c", "#ff8fc7", "#ffc93c", "#fff0c2"],
        trim: GOLD,
        underlay(ctx, L, ink) {
          scatter(L, 2027, 38, (x, y, random) => {
            const color = ink.party[Math.floor(random() * 4)];
            if (random() < 0.45) {
              // Bubble with a highlight
              const r = 6 + random() * 13;
              fillCircle(ctx, x, y, r, "rgba(255, 255, 255, 0.6)");
              ctx.strokeStyle = GOLD[2];
              ctx.lineWidth = 2.5;
              ctx.stroke();
              fillCircle(ctx, x - r * 0.35, y - r * 0.35, r * 0.24, "#ffffff");
              return;
            }
            const length = 18 + random() * 16;
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(random() * Math.PI);
            ctx.fillStyle = color;
            ctx.fillRect(-length / 2, -5, length, 10);
            ctx.restore();
          });
        },
        decorate(ctx, L, ink, date) {
          for (const { x, y, n } of edgeSpots(L)) drawGlint(ctx, x, y, 56, n % 2 ? "#ff4fb8" : "#ffb300");
          for (const { x, y, side } of footerSpots(L)) drawFlute(ctx, x, y + 4, 92, side * -0.24, ink.ink);
          drawYear(ctx, L, ink, date);
        },
      },
    ],
  },

  bw: {
    label: "B/W", metaColor: "#111111", font: SANS, filter: "mono",
    frame: "#ffffff", dark: false, trim: CHROME,
    inks: {
      dark: { ink: "#ffffff", sub: "#f0f0f0", line: "#ffffff" },
      light: { ink: "#111111", sub: "#333333", line: "#111111" },
    },
    frames: [
      {
        label: "Checkerboard",
        underlay(ctx, L, ink) {
          const size = L.width / Math.round(L.width / 40);
          ctx.fillStyle = ink.ink;
          for (let row = 0; row * size < L.height; row++) {
            for (let column = (row + 1) % 2; column * size < L.width - 1; column += 2) {
              ctx.fillRect(column * size, row * size, size, size);
            }
          }
        },
        decorate(ctx, L, ink) {
          for (const { x, y, n } of edgeSpots(L)) {
            drawSticker(ctx, x, y, 48, n % 2 ? "#111111" : "#ffffff", n % 2 ? "#ffffff" : "#111111");
          }
          for (const { x, y } of footerSpots(L)) {
            drawSticker(ctx, x, y, 92, "#ffffff", "#111111");
            drawStar(ctx, x, y, 50, "#111111", 5, 0.45);
          }
          drawMark(ctx, L, ink);
        },
      },
      {
        label: "Chrome Noir", frame: "#101010", dark: true,
        gradient: ["#101010", "#f2f2f2", "#4a4a4a", "#101010", "#d8d8d8", "#101010", "#8a8a8a", "#f2f2f2", "#101010"],
        underlay(ctx, L) {
          // Window blind shadows with a hard sheen across them
          drawStripes(ctx, L, "rgba(255, 255, 255, 0.5)", 30, 230);
          drawStripes(ctx, L, "rgba(0, 0, 0, 0.55)", 60, 230, 90);
          ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
          for (let y = 12; y < L.height; y += 30) ctx.fillRect(0, y, L.width, 9);
        },
        decorate(ctx, L, ink) {
          const inset = L.margin * 0.3;
          strokeBox(ctx, inset, inset, L.width - inset * 2, L.height - inset * 2, "#ffffff", 7);
          for (const { x, y, n } of edgeSpots(L)) drawGlint(ctx, x, y, n % 3 ? 54 : 74, "#ffffff");
          for (const { x, y } of footerSpots(L)) {
            fillCircle(ctx, x, y, 84, "#050505");
            fillCircle(ctx, x, y, 76, blend(ctx, x - 76, y - 76, x + 76, y + 76, CHROME));
            drawGlint(ctx, x - 24, y - 26, 62, "#ffffff");
          }
          drawMark(ctx, L, ink);
        },
      },
      {
        label: "Pop Art", frame: "#f4f4f4",
        underlay(ctx, L, ink) {
          // Halftone dots that swell and shrink down the strip
          const step = 24;
          ctx.fillStyle = ink.ink;
          ctx.beginPath();
          for (let row = 0; row * step <= L.height; row++) {
            const y = row * step;
            const r = 3 + 9 * Math.abs(Math.sin(y / 260));
            for (let x = row % 2 ? step / 2 : 0; x <= L.width; x += step) {
              if (underPhoto(L, x, y)) continue;
              ctx.moveTo(x + r, y);
              ctx.arc(x, y, r, 0, Math.PI * 2);
            }
          }
          ctx.fill();
        },
        decorate(ctx, L, ink) {
          for (const { x, y, n } of edgeSpots(L)) {
            drawSticker(ctx, x, y, 50, n % 2 ? "#ffffff" : "#111111", n % 2 ? "#111111" : "#ffffff", 12, 0.66);
          }
          for (const { x, y, side } of footerSpots(L)) {
            drawSticker(ctx, x, y, 98, "#ffffff", "#111111", 14, 0.74);
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(side * 0.16);
            drawText(ctx, side < 0 ? "SNAP!" : "WOW!", 0, 0, 44, "#111111", 128, 900, SANS);
            ctx.restore();
          }
          drawMark(ctx, L, ink);
        },
      },
    ],
  },

  fujifilm: {
    label: "Fujifilm Camera Aesthetic", metaColor: "#3a0f2e", font: SANS, filter: "film",
    frame: "#ffd98a", dark: false, trim: ["#fff1b8", "#ff7a2f", "#fff1b8", "#f0386b"],
    inks: {
      dark: { ink: "#fff6e0", sub: "#ffe9c2", line: "#ffb52e", stamp: "#ffd9a0" },
      light: { ink: "#3a1030", sub: "#6b1d3a", line: "#c93a12", stamp: "#a83200" },
    },
    frames: [
      {
        label: "Sunset Burn", gradient: [...SUNSET, "#f0386b", "#ff7a2f", "#ffcf3d"],
        underlay(ctx, L) {
          drawStripes(ctx, L, "rgba(255, 244, 190, 0.3)", 60, 240);
          drawGlitter(ctx, L, 400, 62, ["#fff6d0", "#ffe14d"]);
        },
        decorate(ctx, L, ink, date) {
          drawLightLeaks(ctx, L);
          drawTexture(ctx, L, "grain");
          drawDateStamps(ctx, L, date, 0.07);
          L.cells.forEach((cell, i) => {
            // Film-edge frame number
            const x = L.width - L.margin * 0.46;
            const y = cell.y + cell.h / 2;
            fillCircle(ctx, x, y, 24, "#2a0f24");
            drawText(ctx, String(i + 1), x, y, 28, "#ffd24a", 40, 800, SANS);
          });
          for (const { x, y } of footerSpots(L)) drawSun(ctx, x, y, 98, ["#8a1450", "#f0386b", "#ff7a2f", "#ffcf3d", "#fff6d0"]);
          drawFilmBars(ctx, L, ["#0b8a55", "#ff7a2f", "#f0386b"]);
        },
      },
      {
        label: "Turbo Sprockets", frame: "#08513a", dark: true, gradient: ["#00d67a", "#08513a", "#00b3a4", "#08513a", "#00d67a"],
        trim: ["#eaff5c", "#00ff9d", "#ffffff", "#ff8a1f"],
        underlay(ctx, L) {
          drawStripes(ctx, L, "rgba(234, 255, 92, 0.55)", 26, 130);
          drawSprockets(ctx, L, "#ff9a2e");
        },
        decorate(ctx, L, ink, date) {
          drawLightLeaks(ctx, L);
          drawTexture(ctx, L, "grain");
          drawDateStamps(ctx, L, date, 0.07);
          for (const { x, y, side } of footerSpots(L)) {
            // Film cartridge label
            drawSticker(ctx, x - side * 22, y, 74, "#ff7a1a", "#fff6e0", 16, 0.84);
            drawText(ctx, side < 0 ? "400" : "ISO", x - side * 22, y, 42, "#2a0f24", 100, 900, SANS);
          }
          drawFilmBars(ctx, L, ["#eaff5c", "#ff8a1f", "#ffffff"]);
        },
      },
      {
        label: "Mega Date Stamp", frame: "#fff1d6",
        footerDate: { size: 46, weight: 700, family: MONO, separator: " " },
        underlay(ctx, L) {
          ["#ff3d2e", "#ff8a1f", "#ffcf3d", "#0fa39a"].forEach((color, i) => drawStripes(ctx, L, color, 34, 190, i * 34));
        },
        decorate(ctx, L, ink, date) {
          drawTexture(ctx, L, "grain");
          drawDateStamps(ctx, L, date, 0.12);
          for (const { x, y, n } of edgeSpots(L)) drawSun(ctx, x, y, 46, ["#7a1c0a", n % 2 ? "#ff3d2e" : "#0fa39a", "#ffcf3d"]);
          for (const { x, y } of footerSpots(L)) drawSun(ctx, x, y, 98, ["#7a1c0a", "#ff3d2e", "#ff8a1f", "#ffcf3d", "#fff6d0"]);
          drawFilmBars(ctx, L, ["#ff3d2e", "#ff8a1f", "#ffcf3d", "#0fa39a"]);
        },
      },
    ],
  },
};

// Swatch and page colors live in styles.css; keep both lists in step.
const BACKGROUNDS = {
  theme: { label: "Theme" }, // the frame's own paper color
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

// The theme with the overrides of one of its frames
const frameStyle = (themeId, frameIndex) => ({ ...THEMES[themeId], ...THEMES[themeId].frames[frameIndex] });

// Everything on a strip except the pictures, which paintCells() adds.
function paintFrame(ctx, L, { themeId, frameIndex, backgroundId, caption, date }, paintCells) {
  const style = frameStyle(themeId, frameIndex);
  const background = BACKGROUNDS[backgroundId];
  const ink = style.inks[(background.color ? background.dark : style.dark) ? "dark" : "light"];

  const paper = background.color || style.frame;

  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, L.width, L.height);
  if (style.gradient && !background.color) {
    ctx.fillStyle = blend(ctx, 0, 0, L.width, L.height, style.gradient);
    ctx.fillRect(0, 0, L.width, L.height);
  }
  ctx.save();
  style.underlay(ctx, L, ink, date);
  ctx.restore();

  // Repeated, so that the metal glints several times on the way down
  const trim = blend(ctx, 0, 0, L.width, L.height, Array(6).fill(style.trim).flat());
  drawPlate(ctx, L, paper, trim);
  paintCells();
  for (const cell of [...L.referenceCells, ...L.cells]) strokeBox(ctx, cell.x, cell.y, cell.w, cell.h, trim, 9);

  ctx.save();
  style.decorate(ctx, L, ink, date);
  ctx.restore();

  const cx = L.width / 2;
  if (caption) drawText(ctx, caption, cx, L.footerY + FOOTER_ROWS.caption, 38, ink.ink, 560, 600, style.font);
  const dateY = L.footerY + (caption ? FOOTER_ROWS.date : FOOTER_ROWS.dateAlone);
  const special = style.footerDate;
  if (special) {
    drawText(ctx, formatDate(date, special.separator), cx, dateY, special.size, ink.stamp, 560, special.weight, special.family);
  } else {
    drawText(ctx, formatDate(date, "."), cx, dateY, 30, ink.sub, 400, 600, style.font);
  }
  drawWordmark(ctx, L, ink.sub);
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
  const L = { ...stripLayout(2), scale };
  canvas.width = L.width * scale;
  canvas.height = L.height * scale;
  const ctx = context2d(canvas);
  ctx.scale(scale, scale);
  paintFrame(ctx, L, { ...look, caption: "" }, () => {
    for (const { x, y, w, h } of L.cells) {
      ctx.fillStyle = "#cfcac0";
      ctx.fillRect(x, y, w, h);
      // A simple head and shoulders
      fillCircle(ctx, x + w / 2, y + h * 0.42, h * 0.17, "#f1eee7");
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h, h * 0.34, Math.PI, 0);
      ctx.fill();
    }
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
  framePicker: $("framePicker"),
  resultFilterPicker: $("resultFilterPicker"),
  resultBackgroundPicker: $("resultBackgroundPicker"),
  captionInput: $("captionInput"),
  resultHint: $("resultHint"),
  thumbRow: $("thumbRow"),
};

const state = {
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

const frameIndex = () => state.frames[state.theme] || 0;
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

const pickers = []; // every picker, for syncPickers()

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

// Shows the frames of the current theme, on the chosen background
let framePreviews = []; // one canvas per chip
function renderFramePicker() {
  // Colors the "Theme" background swatch
  const { frame, gradient } = frameStyle(state.theme, frameIndex());
  document.body.style.cssText = `--frame: ${gradient ? `linear-gradient(135deg, ${gradient.join(", ")})` : frame}`;
  THEMES[state.theme].frames.forEach(({ label }, i) => {
    const { canvas, name } = framePreviews[i];
    name.textContent = label;
    if (!state.shots.length) return; // not on screen yet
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
  createPicker(el.framePicker, slots.map((_, i) => ({ value: i, label: "" })), frameIndex, applyFrame);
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
  document.body.dataset.background = backgroundId;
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
    el.poseCaption.textContent = POSES[pose].name;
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

const RENDER_ERROR = "The strip couldn’t be drawn. Close other apps or tabs, then pick a frame or filter again.";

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
  renderFramePicker();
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
const DONE_MESSAGE = "All done. Now pick a frame, filter and background.";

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
  scrollToElement(el.boothFrame, "start");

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
      setStatus("Your photos are ready. Tap the button once more.");
      return true;
    }
    return error.name === "AbortError"; // closed the sheet on purpose
  }
}

const pngFile = (blob, name) => new File([blob], name, { type: "image/png" });

async function downloadStrip() {
  downloadBlob(await getStripBlob(), fileName("strip"));
  setStatus("Strip downloaded.");
}

async function shareStrip() {
  if (state.canShare) {
    const waited = Boolean(renderTimer) || !state.stripEncoded;
    const blob = await getStripBlob();
    if (await shareFiles([pngFile(blob, fileName("strip"))], waited)) return;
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
  for (const { value, label } of optionsFrom(THEMES)) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    el.themeSelect.append(option);
  }
  el.themeSelect.addEventListener("change", () => applyTheme(el.themeSelect.value));
  createFramePicker();
  createPicker(el.resultFilterPicker, optionsFrom(FILTERS), () => state.filter, chooseFilter);
  createPicker(el.resultBackgroundPicker, optionsFrom(BACKGROUNDS, true), () => state.background, applyBackground);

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
