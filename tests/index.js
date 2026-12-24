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
function booth(userAgent = '', logger = console, { random = Math.random, failed = new Set(), canShare = true } = {}) {
  const ids = new Map(), downloads = [], revoked = [], shares = [];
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
        if (tag === 'a') downloads.push(this.download);
        return this.events.click?.();
      },
      focus: noop, scrollIntoView: noop, remove: noop,
      getContext: () => ctx, toBlob: (cb, type) => cb(new Blob(['png'], { type })),
      videoWidth: 1200, videoHeight: 1600, readyState: 4, play: async () => {},
    };
  }
  const document = {
    ...element(), body: element(), createElement: element, querySelector: () => element(),
    getElementById(id) {
      if (!ids.has(id)) ids.set(id, element(id));
      return ids.get(id);
    },
  };
  const window = { ...element(), POSE_IMAGES: [...poseImages], location: { href: 'https://example.test/booth#result' }, isSecureContext: true, matchMedia: () => ({ matches: true }) };
  const navigator = { userAgent, mediaDevices: {}, canShare: () => canShare,
    share: async ({ files }) => shares.push(files) };
  const api = vm.runInNewContext(js + '\n;({ el, state, CONFIG, THEMES, POSES, newYearFor, stripLayout, cropToShot, renderFiltered, shoot, photoSaves })', {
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
  return { ...api, document, navigator, downloads, revoked, shares };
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
  assert.match(html, /<header[^>]*>[\s\S]*<label for="themeSelect">Theme<\/label>\s*<select id="themeSelect"[^>]*><\/select>\s*<\/div>\s*<\/header>/);
  const sections = html.split('<section');
  assert.match(sections[1], /class="hero"[\s\S]*id="poseGuide"[\s\S]*id="camera"[\s\S]*id="startButton"/);
  assert.doesNotMatch(html, /id="(?:themePicker|resultThemePicker|filterPicker|backgroundPicker)"/);
  const result = sections.find(section => section.includes('id="resultSection"'));
  assert.match(result, /id="resultSection"[^>]* hidden>/);
  for (const id of ['framePicker', 'resultFilterPicker', 'resultBackgroundPicker'])
    assert.match(result, new RegExp(`id="${id}"[^>]*role="radiogroup"[^>]*aria-label="[^"]+"`));
});

test('Photoria branding across the booth and documentation', () => {
  assert.match(html, /<title>Photoria — Online Photo Booth<\/title>/);
  assert.match(html, /<h1>Photoria<\/h1>/);
  assert.match(html, /class="booth-sign">Photoria</);
  const readme = read('README.md');
  assert.match(readme, /Photoria/);
  for (const source of [html, js, css, readme]) assert.doesNotMatch(source, /life four cuts/i);
});

