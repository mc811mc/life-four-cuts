const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const read = name => readFileSync(join(__dirname, '..', name), 'utf8');
const js = read('app.js'), html = read('index.html'), css = read('styles.css');
const poseImages = Array.from({ length: 8 }, (_, i) =>
  'data:image/jpeg;base64,' + Buffer.from('pose-' + i).toString('base64'));
const themes = ['christmas', 'newyear', 'bw', 'fujifilm'];
const noop = () => {};
const tick = () => new Promise(resolve => setImmediate(resolve));

// Run the unmodified script, including init. Record canvas calls without rasterizing.
function booth(userAgent = '', logger = console, { random = Math.random, failed = new Set(), language = "en", storage = new Map(), canShare = true } = {}) {
  const ids = new Map(), downloads = [], revoked = [], shares = [], links = [];
  function element(tag) {
    const calls = [];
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
    for (const name of 'save restore beginPath closePath moveTo lineTo arcTo arc stroke fill rotate clip quadraticCurveTo bezierCurveTo'.split(' '))
      ctx[name] = noop;
    return {
      disabled: false, children: [], events: {}, dataset: {}, style: {}, value: '', calls,
      classList: { add: noop, toggle: noop, remove: noop },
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
  const window = { ...element(), POSE_IMAGES: [...poseImages], location: { href: 'https://example.test/booth#result' }, isSecureContext: true, matchMedia: () => ({ matches: true }) };
  const navigator = { userAgent, language, mediaDevices: {}, canShare: () => canShare,
    share: async ({ files }) => shares.push(files) };
  const api = vm.runInNewContext(js + '\n;({ el, state, CONFIG, THEMES, POSES, poseName, STRINGS, newYearFor, stripLayout, cropToShot, renderFiltered, shoot, photoSaves })', {
    localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) },
    document, window, navigator, AbortController, Blob, File, console: logger,
    Math: Object.assign(Object.create(Math), { random }),
    Image: class {
      naturalWidth = 900;
      naturalHeight = 1200;
      async decode() { if (failed.has(this.src)) throw new Error('decode failed'); }
    },
    URL: { createObjectURL: file => file, revokeObjectURL: url => revoked.push(url) },
    setTimeout: setImmediate, clearTimeout: clearImmediate,
  });
  return { ...api, window, links, document, navigator, downloads, revoked, shares };
}

