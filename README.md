# Photoria

A flashy online photo booth, inspired by Korean photo booths. Open the page on
your phone, step into the booth, follow the pose guide, then pick a frame and
save or share the finished strip.

## How the page works

1. **Header**: always on screen, with the theme dropdown at the top right.
   Changing the theme restyles the page and the booth, and redraws a finished
   strip.
2. **Booth**: the camera inside a photo booth with a neon sign, chasing lights
   and curtains, the pose reference on its left, and the Start button
   underneath.
3. **Setup**: number of cuts and poses.
4. **Your strip**: appears after the photos are taken, with the frame, filter,
   background, caption and pose reference options.

## Features

- **4, 6 or 8 cuts** (4 is the default), stacked in a single column with a
  decorated frame, the date, an optional caption and a small Photoria wordmark
  in the footer
- **3-second countdown** per shot, fixed like an offline booth
- **Pose references**: one random pose photo per cut, without repeats, shown to
  the left of the camera while shooting. Shuffle them, or hide the guide. There
  are eight, all real photos (see [Photo credits](#photo-credits)).
- **Two-column strip**: turn on "Include pose references" on the result to put
  the reference poses on the left and your photos on the right
- **Themes**: Christmas (default), New Year's, B/W, and Fujifilm Camera
  Aesthetic. Each one restyles the whole page with patterns, glitter, neon and
  metallic edges. The glitter and shimmer stop when the device asks for reduced
  motion.
- **Frames**: three per theme, listed below. Each theme remembers your choice
  until you reload the page.
- **Backgrounds**, chosen after shooting: the frame's own paper, or Lavender,
  Sky Blue, Blush Pink, Magenta, Mint, Cream, Gray, Black or White. A color
  replaces the frame's gradient; its pattern and decorations stay on top. The
  footer text always sits on a plain plate, so it stays readable.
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

| Theme      | Frame            | Look                                                    |
| ---------- | ---------------- | ------------------------------------------------------- |
| Christmas  | Candy Cane       | Red and white stripes, gold glitter, glass ornaments    |
|            | Neon Noel        | Strings of colored lights and glowing neon trees        |
|            | Glitter Blizzard | Icy blue and violet with giant snowflakes               |
| New Year's | Holo Midnight    | Holographic gradient, sparkles, disco balls, the year   |
|            | Mega Fireworks   | Bursts behind the photos, at every corner and the year  |
|            | Champagne Pop    | Gold and pink with bubbles, confetti and flutes         |
| B/W        | Checkerboard     | Bold checks with star stickers and chrome edges         |
|            | Chrome Noir      | Polished chrome, window blind shadows, bright glints    |
|            | Pop Art          | Swelling halftone dots and comic bursts                 |
| Fujifilm   | Sunset Burn      | Sunset gradient, light leaks, retro suns, date stamps   |
|            | Turbo Sprockets  | Electric green, film edges with sprocket holes          |
|            | Mega Date Stamp  | Seventies stripes and suns with huge orange dates       |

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
via `<canvas>`, downloads via Blob URLs. All decorations are drawn in code. The
pose photos, embedded in `assets/poses.js`, are the only extra file loaded, from
the same origin. No dependencies.

## Photo credits

The pose references are real photos from [Pexels](https://www.pexels.com), free
to use under the [Pexels license](https://www.pexels.com/license/):

| Pose               | Pexels photo                                         |
| ------------------ | ---------------------------------------------------- |
| Cup your cheeks    | [4342428](https://www.pexels.com/photo/4342428/)     |
| Silly faces        | [11422629](https://www.pexels.com/photo/11422629/)   |
| Kissy face         | [3764577](https://www.pexels.com/photo/3764577/)     |
| Tongues out        | [3756624](https://www.pexels.com/photo/3756624/)     |
| Heart frame        | [4186220](https://www.pexels.com/photo/4186220/)     |
| Peace and wink     | [6684834](https://www.pexels.com/photo/6684834/)     |
| Peace over one eye | [7315480](https://www.pexels.com/photo/7315480/)     |
| Double thumbs up   | [3767418](https://www.pexels.com/photo/3767418/)     |