test('dropdown repaints results and remembers each theme’s frame', async () => {
  const { el, state, THEMES } = booth();
  await upload(el, [1, 2, 3, 4]);
  const chips = el.framePicker.children;
  assert.equal(chips.length, 3);
  const selected = () => chips.map(chip => chip['aria-checked']);
  const labels = {
    christmas: ['Candy Cane', 'Neon Noel', 'Glitter Blizzard'],
    newyear: ['Holo Midnight', 'Mega Fireworks', 'Champagne Pop'],
    bw: ['Checkerboard', 'Chrome Noir', 'Pop Art'],
    fujifilm: ['Sunset Burn', 'Turbo Sprockets', 'Mega Date Stamp'],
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
    /New Year's, B\/W, and Fujifilm Camera\s+Aesthetic/, /PNG/, /Upload fallback/, /never leave the device/,
    /HTTPS/, /localhost/, /python3 -m http.server 8000/, /No dependencies/])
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

test('portrait camera and wide upload crop centrally, mirroring camera only', () => {
  const { cropToShot } = booth();
  const shot = cropToShot('video', 1200, 1600, true);
  assert.deepEqual([shot.width, shot.height], [1200, 900]);
  assert.deepEqual(shot.calls, [
    ['translate', 1200, 0], ['scale', -1, 1], ['drawImage', 'video', 0, 350, 1200, 900, 0, 0, 1200, 900],
  ]);
  assert.deepEqual(cropToShot('upload', 1920, 1080, false).calls, [
    ['drawImage', 'upload', 240, 0, 1440, 1080, 0, 0, 1200, 900],
  ]);
});

test('nonfunctional native filter triggers grayscale pixel fallback', () => {
  const { calls } = booth().renderFiltered({}, 'mono', 1, 1);
  const [r, g, b, a] = calls.find(c => c[0] === 'putImageData')[1].data;
  assert.ok(r > 0 && r < 255 && r === g && g === b);
  assert.equal(a, 255);
});

async function upload(el, files) {
  el.uploadInput.files = files;
  await el.uploadInput.events.change();
}

test('upload, single replacement, URL cleanup and picker cancellation', async () => {
  const { el, state, revoked } = booth();
  await upload(el, [1, 2]);
  assert.equal(state.shots.length, 0);
  await upload(el, [1, 2, 3, 4]);
  const old = state.shots;
  state.cameraBlocked = true;
  el.thumbRow.children[1].children[0].click();
  assert.equal(el.uploadInput.multiple, false);
  await upload(el, [5]);
  assert.deepEqual(revoked, [1, 2, 3, 4, 5]);
  old.forEach((shot, i) => assert.equal(state.shots[i] === shot, i !== 1));
  el.thumbRow.children[0].children[0].click();
  el.uploadInput.events.cancel();
  assert.equal(el.uploadInput.multiple, true);
});

test('every theme draws four stacked images and centered footer rows', async () => {
  const { el, state, stripLayout } = booth();
  await upload(el, [1, 2, 3, 4]);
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
    assert.equal(rows.length, 2);
    assert.equal(rows[0][1], 'Winter');
    assert.match(rows[1][1], /^\d{4}\.\d{2}\.\d{2}$/);
    const letters = calls.filter(([op, , , y]) => op === 'fillText' && y > rows[1][3]);
    assert.equal(letters.map(call => call[1]).join(''), 'PHOTORIA');
    assert.equal(letters[0][2] + letters.at(-1)[2], width);
    assert.ok(letters.every(call => call[3] < height));
    const [caption, date] = rows.map(row => row[3]);
    assert.ok(footerY < caption && caption < date && date < height);
  }
});

test('live result edits repaint the frame, filtered photos and caption', async () => {
  const { el, state } = booth();
  await upload(el, [1, 2, 3, 4]);
  const { calls } = el.stripCanvas;
  const frame = () => calls.findLast(([op]) => op === 'frame')[1];
  const photo = () => calls.findLast(([op]) => op === 'drawImage')[1];
  const original = photo();
  selectTheme(el, 'bw');
  assert.equal(frame(), '#ffffff');
  assert.equal(state.filter, 'mono');
  assert.notEqual(photo(), original);
  el.resultBackgroundPicker.children[4].click();
  assert.equal(frame(), '#b0366f');
  el.resultFilterPicker.children[2].click();
  const vivid = photo();
  selectTheme(el, 'fujifilm');
  assert.equal(photo(), vivid);
  assert.equal(state.filter, 'vivid');
  assert.equal(frame(), '#b0366f');
  el.captionInput.value = 'Snow day';
  el.captionInput.events.input();
  await tick();
  assert.ok(calls.some(([op, text]) => op === 'fillText' && text === 'Snow day'));
});

test('filter and background redraw, immediate caption export, PNG downloads and share', async () => {
  const { el, state, downloads, shares } = booth();
  await upload(el, [1, 2, 3, 4]);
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
  await upload(el, [1, 2, 3, 4]);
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
  assert.deepEqual(poses, Array.from(state.shotPoses, i => app.POSES[i].name));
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
  assert.equal(el.posePrompt.textContent, app.POSES[state.shotPoses[3]].name);
});