test('every referenced ID exists exactly once', () => {
  const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(m => m[1]);
  const refs = [...js.matchAll(/(?:\$|getElementById)\(\s*["']([^"']+)["']/g)];
  assert.ok(refs.length);
  for (const [, id] of refs) assert.equal(ids.filter(x => x === id).length, 1, id);
});

function selectTheme(el, theme) {
  el.themeSelect.value = theme;
  el.themeSelect.events.change();
}

test('booth comes first, with a labeled header dropdown and result-only editing', () => {
  assert.match(html, /<header[^>]*>[\s\S]*<label for="themeSelect"[^>]*>Theme<\/label>\s*<select id="themeSelect"[^>]*><\/select>\s*<\/div>\s*<\/div>\s*<\/header>/);
  const sections = html.split('<section');
  assert.match(sections[1], /class="hero"[\s\S]*id="poseGuide"[\s\S]*id="camera"[\s\S]*id="startButton"/);
  assert.doesNotMatch(html, /id="(?:themePicker|resultThemePicker|filterPicker|backgroundPicker)"/);
  const result = sections.find(section => section.includes('id="resultSection"'));
  assert.match(result, /id="resultSection"[^>]* hidden>/);
  for (const id of ['framePicker', 'resultFilterPicker', 'resultBackgroundPicker'])
    assert.match(result, new RegExp(`id="${id}"[^>]*role="radiogroup"[^>]*aria-label="[^"]+"`));
});

test('Photoria branding across the booth and documentation', () => {
  assert.match(html, /<title>Photoria \(포토리아\)<\/title>/);
  assert.match(html, /<h1>Photoria \(포토리아\)<\/h1>/);
  assert.doesNotMatch(html + js, /upload|type="file"|Your photos never leave this device unless you share them\./i);
  const readme = read('README.md');
  assert.match(readme, /Photoria/);
  for (const source of [html, js, css, readme]) assert.doesNotMatch(source, /life four cuts/i);
});

test('dropdown repaints results and remembers each theme’s frame', async () => {
  const app = booth();
  const { el, state, THEMES } = app;
  await capture(app);
  const chips = el.framePicker.children;
  assert.equal(chips.length, 3);
  const selected = () => chips.map(chip => chip['aria-checked']);
  const labels = {
    christmas: ['Cream Card', 'Pinstripe', 'Evergreen'],
    newyear: ['Gold Rule', 'Midnight', 'Champagne'],
    bw: ['Contact Sheet', 'Noir', 'Newsprint'],
    fujifilm: ['Film Edge', 'Deep Green', 'Date Stamp'],
  };
  for (const theme of themes) {
    const previous = state.stripBlob;
    selectTheme(el, theme);
    assert.equal(state.theme, theme);
    assert.notEqual(state.stripBlob, previous);
    assert.deepEqual(selected(), ['true', 'false', 'false']);
    for (const [i, chip] of chips.entries()) {
      const [preview, label] = chip.children;
      assert.equal(preview['aria-hidden'], 'true');
      assert.ok(preview.calls.some(([op]) => op === 'fillText'));
      assert.equal(label.textContent, labels[theme][i]);
      const before = state.stripBlob;
      chip.click();
      assert.notEqual(state.stripBlob, before);
      assert.equal(chip.tabIndex, 0);
      assert.equal(el.stripCanvas.calls.findLast(([op]) => op === 'frame')[1],
        THEMES[theme].frames[i].frame || THEMES[theme].frame);
    }
    chips[theme === 'bw' ? 1 : 2].click();
  }
  for (const theme of themes) {
    selectTheme(el, theme);
    assert.deepEqual(selected(), theme === 'bw' ? ['false', 'true', 'false'] : ['false', 'false', 'true']);
  }
});

test('Christmas is selected and four cuts default with a fixed three-second timer', () => {
  const { el, state, document, CONFIG } = booth();
  assert.doesNotMatch(html + js, /timerPicker|timerOptions/);
  assert.equal(state.cuts, 4);
  assert.deepEqual(el.cutsPicker.children.map(c => c.textContent), ['4', '6', '8']);
  assert.equal(CONFIG.defaultCuts, 4);
  assert.equal(CONFIG.timerSeconds, 3);
  assert.equal(state.poses.length, 4);
  assert.match(html, /<body[^>]+data-theme="christmas"/);
  assert.equal(document.body.dataset.theme, 'christmas');
  assert.equal(state.theme, 'christmas');
  assert.equal(el.themeSelect.value, 'christmas');
  assert.deepEqual(el.themeSelect.children.map(option => option.value), themes);
  assert.equal(el.progressDots.children.length, 4);
});

test('all themes have a JS renderer and CSS palette including Christmas at :root', () => {
  const { THEMES } = booth();
  assert.deepEqual(Object.keys(THEMES).sort(), [...themes].sort());
  for (const theme of themes) {
    assert.match(THEMES[theme].frame, /^#[0-9a-f]{6}$/);
    const selector = theme === 'christmas' ? ':root' : 'body[data-theme="' + theme + '"]';
    assert.match(css.split(selector)[1]?.split('}')[0] || '', /--bg:/);
  }
});

test('no network APIs or remote assets', () => {
  assert.doesNotMatch(js, /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource)\b/);
  assert.doesNotMatch(html + css, /(?:src=|href=|url\()\s*["']?(?:https?:)?\/\/|@import/i);
});

test('README covers defaults, options, local processing and static serving', () => {
  const doc = read('README.md').replaceAll('*', '');
  for (const pattern of [/4, 6 or 8 cuts/, /3-second countdown per shot, fixed/, /Christmas \(default\)/,
    /New Year's, B\/W, and Fujifilm Camera\s+Aesthetic/, /PNG/, /camera is the only way/, /runs locally/,
    /HTTPS/, /localhost/, /python3 -m http.server 8000/, /No\s+dependencies/])
    assert.match(doc, pattern);
});

test('four 4:3 cuts stack with symmetric margins and equal gaps', () => {
  const { cells, width, height, margin: header, footerY } = booth().stripLayout(4);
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

async function capture(app) {
  camera(app);
  await app.shoot(Array.from({ length: app.state.cuts }, (_, i) => i), []);
  assert.equal(app.state.shots.length, app.state.cuts);
}

test('every theme draws four stacked images and centered footer rows', async () => {
  const app = booth();
  const { el, state, stripLayout } = app;
  await capture(app);
  const { cells, width, height, footerY } = stripLayout(4);
  el.captionInput.value = 'Winter';
  const { calls } = el.stripCanvas;
  for (const theme of themes) {
    calls.length = 0;
    selectTheme(el, theme);
    assert.equal(state.stripReady, true);
    assert.deepEqual([el.stripCanvas.width, el.stripCanvas.height], [width, height]);
    const images = calls.filter(([op]) => op === 'drawImage');
    assert.deepEqual(images.map(call => call.slice(2)),
      Array.from(cells, ({ x, y, w, h }) => [x, y, w, h]));
    const rows = calls.filter(([op, , x]) => op === 'fillText' && x === width / 2)
      .sort((a, b) => a[3] - b[3]);
    if (state.theme === 'newyear') assert.match(rows.shift()[1], /^\d{4}$/);
    assert.equal(rows.length, 3);
    assert.equal(rows[0][1], 'Winter');
    assert.match(rows[1][1], /^\d{4}\.\d{2}\.\d{2}$/);
    assert.equal(rows[2][1], 'PHOTORIA (포토리아)');
    assert.ok(rows[2][3] > rows[1][3] && rows[2][3] < height);
    const [caption, date] = rows.map(row => row[3]);
    assert.ok(footerY < caption && caption < date && date < height);
  }
});

test('live result edits repaint the frame, filtered photos and caption', async () => {
  const app = booth();
  const { el, state } = app;
  await capture(app);
  const { calls } = el.stripCanvas;
  const frame = () => calls.findLast(([op]) => op === 'frame')[1];
  const photo = () => calls.findLast(([op]) => op === 'drawImage')[1];
  const original = photo();
  selectTheme(el, 'bw');
  assert.equal(frame(), '#ffffff');
  assert.equal(state.filter, 'mono');
  assert.notEqual(photo(), original);
  el.resultBackgroundPicker.children[4].click();
  assert.equal(frame(), '#dcc9aa');
  el.resultFilterPicker.children[2].click();
  const vivid = photo();
  selectTheme(el, 'fujifilm');
  assert.equal(photo(), vivid);
  assert.equal(state.filter, 'vivid');
  assert.equal(frame(), '#dcc9aa');
  el.captionInput.value = 'Snow day';
  el.captionInput.events.input();
  await tick();
  assert.ok(calls.some(([op, text]) => op === 'fillText' && text === 'Snow day'));
});

test('filter and background redraw, immediate caption export, PNG downloads and share', async () => {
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
  const caption = '<img src=x onerror=x()>';
  el.captionInput.value = caption;
  el.captionInput.events.input();
  await el.downloadStripButton.click();
  assert.ok(el.stripCanvas.calls.some(([op, text]) => op === 'fillText' && text === caption));
  await el.shareButton.click();
  assert.equal(shares[0][0].type, 'image/png');
  assert.equal(shares[0][0].name, downloads[0]);
  await el.downloadPhotosButton.click();
  assert.equal(new Set(downloads).size, 5);
  assert.match(downloads[0], /^photoria-strip-\d{8}\.png$/);
  const date = downloads[0].slice(-12, -4);
  assert.deepEqual(downloads.slice(1), [1, 2, 3, 4].map(i => `photoria-photo-${date}-${i}.png`));
});

function camera(app) {
  const track = { stopped: false, stop() { this.stopped = true; } };
  track.addEventListener = noop;
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  app.navigator.mediaDevices.getUserMedia = async constraints => { app.constraints = constraints; return stream; };
  return { track, stream };
}

test('retake all captures four timed poses and releases camera', async () => {
  const app = booth();
  const { el, state } = app;
  await capture(app);
  const { track } = camera(app);
  const old = state.shots;
  const countdown = [], poses = [];
  Object.defineProperty(el.countdown, 'textContent', { set: value => countdown.push(value) });
  Object.defineProperty(el.posePrompt, 'textContent', { set: value => poses.push(value) });
  el.retakeButton.click();
  for (let i = 0; state.run && i < 100; i++) await tick();
  assert.equal(app.constraints.video.width.ideal, 1920);
  assert.equal(app.constraints.video.height.ideal, 1440);
  assert.deepEqual(countdown, Array(4).fill(['3', '2', '1']).flat());
  assert.deepEqual(poses, Array.from(state.shotPoses, i => app.poseName(i)));
  assert.equal(state.shots.length, 4);
  assert.ok(state.shots.every(s => !old.includes(s) && s.width === 1200 && s.height === 900));
  assert.equal(track.stopped, true);
  assert.equal(el.camera.srcObject, null);
});

test('camera thumbnail retakes only the fourth cut', async () => {
  const app = booth();
  const { el, state } = app;
  camera(app);
  await app.shoot([0, 1, 2, 3], []);
  const old = state.shots;
  const thumb = el.thumbRow.children[3].children[0];
  assert.equal(thumb['aria-label'], 'Retake cut 4');
  thumb.click();
  for (let i = 0; state.run && i < 100; i++) await tick();
  assert.equal(state.shots.length, 4);
  old.forEach((shot, i) => assert.equal(state.shots[i] === shot, i !== 3));
  assert.equal(el.posePrompt.textContent, app.poseName(state.shotPoses[3]));
});

test('backgrounding during countdown preserves old strip and releases camera', async () => {
  const app = booth();
  await capture(app);
  const { track } = camera(app);
  const old = app.state.shots;
  const result = app.shoot([1], old);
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
  const result = app.shoot([0, 1, 2, 3], []);
  if (action === 'cancel') app.el.startButton.click();
  else {
    app.document.hidden = true;
    app.document.events.visibilitychange();
  }
  await tick();
  assert.equal(app.state.run, null);
  assert.equal(app.el.startButton.disabled, false);
  app.document.hidden = false;
  grant(stream);
  await tick();
  const stopped = track.stopped;
  await result;
  assert.equal(stopped, true, 'late stream should be stopped immediately');
  assert.equal(app.state.shots.length, 0);
});

test('muting during the second pose aborts before capture and clears live prompts', async () => {
  const app = booth();
  const { el, state } = app;
  await capture(app);
  const old = state.shots;
  const { track } = camera(app);
  const done = app.shoot([0, 1, 2, 3], []);
  for (let i = 0; i < 20 && el.flash.hidden !== false; i++) await tick();
  assert.equal(el.flash.hidden, false);
  await tick();
  assert.match(html, /id="poseLive"[^>]*aria-live="assertive"/);
  assert.ok(el.poseLive.textContent);
  assert.equal(el.poseLive.textContent, el.posePrompt.textContent);
  track.muted = true;
  await done;
  assert.equal(state.shots, old);
  assert.equal(track.stopped, true);
  assert.equal(el.camera.srcObject, null);
  assert.equal(el.poseLive.textContent, '');
  assert.equal(el.retakeButton.disabled, false);
  assert.match(el.statusMessage.textContent, /camera picture froze/);
});

test('strip context failure restores controls and save retries drawing', async () => {
  const app = booth('', { error: noop });
  const { el, state, downloads } = app;
  const getContext = el.stripCanvas.getContext;
  el.stripCanvas.getContext = () => null;
  await capture(app);
  assert.equal(state.stripReady, false);
  assert.match(el.statusMessage.textContent, /couldn’t be drawn/);
  for (const control of [el.retakeButton, ...el.thumbRow.children.flatMap(cut => cut.children)])
    assert.equal(control.disabled, false);
  await el.downloadStripButton.click();
  assert.equal(downloads.length, 0);
  assert.equal(el.downloadStripButton.disabled, false);
  el.stripCanvas.getContext = getContext;
  await el.downloadStripButton.click();
  assert.equal(state.stripReady, true);
  assert.equal(downloads.length, 1);
});

test('iOS pre-encodes and reuses photos across decoration changes, refreshing for filter and shot edits', async () => {
  const app = booth('iPhone');
  const { el, state, shares } = app;
  await capture(app);
  const first = state.photos;
  const files = await first.files;
  assert.equal(first.ready, true);
  assert.equal(files.length, 4);
  selectTheme(el, 'newyear');
  el.captionInput.value = 'hello';
  el.captionInput.events.input();
  await tick();
  assert.equal(state.photos, first);
  await el.downloadPhotosButton.click();
  assert.equal(shares[0], files);
  el.resultFilterPicker.children.find(chip => chip.textContent === 'Soft').click();
  assert.equal(el.softGlow.hidden, false);
  assert.equal(el.softGlow.style.opacity, '0.38');
  const soft = state.photos;
  assert.notEqual(soft, first);
  await soft.files;
  await app.shoot([1], state.shots);
  const replaced = state.photos;
  assert.notEqual(replaced, soft);
  await replaced.files;
  camera(app);
  await app.shoot([1], state.shots);
  assert.notEqual(state.photos, replaced);
  await state.photos.files;
  el.resultFilterPicker.children[0].click();
  assert.equal(el.softGlow.hidden, true);
  await state.photos.files;
});

test('iOS save keeps the tapped cuts through a filter change and replacement mid-encode', async () => {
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
  el.resultFilterPicker.children.find(chip => chip.textContent === 'Soft').click();
  const background = state.photos;
  assert.notEqual(background.filter, tapped.filter);
  await app.shoot([3], state.shots);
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

test('English defaults, exact picker options, no ribbon or retired themes', () => {
  assert.match(html, /<html lang="en"/);
  assert.doesNotMatch(html + css + js, /ribbon|seoul|hanok|pastel/i);
  const { el } = booth();
  const labels = picker => picker.children.map(c => c.textContent);
  assert.deepEqual(labels(el.themeSelect), ['Christmas', "New Year's", 'B/W', 'Fujifilm Camera Aesthetic']);
  assert.deepEqual(labels(el.resultBackgroundPicker), ['Theme', 'Cream', 'White', 'Stone', 'Sand',
      'Dusty Rose', 'Sage', 'Slate Blue', 'Burgundy', 'Black']);
});

test('embedded JPEG poses load before the app', () => {
  const scripts = Array.from(html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi), match => match[1]);
  const poses = scripts.indexOf('assets/poses.js');
  assert.ok(poses >= 0 && poses < scripts.indexOf('app.js'));

  const window = {};
  vm.runInNewContext(read('assets/poses.js'), { window });
  assert.equal(window.POSE_IMAGES.length, 8);
  for (const src of window.POSE_IMAGES) {
    assert.match(src, /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/);
    assert.equal(Buffer.from(src.split(',')[1], 'base64').readUInt16BE(), 0xffd8);
  }
});

test('random pose selection, expansion without repeats and shuffle', async () => {
  let sample = 0;
  const { el, state, POSES, poseName } = booth('', console, { random: () => sample });
  await tick();
  assert.deepEqual(Array.from(POSES, (_, i) => poseName(i)), [
    'Cup your cheeks', 'Silly faces', 'Kissy face', 'Tongues out',
    'Heart frame', 'Peace and wink', 'Peace over one eye', 'Double thumbs up',
  ]);
  POSES.forEach(({ src, status }, i) => {
    assert.equal(src, poseImages[i]);
    assert.equal(status, 'ready');
  });
  const first = [...state.poses];
  sample = 0.999;
  assert.notDeepEqual([...booth('', console, { random: () => sample }).state.poses], first);
  for (const [i, count] of [4, 6, 8].entries()) {
    el.cutsPicker.children[i].click();
    assert.deepEqual([...state.poses.slice(0, 4)], first);
    assert.equal(new Set(state.poses).size, count);
    assert.deepEqual(el.poseList.children.map(li => li.children[0].src),
      Array.from(state.poses, index => POSES[index].src));
  }
  const before = [...state.poses];
  el.shuffleButton.click();
  assert.notDeepEqual([...state.poses], before);
  assert.equal(new Set(state.poses).size, 8);
});

test('guide precedes camera, follows current pose and can be hidden during capture', async () => {
  assert.match(html, /id="poseGuide"[^]*id="camera"/);
  const app = booth();
  const { el, state, POSES } = app;
  camera(app);
  await tick();
  assert.equal(el.poseGuide.hidden, false);
  assert.equal(el.poseImage.src, POSES[state.poses[0]].src);
  const done = app.shoot([0, 1, 2, 3], []);
  await tick();
  assert.equal(el.poseGuide.hidden, false);
  assert.equal(el.poseImage.src, POSES[state.poses[0]].src);
  assert.ok(el.cutsPicker.children.every(chip => chip.disabled));
  assert.equal(el.shuffleButton.disabled, true);
  el.guideToggle.checked = false;
  el.guideToggle.events.change();
  assert.equal(el.poseGuide.hidden, true);
  assert.match(el.poseLive.textContent, /your own pose/);
  await done;
  assert.equal(state.shots.length, 4);
});

test('failed pose decode leaves text prompts and plain export, shuffle retries', async () => {
  const failed = new Set(poseImages);
  const app = booth('', console, { failed });
  const { el, state } = app;
  camera(app);
  await tick();
  const done = app.shoot([0, 1, 2, 3], []);
  await tick();
  assert.equal(el.poseGuide.hidden, true);
  assert.equal(el.posePrompt.hidden, false);
  assert.equal(el.posePrompt.textContent, app.poseName(state.poses[0]));
  await done;
  assert.equal(el.referenceToggle.disabled, true);
  assert.match(el.referenceHint.textContent, /couldn’t be loaded/);
  await el.downloadStripButton.click();
  assert.equal(app.downloads.length, 1);
  failed.clear();
  el.shuffleButton.click();
  await tick();
  assert.equal(el.referenceToggle.disabled, false);
});

for (const [index, cuts] of [4, 6, 8].entries()) test(cuts + ' cuts preserve finished references on the left', async () => {
  const app = booth();
  const { el, state, POSES, stripLayout } = app;
  el.cutsPicker.children[index].click();
  const loading = capture(app);
  assert.ok(el.cutsPicker.children.every(c => c.disabled));
  await loading;
  const saved = [...state.poses];
  assert.equal(state.shots.length, cuts);
  const canvas = el.stripCanvas;
  assert.deepEqual([canvas.width, canvas.height], [1080, [3222, 4692, 6162][index]]);
  el.shuffleButton.click();
  el.cutsPicker.children[(index + 1) % 3].click();
  await app.shoot([cuts - 1], state.shots);
  assert.deepEqual([...state.shotPoses], saved);
  assert.equal(state.shots.length, cuts);
  canvas.calls.length = 0;
  el.referenceToggle.checked = true;
  el.referenceToggle.events.change();
  assert.deepEqual([canvas.width, canvas.height], [1568, [2514, 3634, 4754][index]]);
  const { cells, referenceCells } = stripLayout(cuts, true);
  const draws = canvas.calls.filter(([op]) => op === 'drawImage');
  assert.equal(draws.length, cuts * 2);
  saved.forEach((pose, i) => {
    const ref = referenceCells[i], photo = cells[i];
    assert.ok(ref.x + ref.w < photo.x);
    assert.equal(photo.y, 54 + i * 560);
    assert.equal(ref.y, photo.y);
    assert.ok(draws.some(([, image, x, y]) => image === POSES[pose].image && x === ref.x && y === ref.y));
    assert.ok(draws.some(([, image, x, y]) => image.calls?.some(c => c[1] === state.shots[i])
      && x === photo.x && y === photo.y));
  });
  el.referenceToggle.checked = false;
  el.referenceToggle.events.change();
  assert.equal(canvas.width, 1080);
});

test('New Year switches in July and Fujifilm dates only the photo column', async () => {
  const app = booth();
  const { el, state, newYearFor } = app;
  for (const month of [0, 5, 6, 11])
    assert.equal(newYearFor(new Date(2026, month, 1)), month < 6 ? 2026 : 2027);
  await capture(app);
  state.shotDate = new Date(2026, 11, 24);
  el.referenceToggle.checked = true;
  el.referenceToggle.events.change();
  el.stripCanvas.calls.length = 0;
  selectTheme(el, 'fujifilm');
  el.framePicker.children[2].click();
  const stamps = el.stripCanvas.calls.filter(([op, text]) => op === 'fillText' && text === "'26 12 24");
  assert.equal(stamps.length, 4);
  assert.ok(stamps.every(([, , x]) => x > 784 && x < 1514));
});

test('unsupported sharing offers strip download, booth link and single photo download', async () => {
  const app = booth('', console, { canShare: false });
  const { el, navigator, downloads } = app;
  await capture(app);
  await el.shareButton.click();
  assert.equal(el.shareFallback.hidden, false);
  await el.fallbackDownloadButton.click();
  await el.thumbRow.children[2].children[1].click();
  assert.equal(downloads.length, 2);
  assert.match(downloads[1], /-3\.png$/);
  await el.copyLinkButton.click();
  assert.equal(el.statusMessage.textContent, 'Copy this link: https://example.test/booth');
  let copied;
  navigator.clipboard = { writeText: async value => { copied = value; } };
  await el.copyLinkButton.click();
  assert.equal(copied, 'https://example.test/booth');
});

test('per-photo share uses cached file, cancellation is quiet and errors fall back', async () => {
  const app = booth('iPhone');
  const { el, state, navigator, shares, downloads } = app;
  await capture(app);
  const files = await state.photos.files;
  const share = el.thumbRow.children[1].children[1];
  await share.click();
  assert.equal(shares[0].length, 1);
  assert.equal(shares[0][0], files[1]);
  assert.match(files[1].name, /^photoria-photo-\d{8}-2\.png$/);
  navigator.share = async () => { throw new DOMException('', 'AbortError'); };
  await share.click();
  await el.shareButton.click();
  assert.equal(downloads.length, 0);
  assert.equal(el.shareFallback.hidden, true);
  navigator.share = async () => { throw new Error('unavailable'); };
  await share.click();
  await el.shareButton.click();
  assert.deepEqual(downloads, [files[1].name]);
  assert.equal(el.shareFallback.hidden, false);
});

test('iOS prompts for a fresh tap when caption encoding outlives activation', async () => {
  const app = booth('iPhone');
  const { el, navigator, shares } = app;
  await capture(app);
  const share = navigator.share;
  navigator.share = async () => { throw new DOMException('', 'NotAllowedError'); };
  el.captionInput.value = 'Latest';
  el.captionInput.events.input();
  await el.shareButton.click();
  assert.match(el.statusMessage.textContent, /Tap the button once more/);
  navigator.share = share;
  await el.shareButton.click();
  assert.equal(shares.length, 1);
});

test('narrow booth keeps the guide in the left column', () => {
  assert.match(html, /id="poseGuide"[^]*id="camera"/);
  assert.match(css, /\.booth\.has-guide\s*\{[^}]*grid-template-columns:\s*30%\s+70%/);
  assert.match(css, /\.is-cancel\s*\{[^}]*position: fixed;[^}]*bottom:/);
});

test('only a failed current strip encoding clears the cached promise', async () => {
  const app = booth();
  const { el, state } = app;
  const pending = [];
  el.stripCanvas.toBlob = callback => pending.push(callback);
  await capture(app);
  const first = state.stripBlob;
  selectTheme(el, 'newyear');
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
  selectTheme(el, 'newyear');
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

test('browser locale, saved preference and translated HTML labels', () => {
  const storage = new Map();
  const app = booth('', console, { language: 'ko-KR', storage });
  const { el, document } = app;
  assert.equal(document.documentElement.lang, 'ko');
  assert.equal(el.langKo['aria-pressed'], 'true');
  assert.equal(el.textButton.textContent, '문자로 보내기');
  assert.match(el.framePicker['aria-label'], /프레임/);
  for (const [key, pair] of Object.entries(app.STRINGS)) {
    assert.equal(pair.length, 2, key);
    assert.match(pair[1], /[가-힣]/, key);
    const params = s => (s.match(/\{\w+\}/g) || []).sort();
    assert.deepEqual(params(pair[0]), params(pair[1]), key);
  }
  el.langEn.click();
  assert.equal(document.documentElement.lang, 'en');
  assert.equal(el.textButton.textContent, 'Text to a phone');
  assert.equal(booth('', console, { language: 'ko', storage }).state.language, 'en');
  el.langKo.click();
  assert.equal(booth('', console, { language: 'en-US', storage }).state.language, 'ko');
});

test('Korean theme and frame labels, filter, paper and poses', () => {
  const { el, poseName } = booth();
  el.langKo.click();
  const labels = picker => picker.children.map(c => c.textContent);
  assert.deepEqual(labels(el.themeSelect), ['크리스마스', '새해', '흑백', '후지필름 감성']);
  const frames = [
    ['크림 카드', '핀스트라이프', '에버그린'],
    ['골드 라인', '미드나이트', '샴페인'],
    ['밀착 인화', '누아르', '신문지'],
    ['필름 테두리', '딥 그린', '날짜 스탬프'],
  ];
  themes.forEach((theme, i) => {
    selectTheme(el, theme);
    assert.deepEqual(el.framePicker.children.map(c => c.children[1].textContent), frames[i]);
  });
  assert.deepEqual(labels(el.resultFilterPicker), ['내추럴', '소프트', '선명하게', '따뜻한 필름', '흑백']);
  assert.equal(labels(el.resultBackgroundPicker)[8], '버건디');
  assert.equal(poseName(0), '꽃받침');
});

test('switching language during countdown and after editing preserves the session', async () => {
  const app = booth();
  const { el, state } = app;
  camera(app);
  const shooting = app.shoot([0, 1, 2, 3], []);
  await tick();
  await tick();
  const run = state.run;
  el.langKo.click();
  assert.equal(state.run, run);
  assert.equal(el.countdown.hidden, false);
  assert.equal(el.startButton.textContent, '취소');
  assert.equal(el.poseLive.textContent, app.poseName(run.pose));
  assert.match(el.statusMessage.textContent, /4컷 중 1/);
  await shooting;
  assert.equal(el.stripCanvas['aria-label'], '크리스마스 테마 4컷 사진');
  assert.equal(el.thumbRow.children[0].children[0]['aria-label'], '1번째 컷 다시 찍기');
  selectTheme(el, 'bw');
  el.framePicker.children[1].click();
  el.resultFilterPicker.children[2].click();
  el.resultBackgroundPicker.children[8].click();
  el.captionInput.value = '서울';
  el.captionInput.events.input();
  el.referenceToggle.checked = true;
  el.referenceToggle.events.change();
  const { shots, stripBlob, shotPoses } = state;
  el.langEn.click();
  assert.equal(state.shots, shots);
  assert.equal(state.shotPoses, shotPoses);
  assert.equal(state.stripBlob, stripBlob);
  assert.equal(el.captionInput.value, '서울');
  assert.equal(el.referenceToggle.checked, true);
  assert.equal(el.framePicker.children[1]['aria-checked'], 'true');
  assert.deepEqual([state.theme, state.filter, state.background], ['bw', 'vivid', 'burgundy']);
  assert.match(el.stripCanvas['aria-label'], /B\/W/);
  assert.match(el.progressDots['aria-label'], /4 of 4 cuts done/);
  assert.equal(el.thumbRow.children[0].children[1]['aria-label'], 'Share photo 1');
});

test('denied camera re-localizes and a failed single retake keeps the strip', async () => {
  const app = booth();
  const { el, state, navigator } = app;
  await capture(app);
  const old = state.shots;
  navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('', 'NotAllowedError'); };
  el.thumbRow.children[1].children[0].click();
  await tick();
  assert.match(el.statusMessage.textContent, /Camera access is off/);
  el.langKo.click();
  assert.match(el.statusMessage.textContent, /카메라 권한/);
  assert.equal(el.resultStatus.textContent, el.statusMessage.textContent);
  assert.equal(state.shots, old);
  assert.equal(state.run, null);
  assert.equal(el.retakeButton.hidden, false);
});

test('text checks the actual strip PNG and treats share cancellation silently', async () => {
  const app = booth('iPhone');
  await capture(app);
  const { el, navigator, shares, links, downloads } = app;
  let checked;
  navigator.canShare = ({ files }) => { checked = files; return true; };
  await el.textButton.click();
  assert.equal(shares[0], checked);
  assert.equal(checked.length, 1);
  assert.equal(checked[0].type, 'image/png');
  assert.match(checked[0].name, /^photoria-strip-\d{8}\.png$/);
  const before = el.statusMessage.textContent;
  navigator.share = async () => { throw new DOMException('', 'AbortError'); };
  await el.textButton.click();
  assert.equal(el.statusMessage.textContent, before);
  assert.equal(links.length + downloads.length, 0);
});

for (const ua of ['', 'Android']) test('text fallback downloads and opens localized SMS on ' + (ua || 'desktop'), async () => {
  const app = booth(ua, console, { canShare: !!ua });
  const { el, navigator, window, links, downloads, shares } = app;
  await capture(app);
  if (ua) {
    el.langKo.click();
    navigator.canShare = () => { throw new Error('unsupported'); };
  } else delete navigator.canShare;
  const url = 'https://example.test/booth?a=1&b=한글';
  window.location.href = url + '#result';
  await el.textButton.click();
  assert.equal(shares.length, 0);
  assert.equal(downloads.length, 1);
  assert.match(downloads[0], /^photoria-strip-\d{8}\.png$/);
  assert.equal(links.length, 1);
  const body = ua ? '포토리아에서 사진 찍었어! 너도 찍어 봐: ' : 'I made a photo strip at Photoria! Try it too: ';
  assert.equal(links[0].href, 'sms:?&body=' + encodeURIComponent(body + url));
  assert.equal(links[0].target, ua ? undefined : '_blank');
  if (!ua) assert.equal(links[0].rel, 'noopener');
  assert.match(el.resultStatus.textContent, ua ? /첨부/ : /Attach/);
});
