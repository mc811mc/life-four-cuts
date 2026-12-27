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
// The language is chosen on load as in the app: a saved choice in storage, else the
// browser's first language (language, or languages when given). Most tests read in
// English, so by default this helper saves English as the choice (english: true), unless
// storage already holds one. Tests of other languages pass english: false and a language.
// storage is a Map standing in for localStorage; blocked: true makes it throw, as private
// browsing can.
const LANGUAGE_KEY = 'photoria-language';
function booth(userAgent = '', logger = console, {
  random = Math.random, language = 'en-US', languages, storage = new Map(), canShare = true, reduce = true, english = true, blocked = false,
} = {}) {
  if (english && !storage.has(LANGUAGE_KEY)) storage.set(LANGUAGE_KEY, 'en');
  const storageApi = blocked
    ? { getItem() { throw new Error('storage blocked'); }, setItem() { throw new Error('storage blocked'); } }
    : { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) };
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
  const motion = { ...element(), matches: reduce };
  const window = { ...element(), location: { href: 'https://example.test/booth#result' }, isSecureContext: true, matchMedia: () => motion, PHOTORIA_BOOTH: 'data:image/webp;base64,TEST' };
  const navigator = { userAgent, language, languages, mediaDevices: {}, canShare: () => canShare,
    share: async ({ files }) => shares.push(files) };
  const api = vm.runInNewContext(js + '\n;({ el, state, CONFIG, FILTERS, BACKGROUNDS, POSES, poseName, STRINGS, stripLayout, cropToShot, renderFiltered, filteredCell, shoot, retake, photoSaves, fireworks, syncFireworks, stepFireworks, burstSpot, FIREWORK_LIMIT })', {
    localStorage: storageApi,
    document, window, navigator, AbortController, Blob, File, console: logger,
    Math: Object.assign(Object.create(Math), { random }),
    URL: { createObjectURL: file => file, revokeObjectURL: url => revoked.push(url) },
    setTimeout: setImmediate, clearTimeout: clearImmediate,
  });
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

test('the Shoot button sits on the painted plaque, over the closed curtains; no status text while shooting', () => {
  assert.match(html, /<div id="stagePlaceholder" class="stage-placeholder">\s*<div class="curtain curtain-left"[^>]*><\/div>\s*<div class="curtain curtain-right"[^>]*><\/div>\s*<\/div>\s*(?:<!--[\s\S]*?-->\s*)?<button id="startButton" class="stage-start" type="button" data-i18n="start">Shoot<\/button>/);
  // The plaque is centred on the painted plaque, and its button is above the curtains
  assert.match(css, /\.stage-start \{[^}]*z-index: 3;[^}]*left: 49\.9%;[^}]*top: 48\.3%;/);
  assert.match(css, /\.stage-start \{[^}]*width: max\(20cqw, 44px\);[^}]*height: max\(9\.1cqw, 44px\);/, 'the touch target is at least 44px');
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