test('backgrounding during countdown preserves old strip and releases camera', async () => {
  const app = booth();
  const { track } = camera(app);
  await upload(app.el, [1, 2, 3, 4]);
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
  assert.equal(app.el.uploadInput.disabled, false);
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
  await upload(el, [1, 2, 3, 4]);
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
  const { el, state, downloads } = booth('', { error: noop });
  const getContext = el.stripCanvas.getContext;
  el.stripCanvas.getContext = () => null;
  await upload(el, [1, 2, 3, 4]);
  assert.equal(state.stripReady, false);
  assert.match(el.statusMessage.textContent, /couldn’t be drawn/);
  for (const control of [el.uploadInput, el.retakeButton, ...el.thumbRow.children.flatMap(cut => cut.children)])
    assert.equal(control.disabled, false);
  await el.downloadStripButton.click();
  assert.equal(downloads.length, 0);
  assert.equal(el.downloadStripButton.disabled, false);
  el.stripCanvas.getContext = getContext;
  await el.downloadStripButton.click();
  assert.equal(state.stripReady, true);
  assert.equal(downloads.length, 1);
});

test('uploaded thumbnail opens single picker with camera available and explicit cancel restores focus', async () => {
  const app = booth();
  const { el, state } = app;
  camera(app);
  await upload(el, [1, 2, 3, 4]);
  const old = state.shots;
  const thumb = el.thumbRow.children[2].children[0];
  let picks = 0, focused = false;
  thumb.focus = () => { focused = true; };
  el.uploadInput.click = () => { picks++; };
  thumb.click();
  assert.equal(picks, 1);
  assert.equal(state.run, null);
  assert.equal(state.replaceIndex, 2);
  assert.equal(el.uploadInput.multiple, false);
  assert.equal(el.cancelReplaceButton.hidden, false);
  el.cancelReplaceButton.click();
  assert.equal(focused, true);
  assert.equal(el.cancelReplaceButton.hidden, true);
  assert.equal(el.uploadInput.multiple, true);
  assert.equal(state.replaceIndex, null);
  assert.equal(state.shots, old);
});

