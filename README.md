# Photoria (포토리아)

An online photo booth staged in an opera house for Christmas: a gilded proscenium,
a crystal chandelier, red velvet and garlands of light, with the camera in the dark
stage. Open the page on your phone, follow the pose phrases, then pick a frame and
save, share or text the finished strip. In English and Korean.

## How the page works

1. **Header**: the name in gold serif over the gilded top of the room, with the
   language toggle and the theme dropdown on dark-glass pills under it (beside it
   on wider screens). Changing the theme restyles the page and redraws a finished
   strip.
2. **Booth**: the live camera in the dark stage opening of the backdrop, inside a
   gold double frame, with a glass plaque on its left showing the pose phrase and
   cut number. One light per cut lights up on the sill. While shooting, Cancel
   stays pinned to the bottom of the screen.
3. **Setup**: number of cuts.
4. **Your strip**: develops after the photos are taken, with the save and send
   buttons and the frame, filter, background, caption and pose phrase options.

## Features

- **4, 6 or 8 cuts** (4 is the default), stacked in a single column with the
  date, an optional caption and a small PHOTORIA (포토리아) wordmark in the footer
- **3-second countdown** per shot, fixed like an offline booth
- **Pose phrases**: 32 short poses. Every shoot gets a new random set without
  repeats, and so does changing the number of cuts. Retaking one cut gives it a
  new pose that is not on the strip yet.
- **Phrases on the strip**: turn on "Pose phrases" on the result to print them in
  a column to the left of your photos, in the current language. Off by default.
- **English and Korean**: switch with "EN | 한국어" in the header, at any time and
  without losing your photos. The first visit follows the browser language; after
  that the booth remembers your choice.
- **Themes**: Christmas (default), New Year's, B/W, and Fujifilm Camera
  Aesthetic
- **Frames**: three per theme, listed below. Each theme remembers your choice
  until you reload the page.
- **Backgrounds**, chosen after shooting: the frame's own paper, or Cream, White,
  Stone, Sand, Dusty Rose, Sage, Slate Blue, Burgundy or Black. Type, rules and
  lights adapt to light and dark paper.
- **Filters**, chosen after shooting: Natural, Soft, Vivid, Warm Film and B/W.
  The B/W and Fujifilm themes suggest a matching filter until you pick one
  yourself. The live camera always previews the current filter, so a retake
  looks like the rest of the strip. Photos are stored unfiltered, so you can
  switch at any time.
- **Edit after shooting**: theme, frame, background, filter, caption and pose
  phrases all update the finished strip live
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
- A few sparkles drift over the backdrop, and stay still when the device asks for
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

An opulent opera-house Christmas: gold ornament, red velvet and dense warm light,
with the booth set in the dark stage of the room.

- **The room**: one backdrop image (`assets/backdrop.js`) fills the screen, fixed
  behind everything. Its gilded proscenium, crystal chandelier, velvet curtains,
  garlands and balcony boxes are the decoration; the page adds no SVG or CSS
  scenery. On phones the picture covers the screen with the stage opening at
  about 33% of the height; on wide screens the whole picture is shown at full
  height over a blurred copy of itself, so the chandelier stays in view.
- **Layout**: the header is transparent over the top of the room, with the name in
  gold serif and the controls on dark-glass pills. The camera sits in a gold
  double frame with a warm glow. The pose plaque is dark glass with a gold
  hairline. Setup and result panels are dark translucent glass with gold edges.
- **Palette**: deep green-black and crimson velvet, champagne gold for hairlines
  and type accents, ivory text. The primary button is a crimson gradient with a
  gold border and a warm glow.
- **Type**: a single serif for the name, the phrases and the titles (Georgia,
  then the Myeongjo faces for Korean). Labels are tiny uppercase system sans.
  Every text over the picture has a shadow or a glass backing.
- **Themes**: each theme sets its color variables at the top of `styles.css`
  and a filter on the backdrop only. New Year's is cooler and bluer, B/W is
  grayscale with more contrast, and Fujifilm is warm amber.
- **Frames**: the Christmas frames have gilt rules, corner scrolls and small
  diamonds, with the garland lights and the stone columns. The other themes use
  the same ornament in their own colors.
- **Motion**: sparkles drift on opacity only, the result dims the backdrop a
  little, and everything stops with `prefers-reduced-motion`.

**Backdrop credit**: the opera-house backdrop is AI-generated for Photoria, made
from the owner's reference photos (the Palais Garnier auditorium and a European
Christmas market at blue hour). It is embedded as a JPEG data URI in
`assets/backdrop.js`, which the page loads before `app.js`.

Each theme sets only color variables and its backdrop filter in `styles.css`.
The frames are drawn on `<canvas>` in `app.js`, and the frame picker uses the
same code.

## Themes and frames

The first frame of each theme is its default.

| Theme      | Page                                              | Frame            | Look                                          |
| ---------- | ------------------------------------------------- | ---------------- | --------------------------------------------- |
| Christmas  | Opera-house backdrop, gilt and crimson velvet | Facade Arch    | Dark green, photos as gold arched windows     |
|            |                                                   | Garland          | Ivory paper, one evergreen swag with warm lights |
|            |                                                   | Marquee Lights   | Deep burgundy, a double hairline with small lights |
| New Year's | Midnight navy, champagne points                   | Champagne Lights | Midnight navy, a hairline frame with small lights |
|            |                                                   | Midnight Arch    | Near-black, gold arched windows, the year     |
|            |                                                   | Gold Garland     | Champagne paper, a single swag, the year      |
| B/W        | Charcoal and black, silver hairlines, white points | Silver Screen   | Black, a hairline frame with white lights      |
|            |                                                   | Black Curtain    | Charcoal, dark velvet folds down both sides   |
|            |                                                   | Contact Sheet    | White paper, small cut numbers                |
| Fujifilm   | Deep green-black, amber light                     | Cinema Lights    | Deep green, a hairline frame with amber lights |
|            |                                                   | Film Edge        | Near-black green, amber sprocket holes        |
|            |                                                   | Date Stamp       | Off-white, orange date on every photo         |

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

| Cuts | Photos only | With pose phrases |
| ---- | ----------- | ----------------- |
| 4    | 1080 × 3222 | 1228 × 2514       |
| 6    | 1080 × 4692 | 1228 × 3634       |
| 8    | 1080 × 6162 | 1228 × 4754       |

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
