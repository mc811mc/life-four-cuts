# Photoria

An online photo booth for New Year's Eve in Hollywood, Los Angeles, after a painting:
fireworks burst over the top corners of a palm-lined boulevard at midnight, with
movie-palace marquees and the Hollywood sign faint in the hills. Open the page on your phone, press **Shoot** (촬영), follow the pose
phrase under the camera, then pick a filter and a background, and save or share the
finished strip. In English or Korean, chosen from your browser language.

## How the page works

1. **Header**: the name in gold serif over the top of the painting, with the
   language toggle (EN | 한국어) on a dark-glass pill beside it.
2. **Booth**: a painted 1920s Art Deco booth, black lacquer and gold, with burgundy velvet
   curtains. The camera shows through the painted opening. The closed stage is hidden
   behind red velvet curtains, and the **Shoot** (촬영) button is on the gold plaque
   in the middle of them. Pressing it asks for the camera first. Once the camera is
   allowed, the curtains slide open to the sides, over the painted frame, in about 2 seconds,
   and then the 3-second timer starts. If the camera is refused or fails, the
   curtains stay closed and the booth says why.
   The four diamonds of the painted banner light up as the cuts are taken. The pose
   phrase sits under the booth on a small glass pill, and the Instagram link is under
   that. While shooting, **Cancel** is pinned to the bottom of the screen (beside the
   camera on short screens) and closes the curtains again.
3. **Your strip**: appears once the four photos are taken. It replaces the booth, so
   the page cannot scroll back up to it. A **×** (닫기 / Close) in the top right corner
   of the panel closes it and returns to the booth. Below the strip, in order: the
   filter, the background, **Retake photos**, and the three save buttons (**Share**,
   **Download strip**, **Download photos**). Everything is centred: the labels, the
   filter and background rows, and the save buttons, which form one column, all the
   same width, with the save buttons at the very bottom. Retake and the × both bring
   the booth back with closed curtains; they do not start the shoot until you press
   **Shoot** again.

While the booth is on screen the page fits the screen and does not move or drag.
The result fits the screen too, on phones and desktops alike, with no scrolling in
normal sizes. On a desktop-sized screen (700px wide and at least 560px tall) the strip
and its controls sit side by side, centred, and the controls scale down on shorter
screens. On tall phones the strip fills the space above the compact controls.
On phones 520–739px tall it sits beside them to keep the photos readable. On a very short screen the page grows instead, so every control stays
reachable.

## Features

- **4 cuts**, always. They are stacked in a single column with the date, a
  "Happy New Year" line and a small PHOTORIA wordmark in the footer, between a
  double rule of small lights (the marquee frame).
- **3-second countdown** per shot, fixed like an offline booth. Press **Shoot**
  (촬영) to start; Cancel stops a shoot in progress. The diamond lights on the banner
  show how far the shoot has got, and no status text is shown while shooting.
- **Pose phrases**: 16 short poses, quoted under the camera only, in Korean and
  English: 꽃받침 / Cup your cheeks, 브이 / Peace sign, 윙크 / Wink, 손 하트 / Heart
  hands, 볼 하트 / Cheek heart, 메롱 / Tongue out, 뽀뽀 입술 / Kissy face, 쌍따봉 /
  Two thumbs up, 웃긴 표정 / Silly face, 놀란 표정 / Surprised, 크게 웃기 / Big laugh,
  토끼 귀 / Bunny ears, 고양이 발 / Cat paws, 손가락 하트 / Finger heart, 양쪽 브이 /
  Double peace, 까꿍 / Peek-a-boo. Every shoot gets a new random set of four, with
  no repeats.
- **English and Korean**: the language follows the browser on a fresh load. Korean
  when the browser's first language is Korean (`ko`, `ko-KR`); English for any other
  language, or when the browser gives none. A choice made with "EN | 한국어" in the
  header is remembered in this browser (in local storage, if the browser allows it),
  and the next visit starts with it. Switching at any time keeps your photos.
- **Instagram**: under the pose phrase, "Follow along on Instagram" (인스타그램에서
  팔로우하기) opens the profile in a new tab. It is a plain link: the page makes no
  request to Instagram, and the handle is not shown as text.
- **New Year only**: one look, the painted Hollywood boulevard behind the booth.
- **Backgrounds**, exactly five: Midnight Navy (미드나이트 네이비, the default),
  Champagne Gold (샴페인 골드), Burgundy (버건디), Emerald (에메랄드) and Ivory
  (아이보리). Type and lights adapt to light and dark paper.
