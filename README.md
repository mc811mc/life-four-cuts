# Photoria (포토리아)

An online photo booth with a quiet, editorial look: paper, ink and photo prints.
Open the page on your phone, follow the pose guide, then pick a frame and save,
share or text the finished strip. In English and Korean.

## How the page works

1. **Header**: the name on the left; the language toggle and the theme dropdown
   on the right. Changing the theme restyles the page and redraws a finished
   strip.
2. **Booth**: the live camera inside a large photo print, with a smaller pose
   print hanging on its left, a counter in the margin, and the Start button
   underneath. While shooting, Cancel stays pinned to the bottom of the screen.
3. **Setup**: number of cuts and poses.
4. **Your strip**: develops after the photos are taken, with the save and send
   buttons and the frame, filter, background, caption and pose reference options.

## Features

- **4, 6 or 8 cuts** (4 is the default), stacked in a single column with the
  date, an optional caption and a small PHOTORIA (포토리아) wordmark in the footer
- **3-second countdown** per shot, fixed like an offline booth
- **Pose references**: one random pose photo per cut, without repeats, shown to
  the left of the camera while shooting. Shuffle them, or hide the guide. There
  are eight, all real photos (see [Photo credits](#photo-credits)).
- **Two-column strip**: turn on "Include pose references" on the result to put
  the reference poses on the left and your photos on the right
- **English and Korean**: switch with "EN | 한국어" in the header, at any time and
  without losing your photos. The first visit follows the browser language; after
  that the booth remembers your choice.
- **Themes**: Christmas (default), New Year's, B/W, and Fujifilm Camera
  Aesthetic
- **Frames**: three per theme, listed below. Each theme remembers your choice
  until you reload the page.
- **Backgrounds**, chosen after shooting: the frame's own paper, or Cream, White,
  Stone, Sand, Dusty Rose, Sage, Slate Blue, Burgundy or Black. Type, rules and
  photo borders adapt to light and dark paper.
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
- **Text to a phone**: see [below](#text-to-a-phone)
- **Download** the strip or the individual photos as PNG files
- Retake the whole strip or a single cut
- The camera is the only way to make a strip. If it is blocked, missing or busy,
  the booth says what to do about it.
- Everything runs locally in the browser. Photos are not sent anywhere unless you
  share them.
- Animations are reduced when the device asks for reduced motion.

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

| Theme      | Page                                  | Frame         | Look                                   |
| ---------- | ------------------------------------- | ------------- | -------------------------------------- |
| Christmas  | Deep red, fine pinstripes, cream type | Cream Card    | Cream paper, deep red hairlines, star  |
|            |                                       | Pinstripe     | Deep red pinstripes, cream borders     |
|            |                                       | Evergreen     | Dark green, cream borders              |
| New Year's | Near-black, cream type, a little gold | Gold Rule     | Cream paper, gold hairline, the year   |
|            |                                       | Midnight      | Near-black, cream borders, gold year   |
|            |                                       | Champagne     | Warm champagne paper, the year         |
| B/W        | Cream paper, black ink                | Contact Sheet | White paper, small cut numbers         |
|            |                                       | Noir          | Black paper, cream borders, star       |
|            |                                       | Newsprint     | Newsprint paper, thick and thin rule   |
| Fujifilm   | Cream paper, deep green ink           | Film Edge     | Cream paper, green sprocket holes      |
|            |                                       | Deep Green    | Deep green, cream borders, star        |
|            |                                       | Date Stamp    | Off-white, orange date on every photo  |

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

## Changing texts

Every text is in the `STRINGS` table at the top of `app.js`, as an
`[English, Korean]` pair. `index.html` refers to its keys with `data-i18n` (text)
and `data-i18n-label` (`aria-label`).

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
all type uses fonts already on the device. The pose photos, embedded in
`assets/poses.js`, are the only extra file loaded, from the same origin. No
dependencies.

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
