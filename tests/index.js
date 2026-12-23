const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const read = name => readFileSync(join(__dirname, '..', name), 'utf8');
const js = read('app.js'), html = read('index.html'), css = read('styles.css');
const themes = ['christmas', 'seoul', 'hanok', 'pastel', 'classic'];
const noop = () => {};
const tick = () => new Promise(resolve => setImmediate(resolve));

// Run the unmodified script, including init. Record canvas calls without rasterizing.
function booth(userAgent = '', logger = console) {
  const ids = new Map(), downloads = [], revoked = [], shares = [];
  function element(tag) {
    const calls = [];
    const ctx = {
      measureText: () => ({ width: 100 }),
      createLinearGradient: () => ({ addColorStop: noop }),
      getImageData: () => ({ data: new Uint8ClampedArray([255, 0, 0, 255]) }),
    };
    for (const name of 'translate scale drawImage fillText putImageData'.split(' '))
      ctx[name] = (...args) => calls.push([name, ...args]);
    for (const name of 'save restore beginPath closePath moveTo lineTo arcTo arc stroke fill fillRect rotate clip quadraticCurveTo bezierCurveTo'.split(' '))
      ctx[name] = noop;
    return {
      children: [], events: {}, dataset: {}, style: {}, value: '', calls,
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
      if (!ids.has(id)) ids.set(id, element());
      return ids.get(id);
    },
  };
  const window = { ...element(), isSecureContext: true, matchMedia: () => ({ matches: true }) };
  const navigator = { userAgent, mediaDevices: {}, canShare: () => true,
    share: async ({ files }) => shares.push(files) };
  const api = vm.runInNewContext(js + '\n;({ el, state, CONFIG, THEMES, stripLayout, cropToShot, renderFiltered, shoot, photoSaves })', {
    document, window, navigator, AbortController, Blob, File, console: logger,
    Image: class { naturalWidth = 900; naturalHeight = 1200; async decode() {} },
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

test('Christmas is selected and four cuts with a three-second timer are fixed', () => {
  const { el, state, document, CONFIG } = booth();
  assert.doesNotMatch(html + js, /cutsPicker|timerPicker|cutOptions|timerOptions/);
  assert.ok(!('cuts' in state) && !('timer' in state));
  assert.equal(CONFIG.cuts, 4);
  assert.equal(CONFIG.timerSeconds, 3);
  assert.equal(CONFIG.poses.length, 4);
  assert.match(html, /<body[^>]+data-theme="christmas"/);
  assert.equal(document.body.dataset.theme, 'christmas');
  assert.equal(state.theme, 'christmas');
  const chips = el.themePicker.children;
  assert.equal(chips.length, themes.length);
  const selected = chips.filter(c => c['aria-checked'] === 'true');
  assert.deepEqual(selected.map(c => c.textContent), ['🎄 크리스마스']);
  assert.equal(selected[0].tabIndex, 0);
  assert.equal(el.progressDots.children.length, 4);
});

test('all themes have a JS renderer and CSS palette including Christmas at :root', () => {
  const { THEMES } = booth();
  assert.deepEqual(Object.keys(THEMES).sort(), [...themes].sort());
  for (const theme of themes) {
    assert.equal(typeof THEMES[theme].background, 'function');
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
  for (const pattern of [/4 cuts stacked in a single column/, /3-second countdown per shot, fixed/, /Christmas is the default/,
    /Seoul neon, hanok, pastel, classic/i, /PNG/, /Upload fallback/, /never leave the device/,
    /HTTPS/, /localhost/, /python3 -m http.server 8000/, /No dependencies/])
    assert.match(doc, pattern);
});

test('four 4:3 cuts stack with symmetric margins and equal gaps', () => {
  const { cells, width, height, header, footer, footerY } = booth().stripLayout();
  assert.equal(cells.length, 4);
  assert.deepEqual([width, height], [1080, 3342]);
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
  el.thumbRow.children[1].click();
  assert.equal(el.uploadInput.multiple, false);
  await upload(el, [5]);
  assert.deepEqual(revoked, [1, 2, 3, 4, 5]);
  old.forEach((shot, i) => assert.equal(state.shots[i] === shot, i !== 1));
  el.thumbRow.children[0].click();
  el.uploadInput.events.cancel();
  assert.equal(el.uploadInput.multiple, true);
});

test('every theme draws four stacked images and centered footer rows', async () => {
  const { el, state, THEMES, stripLayout } = booth();
  await upload(el, [1, 2, 3, 4]);
  const { cells, width, height, footerY } = stripLayout();
  const { calls } = el.stripCanvas;
  for (const chip of el.themePicker.children) {
    calls.length = 0;
    chip.click();
    assert.equal(state.stripReady, true);
    assert.deepEqual([el.stripCanvas.width, el.stripCanvas.height], [width, height]);
    const images = calls.filter(([op]) => op === 'drawImage');
    assert.deepEqual(images.map(call => call.slice(2)),
      Array.from(cells, ({ x, y, w, h }) => [x, y, w, h]));
    const rows = calls.filter(([op, , x]) => op === 'fillText' && x === width / 2)
      .sort((a, b) => a[3] - b[3]);
    assert.equal(rows.length, 3);
    assert.equal(rows[0][1], THEMES[state.theme].footerText);
    assert.equal(rows[1][1], '인생네컷');
    assert.match(rows[2][1], /^\d{4}\.\d{2}\.\d{2}$/);
    const [caption, logo, date] = rows.map(row => row[3]);
    assert.ok(footerY < caption && caption < logo && logo < date && date < height);
  }
});

test('theme and filter redraw, immediate caption export, PNG downloads and share', async () => {
  const { el, state, downloads, shares } = booth();
  await upload(el, [1, 2, 3, 4]);
  const raw = state.shots;
  for (const chip of [...el.themePicker.children, ...el.filterPicker.children]) {
    const previous = state.stripBlob;
    chip.click();
    assert.notEqual(state.stripBlob, previous);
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
  for (const name of downloads) assert.match(name, /\.png$/);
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
  assert.deepEqual(poses, [...app.CONFIG.poses]);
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
  const thumb = el.thumbRow.children[3];
  assert.equal(thumb['aria-label'], '4번째 컷 다시 찍기');
  thumb.click();
  for (let i = 0; state.run && i < 100; i++) await tick();
  assert.equal(state.shots.length, 4);
  old.forEach((shot, i) => assert.equal(state.shots[i] === shot, i !== 3));
  assert.equal(el.posePrompt.textContent, app.CONFIG.poses[3]);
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
  assert.match(el.statusMessage.textContent, /카메라 화면/);
});

test('strip context failure restores controls and save retries drawing', async () => {
  const { el, state, downloads } = booth('', { error: noop });
  const getContext = el.stripCanvas.getContext;
  el.stripCanvas.getContext = () => null;
  await upload(el, [1, 2, 3, 4]);
  assert.equal(state.stripReady, false);
  assert.match(el.statusMessage.textContent, /그리지 못했어요/);
  for (const control of [el.uploadInput, el.retakeButton, ...el.thumbRow.children])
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
  const thumb = el.thumbRow.children[2];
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

test('extra uploads stop at four and labels describe the result', async () => {
  const { el, revoked, state } = booth();
  await upload(el, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(revoked, [1, 2, 3, 4]);
  assert.equal(state.shots.length, 4);
  assert.match(html, /id="downloadStripButton"[^>]*>4컷 다운로드/);
  assert.match(html, /id="resultSection"[^>]*aria-label="완성된 4컷 사진"/);
  assert.equal(el.stripCanvas['aria-label'], '크리스마스 테마 인생네컷, 4컷');
  assert.match(el.progressDots['aria-label'], /4컷 중 4컷 완료/);
  assert.equal(el.thumbRow.children.length, 4);
  el.thumbRow.children.forEach((thumb, i) => {
    assert.equal(thumb['aria-label'], (i + 1) + '번째 컷 다른 사진으로 바꾸기');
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
  el.themePicker.children[1].click();
  el.captionInput.value = 'hello';
  el.captionInput.events.input();
  await tick();
  assert.equal(state.photos, first);
  await el.downloadPhotosButton.click();
  assert.equal(shares[0], files);
  el.filterPicker.children.find(chip => chip.textContent === '뽀샤시').click();
  assert.equal(el.softGlow.hidden, false);
  assert.equal(el.softGlow.style.opacity, '0.38');
  const soft = state.photos;
  assert.notEqual(soft, first);
  await soft.files;
  el.thumbRow.children[1].click();
  await upload(el, [5]);
  const replaced = state.photos;
  assert.notEqual(replaced, soft);
  await replaced.files;
  camera(app);
  await app.shoot([1], state.shots);
  assert.notEqual(state.photos, replaced);
  await state.photos.files;
  el.filterPicker.children[0].click();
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
  el.filterPicker.children.find(chip => chip.textContent === '뽀샤시').click();
  const background = state.photos;
  assert.notEqual(background.filter, tapped.filter);
  el.thumbRow.children[3].click();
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
