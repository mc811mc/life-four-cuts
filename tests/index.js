const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const read = name => readFileSync(join(__dirname, '..', name), 'utf8');
const js = read('app.js'), html = read('index.html'), css = read('styles.css');
const noop = () => {};
const tick = () => new Promise(resolve => setImmediate(resolve));

// Run the unmodified script, including init. Record canvas calls without rasterizing.
// The app always starts in Korean, so by default this helper switches to English
// (english: true) to keep the English assertions below readable. Tests of the Korean
// default pass english: false. Storage is only used to check that nothing is saved.
function booth(userAgent = '', logger = console, {
  random = Math.random, language = 'en-US', storage = new Map(), canShare = true, reduce = true, english = true,
} = {}) {
  const ids = new Map(), downloads = [], revoked = [], shares = [], links = [];
  function element(tag) {
    const calls = [];
    const classes = new Set();
    const ctx = {
      createPattern: () => ({}),
      fillRect(x, y, w, h) {
        if (tag === 'stripCanvas' && x === 0 && y === 0 && typeof this.fillStyle === 'string') calls.push(['frame', this.fillStyle, w, h]);
      },
      measureText: () => ({ width: 100 }),
      createLinearGradient: () => ({ addColorStop: noop }),
      getImageData: () => ({ data: new Uint8ClampedArray([255, 0, 0, 255]) }),
    };
    for (const name of 'translate scale drawImage fillText putImageData'.split(' '))
      ctx[name] = (...args) => calls.push([name, ...args]);
    for (const name of 'save restore beginPath closePath moveTo lineTo arcTo arc stroke fill rotate clip quadraticCurveTo bezierCurveTo rect setTransform clearRect'.split(' '))
      ctx[name] = noop;
    return {
      disabled: false, children: [], events: {}, dataset: {}, style: { setProperty(name, value) { this[name] = value; } }, value: '', calls,
      classList: {
        add: (...names) => names.forEach(name => classes.add(name)),
        remove: (...names) => names.forEach(name => classes.delete(name)),
        toggle(name, force) {
          const on = force ?? !classes.has(name);
          if (on) classes.add(name);
          else classes.delete(name);
          return on;
        },
        contains: name => classes.has(name),
      },
      addEventListener(name, fn) { this.events[name] = fn; },
      setAttribute(key, value) { this[key] = value; },
      append(...nodes) { this.children.push(...nodes); },
      replaceChildren(...nodes) { this.children = nodes; },
      click() {
        if (tag === 'a') this.download ? downloads.push(this.download) : links.push(this);
        return this.events.click?.();
      },
      focus: noop, scrollIntoView: noop, remove: noop,
      getContext: () => ctx, toBlob: (cb, type) => cb(new Blob(['png'], { type })),
      videoWidth: 1200, videoHeight: 1600, readyState: 4, play: async () => {},
    };
  }
  const localized = [...html.matchAll(/<[^>]*?data-i18n(-label)?="([^"]+)"[^>]*>/g)].map(([tag, label, key]) => {
    const id = tag.match(/ id="([^"]+)"/)?.[1];
    const node = element(id);
    if (id) ids.set(id, node);
    node.dataset[label ? 'i18nLabel' : 'i18n'] = key;
    return node;
  });
  const document = {
    documentElement: element(),
    querySelectorAll: selector => localized.filter(n => n.dataset[selector === '[data-i18n]' ? 'i18n' : 'i18nLabel']),
    ...element(), body: element(), createElement: element, querySelector: () => element(),
    getElementById(id) {
      if (!ids.has(id)) ids.set(id, element(id));
      return ids.get(id);
    },
  };
  const window = { ...element(), location: { href: 'https://example.test/booth#result' }, isSecureContext: true, matchMedia: () => ({ matches: reduce }) };
  const navigator = { userAgent, language, mediaDevices: {}, canShare: () => canShare,
    share: async ({ files }) => shares.push(files) };
  const api = vm.runInNewContext(js + '\n;({ el, state, CONFIG, FILTERS, BACKGROUNDS, POSES, poseName, STRINGS, stripLayout, cropToShot, renderFiltered, filteredCell, shoot, retake, photoSaves, snow, syncSnow })', {
    localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) },
    document, window, navigator, AbortController, Blob, File, console: logger,
    Math: Object.assign(Object.create(Math), { random }),
    URL: { createObjectURL: file => file, revokeObjectURL: url => revoked.push(url) },
    setTimeout: setImmediate, clearTimeout: clearImmediate,
  });
  if (english) api.el.langEn.click();
  return { ...api, window, links, document, navigator, downloads, revoked, shares };
}

function camera(app) {
  const track = { stopped: false, stop() { this.stopped = true; } };
  track.addEventListener = noop;
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  app.navigator.mediaDevices.getUserMedia = async constraints => { app.constraints = constraints; return stream; };
  return { track, stream };
}

async function capture(app) {
  camera(app);
  await app.shoot();
  assert.equal(app.state.shots.length, app.CONFIG.cuts);
}

