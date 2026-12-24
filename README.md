# Life Four Cuts

A personal online photo booth, inspired by Korean four-cut photo booths. Open
the page on your phone, step into the booth, follow the pose guide, then pick a
frame and save or share the finished strip.

## How the page works

1. **Header**: always on screen, with the theme dropdown at the top right.
   Changing the theme restyles the page and the booth, and redraws a finished
   strip.
2. **Booth**: the camera inside a photo booth with lights and curtains, the
   pose reference on its left, and the Start button underneath.
3. **Setup**: number of cuts and poses.
4. **Your strip**: appears after the photos are taken, with the frame, filter,
   background, caption and pose reference options.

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
- **Frames**: three per theme, listed below. Each theme remembers your choice
  until you reload the page.
- **Backgrounds**, chosen after shooting: the frame's own paper color, or
  Lavender, Sky Blue, Blush Pink, Magenta, Mint, Cream, Gray, Black or White.
  The frame's pattern stays on top of the color.
- **Filters**, chosen after shooting: Natural, Soft, Vivid, Warm Film and B/W.
  The B/W and Fujifilm themes suggest a matching filter until you pick one
  yourself. The live camera always previews the current filter, so a retake
  looks like the rest of the strip. Photos are stored unfiltered, so you can
  switch at any time.
- **Edit after shooting**: theme, frame, background, filter, caption and pose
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

## Frames

The first frame of each theme is its default.

| Theme      | Frame           | Look                                               |
| ---------- | --------------- | -------------------------------------------------- |
| Christmas  | Classic Pine    | Deep green, thin gold rule, a little snow, a star  |
|            | Knit Sweater    | Berry red knit with stitched trees and snowflakes  |
|            | Snowfall        | Frosty blue-green with snow dots and snowflakes    |
| New Year's | Midnight Gold   | Navy with a double gold rule, stars and the year   |
|            | Fireworks       | Deep violet with bursts behind the photos          |
|            | Confetti        | Champagne paper with scattered confetti            |
| B/W        | Gallery White   | White with a thin black rule                       |
|            | Charcoal        | Grainy dark gray with corner marks                 |
|            | Newsprint       | Halftone paper with newspaper column rules         |
| Fujifilm   | Cream Film      | Cream with grain, frame numbers and date stamps    |
|            | Green Lab       | Lab green with film perforations and date stamps   |
|            | Date Stamp Bold | Off-white with large orange dates                  |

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
