# Photoria

An online photo booth for a Christmas evening in Paris, after a winter painting: a
snowy street at dusk, lit cafés, garland with lights, the Eiffel Tower faint in the
sky and a Christmas tree on the right. Open the page on your phone, follow the pose
phrase under the camera, then pick a filter, a background and a frame, and save or
share the finished strip. In English and Korean.

## How the page works

1. **Header**: the name in gold serif over the top of the painting, with the
   language toggle (EN | 한국어) on a dark-glass pill beside it.
2. **Booth**: the live camera in the calm centre of the painting, inside a
   champagne-gilt frame with a cream mat. The closed stage shows the **Shoot**
   (촬영) button in the middle, between two cranberry velvet curtains. Under the
   camera, the pose phrase sits as plain text on a small glass pill. One light per
   cut lights up on the sill. While shooting, **Cancel** is pinned to the bottom of
   the screen.
3. **Your strip**: appears once the four photos are taken. It replaces the booth,
   so the page cannot scroll back up to it. Below the strip, in order: the filter,
   the background, the frame, **Retake photos**, and the save buttons at the very
   bottom.

## Features

- **4 cuts**, always. They are stacked in a single column with the date, a
  "Merry Christmas" line and a small PHOTORIA wordmark in the footer.
- **3-second countdown** per shot, fixed like an offline booth. Press **Shoot**
  (촬영) to start; Cancel stops a shoot in progress. The progress lights on the
  sill show how far the shoot has got, and no status text is shown while shooting.
- **Pose phrases**: 32 short poses, quoted under the camera only. Every shoot gets
  a new random set of four without repeats.
- **English and Korean**: switch with "EN | 한국어" in the header, at any time and
  without losing your photos. The first visit follows the browser language; after
  that the booth remembers your choice.
- **Christmas only**: one look, the painted Paris street behind the booth.
- **Frames**: three gilt frames: Facade Arch, Garland and Marquee Lights. Each one is
  drawn as ornament on top of the chosen background.
- **Backgrounds**, exactly five: Evergreen (에버그린), Cranberry (크랜베리), Cream
  (크림), Champagne Gold (샴페인 골드) and Midnight Navy (미드나이트 네이비, the
  default). Type, rules and lights adapt to light and dark paper.
- **Filters**, chosen after shooting, exactly four: **Normal** (일반), **Fujifilm**
  (후지 필름), **B/W** and **Painting** (그림 스타일). See the Fujifilm recipe below.
  The strip and the saved photos use the full pixel pass; the live camera preview
  uses CSS filters as an approximation, so it matches the spirit of each look but
  not every pixel. Each filtered cut is computed once and cached.
- **Save**: share the strip through the device share sheet, save the strip as a PNG,
  or save the four cuts as separate PNG files. Where sharing isn't supported, the
  strip is downloaded, or a link to the booth is copied (no photos).
- **Retake photos**: shoots all four cuts again. The current strip stays until the
  new one is finished, and if you cancel, it stays.
- The camera is the only way to make a strip. If it is blocked, missing or busy,
  the booth says what to do about it.
- Everything runs locally in the browser. Photos are not sent anywhere unless you
  share them.
- A few sparkles drift over the snow, and stay still when the device asks for
  reduced motion.

## Fujifilm

The Fujifilm filter follows a recipe, "Ilfordcolor 400 (Red shift)", translated to
pixels and CSS:

| Setting                       | Look on the strip                                              |
| ----------------------------- | -------------------------------------------------------------- |
| Film simulation: Classic Negative | muted film tones, slightly flatter contrast                |
| Dynamic range DR200           | lifted blacks, soft rolled-off highlights                      |
| Color Chrome, strong (blue, too) | deep, saturated colour, strongest in blues and reds         |
| White balance: red +2, blue −4 | a warm red shift, strongest in the shadows                    |
| Clarity −2, sharpness 0       | a slight softness, no added edges                              |
| Grain: weak, small            | fine grain that shows most in the midtones                     |

The live camera preview uses the CSS approximation; the strip and the saved photos
run the full pass, and each filtered cut is cached.

## Design

A painterly Christmas evening in Paris: blue-grey snow and dusk, warm amber light
in the windows and the lamps, cream type and cranberry red.

- **The painting**: one backdrop image (`assets/backdrop.js`) fills the screen,
  fixed behind everything. On phones it covers the screen with the calm centre
  (about 30% to 72% of the height) under the camera; on wide screens the whole
  painting is shown at full height over a blurred copy of itself. The page adds no
  SVG or CSS scenery.
- **The booth**: a champagne-gilt painting frame with a cream mat, around the
  camera. Its sill is cranberry velvet with gilt edges. The closed stage is a painted
  blue-grey night with a lamp glow and cranberry velvet curtains on each side.
- **Layout**: the header is transparent over the top of the painting. The pose
  phrase is plain text on a glass pill beneath the camera. The status line under the
  booth is empty when idle (no "Ready"). The result panel is dark blue-grey glass
  with gold edges.
- **Palette**: deep blue-grey night, champagne gold and warm amber for hairlines and
  type accents, cream text, and a cranberry-red primary button.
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

| Frame          | Ornament                                                    |
| -------------- | ----------------------------------------------------------- |
| Facade Arch    | Pilaster rules, arched photo windows, a row of small windows |
| Garland        | One evergreen swag with warm lights and a star              |
| Marquee Lights | A double hairline with small lights around the edge         |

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

## Strip size

| Four cuts   |
| ----------- |
| 1080 × 3222 |

## Changing texts

Interface texts are in the `STRINGS` table at the top of `app.js`, as
`[English, Korean]` pairs, followed by the pose phrases in `POSES`. `index.html`
refers to the `STRINGS` keys with `data-i18n` (text) and `data-i18n-label`
(`aria-label`). The line under the photos is set in `CONFIG`.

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
via `<canvas>`, downloads via Blob URLs. All decorations are drawn in code, and
all type uses fonts already on the device. No dependencies.
