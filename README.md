# Photoria (포토리아)

An online photo booth dressed as a grand building lit up for Christmas: arched
windows, garlands, velvet curtains and rows of warm bulbs. Open the page on your
phone, follow the pose phrases, then pick a frame and save, share or text the
finished strip. In English and Korean.

## How the page works

1. **Header**: the name in gold between two rows of bulbs; the language toggle
   and the theme dropdown on the right. Changing the theme restyles the page and
   redraws a finished strip.
2. **Booth**: the live camera in the central arched window, with a lit sign on
   its left showing the pose phrase and cut number. One bulb per cut lights up on
   the sill. While shooting, Cancel stays pinned to the bottom of the screen.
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
- The lights twinkle gently, and stay still when the device asks for reduced
  motion.

## Text to a phone

- **Where the browser can share image files** (most phones), the button opens the
  share sheet with the strip attached. Choose Messages and a contact there.
- **Elsewhere** (many desktop browsers), the strip is downloaded and a new text
  message opens with a link to the booth. Attach the downloaded picture yourself:
  web pages cannot attach a picture to an `sms:` link. If the computer has no app
  for text messages, nothing opens, or an empty tab does.

The booth has no server and never asks for a phone number.

## Themes and frames

The first frame of each theme is its default.

| Theme      | Page                                              | Frame            | Look                                          |
| ---------- | ------------------------------------------------- | ---------------- | --------------------------------------------- |
| Christmas  | Dark green night, warm gold windows, red velvet   | Facade Arch      | Dark green, photos as gold arched windows     |
|            |                                                   | Garland          | Ivory, evergreen garland, red and gold baubles |
|            |                                                   | Marquee Lights   | Deep red, bulbs all around                    |
| New Year's | Midnight blue theatre, champagne lights           | Champagne Lights | Midnight blue, bulbs all around, the year     |
|            |                                                   | Midnight Arch    | Near-black, gold arched windows, the year     |
|            |                                                   | Gold Garland     | Champagne paper, gold garland, the year       |
| B/W        | Silver-screen theatre, white bulbs, black curtains | Silver Screen   | Black, white bulbs all around                 |
|            |                                                   | Black Curtain    | Charcoal, black curtains down both sides      |
|            |                                                   | Contact Sheet    | White paper, small cut numbers                |
| Fujifilm   | Warm cinema, deep green and amber                 | Cinema Lights    | Deep green, amber bulbs all around            |
|            |                                                   | Film Edge        | Near-black green, amber sprocket holes        |
|            |                                                   | Date Stamp       | Off-white, orange date on every photo         |

The building, curtains and garlands are inline SVG in `index.html`. Each theme
only sets color variables at the top of `styles.css`. The frames are drawn on
`<canvas>` in `app.js`, and the frame picker uses the same code.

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