test('reject excess uploads and label the result after an exact retry', async () => {
  const { el, revoked, state } = booth();
  await upload(el, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(revoked, []);
  assert.equal(state.shots.length, 0);
  assert.equal(el.statusMessage.textContent, 'You chose 6 photos, but 4 are needed. Please select exactly 4 at once.');
  await upload(el, [1, 2, 3, 4]);
  assert.deepEqual(revoked, [1, 2, 3, 4]);
  assert.equal(state.shots.length, 4);
  assert.match(html, /id="downloadStripButton"[^>]*>Download strip/);
  assert.match(html, /id="resultSection"[^>]*aria-label="Your finished strip"/);
  assert.equal(el.stripCanvas['aria-label'], 'Christmas photo strip, 4 cuts');
  assert.match(el.progressDots['aria-label'], /4 of 4 cuts done/);
  assert.equal(el.thumbRow.children.length, 4);
  el.thumbRow.children.forEach((thumb, i) => {
    assert.equal(thumb.children[0]['aria-label'], 'Replace cut ' + (i + 1));
    assert.equal(thumb.children[1]['aria-label'], 'Share photo ' + (i + 1));
  });
});

test('iOS pre-encodes and reuses photos across decoration changes, refreshing for filter and shot edits', async () => {
  const app = booth('iPhone');
  const { el, state, shares } = app;
  await upload(el, [1, 2, 3, 4]);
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
  el.thumbRow.children[1].children[0].click();
  await upload(el, [5]);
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
  const { el, state, document, shares, photoSaves } = booth('iPhone');
  await upload(el, [1, 2, 3, 4]);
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
  el.thumbRow.children[3].children[0].click();
  await upload(el, [5]);
  assert.notEqual(state.shots[3], replaced);
  await assert.rejects(background.files, /photos outdated/);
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

test('English site, exact picker options, no ribbon or retired themes', () => {
  assert.match(html, /<html lang="en"/);
  assert.doesNotMatch(html + css + js + read('README.md'), /\p{Script=Hangul}/u);
  assert.doesNotMatch(html + css + js, /ribbon|seoul|hanok|pastel/i);
  const { el } = booth();
  const labels = picker => picker.children.map(c => c.textContent);
  assert.deepEqual(labels(el.themeSelect), ['Christmas', "New Year's", 'B/W', 'Fujifilm Camera Aesthetic']);
  assert.deepEqual(labels(el.resultBackgroundPicker), ['Theme', 'Lavender', 'Sky Blue', 'Blush Pink', 'Magenta',
      'Mint', 'Cream', 'Gray', 'Black', 'White']);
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
  const { el, state, POSES } = booth('', console, { random: () => sample });
  await tick();
  assert.deepEqual(Array.from(POSES, pose => pose.name), [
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
  assert.equal(el.posePrompt.textContent, app.POSES[state.poses[0]].name);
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

for (const [index, cuts] of [4, 6, 8].entries()) test(cuts + ' cuts enforce exact upload count and preserve finished references on the left', async () => {
  const { el, state, POSES, stripLayout } = booth();
  el.cutsPicker.children[index].click();
  assert.equal(el.uploadLabel.textContent, 'Upload ' + cuts + ' photos');
  const files = Array.from({ length: cuts }, (_, i) => i + 1);
  for (const selection of [files.slice(1), [...files, 99]]) {
    await upload(el, selection);
    assert.equal(state.shots.length, 0);
    assert.equal(el.statusMessage.textContent,
      `You chose ${selection.length} photos, but ${cuts} are needed. Please select exactly ${cuts} at once.`);
  }
  const loading = upload(el, files);
  assert.ok(el.cutsPicker.children.every(c => c.disabled));
  await loading;
  const saved = [...state.poses];
  assert.equal(state.shots.length, cuts);
  const canvas = el.stripCanvas;
  assert.deepEqual([canvas.width, canvas.height], [1080, [3222, 4692, 6162][index]]);
  el.shuffleButton.click();
  el.cutsPicker.children[(index + 1) % 3].click();
  el.thumbRow.children[cuts - 1].children[0].click();
  await upload(el, [99]);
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
  const { el, state, newYearFor } = booth();
  for (const month of [0, 5, 6, 11])
    assert.equal(newYearFor(new Date(2026, month, 1)), month < 6 ? 2026 : 2027);
  await upload(el, [1, 2, 3, 4]);
  state.shotDate = new Date(2026, 11, 24);
  el.referenceToggle.checked = true;
  el.referenceToggle.events.change();
  el.stripCanvas.calls.length = 0;
  selectTheme(el, 'fujifilm');
  const stamps = el.stripCanvas.calls.filter(([op, text]) => op === 'fillText' && text === "'26 12 24");
  assert.equal(stamps.length, 4);
  assert.ok(stamps.every(([, , x]) => x > 784 && x < 1514));
});

test('unsupported sharing offers strip download, booth link and single photo download', async () => {
  const { el, navigator, downloads } = booth('', console, { canShare: false });
  await upload(el, [1, 2, 3, 4]);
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
  const { el, state, navigator, shares, downloads } = booth('iPhone');
  await upload(el, [1, 2, 3, 4]);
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
  const { el, navigator, shares } = booth('iPhone');
  await upload(el, [1, 2, 3, 4]);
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
  assert.match(css, /@media\s*\(max-width:\s*339px\)\s*\{\s*\.booth\.has-guide\s*\{[^}]*grid-template-columns:\s*34%\s+66%/);
});

test('only a failed current strip encoding clears the cached promise', async () => {
  const { el, state } = booth();
  const pending = [];
  el.stripCanvas.toBlob = callback => pending.push(callback);
  await upload(el, [1, 2, 3, 4]);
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
  const { el, state } = booth('', { error: noop });
  let fail;
  const encode = el.stripCanvas.toBlob;
  el.stripCanvas.toBlob = callback => { fail = () => callback(null); };
  await upload(el, [1, 2, 3, 4]);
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
  const { el, downloads } = booth('', { error: noop }, { canShare: false });
  await upload(el, [1, 2, 3, 4]);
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
