# Photoria

An online photo booth for a Christmas evening in Paris, after a winter painting: a
snowy street at dusk, lit cafés, garland with lights, the Eiffel Tower faint in the
sky and a Christmas tree on the right. Open the page on your phone, follow the pose
phrase under the camera, then pick a frame and save, share or text the finished
strip. In English and Korean.

## How the page works

1. **Header**: the name in gold serif over the top of the painting, with the
   language toggle (EN | 한국어) on a dark-glass pill beside it.
2. **Booth**: the live camera in the calm centre of the painting, inside a warm
   gilt frame. Under it, the pose phrase as plain text on a small glass pill:
   the cut number and the phrase. One light per cut lights up on the sill. The
   **Shoot** (촬영) button starts the four cuts; while shooting it becomes Cancel,
   pinned to the bottom of the screen.
3. **Your strip**: develops after the four photos are taken, with the save and send
   buttons and the frame, filter, background, caption and pose phrase options.

## Features

- **4 cuts**, always. They are stacked in a single column with the date, an
  optional caption and a small PHOTORIA wordmark in the footer.
- **3-second countdown** per shot, fixed like an offline booth. Press **Shoot**
  (촬영) to start; Cancel stops a shoot in progress.
- **Pose phrases**: 32 short poses. Every shoot gets a new random set of four
  without repeats. Retaking one cut gives it a new pose that is not on the strip
  yet.
- **Phrases on the strip**: turn on "Pose phrases" on the result to print them in
  a column to the left of your photos, in the current language. Off by default.
- **English and Korean**: switch with "EN | 한국어" in the header, at any time and
  without losing your photos. The first visit follows the browser language; after
  that the booth remembers your choice.
- **Christmas only**: one look, the painted Paris street behind the booth.
- **Frames**: three gilt frames, listed below. Each frame is drawn in its own
  colours on the strip.
- **Backgrounds**, chosen after shooting: the frame's own paper, or Cream, White,
  Stone, Sand, Dusty Rose, Sage, Slate Blue, Burgundy or Black. Type, rules and
  lights adapt to light and dark paper.
- **Filters**, chosen after shooting, exactly four: **Normal** (일반), **Fujifilm**
  (후지 필름: soft contrast, green-teal shadows, warm highlights, fine grain),
  **B/W** (monochrome with strong tonal contrast) and **Painting** (그림 스타일:
  colours reduced to a few steps, softened detail, a warm amber cast and a gentle
  vignette, like the backdrop painting). The strip and the single photos use the
  full pixel pass; the live camera preview uses CSS filters as an approximation,
  so it matches the spirit of each look but not every pixel. Each filtered cut is
  computed once and cached. Photos are stored unfiltered, so you can switch at any
  time.
- **Edit after shooting**: frame, background, filter, caption and pose phrases
  all update the finished strip live
- **Share** the strip or a single photo through the device share sheet. Where
  that isn't supported, save the strip or copy a link to the booth; single
  photos are downloaded instead.
- **Text to a phone**: see [below](#text-to-a-phone)
- **Download** the strip or the individual photos as PNG files
- Retake the whole strip or a single cut
- The camera is the only way to make a strip. If it is blocked, missing or busy,
  the booth says what to do about it.
- Everything runs locally in the browser. Photos are not sent anywhere unless you
  share them.
- A few sparkles drift over the snow, and stay still when the device asks for
  reduced motion.

## Text to a phone

- **Where the browser can share image files** (most phones), the button opens the
  share sheet with the strip attached. Choose Messages and a contact there.
- **Elsewhere** (many desktop browsers), the strip is downloaded and a new text
  message opens with a link to the booth. Attach the downloaded picture yourself:
  web pages cannot attach a picture to an `sms:` link. If the computer has no app
  for text messages, nothing opens, or an empty tab does.

The booth has no server and never asks for a phone number.

## Design

A painterly Christmas evening in Paris: blue-grey snow and dusk, warm amber light
in the windows and the lamps, cream type and cranberry red.

- **The painting**: one backdrop image (`assets/backdrop.js`) fills the screen,
  fixed behind everything. On phones it covers the screen with the calm centre
  (about 30% to 72% of the height) under the camera; on wide screens the whole
  painting is shown at full height over a blurred copy of itself. The page adds no
  SVG or CSS scenery.
- **Layout**: the header is transparent over the top of the painting. The camera
  sits in a warm gilt frame, and the pose phrase is plain text on a glass pill
  beneath it. The status line under the booth is empty when idle (no "Ready"); its
  space is kept so nothing shifts when a shoot starts. There is no setup step: the booth goes straight from the
  camera to Shoot. The result panel is dark blue-grey glass with gold edges.
- **Palette**: deep blue-grey night, warm amber and gold for hairlines and type
  accents, cream text, and a cranberry-red primary button. The frames use the
  painting's evergreen garland, cranberry and blue-grey.
- **Type**: a single serif for the name, the phrases and the titles (Georgia,
  then the Myeongjo faces for Korean). Labels are tiny uppercase system sans.
  Every text over the picture has a shadow or a glass backing.
- **Motion**: sparkles drift on opacity only, the result dims the painting a
  little, and everything stops with `prefers-reduced-motion`.

**Backdrop credit**: the painterly Paris Christmas backdrop is AI-generated for
Photoria, in the nostalgic winter-Paris painting style of Michel Delacroix. It is
embedded as a JPEG data URI in `assets/backdrop.js`, which the page loads before
`app.js`.

## Frames

| Frame          | Look                                                        |
| -------------- | ----------------------------------------------------------- |
| Facade Arch    | Deep blue-grey paper, photos as gilt arched windows, columns |
| Garland        | Cream paper, one evergreen swag with warm lights            |
| Marquee Lights | Cranberry paper, a double hairline with small lights        |

The first frame is the default. The frame picker shows a miniature of each one;
the frames are drawn on `<canvas>` in `app.js`.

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

| Photos only | With pose phrases |
| ----------- | ----------------- |
| 1080 × 3222 | 1228 × 2514       |

## Changing texts

Interface texts are in the `STRINGS` table at the top of `app.js`, as
`[English, Korean]` pairs, followed by the pose phrases in `POSES`. `index.html`
refers to the `STRINGS` keys with `data-i18n` (text) and `data-i18n-label`
(`aria-label`).

## Tests

Automated tests use only Node's built-in test runner (no dependencies):

```bash
node --check app.js
node --test tests/
```

They simulate the DOM, camera and canvas. Real camera, share-sheet and texting
behavior still needs a quick check on a phone.

## Tech

Vanilla HTML/CSS/JS. Camera via `getUserMedia`, capture and strip compositing
via `<canvas>`, downloads via Blob URLs. All decorations are drawn in code, and
all type uses fonts already on the device. `assets/poses.js` is an unused, empty
leftover. No dependencies.
