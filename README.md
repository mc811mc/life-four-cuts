# Life Four Cuts

A personal online photo booth, inspired by Korean four-cut photo booths. Open
the page on your phone, pick a theme, follow the pose guide, then save or share
the finished strip.

## Features

- **4, 6 or 8 cuts** (4 is the default), stacked in a single column with a thin
  frame, a small date and an optional caption. No logo on the strip.
- **3-second countdown** per shot, fixed like an offline booth
- **Pose references**: one random illustrated pose per cut, without repeats,
  shown to the left of the camera while shooting. Shuffle them, or hide the
  guide.
- **Two-column strip**: turn on "Include pose references" on the result to put
  the reference poses on the left and your photos on the right
- **Themes**: Christmas (default), New Year's, B/W, and Fujifilm Camera
  Aesthetic
- **Backgrounds**: the theme's own frame, or Lavender, Sky Blue, Blush Pink,
  Magenta, Mint, Cream, Gray, Black or White
- **Filters**: Natural, Soft, Vivid, Warm Film and B/W. The B/W and Fujifilm
  themes suggest a matching filter until you pick one yourself.
- **Edit after shooting**: theme, background, filter, caption and pose
  references all update the finished strip live
- **Share** the strip or a single photo through the device share sheet. Where
  that isn't supported, save the strip or copy a link to the booth; single
  photos are downloaded instead.
- **Download** the strip or the individual photos as PNG files
- Retake the whole strip or a single cut
- Upload fallback if camera access is unavailable (choose as many photos as
  there are cuts)
- Photos never leave the device unless you share them. Everything runs locally
  in the browser.

## Run it

No build step. Serve the folder over HTTPS (or `localhost`), because browsers
only allow camera access in secure contexts:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

For a shareable URL, enable **GitHub Pages** (Settings → Pages → deploy from
branch) and the booth will be live at
`https://mc811mc.github.io/life-four-cuts/`.

## Strip sizes

| Cuts | Single column | With pose references |
| ---- | ------------- | -------------------- |
| 4    | 1080 × 3222   | 1568 × 2514          |
| 6    | 1080 × 4692   | 1568 × 3634          |
| 8    | 1080 × 6162   | 1568 × 4754          |

## Tests

Automated tests use only Node's built-in test runner (no dependencies):

```bash
node --check app.js
node --test tests/
```

They simulate the DOM, camera and canvas. Real camera and share-sheet behavior
still needs a quick check on a phone.

## Tech

Vanilla HTML/CSS/JS. Camera via `getUserMedia`, capture and strip compositing
via `<canvas>`, downloads via Blob URLs. The pose illustrations in `assets/`
are the only extra files loaded, from the same origin. No dependencies.