test('every referenced ID exists exactly once', () => {
  const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(m => m[1]);
  const refs = [...js.matchAll(/(?:\$|getElementById)\(\s*["']([^"']+)["']/g)];
  assert.ok(refs.length);
  for (const [, id] of refs) assert.equal(ids.filter(x => x === id).length, 1, id);
});

test('booth comes first: transparent header, Shoot on the stage, phrase under the camera, result-only editing', () => {
  assert.match(html, /<header class="app-header">\s*<h1>[^<]+<\/h1>\s*<div class="language"/);
  assert.doesNotMatch(html, /themeSelect|theme-menu|data-theme|cutsPicker|class="setup|cutsPicker|themePicker/);
  const sections = html.split('<section');
  assert.match(sections[1], /class="hero"[\s\S]*id="camera"[\s\S]*id="startButton"[\s\S]*id="poseGuide"[\s\S]*id="cancelButton"/);
  assert.match(html, /<p id="poseGuide" class="pose-line"/);
  assert.doesNotMatch(html, /pose-card|poseNumber|pose-number/);
  assert.doesNotMatch(html, /id="(?:resultThemePicker|filterPicker|backgroundPicker)"/);
  const result = sections.find(section => section.includes('id="resultSection"'));
  assert.match(result, /id="resultSection"[^>]* hidden>/);
  for (const id of ['resultFilterPicker', 'resultBackgroundPicker'])
    assert.match(result, new RegExp(`id="${id}"[^>]*role="radiogroup"[^>]*aria-label="[^"]+"`));
});

test('the Shoot button sits on the closed stage between the curtains; no status text while shooting', () => {
  assert.match(html, /<div id="stagePlaceholder" class="stage-placeholder">\s*<div class="curtain curtain-left"[^>]*><\/div>\s*<div class="curtain curtain-right"[^>]*><\/div>\s*<button id="startButton"[^>]*data-i18n="start">Shoot<\/button>/);
  assert.doesNotMatch(html, /<span>Photoria<\/span>/);
  assert.doesNotMatch(html, /id="retakeAll"|data-i18n="retakeAll"/);
  assert.doesNotMatch(js, /"shooting"|Shooting…|setStatus\("shooting"/);
  assert.match(html, /id="cancelButton"[^>]*data-i18n="cancel"[^>]*hidden>/);
});

test('Photoria branding across the booth and documentation', () => {
  assert.match(html, /<title>Photoria<\/title>/);
  assert.match(html, /<h1>Photoria<\/h1>/);
  const readme = read('README.md');
  assert.match(readme, /^# Photoria$/m);
  assert.doesNotMatch(html + js + css + readme, /\(포토리아\)/);
  assert.doesNotMatch(html + js, /upload|type="file"|Your photos never leave this device unless you share them\./i);
  for (const source of [html, js, css, readme]) assert.doesNotMatch(source, /life four cuts/i);
});

test('the start button reads Shoot, and the idle status is empty rather than Ready', () => {
  const app = booth();
  assert.equal(app.el.startButton.textContent, 'Shoot');
  assert.equal(app.el.statusMessage.textContent, '');
  assert.equal(app.el.resultStatus.textContent, '');
  assert.equal(app.STRINGS.ready, undefined);
  assert.doesNotMatch(js, /setStatus\("ready"\)|\["Ready"/);
  assert.equal(app.STRINGS.start[0], 'Shoot');
  assert.equal(app.STRINGS.start[1], '촬영');
  assert.match(html, /<p id="statusMessage" class="status" role="status"><\/p>/);
  assert.doesNotMatch(html, /softGlow|soft-glow/);
  assert.doesNotMatch(css, /\.soft-glow/);
});

test('exactly three filters: Normal, Fujifilm and B/W', () => {
  const { FILTERS, STRINGS } = booth();
  assert.deepEqual(Object.keys(FILTERS), ['natural', 'fuji', 'mono']);
  assert.deepEqual([...STRINGS['filter.natural']], ['Normal', '일반']);
  assert.deepEqual([...STRINGS['filter.fuji']], ['Fujifilm', '후지 필름']);
  assert.deepEqual([...STRINGS['filter.mono']], ['B/W', 'B/W']);
  assert.equal(STRINGS['filter.pixel'], undefined);
  assert.doesNotMatch(html + js, /filter\.(soft|vivid|film|paint)\b|\bglow\b|Painting|그림 스타일|\bpaint\b/);
});

test('the pixelated filter and its live preview are gone from the code and the page', () => {
  assert.doesNotMatch(html + js + css, /pixelate|pixelPreview|pixel-preview|syncPixelPreview|paintPixelPreview|픽셀|Pixelated/);
  assert.equal(booth().FILTERS.pixel, undefined);
});

test('Fujifilm follows the Ilfordcolor recipe: a CSS approximation, a soft clarity pass and a pixel pass', () => {
  const { FILTERS, renderFiltered } = booth();
  const fuji = FILTERS.fuji;
  assert.deepEqual(Array.from(fuji.ops, ([name]) => name), ['contrast', 'brightness', 'saturate', 'sepia']);
  assert.ok(fuji.soften > 1 && fuji.soften < 1.5, 'clarity -2 is a slight softening');
  assert.equal(typeof fuji.pixels, 'function');
  const shot = {};
  const rendered = renderFiltered(shot, 'fuji', 1, 1);
  assert.ok(rendered.calls.some(([op]) => op === 'putImageData'));
  assert.notEqual(rendered.calls.find(([op]) => op === 'drawImage')[1], shot, 'softened source first');
});

test('the Fujifilm pixel pass lifts blacks, keeps red and blue chroma and warms the red channel', () => {
  const { FILTERS } = booth('', console, { random: () => 0.5 }); // zero grain
  const black = new Uint8ClampedArray([0, 0, 0, 255]);
  FILTERS.fuji.pixels(black, 1, 1);
  assert.ok(black[0] >= 9 && black[1] >= 9, 'DR200 lifts the blacks');
  assert.ok(black[0] > black[2], 'red shift: red sits above blue in the shadows');
  const blue = new Uint8ClampedArray([40, 60, 200, 255]);
  FILTERS.fuji.pixels(blue, 1, 1);
  assert.ok(blue[2] - blue[0] > 200 - 40, 'Color Chrome pushes blue further from the grey');
  const white = new Uint8ClampedArray([255, 255, 255, 255]);
  FILTERS.fuji.pixels(white, 1, 1);
  assert.ok(white[0] < 255 && white[0] > 200, 'the highlights roll off rather than clip');
});

test('Normal runs no pixel pass and draws the cut as it is; Fujifilm keeps its pass', () => {
  const app = booth('', console, { random: () => 0.5 });
  const { renderFiltered } = app;
  const shot = {};
  const fuji = renderFiltered(shot, 'fuji', 1, 1);
  assert.ok(fuji.calls.some(([op]) => op === 'putImageData'));
  const natural = renderFiltered(shot, 'natural', 1, 1);
  assert.equal(natural.calls.some(([op]) => op === 'putImageData'), false);
  assert.equal(natural.calls.find(([op]) => op === 'drawImage')[1], shot);
});

test('filtered cuts are cached per filter and not reprocessed on repeat calls', async () => {
  const app = booth();
  const { state, filteredCell } = app;
  await capture(app);
  const shot = state.shots[0];
  const first = filteredCell(shot, 'mono');
  assert.equal(filteredCell(shot, 'mono'), first);
  const fuji = filteredCell(shot, 'fuji');
  assert.notEqual(fuji, first);
  assert.equal(filteredCell(shot, 'fuji'), fuji);
  assert.notEqual(filteredCell(shot, 'natural'), first);
});

test('no frame option: the strip is always the marquee lights frame, with no ornaments beyond it', () => {
  assert.doesNotMatch(html, /framePicker|data-i18n="frame"|Frame<\/h3>|frame-row|frame-chip/);
  assert.doesNotMatch(js, /FRAMES|frameIndex|state\.frame\b|createFramePicker|applyFrame|renderFramePicker|labelFrames|drawFramePreview|framePreviews/);
  assert.doesNotMatch(js, /drawStarMark|drawStar\b|drawCornerScrolls|drawGiltFrame|drawGarland|drawWindowMark|drawColumns|EVERGREEN|ARCH_RISE/);
  assert.doesNotMatch(css, /\.frame-row|\.frame-chip/);
  assert.match(js, /function drawLightBorder/);
  assert.match(js, /paintFrame\(ctx, L, \{ backgroundId, caption, date \}/);
  assert.equal(booth().STRINGS.frame, undefined);
});

test('four cuts by default with a fixed three-second timer', () => {
  const { el, state, CONFIG } = booth();
  assert.doesNotMatch(html + js, /timerPicker|timerOptions|cutsPicker|cutOptions|nextCuts|defaultCuts/);
  assert.doesNotMatch(html, /<section class="setup/);
  assert.equal(CONFIG.cuts, 4);
  assert.equal(CONFIG.timerSeconds, 3);
  assert.equal(state.poses.length, 4);
  assert.equal(el.progressDots.children.length, 4);
});

test('one Christmas look: five Christmas papers and no theme switch', () => {
  const { BACKGROUNDS } = booth();
  assert.deepEqual(Object.keys(BACKGROUNDS), ['evergreen', 'cranberry', 'cream', 'champagne', 'midnight']);
  for (const paper of Object.values(BACKGROUNDS)) assert.match(paper.color, /^#[0-9a-f]{6}$/);
  assert.doesNotMatch(html + css + js, /data-theme|THEMES|applyTheme|themeSelect|newyear|\bbw\b|menu\.|frameHint/i);
  assert.match(css.split(':root')[1]?.split('}')[0] || '', /--bg:/);
});

test('no network APIs or remote assets', () => {
  assert.doesNotMatch(js, /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource)\b/);
  assert.doesNotMatch(html + css, /(?:src=|href=|url\()\s*["']?(?:https?:)?\/\/|@import/i);
});

test('README covers defaults, options, local processing and static serving', () => {
  const doc = read('README.md').replaceAll('*', '');
  for (const pattern of [/4 cuts/, /3-second countdown per shot, fixed/, /Christmas only/,
    /Normal/, /Korean/, /PNG/, /camera is the only way/, /runs locally/, /AI-generated/, /Backdrop credit/,
    /HTTPS/, /localhost/, /python3 -m http.server 8000/, /No\s+dependencies/, /curtain/i, /snow/i,
    /Download strip/, /Download photos/, /2 seconds/])
    assert.match(doc, pattern);
  assert.match(doc, /Fujifilm/);
  assert.match(doc, /Ilfordcolor 400/);
  assert.doesNotMatch(doc, /New Year|B\/W theme|6 or 8|Themes/);
  assert.doesNotMatch(doc, /Pixelated|pixelat|mosaic|84 /i);
});

test('README no longer documents the removed features', () => {
  const doc = read('README.md');
  assert.doesNotMatch(doc, /Text to (a )?phone|text message|sms:|Pose phrases? (on|column|to the left)|phrase column|Caption|Retake the whole strip or a single cut|one cut/i);
  assert.doesNotMatch(doc, /Background[^\n]*Stone|Sand|Dusty Rose|Burgundy|Slate Blue/);
  assert.doesNotMatch(doc, /Facade Arch|Garland|Marquee|Painting|Frame picker|Frames\b|\bDone\b|frame option/);
  assert.doesNotMatch(doc, /Gilt|gilt|champagne-gilt/);
  assert.match(doc, /Evergreen/);
  assert.match(doc, /Midnight Navy/);
  assert.match(doc, /1080 × 3222/);
  assert.doesNotMatch(doc, /1228 × 2514/);
});

test('retired features stay out of the page and the code', () => {
  assert.doesNotMatch(js, /sms:|textButton|textStrip|textToPhone|textFallback|phraseToggle|includePhrases|drawPhrases|shotPoses/);
  assert.doesNotMatch(js + html, /captionInput|captionPlaceholder|STRINGS\.caption|thumbRow|renderThumbs|labelThumbs|sharePhoto|shareCut|retakeCut|photoDownloadedInstead/);
  assert.doesNotMatch(html, /class="photos"|photosHint|<h2|id="thumbRow"|id="captionInput"|id="phraseToggle"|id="textButton"/);
  assert.doesNotMatch(js, /--frame|isPhone|renderTimer|renderResult/);
  assert.doesNotMatch(css, /\.thumb|\.share-cut|\.toggle|#captionInput|\.result-title|\.hint\b/);
  assert.equal(booth().STRINGS.phrases, undefined);
  assert.equal(booth().STRINGS.textToPhone, undefined);
});

test('no done status or done text anywhere', () => {
  const app = booth();
  for (const [key, [en, ko]] of Object.entries(app.STRINGS)) {
    // {done} is a placeholder for a count, not the word
    assert.doesNotMatch((en + ko).replace(/\{\w+\}/g, ''), /\bdone\b|Done|완료/i, key);
  }
  assert.equal(app.STRINGS.done, undefined);
  assert.doesNotMatch(js, /setStatus\("done"\)/);
  assert.doesNotMatch(html + css, /\.dot\.done|class="[^"]*\bdone\b/);
});

test('four 4:3 cuts stack with symmetric margins and equal gaps', () => {
  const { cells, width, height, margin: header, footerY } = booth().stripLayout();
  const footer = 240;
  assert.equal(cells.length, 4);
  assert.deepEqual([width, height], [1080, 3222]);
  assert.ok(Math.abs(height / width - 3) < 0.1);
  const { x, w, h } = cells[0];
  const gap = cells[1].y - header - h;
  assert.ok(gap > 0 && x > 0 && header > 0 && footer > 0);
  assert.equal(w * 3, h * 4);
  assert.equal(width, 2 * x + w);
  assert.equal(footerY, header + 4 * h + 3 * gap);
  assert.equal(height, footerY + footer);
  cells.forEach((cell, i) => assert.deepEqual({ ...cell }, {
    x, y: header + i * (h + gap), w, h,
  }));
});

test('portrait and landscape camera crops are centered and mirrored', () => {
  const { cropToShot } = booth();
  const shot = cropToShot('video', 1200, 1600);
  assert.deepEqual([shot.width, shot.height], [1200, 900]);
  assert.deepEqual(shot.calls, [
    ['translate', 1200, 0], ['scale', -1, 1], ['drawImage', 'video', 0, 350, 1200, 900, 0, 0, 1200, 900],
  ]);
  assert.deepEqual(cropToShot('video', 1920, 1080).calls, [
    ['translate', 1200, 0], ['scale', -1, 1], ['drawImage', 'video', 240, 0, 1440, 1080, 0, 0, 1200, 900],
  ]);
});

test('nonfunctional native filter triggers grayscale pixel fallback', () => {
  const { calls } = booth().renderFiltered({}, 'mono', 1, 1);
  const [r, g, b, a] = calls.find(c => c[0] === 'putImageData')[1].data;
  assert.ok(r > 0 && r < 255 && r === g && g === b);
  assert.equal(a, 255);
});

test('the strip draws four stacked images, the fixed caption and the date and wordmark', async () => {
  const app = booth();
  const { el, stripLayout } = app;
  await capture(app);
  const { cells, width, height, footerY } = stripLayout();
  const { calls } = el.stripCanvas;
  calls.length = 0;
  el.resultBackgroundPicker.children[1].click(); // Cranberry: repaints the whole strip
  assert.deepEqual([el.stripCanvas.width, el.stripCanvas.height], [width, height]);
  const images = calls.filter(([op]) => op === 'drawImage');
  assert.deepEqual(images.map(call => call.slice(2)),
    Array.from(cells, ({ x, y, w, h }) => [x, y, w, h]));
  const rows = calls.filter(([op, , x]) => op === 'fillText' && x === width / 2)
    .sort((a, b) => a[3] - b[3]);
  assert.equal(rows.length, 3);
  assert.equal(rows[0][1], 'Merry Christmas');
  assert.match(rows[1][1], /^\d{4}\.\d{2}\.\d{2}$/);
  assert.equal(rows[2][1], 'PHOTORIA');
  assert.ok(rows[2][3] > rows[1][3] && rows[2][3] < height);
  const [caption, date] = rows.map(row => row[3]);
  assert.ok(footerY < caption && caption < date && date < height);
});

test('live result edits repaint the paper and the filtered photos', async () => {
  const app = booth();
  const { el, state, BACKGROUNDS } = app;
  await capture(app);
  const { calls } = el.stripCanvas;
  const paper = () => calls.findLast(([op]) => op === 'frame')[1];
  const photo = () => calls.findLast(([op]) => op === 'drawImage')[1];
  const original = photo();
  el.resultFilterPicker.children[2].click(); // B/W
  assert.equal(state.filter, 'mono');
  assert.notEqual(photo(), original);
  assert.equal(paper(), BACKGROUNDS.midnight.color);
  el.resultBackgroundPicker.children[3].click(); // Champagne Gold
  assert.equal(paper(), '#e6cd98');
  el.resultFilterPicker.children[1].click(); // Fujifilm
  assert.equal(state.filter, 'fuji');
});

test('filter and background redraw, PNG downloads and share', async () => {
  const app = booth();
  const { el, state, downloads, shares } = app;
  await capture(app);
  const raw = state.shots;
  for (const chip of [...el.resultFilterPicker.children,
    ...el.resultBackgroundPicker.children]) {
    const previous = state.stripBlob;
    chip.click();
    assert.notEqual(state.stripBlob, previous);
    assert.equal(chip['aria-checked'], 'true');
    assert.equal(state.shots, raw);
  }
  await el.downloadStripButton.click();
  await el.shareButton.click();
  assert.equal(shares[0][0].type, 'image/png');
  assert.equal(shares[0][0].name, downloads[0]);
  await el.downloadPhotosButton.click();
  assert.equal(new Set(downloads).size, 5);
  assert.match(downloads[0], /^photoria-strip-\d{8}\.png$/);
  const date = downloads[0].slice(-12, -4);
  assert.deepEqual(downloads.slice(1), [1, 2, 3, 4].map(i => `photoria-photo-${date}-${i}.png`));
});

test('retake shows the booth with closed curtains and does not start a shoot; Shoot then captures four timed cuts', async () => {
  const app = booth();
  const { el, state } = app;
  await capture(app);
  const old = state.shots;
  await el.downloadStripButton.click();
  assert.equal(el.resultStatus.textContent, 'Strip saved');
  app.constraints = null;
  el.retakeButton.click();
  assert.equal(el.statusMessage.textContent, '', 'save feedback stays on the result');
  assert.equal(state.run, null, 'no timer or camera on retake');
  assert.equal(app.constraints, null, 'the camera was not asked for');
  assert.equal(el.booth.hidden, false);
  assert.equal(el.resultSection.hidden, true);
  assert.equal(el.stagePlaceholder.classList.contains('is-open'), false, 'curtains closed');
  assert.equal(el.stagePlaceholder.hidden, false);
  assert.equal(el.startButton.hidden, false);
  assert.equal(el.progressDots.children.filter(dot => dot.classList.contains('lit')).length, 0, 'no lights lit');
  assert.equal(state.shots, old, 'the strip stays until a new one is finished');

  const { track } = camera(app);
  const countdown = [];
  Object.defineProperty(el.countdown, 'textContent', { set: value => countdown.push(value) });
  await el.startButton.click();
  assert.equal(app.constraints.video.width.ideal, 1920);
  assert.equal(app.constraints.video.height.ideal, 1440);
  assert.deepEqual(countdown, Array(4).fill(['3', '2', '1']).flat());
  assert.equal(state.shots.length, 4);
  assert.ok(state.shots.every(s => !old.includes(s) && s.width === 1200 && s.height === 900));
  assert.equal(track.stopped, true);
  assert.equal(el.camera.srcObject, null);
  assert.equal(el.resultSection.hidden, false, 'the new strip replaces the booth');
});

test('the result replaces the booth after the photos are taken; retake and a cancelled shoot keep the booth on screen', async () => {
  const app = booth();
  const { el, state } = app;
  await capture(app);
  assert.equal(el.booth.hidden, true);
  assert.equal(el.resultSection.hidden, false);
  el.retakeButton.click();
  assert.equal(el.booth.hidden, false);
  camera(app);
  const shooting = app.shoot();
  assert.equal(el.booth.hidden, false);
  assert.equal(el.resultSection.hidden, true);
  assert.equal(el.cancelButton.hidden, false);
  assert.equal(el.startButton.hidden, true);
  el.cancelButton.click();
  await shooting;
  assert.equal(state.shots.length, 4, 'a cancelled retake keeps the strip');
  assert.equal(el.booth.hidden, false, 'cancel returns to the booth');
  assert.equal(el.resultSection.hidden, true);
  assert.equal(el.cancelButton.hidden, true);
  assert.equal(el.startButton.hidden, false);
  assert.equal(el.stagePlaceholder.classList.contains('is-open'), false, 'closed curtains again');
});

test('the curtains open only after the camera has permission; a refusal leaves them closed', async () => {
  const app = booth('', console, { reduce: false });
  const { el, navigator, state } = app;
  let openWhenAsked = null;
  navigator.mediaDevices.getUserMedia = async () => {
    openWhenAsked = el.stagePlaceholder.classList.contains('is-open');
    throw new DOMException('', 'NotAllowedError');
  };
  await el.startButton.click();
  assert.equal(openWhenAsked, false, 'the permission is asked while the curtains are closed');
  assert.equal(el.stagePlaceholder.classList.contains('is-open'), false, 'still closed after a refusal');
  assert.equal(el.stagePlaceholder.hidden, false, 'the closed stage stays on screen');
  assert.match(el.statusMessage.textContent, /Camera access is off/);
  assert.equal(el.startButton.hidden, false, 'the Shoot button is back');
  assert.equal(state.run, null);

  // Granted: the curtains open first, and only then does the countdown start
  camera(app);
  const countdownSaw = [];
  Object.defineProperty(el.countdown, 'textContent', {
    set: () => countdownSaw.push(el.stagePlaceholder.classList.contains('is-open') && state.run.curtainsOpen),
  });
  await el.startButton.click();
  assert.equal(countdownSaw[0], true, 'the countdown starts once the curtains are open');
  assert.equal(countdownSaw.length, 12, 'three counts for each of four cuts');
  assert.equal(state.shots.length, 4);
});

test('reduced motion: the curtains open at once, with no wait', async () => {
  const app = booth('', console, { reduce: true });
  const { el, state } = app;
  camera(app);
  const countdownSaw = [];
  Object.defineProperty(el.countdown, 'textContent', {
    set: () => countdownSaw.push(el.stagePlaceholder.classList.contains('is-open') && state.run.curtainsOpen),
  });
  await el.startButton.click();
  assert.equal(countdownSaw[0], true);
  assert.match(css, /\.curtain \{ transition: none; \}/, 'reduced motion: no slide');
});

test('cancel while the curtains are sliding open closes them again', async () => {
  const app = booth('', console, { reduce: false });
  const { el, state } = app;
  camera(app);
  const shooting = app.shoot();
  for (let i = 0; i < 50 && !el.stagePlaceholder.classList.contains('is-open'); i++) await tick();
  assert.equal(el.stagePlaceholder.classList.contains('is-open'), true, 'the curtains have started to open');
  el.cancelButton.click();
  await shooting;
  assert.equal(el.stagePlaceholder.classList.contains('is-open'), false, 'closed again');
  assert.equal(el.stagePlaceholder.hidden, false);
  assert.equal(state.run, null);
  assert.equal(el.camera.srcObject, null);
  assert.equal(el.startButton.hidden, false);
});

test('the curtains take two seconds to open, as in the stylesheet', () => {
  assert.equal(booth().CONFIG.curtainMs, 2000);
  assert.match(css, /\.curtain\s*\{[^}]*transition: transform 2000ms/);
});

test('the curtains are red velvet, cover the camera and slide to the sides', () => {
  assert.match(css, /\.curtain\s*\{[^}]*width: 50%/);
  assert.match(css, /\.stage-placeholder\.is-open \.curtain-left\s*\{ transform: translateX\(-101%\)/);
  assert.match(css, /\.stage-placeholder\.is-open \.curtain-right\s*\{ transform: translateX\(101%\)/);
  assert.match(css, /transition: transform 2000ms/);
  assert.match(css, /--velvet: #7a1a2c/);
  assert.match(js, /classList\.add\("is-open"\)/);
  assert.match(js, /classList\.remove\("is-open"\)/);
  assert.equal(booth().STRINGS.curtains, undefined);
});

test('the booth stays put: the first page is locked while the booth is on screen, and the result scrolls', async () => {
  const app = booth();
  const { el, document } = app;
  assert.equal(document.documentElement.classList.contains('on-booth'), true);
  let prevented = false;
  el.booth.events.dragstart({ preventDefault() { prevented = true; } });
  assert.equal(prevented, true, 'dragging the booth is cancelled');
  await capture(app);
  assert.equal(document.documentElement.classList.contains('on-booth'), false, 'the result may scroll');
  app.el.retakeButton.click();
  assert.equal(document.documentElement.classList.contains('on-booth'), true, 'back to the locked booth');
  assert.match(css, /html\.on-booth, html\.on-booth body \{[^}]*overflow: hidden/);
  assert.match(css, /html\.on-booth, html\.on-booth body \{[^}]*overscroll-behavior: none/);
  assert.match(css, /html\.on-booth, html\.on-booth body \{[^}]*height: 100dvh/);
  assert.match(css, /\.booth-frame \{[^}]*touch-action: none/);
  assert.match(css, /\.stage \{[^}]*touch-action: none/);
  assert.match(css, /\.booth-frame \{[^}]*user-select: none/);
  assert.match(js, /el\.booth\.addEventListener\("touchmove"/);
});

test('snow: one canvas in the backdrop under the UI, pointer-free, off with reduced motion', () => {
  assert.match(html, /<div class="backdrop"[\s\S]*<canvas id="snow" class="snow" aria-hidden="true"><\/canvas>\s*<\/div>\s*<!-- Transparent/);
  assert.match(css, /\.snow \{[^}]*pointer-events: none;/);
  assert.match(css, /\.snow \{[^}]*position: absolute;[^}]*inset: 0;/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.snow \{ display: none; \}/);
  const flakes = Number(js.match(/const SNOW_FLAKES = (\d+);/)?.[1]);
  assert.ok(flakes >= 60 && flakes <= 90, `about 60 to 90 flakes, not ${flakes}`);
  assert.doesNotMatch(js, /\bsnow\b[^\n]*\b(fetch|XMLHttpRequest)\b/);
});

test('snow keeps its relative positions on rotation and limits large canvas sizes', () => {
  const { window, snow, el } = booth();
  const resize = (innerWidth, innerHeight) => {
    Object.assign(window, { innerWidth, innerHeight, devicePixelRatio: 3 });
    window.events.resize();
  };
  resize(390, 844);
  assert.equal(el.snow.width, 780);
  Object.assign(snow.flakes[0], { x: 195, y: 422 });
  resize(844, 390);
  assert.equal(snow.flakes[0].x, 422);
  assert.equal(snow.flakes[0].y, 195);
  resize(3840, 2160);
  assert.ok(el.snow.width * el.snow.height < 2110000);
});

test('snow falls on the canvas, varies from flake to flake, and pauses while the tab is hidden', () => {
  const app = booth('', console, { reduce: false });
  const { el, snow, syncSnow, document } = app;
  const frames = [], cancelled = [];
  app.window.requestAnimationFrame = callback => { frames.push(callback); return frames.length; };
  app.window.cancelAnimationFrame = id => cancelled.push(id);
  app.window.innerWidth = 400;
  app.window.innerHeight = 800;
  app.window.events.resize(); // the window has a size: the flakes are made
  assert.equal(snow.flakes.length, 75);
  assert.equal(el.snow.width, 400, 'sharp at device pixel ratio 1');

  syncSnow();
  assert.equal(frames.length, 1, 'the loop starts while the page is visible');
  const before = snow.flakes.map(f => f.y);
  frames.shift()(16); // one frame runs and asks for the next
  assert.equal(frames.length, 1);
  frames.shift()(48);
  assert.equal(frames.length, 1);
  assert.ok(snow.flakes.some((f, i) => f.y !== before[i]), 'the flakes fall');
  assert.ok(snow.flakes.every(f => f.x >= 0 && f.x < 400), 'sideways wrap keeps flakes on the screen');
  assert.ok(new Set(snow.flakes.map(f => f.r.toFixed(2))).size > 40, 'sizes vary');
  assert.ok(new Set(snow.flakes.map(f => f.alpha.toFixed(3))).size > 40, 'brightness varies');

  document.hidden = true;
  document.events.visibilitychange();
  assert.equal(snow.frame, 0, 'paused while the tab is hidden');
  assert.equal(cancelled.length, 1);
  document.hidden = false;

  app.window.matchMedia = () => ({ matches: true });
  frames.length = 0;
  document.events.visibilitychange();
  assert.equal(frames.length, 0, 'no snow loop with reduced motion');
  assert.equal(snow.frame, 0);
});

test('the progress lights: one brass light per cut, lit as each is taken', () => {
  assert.match(css, /\.dot\.lit \{/);
  assert.match(js, /classList\.add\("lit"\)/);
  assert.doesNotMatch(js, /classList\.add\("done"\)/);
});

test('backgrounding during countdown preserves old strip and releases camera', async () => {
  const app = booth();
  await capture(app);
  const { track } = camera(app);
  const old = app.state.shots;
  const result = app.shoot();
  await tick();
  await tick();
  assert.equal(app.el.countdown.hidden, false);
  app.document.hidden = true;
  app.document.events.visibilitychange();
  await result;
  assert.equal(track.stopped, true);
  assert.equal(app.state.shots, old);
});

for (const action of ['cancel', 'background']) test(action + ' before permission discards late stream', async () => {
  const app = booth();
  const { stream, track } = camera(app);
  let grant;
  app.navigator.mediaDevices.getUserMedia = () => new Promise(resolve => { grant = resolve; });
  const result = app.shoot();
  assert.equal(app.el.stagePlaceholder.hidden, false);
  if (action === 'cancel') app.el.cancelButton.click();
  else {
    app.document.hidden = true;
    app.document.events.visibilitychange();
  }
  await tick();
  assert.equal(app.state.run, null);
  app.document.hidden = false;
  grant(stream);
  await tick();
  const stopped = track.stopped;
  await result;
  assert.equal(stopped, true, 'late stream should be stopped immediately');
  assert.equal(app.state.shots.length, 0);
});

test('muting during the second cut aborts before capture and clears live prompts', async () => {
  const app = booth();
  const { el, state } = app;
  await capture(app);
  const old = state.shots;
  const { track } = camera(app);
  const done = app.shoot();
  for (let i = 0; i < 20 && el.flash.hidden !== false; i++) await tick();
  assert.equal(el.flash.hidden, false);
  await tick();
  assert.match(html, /id="poseLive"[^>]*aria-live="assertive"/);
  assert.ok(el.poseLive.textContent);
  assert.equal(el.poseLive.textContent, el.posePhrase.textContent);
  track.muted = true;
  await done;
  assert.equal(state.shots, old);
  assert.equal(track.stopped, true);
  assert.equal(el.camera.srcObject, null);
  assert.equal(el.poseLive.textContent, '');
  assert.equal(el.retakeButton.disabled, false);
  assert.match(el.statusMessage.textContent, /camera froze/);
});

test('strip context failure restores controls and save retries drawing', async () => {
  const app = booth('', { error: noop });
  const { el, state, downloads } = app;
  const getContext = el.stripCanvas.getContext;
  el.stripCanvas.getContext = () => null;
  await capture(app);
  assert.equal(state.stripReady, false);
  assert.match(el.statusMessage.textContent, /couldn’t be drawn/);
  assert.equal(el.retakeButton.disabled, false);
  await el.downloadStripButton.click();
  assert.equal(downloads.length, 0);
  assert.equal(el.downloadStripButton.disabled, false);
  el.stripCanvas.getContext = getContext;
  await el.downloadStripButton.click();
  assert.equal(state.stripReady, true);
  assert.equal(downloads.length, 1);
});

test('iOS pre-encodes and reuses photos across paper changes, refreshing for filter and shot changes', async () => {
  const app = booth('iPhone');
  const { el, state, shares } = app;
  await capture(app);
  const first = state.photos;
  const files = await first.files;
  assert.equal(first.ready, true);
  assert.equal(files.length, 4);
  el.resultBackgroundPicker.children[0].click(); // Evergreen
  el.resultBackgroundPicker.children[2].click(); // Cream
  await tick();
  assert.equal(state.photos, first);
  await el.downloadPhotosButton.click();
  assert.equal(shares[0], files);
  el.resultFilterPicker.children[1].click(); // Fujifilm
  assert.equal(state.filter, 'fuji');
  const soft = state.photos;
  assert.notEqual(soft, first);
  await soft.files;
  camera(app);
  await app.shoot();
  const replaced = state.photos;
  assert.notEqual(replaced, soft);
  await replaced.files;
  el.resultFilterPicker.children[0].click();
  assert.equal(state.filter, 'natural');
  await state.photos.files;
});

test('iOS save keeps the tapped cuts through a filter change and a new shoot mid-encode', async () => {
  const app = booth('iPhone');
  const { el, state, document, shares, photoSaves } = app;
  await capture(app);
  const tapped = state.photos;
  const original = [...state.shots];
  const replaced = original[3];

  // Stamp each PNG with its source index and dimensions. Hold the first
  // callback so the fourth source is still needed when it leaves the strip.
  const create = document.createElement;
  let resume;
  document.createElement = tag => {
    const canvas = create(tag);
    if (tag === 'canvas') canvas.toBlob = (callback, type) => {
      const source = canvas.calls.find(([name]) => name === 'drawImage')[1];
      const blob = new Blob([`${original.indexOf(source)}:${source.width}x${source.height}`], { type });
      if (!resume) resume = () => callback(blob);
      else callback(blob);
    };
    return canvas;
  };
  await tick();
  assert.equal(typeof resume, 'function');
  const saving = el.downloadPhotosButton.click();
  el.resultFilterPicker.children[1].click(); // Fujifilm
  const background = state.photos;
  assert.notEqual(background.filter, tapped.filter);
  camera(app);
  await app.shoot();
  assert.notEqual(state.shots[3], replaced);
  assert.ok(replaced.width && replaced.height);

  resume();
  await saving;
  assert.equal(shares.length, 1);
  assert.equal(shares[0], await tapped.files);
  assert.deepEqual(await Promise.all(shares[0].map(file => file.text())),
    original.map((_, i) => `${i}:1200x900`));
  assert.equal(photoSaves.size, 0);
  assert.deepEqual([replaced.width, replaced.height], [0, 0]);
  assert.ok(state.shots.every(shot => shot.width && shot.height));
  await state.photos.files;
});

test('English labels, exact picker options, no ribbon or retired names', () => {
  assert.doesNotMatch(html + css + js, /ribbon|seoul|hanok|pastel/i);
  const { el } = booth();
  const labels = picker => picker.children.map(c => c.textContent);
  assert.deepEqual(labels(el.resultFilterPicker), ['Normal', 'Fujifilm', 'B/W']);
  assert.deepEqual(labels(el.resultBackgroundPicker), ['Evergreen', 'Cranberry', 'Cream', 'Champagne Gold', 'Midnight Navy']);
});

test('the result order is filter, background, retake, then save at the very bottom', () => {
  const result = html.slice(html.indexOf('id="resultSection"'));
  const order = ['id="resultFilterPicker"', 'id="resultBackgroundPicker"', 'id="retakeButton"', 'class="option-row save-row"'];
  const positions = order.map(marker => result.indexOf(marker));
  positions.forEach(position => assert.ok(position > 0));
  assert.deepEqual([...positions].sort((a, b) => a - b), positions);
  for (const id of ['shareButton', 'downloadStripButton', 'downloadPhotosButton']) {
    assert.ok(result.indexOf(`id="${id}"`) > positions[3], id);
  }
  assert.doesNotMatch(result, /id="framePicker"|data-i18n="frame"/);
  assert.match(result, /data-i18n="retakePhotos"/);
});

test('retake and the three save buttons form one centred column of equal width, saves at the bottom', () => {
  assert.match(css, /\.option-row \.btn \{ align-self: center; \}/);
  assert.match(css, /\.actions \{ display: flex; flex-direction: column; align-items: center;/);
  assert.match(css, /\.stack-btn \{ width: min\(280px, 100%\); \}/);
  assert.doesNotMatch(css, /\.option-row \.btn \{ align-self: flex-start/);
  assert.doesNotMatch(css, /\.actions \{[^}]*flex-wrap/);
  for (const id of ['retakeButton', 'shareButton', 'downloadStripButton', 'downloadPhotosButton']) {
    assert.match(html, new RegExp(`id="${id}" class="btn[^"]*stack-btn"`), id);
  }
  const save = html.slice(html.indexOf('class="actions"'), html.indexOf('id="shareFallback"'));
  const order = ['id="shareButton"', 'id="downloadStripButton"', 'id="downloadPhotosButton"'].map(marker => save.indexOf(marker));
  assert.deepEqual(order, [...order].sort((a, b) => a - b), 'share, save strip, save photos, top to bottom');
  assert.ok(order.every(position => position > 0));
});

test('16 distinct bilingual phrases, short labels and no photo guide controls', () => {
  const { POSES } = booth();
  assert.deepEqual(Array.from(POSES, pair => [...pair]), [
    ['Cup your cheeks', '꽃받침'], ['Peace sign', '브이'], ['Wink', '윙크'], ['Heart hands', '손 하트'],
    ['Cheek heart', '볼 하트'], ['Tongue out', '메롱'], ['Kissy face', '뽀뽀 입술'], ['Two thumbs up', '쌍따봉'],
    ['Silly face', '웃긴 표정'], ['Surprised', '놀란 표정'], ['Big laugh', '크게 웃기'], ['Bunny ears', '토끼 귀'],
    ['Cat paws', '고양이 발'], ['Finger heart', '손가락 하트'], ['Double peace', '양쪽 브이'], ['Peek-a-boo', '까꿍'],
  ]);
  for (const lang of [0, 1]) {
    const names = POSES.map(pair => pair[lang]);
    assert.equal(new Set(names).size, 16);
    names.forEach(name => assert.match(name, lang ? /[가-힣]/ : /[a-z]/i));
  }
  assert.doesNotMatch(html, /poses\.js|poseImage|posePrompt|shuffleButton|poseList|guideToggle|referenceToggle/);
  assert.doesNotMatch(html + js, /strike a pose|포즈를 준비하세요/i);
});

test('consecutive shoots use the prepared set and prepare a new one with no repeats', async () => {
  const app = booth('', console, { random: () => 0.25 });
  const { state } = app;
  const first = [...state.poses];
  assert.equal(new Set(first).size, 4);
  await capture(app);
  assert.ok(state.poses.every(i => !first.includes(i)));
  const second = [...state.poses];
  await capture(app);
  assert.ok(state.poses.every(i => !second.includes(i)));
});

test('unsupported sharing offers strip download, booth link and the photos download', async () => {
  const app = booth('', console, { canShare: false });
  const { el, navigator, downloads } = app;
  await capture(app);
  await el.shareButton.click();
  assert.equal(el.shareFallback.hidden, false);
  await el.fallbackDownloadButton.click();
  assert.equal(downloads.length, 1);
  await el.downloadPhotosButton.click();
  assert.equal(downloads.length, 5);
  assert.match(downloads[4], /-4\.png$/);
  await el.copyLinkButton.click();
  assert.equal(el.statusMessage.textContent, 'Copy this link: https://example.test/booth');
  let copied;
  navigator.clipboard = { writeText: async value => { copied = value; } };
  await el.copyLinkButton.click();
  assert.equal(copied, 'https://example.test/booth');
});

test('iOS photos share as one set; cancellation is quiet and errors fall back to downloads', async () => {
  const app = booth('iPhone');
  const { el, navigator, shares, downloads } = app;
  await capture(app);
  await el.downloadPhotosButton.click();
  assert.equal(shares.length, 1);
  assert.equal(shares[0].length, 4);
  assert.match(shares[0][1].name, /^photoria-photo-\d{8}-2\.png$/);
  navigator.share = async () => { throw new DOMException('', 'AbortError'); };
  await el.downloadPhotosButton.click();
  assert.equal(downloads.length, 0);
  navigator.share = async () => { throw new Error('unavailable'); };
  await el.downloadPhotosButton.click();
  assert.equal(downloads.length, 4);
  assert.match(el.statusMessage.textContent, /4 photos saved/);
});

test('iOS asks for a fresh tap when the strip is still encoding at the tap', async () => {
  const app = booth('iPhone');
  const { el, navigator, shares } = app;
  const pending = [];
  el.stripCanvas.toBlob = callback => pending.push(callback);
  await capture(app);
  const share = navigator.share;
  navigator.share = async () => { throw new DOMException('', 'NotAllowedError'); };
  const sharing = el.shareButton.click();
  pending.forEach(callback => callback(new Blob(['png'], { type: 'image/png' })));
  await sharing;
  assert.match(el.statusMessage.textContent, /Tap again/);
  navigator.share = share;
  await el.shareButton.click();
  assert.equal(shares.length, 1);
});

test('the camera is full width of the booth and the phrase sits under it', () => {
  assert.match(html, /id="camera"[^]*id="poseGuide"/);
  assert.match(css, /\.booth\s*\{[^}]*display: flex;[^}]*\}/);
  assert.doesNotMatch(css, /grid-template-columns:\s*30%/);
  assert.match(css, /\.is-cancel\s*\{[^}]*position: fixed;[^}]*bottom:/);
});

test('the walnut booth: wood frame, brass brackets, cranberry awning, fairy lights and a brass banner', () => {
  assert.match(html, /<div class="walnut">\s*<div class="awning" aria-hidden="true"><\/div>/);
  assert.equal((html.match(/class="brass brass-/g) || []).length, 4);
  assert.match(html, /<div class="lights" aria-hidden="true"><i><\/i><i><\/i><i><\/i><i><\/i><\/div>/);
  assert.match(html, /<div class="banner">\s*<div id="progressDots"/);
  assert.match(css, /\.walnut-body \{[^}]*walnut/);
  assert.match(css, /\.awning \{[^}]*cranberry/);
  assert.match(css, /\.awning::after \{[\s\S]*radial-gradient\(ellipse/);
  assert.match(css, /\.banner \{[^}]*brass/);
  assert.doesNotMatch(css + html, /gilt|champagne-gilt|cream mat|\.mat\b/i);
  assert.match(css, /[.]booth \{[^}]*70dvh[^}]*safe-area-inset-bottom/);
});

test('only a failed current strip encoding clears the cached promise', async () => {
  const app = booth();
  const { el, state } = app;
  const pending = [];
  el.stripCanvas.toBlob = callback => pending.push(callback);
  await capture(app);
  const first = state.stripBlob;
  el.resultBackgroundPicker.children[1].click();
  const second = state.stripBlob;
  assert.notEqual(first, second);
  assert.equal(pending.length, 2);
  pending[0](null);
  await tick();
  assert.equal(state.stripBlob, second, 'a stale failure must preserve the newer encoding');
  pending[1](null);
  await tick();
  assert.equal(state.stripBlob, null, 'a current failure must allow a retry');
});

test('a pending download failure preserves a newer strip encoding', async () => {
  const app = booth('', { error: noop });
  const { el, state } = app;
  let fail;
  const encode = el.stripCanvas.toBlob;
  el.stripCanvas.toBlob = callback => { fail = () => callback(null); };
  await capture(app);
  const first = state.stripBlob;
  const download = el.downloadStripButton.click();
  el.stripCanvas.toBlob = encode;
  el.resultBackgroundPicker.children[1].click();
  const newer = state.stripBlob;
  assert.notEqual(newer, first);
  await newer;
  fail();
  await download;
  await tick();
  assert.equal(state.stripBlob, newer);
});

test('a second download retries failed on-demand encoding when sharing is unavailable', async () => {
  const app = booth('', { error: noop }, { canShare: false });
  const { el, downloads } = app;
  await capture(app);
  let attempts = 0;
  const encode = el.stripCanvas.toBlob;
  el.stripCanvas.toBlob = (callback, type) => {
    attempts++;
    if (attempts === 1) callback(null);
    else encode(callback, type);
  };
  await el.downloadStripButton.click();
  assert.equal(downloads.length, 0);
  await el.downloadStripButton.click();
  assert.equal(attempts, 2);
  assert.equal(downloads.length, 1);
});

test('Korean on every fresh load, whatever the browser language; the choice is never saved', () => {
  const fresh = booth('', console, { language: 'en-US', storage: new Map(), english: false });
  assert.equal(fresh.state.language, 'ko');
  assert.equal(fresh.document.documentElement.lang, 'ko');
  assert.equal(fresh.el.langKo['aria-pressed'], 'true');
  assert.equal(fresh.el.langEn['aria-pressed'], 'false');
  assert.equal(fresh.el.downloadStripButton.textContent, '사진 저장');
  assert.equal(fresh.el.downloadPhotosButton.textContent, '한 컷씩 저장');
  assert.equal(fresh.el.shareButton.textContent, '공유');
  assert.match(html, /<html lang="ko"/);
  assert.match(html, /<button id="langEn" type="button" lang="en" aria-pressed="false">EN<\/button>\s*<span aria-hidden="true">\|<\/span>\s*<button id="langKo" type="button" lang="ko" aria-pressed="true">한국어<\/button>/);
  assert.equal(booth('iPhone', console, { language: 'ko-KR', storage: new Map(), english: false }).el.shareButton.textContent, '공유');
  for (const [key, pair] of Object.entries(booth().STRINGS)) {
    assert.equal(pair.length, 2, key);
    assert.match(pair[1], key === 'filter.mono' ? /^B\/W$/ : /[가-힣]/, key);
    const params = s => (s.match(/\{\w+\}/g) || []).sort();
    assert.deepEqual(params(pair[0]), params(pair[1]), key);
  }

  // Switching works both ways, and nothing is written to storage
  const storage = new Map();
  const app = booth('', console, { storage });
  assert.equal(app.document.documentElement.lang, 'en');
  app.el.langKo.click();
  assert.equal(app.document.documentElement.lang, 'ko');
  assert.equal(app.el.downloadStripButton.textContent, '사진 저장');
  app.el.langEn.click();
  assert.equal(app.el.downloadStripButton.textContent, 'Download strip');
  assert.equal(storage.size, 0, 'the choice is not saved');
  assert.equal(booth('', console, { language: 'en-US', storage, english: false }).state.language, 'ko');
  assert.doesNotMatch(js, /localStorage|photoria-language|LANGUAGE_KEY|detectLanguage/);
});

test('Korean labels for filters, papers and poses', () => {
  const { el, poseName } = booth('', console, { storage: new Map(), english: false });
  const labels = picker => picker.children.map(c => c.textContent);
  assert.deepEqual(labels(el.resultFilterPicker), ['일반', '후지 필름', 'B/W']);
  assert.deepEqual(labels(el.resultBackgroundPicker), ['에버그린', '크랜베리', '크림', '샴페인 골드', '미드나이트 네이비']);
  assert.equal(poseName(0), '꽃받침');
  assert.equal(poseName(15), '까꿍');
});

test('switching language during countdown and after editing keeps the session', async () => {
  const app = booth();
  const { el, state } = app;
  camera(app);
  const shooting = app.shoot();
  await tick();
  await tick();
  const run = state.run;
  el.langKo.click();
  assert.equal(state.run, run);
  assert.equal(el.countdown.hidden, false);
  assert.equal(el.cancelButton.textContent, '취소');
  assert.equal(el.poseLive.textContent, app.poseName(run.pose));
  await shooting;
  assert.equal(el.stripCanvas['aria-label'], '4컷 사진');
  el.resultBackgroundPicker.children[1].click();
  el.resultFilterPicker.children[1].click(); // Fujifilm
  const { shots, stripBlob } = state;
  el.langEn.click();
  assert.equal(state.shots, shots);
  assert.equal(state.stripBlob, stripBlob, 'fixed caption stays the same across languages');
  assert.deepEqual([state.filter, state.background], ['fuji', 'cranberry']);
  assert.equal(el.stripCanvas['aria-label'], 'Photo strip, 4 cuts');
  assert.match(el.progressDots['aria-label'], /0 of 4 cuts taken/);
});

test('denied camera re-localizes and a failed Shoot after retake keeps the strip', async () => {
  const app = booth();
  const { el, state, navigator } = app;
  await capture(app);
  const old = state.shots;
  el.retakeButton.click();
  navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('', 'NotAllowedError'); };
  await el.startButton.click();
  assert.match(el.statusMessage.textContent, /Camera access is off/);
  el.langKo.click();
  assert.match(el.statusMessage.textContent, /카메라 권한/);
  assert.equal(el.resultStatus.textContent, el.statusMessage.textContent);
  assert.equal(state.shots, old);
  assert.equal(state.run, null);
  assert.equal(el.booth.hidden, false, 'the booth stays on screen with closed curtains');
  assert.equal(el.stagePlaceholder.classList.contains('is-open'), false);
});

test('share sends the strip PNG and treats share cancellation silently', async () => {
  const app = booth('iPhone');
  await capture(app);
  const { el, navigator, shares, downloads } = app;
  let checked;
  navigator.canShare = ({ files }) => { checked = files; return true; };
  await el.shareButton.click();
  assert.equal(shares[0], checked);
  assert.equal(checked.length, 1);
  assert.equal(checked[0].type, 'image/png');
  assert.match(checked[0].name, /^photoria-strip-\d{8}\.png$/);
  const before = el.statusMessage.textContent;
  navigator.share = async () => { throw new DOMException('', 'AbortError'); };
  await el.shareButton.click();
  assert.equal(el.statusMessage.textContent, before);
  assert.equal(downloads.length, 0);
});

test('the closed stage shows the Shoot button until the camera plays, and cancel closes it again', async () => {
  const app = booth();
  camera(app);
  const { el } = app;
  let play;
  el.camera.play = () => new Promise(resolve => { play = resolve; });
  const shooting = app.shoot();
  await tick();
  assert.equal(el.stagePlaceholder.hidden, false);
  play();
  await tick();
  el.langKo.click();
  assert.equal(el.stagePlaceholder.hidden, true);
  el.cancelButton.click();
  await shooting;
  assert.equal(el.stagePlaceholder.hidden, false);
  assert.equal(el.startButton.hidden, false);
  assert.equal(el.stagePlaceholder.classList.contains('is-open'), false);
  assert.equal(el.camera.srcObject, null);
});

test('the painting covers the whole screen edge to edge on desktop too: no blurred fill, no side bars', () => {
  assert.doesNotMatch(html + css + js, /backdrop-fill|backdropFill|blur\(28px\)/);
  assert.match(css, /\.backdrop-art \{[^}]*background-size: cover;[^}]*background-position: center 35%;/);
  assert.doesNotMatch(css, /background-size: auto 100%/);
});

test('desktop result fits the screen: no scroll, centred, the strip takes the height left over', () => {
  const app = booth();
  const { width, height } = app.stripLayout();
  const fit = css.slice(css.indexOf('@media (min-width: 700px) and (min-height: 560px) {'));
  assert.match(fit, /html:has\(\.result:not\(\[hidden\]\)\)[^{]*\{[^}]*height: 100dvh; overflow: hidden;/);
  assert.match(fit, /main:has\(\.result:not\(\[hidden\]\)\) \{[^}]*justify-content: center;[^}]*padding: var\(--header\) 12px;/);
  assert.match(fit, /\.app-header \{ position: absolute;/, 'the header does not offset the panel');
  assert.match(css, /--strip-h: calc\(100dvh - 2 \* var\(--header\) - 56px\);/);
  assert.ok(css.includes(`height: var(--strip-h); width: calc(var(--strip-h) * ${width} / ${height});`),
    'the strip keeps the strip layout proportions');
  assert.match(css, /\.result-side \{ zoom: 0\.85; \}/, 'controls scale down on shorter screens');
  assert.match(css, /\.result-side \{ zoom: 0\.74; \}/);
});

test('the no-scroll lock is gated to 700px wide and 560px tall; phones and short screens grow rather than clip', () => {
  const gated = [...css.matchAll(/html:has\(\.result:not\(\[hidden\]\)\)[^{]*\{/g)];
  assert.ok(gated.length >= 1);
  for (const match of gated) {
    const start = css.lastIndexOf('@media', match.index);
    assert.equal(css.slice(start, match.index).includes('(min-width: 700px) and (min-height: 560px)'), true);
  }
  const start = css.indexOf('main:has(.result:not([hidden])) {');
  const phone = css.slice(start, css.indexOf('}', start));
  assert.match(phone, /min-height: calc\(100dvh - var\(--header\)\)/);
  assert.doesNotMatch(phone, /overflow|100dvh;/, 'nothing is clipped on a phone');
});

test('the result is centred: labels, filter chips, swatches, the save line and the button stack', () => {
  const result = css.slice(css.indexOf('/* ---- Result:'), css.indexOf('/* ---- Screen sizes'));
  assert.ok(result.length > 500);
  assert.doesNotMatch(result, /text-align: left/);
  assert.match(result, /\.result-side \{[^}]*text-align: center;/);
  assert.match(css, /\.chip-row \{[^}]*justify-content: center;/);
  assert.match(css, /\.swatch-row \{[^}]*margin: 0 auto;/);
  assert.match(result, /\.save-row > \.option-label \{ text-align: center; \}/);
  assert.match(css, /\.result-status \{[^}]*text-align: center;/);
  assert.match(css, /\.share-fallback \{ text-align: center; \}/);
});

test('the × closes the result and returns to the booth like Retake: closed curtains, no timer, no camera', async () => {
  assert.match(html, /<section id="resultSection"[^>]*>\s*<button id="closeResultButton" class="result-close" type="button" data-i18n-label="close">&times;<\/button>\s*<div class="result-grid">/);
  assert.match(css, /\.result-close \{\s*position: absolute; top: 10px; right: 10px;/);
  assert.match(css, /\.result-close \{[^}]*border-radius: 50%;/);
  assert.match(css, /\.result-close \{[^}]*z-index: 3;/);
  assert.deepEqual([...booth().STRINGS.close], ['Close', '닫기']);

  const app = booth();
  const { el, state } = app;
  await capture(app);
  assert.equal(el.closeResultButton['aria-label'], 'Close');
  assert.equal(booth('', console, { english: false }).el.closeResultButton['aria-label'], '닫기');
  app.constraints = null;
  el.closeResultButton.click();
  assert.equal(el.booth.hidden, false);
  assert.equal(el.resultSection.hidden, true);
  assert.equal(el.stagePlaceholder.classList.contains('is-open'), false, 'closed curtains');
  assert.equal(el.startButton.hidden, false, 'the Shoot button is back');
  assert.equal(state.run, null, 'no timer starts');
  assert.equal(app.constraints, null, 'the camera is not asked for');
  assert.equal(state.shots.length, 4, 'the strip stays until a new one is finished');
  assert.equal(app.document.documentElement.classList.contains('on-booth'), true);
  assert.match(readFileSync(join(__dirname, '..', 'README.md'), 'utf8'), /×/);
});

test('phone strips use the remaining grid space and sit beside controls on short phones', () => {
  assert.match(css, /grid-template-rows: minmax\(150px, 1fr\) auto/);
  assert.match(css, /--strip-h: min\(100cqh, 100cqw \* 3222 \/ 1080\)/);
  const start = css.indexOf('#stripCanvas {');
  const canvas = css.slice(start, css.indexOf('}', start));
  assert.match(canvas, /height: var\(--strip-h\);/);
  assert.match(canvas, /width: calc\(var\(--strip-h\) \* 1080 \/ 3222\);/, 'the strip keeps its proportions');
  assert.doesNotMatch(css, /max-height: 72vh|#stripCanvas \{ max-height: calc\(100vh/);
  assert.match(css, /main:has\(\.result:not\(\[hidden\]\)\) \{\s*display: flex; flex-direction: column; justify-content: center;/);
});
