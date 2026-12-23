# 인생네컷 · Life Four Cuts

A personal online photo booth, inspired by Korean 인생네컷 (Life4Cuts) booths.
Open the page on your phone, pick a theme, and take a strip of photos with a
countdown timer — then download the finished strip, just like at an offline booth.

## Features

- **Classic vertical strip** — 4 cuts stacked in a single column, just like
  the printed 인생네컷 strip
- **3-second countdown** per shot, fixed like the offline booth
- **Theme trigger** — switch frame themes; **Christmas** is the default
  (warm golden lights and a red ribbon, Shinsegae-style), with
  Korean-flavoured alternatives (Seoul neon, hanok, pastel, classic)
- Korean pose prompts between shots (준비~ 김치! 📸)
- Filters (natural, soft/beauty, vivid, black & white)
- Retake the whole strip or a single cut
- **Download** the finished strip as a high-resolution PNG, download the
  individual photos, or share via the device share sheet
- Upload fallback if camera access is unavailable
- Photos never leave the device — everything runs locally in the browser

## Run it

No build step. Serve the folder over HTTPS (or `localhost`) — browsers only
allow camera access in secure contexts:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

For a shareable URL, enable **GitHub Pages** (Settings → Pages → deploy from
branch) and the booth will be live at
`https://mc811mc.github.io/life-four-cuts/`.

## Tests

Automated tests use only Node's built-in test runner (no dependencies):

```bash
node --check app.js
node --test tests/
```

They simulate the DOM, camera, canvas, uploads, and sharing to cover the
shooting flow, themes, strip geometry, downloads, and camera cleanup.
Real camera/share-sheet behavior still needs a quick check on a phone.

## Tech

Vanilla HTML/CSS/JS. Camera via `getUserMedia`, capture and strip
compositing via `<canvas>`, downloads via Blob URLs. No dependencies.