- **Filters**, chosen after shooting, exactly three: **Normal** (일반), **Fujifilm**
  (후지 필름) and **B/W**. See the Fujifilm recipe below.
  - The strip and the saved photos use the full pass; the live camera preview uses
    CSS filters as an approximation. Each filtered cut is computed once and cached.
- **Save**: share the strip through the device share sheet, **Download strip**
  (사진 저장) as a PNG, or **Download photos** (한 컷씩 저장) as four separate PNG
  files. Where sharing isn't supported, the strip is downloaded, or a link to the
  booth is copied (no photos).
- **Retake photos**, or the **×** in the result panel: brings the booth back with closed
  curtains. The current strip stays until a new one is finished; if you cancel, the
  booth stays on screen.
- The camera is the only way to make a strip. If it is blocked, missing or busy,
  the booth says what to do about it.
- Everything runs locally in the browser. Photos are not sent anywhere unless you
  share them.
- **Fireworks**: rockets rise from the bottom of the page and burst in the upper part
  of the screen, mostly over the top corners and the sides so the bursts stay clear of
  the booth. A new rocket goes up every 0.9 to 1.8 seconds (the first soon after the
  page opens), in gold, champagne, rose and white. They are drawn on a canvas inside
  the painted backdrop, under all the text and controls, so they never cover them.
  They are off when the device asks for reduced motion, and they pause while the tab
  is hidden.
- The sparkles twinkle, and the curtains slide open over about 2
  seconds. Everything stops with reduced motion, and the curtains open at once.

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

A painterly New Year's Eve in Hollywood: midnight navy and warm marquee light, with
fireworks in gold, champagne and rose over the palm trees, cream type and burgundy
velvet.

- **The painting**: one backdrop image (`assets/backdrop.js`) covers the screen edge
  to edge, fixed behind everything, on phones and desktops alike (no side bars and
  no blurred fill). On portrait screens it is positioned at 35% of its height, so
  the calm centre (about 30% to 72% of the height) stays under the camera; on wide
  screens it anchors near the top (5%) so the painted fireworks and the Hollywood
  sign survive the crop. Apart from the fireworks, the page adds no scenery.
- **The booth**: one painted picture (`assets/booth.js`, 639 × 937), placed in percent
  of its own size, so every part stays in place at any size. The camera fills the
  painted curtain opening: 13.8% to 86.1% across and 20.1% to 73.4% down, valance
  included; the closed curtains are the painting itself, sliding open over the frame. The Shoot plaque is centred at 49.9% across and 48.3% down, and
  the four banner diamonds at 82.2% down, from 31.3% to 70% across. The booth is as
  wide as fits the height left under it, at most 440px: 0.682 is the picture's width
  to height, so the height is 1.466 times the width. Under the booth, 180px is kept
  for the phrase, the status and the Instagram link (136px on screens 650px tall or
  less). Landscape phones use the height instead, with 96px kept.
- **Layout**: the header is transparent over the top of the painting. The pose
  phrase is plain text on a glass pill beneath the booth, with the Instagram link
  under it. The status line under the booth is empty when idle. The result panel is
  dark midnight glass with gold edges.
- **Palette**: deep midnight navy, the painted booth's black lacquer and gold, burgundy
  velvet curtains, a champagne gold primary button and the Shoot plaque, and cream text.
- **Type**: a single serif for the name, the phrases and the titles (Georgia,
  then the Myeongjo faces for Korean). Labels are tiny uppercase system sans.
  Every text over the picture has a shadow or a glass backing.
- **Motion**: the fireworks burst on a canvas, the sparkles twinkle on
  opacity only, the curtains slide in about 2 s, the result dims the painting a
  little, and everything stops with `prefers-reduced-motion`.

**Backdrop credit**: the painterly Hollywood New Year's Eve backdrop, with fireworks
over the movie-palace marquees, palm trees and the Hollywood sign, is AI-generated for
Photoria, in the nostalgic painting style of Michel Delacroix. It is embedded as a JPEG data URI in `assets/backdrop.js`,
which the page loads before `app.js`.

**Booth credit**: the painted 1920s Art Deco booth (black lacquer and gold sunburst
crest, burgundy velvet curtains, a blank gold plaque and a banner with four gold
diamonds) is an AI-generated painting made for Photoria (mock A, chosen on 2026-12-26).
It is a transparent WebP embedded as a data URI in `assets/booth.js`, which the page
loads before `app.js` and `app.js` shows as the booth.

## Strip marquee

The strip has one ornament: the marquee frame, a fine double rule around the paper
with small lights set on it. Every photo has a gold double line. The paper is one of
the five backgrounds.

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