test('one New Year look: five New Year papers and no theme switch', () => {
  const { BACKGROUNDS } = booth();
  assert.deepEqual(Object.keys(BACKGROUNDS), ['midnight', 'champagne', 'burgundy', 'emerald', 'ivory']);
  assert.deepEqual(Object.values(BACKGROUNDS).map(paper => paper.dark), [true, false, true, true, false]);
  for (const paper of Object.values(BACKGROUNDS)) assert.match(paper.color, /^#[0-9a-f]{6}$/);
  assert.doesNotMatch(html + css + js, /data-theme|THEMES|applyTheme|themeSelect|newyear|\bbw\b|menu\.|frameHint/i);
  assert.match(css.split(':root')[1]?.split('}')[0] || '', /--bg:/);
});

test('no network APIs or remote assets, except the one link to Instagram that the visitor follows', () => {
  assert.doesNotMatch(js, /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource)\b/);
  // The Instagram link is the only remote href; it is a plain link, not a request the page makes
  const INSTAGRAM = 'https://www.instagram.com/minoooo_log/';
  assert.equal(html.split(`href="${INSTAGRAM}"`).length - 1, 1);
  assert.doesNotMatch(html.replace(`href="${INSTAGRAM}"`, '') + css, /(?:src=|href=|url\()\s*["']?(?:https?:)?\/\/|@import/i);
});

test('README covers defaults, options, local processing and static serving', () => {
  const doc = read('README.md').replaceAll('*', '');
  for (const pattern of [/4 cuts/, /3-second countdown per shot, fixed/, /New Year only/,
    /Normal/, /Korean/, /PNG/, /camera is the only way/, /runs locally/, /AI-generated/, /Backdrop credit/,
    /HTTPS/, /localhost/, /python3 -m http.server 8000/, /No\s+dependencies/, /curtain/i, /fireworks/i,
    /Download strip/, /Download photos/, /2 seconds/, /Happy New Year/])
    assert.match(doc, pattern);
  assert.match(doc, /Fujifilm/);
  assert.match(doc, /Ilfordcolor 400/);
  assert.doesNotMatch(doc, /B\/W theme|6 or 8|Themes/);
  assert.doesNotMatch(doc, /Pixelated|pixelat|mosaic|84 /i);
});

test('no retired seasonal wording in the page, the stylesheet, the script or the README', () => {
  const readme = read('README.md');
  assert.doesNotMatch(html + js + css + readme, /christmas|merry|snow|cranberry|evergreen|garland|paris|eiffel|\btree\b/i);
  assert.equal(booth().CONFIG.caption, 'Happy New Year');
});

test('README no longer documents the removed features', () => {
  const doc = read('README.md');
  assert.doesNotMatch(doc, /Text to (a )?phone|text message|sms:|Pose phrases? (on|column|to the left)|phrase column|Caption|Retake the whole strip or a single cut|one cut/i);
  assert.doesNotMatch(doc, /Background[^\n]*Stone|Sand|Dusty Rose|Slate Blue/);
  assert.doesNotMatch(doc, /Facade Arch|Garland|Marquee|Painting|Frame picker|Frames\b|\bDone\b|frame option/);
  assert.doesNotMatch(doc, /Gilt|gilt|champagne-gilt/);
  for (const name of ['Midnight Navy', 'Champagne Gold', 'Burgundy', 'Emerald', 'Ivory']) assert.match(doc, new RegExp(name));
  assert.doesNotMatch(doc, /Evergreen|Cranberry|Cream/);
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
  el.resultBackgroundPicker.children[2].click(); // Burgundy: repaints the whole strip
  assert.deepEqual([el.stripCanvas.width, el.stripCanvas.height], [width, height]);
  const images = calls.filter(([op]) => op === 'drawImage');
  assert.deepEqual(images.map(call => call.slice(2)),
    Array.from(cells, ({ x, y, w, h }) => [x, y, w, h]));
  const rows = calls.filter(([op, , x]) => op === 'fillText' && x === width / 2)
    .sort((a, b) => a[3] - b[3]);
  assert.equal(rows.length, 3);
  assert.equal(rows[0][1], 'Happy New Year');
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
  el.resultBackgroundPicker.children[1].click(); // Champagne Gold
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

// Each test below runs the real frame loop through the stubbed requestAnimationFrame
// or steps the show directly with a fixed time step.
// Use a repeatable sample so an unusually central run cannot fail the side-share check.
function fireworkBooth() {
  let seed = 42;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  return booth('', console, { reduce: false, random });
}

function runShow(app, seconds, step = 1 / 60) {
  for (let t = 0; t < seconds; t += step) app.stepFireworks(step);
}

test('fireworks: one canvas in the backdrop under the UI, pointer-free, off with reduced motion', () => {
  assert.match(html, /<div class="backdrop"[\s\S]*<canvas id="fireworks" class="fireworks" aria-hidden="true"><\/canvas>\s*<\/div>\s*<!-- Transparent/);
  assert.match(css, /\.fireworks \{[^}]*pointer-events: none;/);
  assert.match(css, /\.fireworks \{[^}]*position: absolute;[^}]*inset: 0;/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.fireworks \{ display: none; \}/);
  assert.doesNotMatch(js, /\bfetch\b[^\n]*firework|firework[^\n]*\b(fetch|XMLHttpRequest)\b/);
  assert.equal(booth().FIREWORK_LIMIT, 400);
});

test('fireworks use gold, champagne, rose and white, with trails and a soft glow in additive light', () => {
  const colours = js.match(/const FIREWORK_COLORS = \[([^\]]+)\]/)[1].match(/#[0-9a-f]{6}/gi);
  assert.equal(colours.length, 4);
  for (const hex of colours) {
    const [r, , b] = [0, 2, 4].map(i => parseInt(hex.slice(1 + i, 3 + i), 16));
    assert.ok(r >= b, `${hex} is warm`);
  }
  assert.match(js, /ctx\.globalCompositeOperation = "lighter"/);
  assert.match(js, /ctx\.lineTo\(x, y\);\n  ctx\.stroke\(\);/, 'trails are lines from earlier points');
  assert.doesNotMatch(js, /shadowBlur/, 'no per-spark blur, to keep phones smooth');
});

test('fireworks: the first rocket goes up soon after load, then one every 0.9 to 1.8 seconds', () => {
  assert.match(js, /const FIREWORK_GAP = \[0\.9, 1\.8\];/);
  assert.match(js, /const FIREWORK_FIRST = \[0\.2, 0\.5\];/);
  const app = fireworkBooth();
  const { fireworks } = app;
  Object.assign(app.window, { innerWidth: 390, innerHeight: 844 });
  app.window.events.resize();
  const times = [];
  let seen = 0;
  for (let t = 0; t < 40 && times.length < 15; t += 1 / 60) {
    app.stepFireworks(1 / 60);
    if (fireworks.launched !== seen) { seen = fireworks.launched; times.push(fireworks.clock); }
  }
  assert.equal(times.length, 15);
  assert.ok(times[0] >= 0.2 && times[0] <= 0.5 + 1 / 60, `first launch at ${times[0]}`);
  for (let i = 1; i < times.length; i++) {
    const gap = times[i] - times[i - 1];
    assert.ok(gap >= 0.9 - 1 / 60 && gap <= 1.8 + 1 / 60, `gap ${gap}`);
  }
});

// The painted booth's rectangle, as the browser would report it (left, right, top, bottom in pixels)
function boothAt(app, [left, right, top, bottom]) {
  const frame = { getBoundingClientRect: () => ({ left, right, top, bottom, width: right - left, height: bottom - top }) };
  app.el.booth.querySelector = selector => (selector === '.booth' ? frame : null);
}

test('fireworks burst in the sky around the painted booth, never behind it', () => {
  // Phone booths: the booth's top is at 16% (320x568) and 25% (390x844) of the height
  const cases = [
    { w: 320, h: 568, box: [6.4, 313.6, 0.16 * 568, 0.9 * 568], corners: true },
    { w: 390, h: 844, box: [8, 382, 0.25 * 844, 0.9 * 844], corners: true },
    { w: 1440, h: 900, box: [0.3 * 1440, 0.7 * 1440, 0.12 * 900, 0.9 * 900], corners: false },
  ];
  for (const { w, h, box, corners } of cases) {
    const app = fireworkBooth();
    const { fireworks, window } = app;
    Object.assign(window, { innerWidth: w, innerHeight: h });
    window.events.resize();
    boothAt(app, box);
    const [left, right, top] = box;
    const clear = 0.03 * h;
    const inside = (x, y) => y > top - clear + 1e-6 && x > left - clear + 1e-6 && x < right + clear - 1e-6;
    const spots = Array.from({ length: 4000 }, () => app.burstSpot()).map(([x, y]) => [x * w, y * h]);
    for (const [x, y] of spots) {
      assert.ok(!inside(x, y), `${w}x${h}: burst at ${x.toFixed(1)},${y.toFixed(1)} is behind the frame`);
      assert.ok(x >= 0 && x <= w && y >= 0.04 * h - 1e-6 && y <= h, `${w}x${h}: burst at ${x},${y} is off the sky`);
    }
    const aboveShare = spots.filter(([, y]) => y <= top - clear + 1e-6).length / spots.length;
    if (corners) {
      // The booth spans nearly the whole width: every burst sits in the band above it
      assert.equal(aboveShare, 1, `${w}x${h}: all bursts above the booth`);
      const cornerShare = spots.filter(([x]) => x < 0.32 * w || x > 0.68 * w).length / spots.length;
      assert.ok(cornerShare > 0.8, `${w}x${h}: corner share ${cornerShare}`);
    } else {
      // Desktop: a share goes to the sides of the frame, the rest sits high above it
      assert.ok(aboveShare > 0.3 && aboveShare < 0.7, `${w}x${h}: above-frame share ${aboveShare}`);
    }
    // The bursts the show actually makes, over a minute, obey the same rule
    const bursts = new Map();
    for (let t = 0; t < 60; t += 1 / 60) {
      app.stepFireworks(1 / 60);
      for (const s of fireworks.sparks) bursts.set(`${s.ox},${s.oy}`, [s.ox, s.oy]);
    }
    assert.ok(bursts.size >= 20, `${w}x${h}: ${bursts.size} bursts in a minute`);
    for (const [x, y] of bursts.values()) assert.ok(!inside(x, y), `${w}x${h}: show burst at ${x},${y} is behind the frame`);
  }
});

test('fireworks fall back to the fractions when the booth cannot be measured or is off screen', () => {
  const app = fireworkBooth();
  Object.assign(app.window, { innerWidth: 390, innerHeight: 844 });
  app.window.events.resize();
  const expectFallback = () => {
    const spots = Array.from({ length: 2000 }, () => app.burstSpot());
    assert.ok(spots.every(([x, y]) => x >= 0.04 && x <= 0.96 && y >= 0.06 && y <= 0.42));
  };
  expectFallback(); // no frame at all, as in the test harness
  boothAt(app, [0, 0, 0, 0]); // zero size: not laid out
  expectFallback();
  boothAt(app, [8, 382, 900, 1100]); // below the screen
  expectFallback();
});

test('fireworks burst in the upper 42% of the screen, mostly over the top corners and sides, without a frame', () => {
  const app = fireworkBooth();
  const { fireworks, window } = app;
  Object.assign(window, { innerWidth: 400, innerHeight: 800 });
  window.events.resize();
  // Each burst's sparks carry the point they came from; collect the distinct points over a minute
  const bursts = new Map();
  for (let t = 0; t < 60; t += 1 / 60) {
    app.stepFireworks(1 / 60);
    for (const s of fireworks.sparks) bursts.set(`${s.ox},${s.oy}`, [s.ox, s.oy]);
  }
  assert.ok(bursts.size >= 20, `${bursts.size} bursts in a minute`);
  for (const [x, y] of bursts.values()) {
    // A rocket bursts on the first step that takes it past its height, so allow one step of rise
    assert.ok(y >= 0.06 * 800 - 20 && y <= 0.42 * 800 + 1e-6, `burst at y ${y}`);
    assert.ok(x >= 0.04 * 400 && x <= 0.96 * 400, `burst at x ${x}`);
  }
  const sides = [...bursts.values()].filter(([x]) => x < 0.32 * 400 || x > 0.68 * 400).length;
  assert.ok(sides / bursts.size > 0.8, 'mostly over the corners and sides');
});

test('fireworks launch points without a frame favour the top corners and sides; the middle is occasional and high', () => {
  const app = fireworkBooth();
  const spots = Array.from({ length: 4000 }, () => app.burstSpot());
  const middle = spots.filter(([x]) => x > 0.32 && x < 0.68).length / spots.length;
  assert.ok(middle > 0.05 && middle < 0.2, `middle share ${middle}`);
  assert.ok(spots.every(([x, y]) => x >= 0.04 && x <= 0.96 && y >= 0.06 && y <= 0.42));
  assert.ok(spots.filter(([x]) => x > 0.32 && x < 0.68).every(([, y]) => y <= 0.24), 'the middle bursts sit high above the booth');
});

test('resizing or rotating scales each rocket and spark\'s speed with its position, so the time left stays the same', () => {
  const app = fireworkBooth();
  const { fireworks } = app;
  Object.assign(app.window, { innerWidth: 400, innerHeight: 800 });
  app.window.events.resize();
  fireworks.next = 1e9; // no launches during the test
  fireworks.rockets.push({ x: 300, y: 800, burstY: 300, vy: -400, color: '#ffd98a', tail: [] });
  fireworks.sparks.push({ x: 200, y: 300, ox: 200, oy: 300, vx: 120, vy: -60, age: 0, life: 2, r: 1.5, color: '#fff', tail: [] });
  const [rocket, spark] = [fireworks.rockets[0], fireworks.sparks[0]];
  const rocketTime = () => (rocket.y - rocket.burstY) / -rocket.vy;
  const sparkTimes = () => [spark.x / spark.vx, spark.y / spark.vy];
  const [rocketBefore, [xBefore, yBefore]] = [rocketTime(), sparkTimes()];

  // 300x1000: across 0.75, down 1.25
  Object.assign(app.window, { innerWidth: 300, innerHeight: 1000 });
  app.window.events.resize();
  assert.equal(rocket.y, 1000);
  assert.equal(rocket.burstY, 375);
  assert.equal(rocket.vy, -500, 'the rocket speeds up with the screen');
  assert.ok(Math.abs(rocketTime() - rocketBefore) < 1e-9, `rocket time to burst ${rocketTime()} vs ${rocketBefore}`);
  assert.equal(spark.vx, 90);
  assert.equal(spark.vy, -75);
  const [xAfter, yAfter] = sparkTimes();
  assert.ok(Math.abs(xAfter - xBefore) < 1e-9 && Math.abs(yAfter - yBefore) < 1e-9, 'sparks keep their timing');
  assert.equal(rocket.vx, undefined, 'rockets have no sideways speed to scale');
});

test('fireworks: live sparks never exceed the cap, and a launch waits when the sky has no room', () => {
  const app = fireworkBooth();
  const { fireworks, stepFireworks, FIREWORK_LIMIT } = app;
  Object.assign(app.window, { innerWidth: 390, innerHeight: 844 });
  app.window.events.resize();
  let peak = 0;
  for (let t = 0; t < 120; t += 1 / 60) {
    stepFireworks(1 / 60);
    peak = Math.max(peak, fireworks.sparks.length);
  }
  assert.ok(peak > 60, `the show is busy: peak ${peak}`);
  assert.ok(peak <= FIREWORK_LIMIT, `peak ${peak}`);

  // A full sky: the next launch is due, but its burst has no room
  const filler = () => ({ x: 200, y: 400, ox: 200, oy: 400, vx: 0, vy: 0, age: 0, life: 1e9, r: 1, color: '#fff', tail: [] });
  fireworks.sparks = Array.from({ length: FIREWORK_LIMIT }, filler);
  fireworks.rockets = [];
  const before = fireworks.launched;
  fireworks.next = 0;
  stepFireworks(0);
  assert.equal(fireworks.launched, before, 'no launch while the sky is full');
  assert.equal(fireworks.rockets.length, 0);
  assert.ok(fireworks.next > fireworks.clock, 'the next launch is scheduled anyway');
});

test('fireworks rise, burst into sparks that fall and fade, and leave nothing behind', () => {
  const app = fireworkBooth();
  const { fireworks, stepFireworks } = app;
  Object.assign(app.window, { innerWidth: 400, innerHeight: 800 });
  app.window.events.resize();
  fireworks.next = 1e9; // no other launches
  fireworks.rockets.push({ x: 300, y: 800, burstY: 300, vy: -400, color: '#ffd98a', tail: [] });
  stepFireworks(1 / 60);
  assert.equal(fireworks.rockets.length, 1);
  assert.ok(fireworks.rockets[0].y < 800, 'the rocket rises');
  runShow(app, 1.5, 1 / 60); // 500 pixels at 400 a second: the burst comes after 1.25 seconds
  assert.equal(fireworks.rockets.length, 0, 'the rocket has burst');
  assert.ok(fireworks.sparks.length >= 44 && fireworks.sparks.length <= 58, `${fireworks.sparks.length} sparks`);
  assert.ok(fireworks.sparks.every(s => s.ox === 300 && Math.abs(s.oy - 300) < 7), 'the sparks come from the burst point');
  const before = fireworks.sparks.map(s => s.y);
  stepFireworks(1 / 60);
  assert.ok(fireworks.sparks.some((s, i) => s.y > before[i]), 'gravity pulls the sparks down');
  runShow(app, 3, 1 / 60);
  assert.equal(fireworks.sparks.length, 0, 'every spark has faded out');
});

test('fireworks: the show runs on the canvas, varies from burst to burst, and pauses while the tab is hidden', () => {
  const app = fireworkBooth();
  const { el, fireworks, syncFireworks, document } = app;
  const frames = [], cancelled = [];
  app.window.requestAnimationFrame = callback => { frames.push(callback); return frames.length; };
  app.window.cancelAnimationFrame = id => cancelled.push(id);
  app.window.innerWidth = 400;
  app.window.innerHeight = 800;
  app.window.events.resize(); // the window has a size: the canvas is sized
  assert.equal(el.fireworks.width, 400, 'sharp at device pixel ratio 1');

  syncFireworks();
  assert.equal(frames.length, 1, 'the loop starts while the page is visible');
  const colours = new Set(), sizes = new Set();
  let now = 1000; // browsers time frames from the page load, never from zero
  frames.shift()(now);
  assert.equal(frames.length, 1, 'the first frame asks for the next');
  for (let i = 0; i < 240; i++) { // about four seconds of frames
    now += 16;
    frames.shift()(now);
    for (const s of fireworks.sparks) { colours.add(s.color); sizes.add(s.r.toFixed(2)); }
  }
  assert.equal(frames.length, 1);
  assert.ok(fireworks.launched >= 2, 'rockets went up');
  assert.ok(colours.size > 1, 'the colours vary');
  assert.ok(sizes.size > 10, 'sizes vary');

  const launched = fireworks.launched;
  document.hidden = true;
  document.events.visibilitychange();
  frames.length = 0; // the browser has stopped the frame
  assert.equal(fireworks.frame, 0, 'paused while the tab is hidden');
  assert.equal(cancelled.length, 1);
  document.hidden = false;
  document.events.visibilitychange();
  assert.equal(frames.length, 1, 'the show resumes when the tab is back');
  assert.equal(fireworks.launched, launched, 'hiding the tab launches nothing');

  const motion = app.window.matchMedia('(prefers-reduced-motion: reduce)');
  motion.matches = true;
  motion.events.change();
  assert.equal(cancelled.length, 2, 'changing motion preference cancels the pending frame');
  frames.length = 0;
  document.events.visibilitychange();
  assert.equal(frames.length, 0, 'no loop with reduced motion');
  assert.equal(fireworks.frame, 0);
  assert.equal(fireworks.rockets.length + fireworks.sparks.length, 0, 'the sky is cleared');
  motion.matches = false;
  motion.events.change();
  document.events.visibilitychange();
  assert.equal(frames.length, 1, 'overlapping resume events schedule just one frame');
});

test('fireworks keep their place on rotation and limit large canvas sizes', () => {
  const { window, fireworks, el } = booth();
  const resize = (innerWidth, innerHeight) => {
    Object.assign(window, { innerWidth, innerHeight, devicePixelRatio: 3 });
    window.events.resize();
  };
  resize(390, 844);
  assert.equal(el.fireworks.width, 780);
  fireworks.rockets.push({ x: 195, y: 422, burstY: 211, vy: -300, color: '#fff', tail: [] });
  fireworks.sparks.push({ x: 195, y: 422, ox: 195, oy: 211, vx: 0, vy: 0, age: 0, life: 1, r: 1, color: '#fff', tail: [40, 400] });
  resize(844, 390);
  const [rocket] = fireworks.rockets;
  const [spark] = fireworks.sparks;
  assert.ok(Math.abs(rocket.x - 422) < 1e-9 && Math.abs(rocket.y - 195) < 1e-9);
  assert.ok(Math.abs(rocket.burstY - 211 * 390 / 844) < 1e-9, 'the burst height keeps its place');
  assert.ok(Math.abs(spark.x - 422) < 1e-9 && Math.abs(spark.y - 195) < 1e-9);
  assert.ok(Math.abs(spark.ox - 422) < 1e-9 && Math.abs(spark.oy - 211 * 390 / 844) < 1e-9);
  resize(3840, 2160);
  assert.ok(el.fireworks.width * el.fireworks.height < 2110000);
});

test('the progress lights: one diamond light per cut, lit as each is taken', () => {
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
  el.resultBackgroundPicker.children[2].click(); // Burgundy
  el.resultBackgroundPicker.children[4].click(); // Ivory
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
  assert.deepEqual(labels(el.resultBackgroundPicker), ['Midnight Navy', 'Champagne Gold', 'Burgundy', 'Emerald', 'Ivory']);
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
    ['Cup Your Cheeks', '꽃받침'], ['Peace Sign', '브이'], ['Wink', '윙크'], ['Heart Hands', '손 하트'],
    ['Cheek Heart', '볼 하트'], ['Tongue Out', '메롱'], ['Kissy Face', '뽀뽀 입술'], ['Two Thumbs Up', '쌍따봉'],
    ['Silly Face', '웃긴 표정'], ['Surprised', '놀란 표정'], ['Big Laugh', '크게 웃기'], ['Bunny Ears', '토끼 귀'],
    ['Cat Paws', '고양이 발'], ['Finger Heart', '손가락 하트'], ['Double Peace', '양쪽 브이'], ['Peek-A-Boo', '까꿍'],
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

test('the camera fills the painted opening, and the phrase sits under the booth', () => {
  assert.match(html, /id="camera"[^]*id="poseGuide"/);
  assert.match(css, /\.booth-frame \{[^}]*width: var\(--booth-w\)/);
  assert.match(css, /\.stage, \.stage-placeholder \{\s*position: absolute; left: 13\.8%; top: 20\.1%; width: 72\.3%; height: 53\.3%;/);
  assert.match(css, /\.stage \{[^}]*overflow: hidden;/);
  assert.doesNotMatch(css, /grid-template-columns:\s*30%/);
  assert.match(css, /\.is-cancel\s*\{[^}]*position: fixed;[^}]*bottom:/);
});

test('the painted booth: the picture loads before the script and fills the booth, with the stage, plaque and diamonds in percent', () => {
  assert.match(html, /<script src="assets\/backdrop\.js(\?v=[^"]+)?"><\/script>\s*<script src="assets\/booth\.js(\?v=[^"]+)?"><\/script>\s*<script src="app\.js(\?v=[^"]+)?"><\/script>/);
  const picture = read('assets/booth.js');
  assert.match(picture, /^\/\/ Painted/);
  assert.match(picture, /window\.PHOTORIA_BOOTH =\s*"data:image\/webp;base64,/);
  // The painting is a WebP whose canvas is 639 x 937 (the VP8X header), so the booth is 0.682 wide to high.
  // The data URI is split over several quoted lines, so the quoted pieces are joined first.
  const payload = [...picture.matchAll(/"([^"]*)"/g)].map(m => m[1]).join('').replace('data:image/webp;base64,', '');
  const bytes = Buffer.from(payload, 'base64');
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
  assert.equal(bytes.toString('ascii', 12, 16), 'VP8X');
  assert.equal(1 + bytes.readUIntLE(24, 3), 639, 'width');
  assert.equal(1 + bytes.readUIntLE(27, 3), 937, 'height');
  assert.match(html, /<img id="boothArt" class="booth-art" alt="" aria-hidden="true" draggable="false" \/>/);
  assert.match(js, /el\.boothArt\.src = window\.PHOTORIA_BOOTH;/);
  assert.match(js, /setProperty\("--booth-art"/, 'the curtains reuse the painting');
  assert.equal(booth().el.boothArt.src, 'data:image/webp;base64,TEST', 'the script sets the picture');
  assert.match(css, /\.booth \{[^}]*aspect-ratio: 639 \/ 937;/);
  assert.match(css, /\.booth-art \{[^}]*filter: drop-shadow\(0 22px 26px rgba\(0, 0, 0, 0\.55\)\)/);
  // Progress diamonds: centres at 31.3%, 44%, 56.5% and 70% across, 82.2% down
  assert.match(css, /\.dot \{[^}]*top: 82\.2%;/);
  for (const [n, x] of [[1, '31.3'], [2, '44'], [3, '56.5'], [4, '70']])
    assert.match(css, new RegExp(`\\.dot:nth-child\\(${n}\\) \\{ left: ${x.replace('.', '\\.')}%; \\}`));
  assert.match(css, /\.hero:has\(\.is-cancel:not\(\[hidden\]\)\) \.instagram \{ visibility: hidden; \}/, 'Instagram steps aside while shooting');
  // The closed curtains are the painting itself, offset to line up with the booth
  assert.match(css, /\.curtain \{[^}]*var\(--booth-art/);
  assert.match(css, /\.curtain-left \{ background-position: 0 0, -13\.8cqw -29\.5cqw/);
  assert.match(css, /\.curtain-right \{[^}]*background-position: 0 0, -49\.95cqw -29\.5cqw/);
  assert.match(html, /<div id="progressDots" class="progress-dots"><\/div>/);
  // The old walnut booth, its awning, lights and banner are gone from the page and the code
  assert.doesNotMatch(html, /walnut|awning|class="lights"|brass|class="banner"/);
  assert.doesNotMatch(css, /walnut|awning|\.lights|\.brass|\.banner|--fold:|cranberry|--action-a: #8e2236/);
  assert.doesNotMatch(js, /walnut|awning|\.banner\b/);
  assert.doesNotMatch(css + html, /gilt|champagne-gilt|cream mat|\.mat\b/i);
  // Placeholder backing is dark burgundy and black, not the old flat blue
  assert.match(css, /\.stage \{[^}]*#3a0812[^}]*#0a0205/);
  assert.doesNotMatch(css, /#223252|#17223a/);
});

test('the booth sizes from the height left under it, so the page fits with no scroll', () => {
  // The stylesheet's formulas, checked at the three sizes named in the design
  assert.match(css, /--booth-w: min\(100vw - 44px, 440px, calc\(\(100dvh - max\(calc\(var\(--header\) \+ 12px\), 14dvh\) - 180px - env\(safe-area-inset-bottom\)\) \* 0\.682\)\);/);
  assert.match(css, /@media \(max-height: 650px\) \{\s*\.hero \{\s*--booth-w: min\(100vw - 44px, 440px, calc\(\(100dvh - max\(calc\(var\(--header\) \+ 8px\), 12dvh\) - 136px/);
  const header = 60;
  const sizes = [
    { vw: 320, vh: 568, reserve: 136, top: 8 }, // short: the rule for screens 650px tall or less
    { vw: 390, vh: 844, reserve: 180, top: 12 },
    { vw: 1440, vh: 900, reserve: 180, top: 12 },
  ];
  const expected = { 320: 248, 390: 346, 1440: 404 };
  for (const { vw, vh, reserve, top } of sizes) {
    const booth = Math.min(vw - 44, 440, (vh - Math.max(header + top, vh * (reserve === 136 ? 0.12 : 0.14)) - reserve) * 0.682);
    assert.ok(Math.abs(booth - expected[vw]) < 3, `${vw}x${vh}: booth ${booth.toFixed(1)}`);
    // Booth top, then the booth at 1.466 times its width, then the reserve: all within the screen
    const top0 = Math.max(header + top, vh * (reserve === 136 ? 0.12 : 0.14));
    assert.ok(top0 + booth / 0.682 + reserve <= vh + 1e-6, `${vw}x${vh}: the booth and its reserve fit`);
  }
  // Landscape phones: the booth takes the height left, with the reserve for the phrase
  assert.match(css, /@media \(max-height: 500px\) \{[\s\S]*--booth-w: min\(51vw, calc\(\(100dvh - var\(--header\) - 96px - env\(safe-area-inset-bottom\)\) \* 0\.682\)\);/);
  // The under-booth stack on short screens: phrase 46px, status 34px, Instagram 44px, in 136px
  assert.match(css, /\.instagram \{ min-height: 34px; margin-top: 10px; padding: 4px 14px; \}/);
});

test('Instagram sits under the phrase: a text link with a gold glyph, no handle in the visible text', () => {
  const link = html.match(/<a class="instagram" href="([^"]+)" target="_blank" rel="noopener">([\s\S]*?)<\/a>/);
  assert.ok(link, 'the link is in the page');
  assert.equal(link[1], 'https://www.instagram.com/minoooo_log/');
  assert.match(link[2], /<svg class="instagram-glyph"[^>]*aria-hidden="true"/);
  const visible = link[2].replace(/<svg[\s\S]*?<\/svg>/, '').replace(/<[^>]+>/g, '').trim();
  assert.equal(visible, 'Follow for More');
  assert.doesNotMatch(visible, /minoooo|_log|@/);
  assert.deepEqual([...booth().STRINGS.instagram], ['Follow for More', '팔로우하고 더 보기']);
  // Below the phrase and the status, above Cancel (which is pinned while shooting)
  assert.ok(html.indexOf('id="poseGuide"') < html.indexOf('id="statusMessage"'));
  assert.ok(html.indexOf('id="statusMessage"') < html.indexOf('class="instagram"'));
  assert.ok(html.indexOf('class="instagram"') < html.indexOf('id="cancelButton"'));
  assert.match(css, /\.instagram \{[^}]*border-radius: 999px;[^}]*background: var\(--sign\);/);
  // The text follows the language, and the link keeps its target
  const en = booth();
  const node = app => app.document.querySelectorAll('[data-i18n]').find(n => n.dataset.i18n === 'instagram');
  assert.equal(node(en).textContent, 'Follow for More');
  const ko = booth('', console, { language: 'ko-KR', storage: new Map(), english: false });
  assert.equal(node(ko).textContent, '팔로우하고 더 보기');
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

test('the language follows the browser: Korean only when its first language is Korean, English otherwise', () => {
  const cases = [
    { language: 'ko-KR', languages: undefined, want: 'ko' },
    { language: 'ko', languages: undefined, want: 'ko' },
    { language: 'ko_KR', languages: undefined, want: 'ko' },
    { language: 'en-US', languages: undefined, want: 'en' },
    { language: 'ja-JP', languages: undefined, want: 'en' },
    { language: 'kok', languages: undefined, want: 'en', note: 'not Korean: no separator after ko' },
    { language: '', languages: undefined, want: 'en', note: 'no language information' },
    { language: 'en-US', languages: ['ko-KR', 'en-US'], want: 'ko', note: 'the first entry decides' },
    { language: 'ko-KR', languages: ['en-US', 'ko-KR'], want: 'en', note: 'a Korean second choice does not count' },
    { language: 'en-US', languages: [], want: 'en', note: 'an empty list falls back to language' },
  ];
  for (const { language, languages, want, note } of cases) {
    const app = booth('', console, { language, languages, storage: new Map(), english: false });
    const label = `${JSON.stringify(languages ?? language)}${note ? ` (${note})` : ''}`;
    assert.equal(app.state.language, want, label);
    assert.equal(app.document.documentElement.lang, want, label);
    assert.equal(app.el.langKo['aria-pressed'], String(want === 'ko'), label);
    assert.equal(app.el.langEn['aria-pressed'], String(want === 'en'), label);
    assert.equal(app.el.shareButton.textContent, want === 'ko' ? '공유' : 'Share', label);
  }
  assert.match(html, /<html lang="en">/, 'the page starts in English until the script decides');
  assert.match(html, /<button id="langEn" type="button" lang="en" aria-pressed="true">EN<\/button>\s*<span aria-hidden="true">\|<\/span>\s*<button id="langKo" type="button" lang="ko" aria-pressed="false">한국어<\/button>/);
  for (const [key, pair] of Object.entries(booth().STRINGS)) {
    assert.equal(pair.length, 2, key);
    assert.match(pair[1], key === 'filter.mono' ? /^B\/W$/ : /[가-힣]/, key);
    const params = s => (s.match(/\{\w+\}/g) || []).sort();
    assert.deepEqual(params(pair[0]), params(pair[1]), key);
  }
  assert.doesNotMatch(js, /DEFAULT_LANGUAGE|Every fresh load starts in Korean/);
});

test('a saved language wins over the browser; an unknown saved value is ignored', () => {
  assert.equal(booth('', console, { language: 'ko-KR', storage: new Map([[LANGUAGE_KEY, 'en']]), english: false }).state.language, 'en');
  assert.equal(booth('', console, { language: 'en-US', storage: new Map([[LANGUAGE_KEY, 'ko']]), english: false }).state.language, 'ko');
  assert.equal(booth('', console, { language: 'ko-KR', storage: new Map([[LANGUAGE_KEY, 'fr']]), english: false }).state.language, 'ko');
});

test('the toggle remembers the choice, and the next visit starts with it', () => {
  const storage = new Map();
  const app = booth('', console, { language: 'en-US', storage, english: false });
  assert.equal(app.state.language, 'en');
  app.el.langKo.click();
  assert.equal(app.document.documentElement.lang, 'ko');
  assert.equal(app.el.downloadStripButton.textContent, '사진 저장');
  assert.equal(storage.get(LANGUAGE_KEY), 'ko', 'the choice is saved');
  // A new visit, in the same browser, with English as the browser language: Korean again
  const next = booth('', console, { language: 'en-US', storage, english: false });
  assert.equal(next.state.language, 'ko');
  next.el.langEn.click();
  assert.equal(storage.get(LANGUAGE_KEY), 'en');
  assert.equal(next.el.downloadStripButton.textContent, 'Download strip');
});

test('blocked storage does not break the page: the language still follows the browser, and the toggle still works', () => {
  const app = booth('', console, { language: 'ko-KR', blocked: true, english: false });
  assert.equal(app.state.language, 'ko');
  assert.equal(app.el.shareButton.textContent, '공유');
  assert.doesNotThrow(() => app.el.langEn.click());
  assert.equal(app.state.language, 'en');
  assert.equal(app.el.downloadStripButton.textContent, 'Download strip');
  assert.doesNotThrow(() => booth('', console, { blocked: true, english: false }));
});

test('Korean labels for filters, papers and poses', () => {
  const { el, poseName } = booth('', console, { language: 'ko-KR', storage: new Map(), english: false });
  const labels = picker => picker.children.map(c => c.textContent);
  assert.deepEqual(labels(el.resultFilterPicker), ['일반', '후지 필름', 'B/W']);
  assert.deepEqual(labels(el.resultBackgroundPicker), ['미드나이트 네이비', '샴페인 골드', '버건디', '에메랄드', '아이보리']);
  assert.equal(poseName(0), '꽃받침');
  assert.equal(poseName(15), '까꿍');
});

test('every English pose phrase is title-cased', () => {
  const { POSES } = booth();
  assert.equal(POSES.length, 16);
  for (const [english] of POSES) {
    const titleCased = english.split(/([\s-])/).map(part =>
      /[\s-]/.test(part) ? part : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()).join('');
    assert.equal(english, titleCased);
  }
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
  assert.deepEqual([state.filter, state.background], ['fuji', 'champagne']);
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
  // Wide screens anchor near the top so the sign and painted fireworks survive the crop
  assert.match(css, /@media \(min-aspect-ratio: 1\/1\) \{\s*\.backdrop-art \{ background-position: center 5%; \}/);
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
  assert.equal(booth('', console, { language: 'ko-KR', english: false }).el.closeResultButton['aria-label'], '닫기');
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
