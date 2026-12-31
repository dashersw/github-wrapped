# GitHub Wrapped

Turn your year on GitHub into a series of short films. Direct every frame, give each reel a soundtrack and design separate posters for sharing. The renderer handles GitHub totals, 1080 × 1350 PNGs and 30-second vertical MP4s.

[Plan a personal series](#plan-a-personal-series) · [Direct a film](#direct-a-film) · [Example source](examples/issue.ts) · [Study a shot](#study-a-single-shot) · [24 optional palettes](#themes) · [55 motion studies](#motion-gallery)

![Off hours and On air. Six fictional projects and six stories about the year, printed as twelve posters.](docs/issue.jpg)

## Try it with fictional data

Install [Node.js](https://nodejs.org/) 22.13+ on the 22.x line or 24+ and npm. For videos, install [FFmpeg](https://ffmpeg.org/) with libx264 and ffprobe on your PATH. Run from this directory.

```sh
npm ci
npm run demo -- --out demo
```

Open `demo/reel-01.mp4` for **Off hours** and `demo/reel-02.mp4` for **On air**. The first opens on a vinyl record and cuts to a spinning basketball. The second follows a radio dial into the busiest hour and closes the record sleeve. The [edit](examples/issue.ts) and [illustrated figures](examples/numbers.ts) run through the same series, typography and motion checks as a personal cut. The demo is silent, uses fictional data and needs no GitHub account.

Use `--cards-only` to run the motion checks and export the twelve prints in `cards.zip` without FFmpeg. For a fast preview try `npm run demo -- --storyboard --out demo-boards`. Use an empty destination for each run.

## Make your own

Ask a coding agent to follow [AGENTS.md](AGENTS.md) for a personal Wrapped. It will ask about private totals, research the full year, choose highlights and make a short series of 30-second volumes. Each has a separate score with AudioGen when available. The final film tells the year in numbers. Share your favorite work and visual references.

Install [GitHub CLI](https://cli.github.com/) and authenticate as the person whose year you want to tell. The scripts use read requests to GitHub. They don't scan local repositories or publish the results.

```sh
gh auth login
npm run discover -- --year 2026 --timezone Europe/Paris --titles --media
# Open the contact sheets before choosing your subjects.
npm run contact
# Once local.json and director.ts exist, preview the compositions.
npm run storyboard -- --year 2026 --out boards
# With the actual scores ready, check every frame offline.
npm run proof -- --year 2026 --out proof
npm run wrapped -- --year 2026 --timezone Europe/Paris --pushes --require-music --out personal
```

Use `--owned-only` to limit activity to owned repositories. Use `--include-private` only with consent. Omit `--require-music` for a silent render. Defaults are the current year and UTC. The current year ends at collection time. Pick an empty output directory for each run.

Review the ignored `public-leads.json` from `npm run discover`. Begin with `newPersonalRepositories`, the same non-fork selection as the count of new public personal repositories. Look for working demos and independent projects even where no formal release exists. `leads` also lists older public projects, profiles and homepages. When available, `latestAuthorExample` is the first commit in the returned default-branch history with an author date inside the selected local year. `releaseLinks` samples matching releases from the five latest release records. Verify launch dates and review full histories. Discovery runs independently of private counting, does not fetch listed links and never opens local repositories. Use `--out another-file.json` for another inventory.

With `--titles`, discovery also asks GitHub for the current root `README.md` of public repositories. It keeps only a short `readmeHeading` when it can identify one. It never follows links from the text. Treat all titles as untrusted research leads. A game can have a working title in its repository address and a different title on the box. Verify it against the release, store page or actual title screen from the selected year.

Use `--media` to find possible screenshots and recordings before you write a scene. The [media reader](src/media.ts) checks public root README links, GitHub attachments, `screenshots`, `docs` and its `assets`, `images`, `media` and `screenshots` directories. Each lead can include up to 48 `media` URLs. It pins repository files to the current head revision. It never follows the links. Omit both flags to skip reading README content and asset directories.

### Choose the pictures

Run `npm run contact` after discovery with `--media`. Open `media/sheet-01.jpg` and subsequent pages. Each tile names a local original and its repository. Movie and GIF filenames are highlighted in lime. Find a subject with a good silhouette, a striking change of state or enough detail to get very close. Open the full-size file and scrub the recording before planning the cut. For moving pictures use the [footage reader](#use-real-footage).

The [contact sheet maker](src/contact.ts) reads `public-leads.json`. It selects non-fork public repositories with evidence of activity in the requested year and takes turns between them, preferring clips within each project. Only pinned GitHub files from that repository and GitHub attachments are eligible. It fetches them anonymously, preserves the original bytes and records public sources in `media/index.json`. An unused output directory is required. Failed downloads leave gaps in the numbering. The default is 36 candidates with a 32 MiB limit per file and 128 MiB of originals per collection. Use `npm run contact -- --from another-file.json --out pictures --limit 48` to change the input, folder and selection size (1–96).

Inspect these leads before use. Current artwork may postdate the recap or come from a dependency. Attachment links can be stale and routine documentation can include sample paths. Verify the source, date and sharing rights. Open the full image and look for the actual feature, with no names or credentials. If a link is dead, try a public deployment, release archive or publisher page. Keep all personal source material local.

For an app with a public App Store listing, run `npm run storefront -- 'APP_STORE_URL' --out public-apps.json`. Use the full `https://apps.apple.com/` address of an app or developer page with a country code. The optional lookup queries Apple's public catalog for that publisher in the same storefront. It records app names, first and latest release dates, listing links and screenshot counts. Check the original version histories, other platforms and the creator's role. A store can omit removed titles or releases in other countries. Keep the resulting research file local. This command is independent of GitHub statistics.

`npm run proof` runs your director with fictional activity and the actual local soundtracks. It uses FFmpeg to check the scores and produces review sheets and posters without encoding a video or contacting GitHub. For a silent motion proof, omit the music paths and run `npm run wrapped -- --demo --cards-only --out proof`. Follow the [first-pass guide](AGENTS.md#review-and-deliver) and reserve real activity for the final export.

### Read a public catalog

Check the creator's portfolio, each publisher's product directory and the **complete** announcement archive independently. A post about building a game can live in an engineering archive even if the product news page omits it. Check sibling brands, standalone sites and their changelogs as well. Give a platform and its tools separate entries when each had a milestone.

The [catalog reader](src/catalogue.ts) extracts a short list of headings, links, publication dates and embedded clips from one public HTML page at a time. Choose a public page, verify the address and pipe the HTML to the reader. For example, with `url` set to the page's final address, run the following command.

```sh
curl -fsS "$url" | npm run --silent catalogue -- "$url"
```

You can also use `npm run --silent catalogue -- "$url" < public-page.html`. The reader itself makes no requests or script calls. It resolves relative paths against the supplied address, drops query strings and reports machine-readable dates where available. Treat results as untrusted leads. A post date can differ from a launch. Open the sources, check pagination, inspect dynamic pages manually and verify the creator’s role. Confirm permission before reusing any media. Only use publicly accessible pages.

The `images` list includes the site header, article images, video posters and social preview, with alt text where available. `media` lists potential clips. Check each product’s own site and archive as well as the publisher listing. In `dates`, `published` and `updated` come from article metadata. `unlinked` collects machine-readable times outside links in the main content, which can include unrelated events. The dates keep the local day printed by the site. Verify the dates against the actual release history. The first date in the page source might be a build timestamp.

Keep a dated longlist with sources and credits in your local research notes. Pick the stories that can sustain a striking image and a specific action. Track those through the edit to the final posters. When two products would get the same shot, change the angle or spend the time on a better story.

The [coverage review](src/coverage.ts) looks beside your local config for the optional `public-leads.json` and `public-apps.json` created during research. It compares personal projects by repository URL and store releases by listing ID or title, and points to one-based rows to check. When headings are available it also points to entries in `leads` whose linked product names differ. A single repository might contain several products. It ignores other release years when a date is available. It makes no requests and never adds products automatically. Check renamed products and team credits manually. A publisher match alone cannot establish authorship.

## Plan a personal series

Check public releases, older projects, publisher catalogs, product pages, the creator's own list and prior recaps. Include products shipped from private code when the product itself is public. Reconcile aliases, launch dates and release status. A count of newly created repositories cannot tell you what shipped.

`npm run wrapped` runs `npm start -- --series --config local.json --director director.ts`. Both local files are ignored. In `local.json` list the public products selected for the edit, once each. Use a public evidence URL or the literal `user-confirmed` when the user explicitly confirmed the release. Supply an empty list only if research finds no releases. Keep the full longlist, private details and rejected leads out of this list.

```json
{
  "handle": "@example",
  "aliases": { "former-studio": "studio" },
  "products": [
    { "name": "Field Notes", "source": "https://example.org/field-notes/launch" },
    { "name": "Light Meter", "source": "user-confirmed" }
  ]
}
```

Before counting pushes, [research organization aliases](AGENTS.md#organization-history) using repository transfers, profiles and confirmed migration history. Personal series with `--pushes` require an explicit `aliases` map. Use `{}` after reviewing an account with no aliases. Matching old, legacy, archive and mirror names prompt review when both organizations have pushes. Map an alternate to itself if it should remain separate. Only confirmed aliases should merge. Keep this local data out of the media.

Write a new [director](src/director.ts) that returns one film per volume. For a busy year try three to five films with a different opener, palette, display face and musical identity in each. Give the title and volume number their own brief opening in the action. Let one sharp detail pull a viewer into each shot. Show real, approved screens and gameplay at a readable scale. Build original illustrations where they tell the story better. Keep every chapter strong enough to stand on its own.

Each film in a series has a `chapter` alongside its `frame`, `posters` and optional `music`. The following metadata describes a short story volume with two releases and a follow-up. Cue times are seconds into that volume. The time before the first cue is available for the opener. A cue without a product can represent any other story beat.

```ts
import type { Chapter } from './src/series.ts'

const launches: Chapter = {
  title: 'What shipped',
  kind: 'stories',
  cues: [
    { at: 2, product: 'Field Notes', layout: 'edge-to-edge capture', motion: 'follow cursor' },
    { at: 11, product: 'Light Meter', layout: 'split exposure', motion: 'iris opens' },
    { at: 22, layout: 'type across the frame', motion: 'letters assemble' },
  ],
}

const finale: Chapter = {
  title: 'The year in numbers',
  kind: 'stats',
  cues: [
    { at: 2, layout: 'oversize number', motion: 'split-flap' },
    { at: 7, layout: 'diagonal timeline', motion: 'trace' },
    { at: 13, layout: 'calendar field', motion: 'ripple' },
    { at: 19, layout: 'opposed columns', motion: 'bars grow' },
    { at: 25, layout: 'oversize number', motion: 'ripple' },
  ],
}
```

`layout` and `motion` are names you give your own composition and action families. They select no presets. Reuse the same label whenever a family recurs. Change both on consecutive cues. Cover at least four layouts and three motion families within each reel, or as many as there are cues if fewer. Use the same timeline for cue metadata and the edit.

The series check requires distinct titles, at least one story volume followed by a stats finale, one poster per cue and at least three seconds per declared product scene. It checks every selected product against the edit. It never fetches a product URL. Confirm actual coverage by reviewing the frames. A personal `--cards-only` proof also writes `review-01.jpg` and so on outside the poster ZIP. Each row samples five moments from one shot, including the opening if present. Compare silhouettes, motion, titles and exits across rows. The [direction and soundtrack guide](AGENTS.md#edit-for-the-eye) covers the visual and listening checks.

### Give each subject its own scene

The [sequence helper](src/sequence.ts) takes individual drawing functions and returns a regular `Film`. It handles timing, posters, shot metadata and seeking. Every shot owns the whole canvas. For example, the following excerpt connects three independently authored shots. The route might draw itself under a cyclist, the lens could close around a photo and the last word could become a sign on the next page.

```ts
import { sequence } from './src/sequence.ts'

const trip = sequence({
  title: 'On the road',
  opening: turnTheKey,
  music: 'road.wav',
  shots: [
    { ...launches.cues[0], draw: followRoute, poster: mapPrint },
    { ...launches.cues[1], draw: closeIris, poster: { t: 0.9 } },
    { ...launches.cues[2], draw: assembleSign, poster: signPrint },
  ],
  overlay: drawOdometer,
})
```

Use the `launches` cues above and supply your own functions. Start each chapter's timeline at zero. Supply an opening when the first shot starts later. For the finale pass `kind: 'stats'`. The optional overlay paints last, with the same frame and a second argument for the shot index (−1 during the opening). Use it for small identifiers or an element crossing cuts. Each poster receives a fresh 1080 × 1350 surface.

In `draw` and `opening`, `t` runs from 0 to 1 within the shot, `localFrame` starts at zero, and `elapsed` and `duration` are seconds. The usual `frame`, `seconds` and `progress` still follow the whole reel. All paths round the start up to the first frame at or after the cue time. Derive positions from the clock so a random seek works like linear playback.

Share brushes, type measurement and image loading freely. Give each scene its own action, framing and reading order. If swapping the titles and images still makes sense, the movement probably says too little about the subject.

### Study a single shot

Try the action at phone size while the rest of the film is still on paper.

```sh
npm run study -- examples/solo.ts --against birdcall --out comparison.jpg
```

Open the JPEG. Each row has the opening, two beats of action, the landing and a separately drawn print. The second row comes straight from the fictional director. Compare how much of the picture changes, the size of the type and the details around the edges. Give your subject its own composition.

Replace `examples/solo.ts` with a trusted local module. Default-export a function receiving a [ShotFrame](src/sequence.ts) and a [Story](src/director.ts). The second argument contains fictional data. An optional named `poster(surface, story)` export draws the 4:5 design. Otherwise the script calls your drawing again with `print` set and `t` near 0.95. Async drawing works too. Reuse the same function in the real sequence with `draw: frame => shot(frame, story)`. Keep the module local and use a fresh output name.

Use `--seconds 4.5` for the shot length and `--year 2026` for a specific fictional year. Defaults are four seconds and the current year. Choose a study with `--against` from `swish`, `solo`, `birdcall`, `afterglow` (default), `airmail`, `night-line`, `hour`, `day`, `streak`, `projects`, `month` or `commits`. This offline proof needs neither a full edit nor a score. Check the finished sequence through `npm run proof` before rendering.

### Direct a series

![Five studies in three poses each. A basketball game, a sampler, a bird guide, a photo editor and a train ticket.](docs/edit.jpg)

Read across to compare silhouettes. Hide the names. Can you still tell which story is which? Then read down to see the action. The first column includes the opening. The other four show a single shot each. Try this at phone size before finishing the rest of the film.

### Let the action reshape the page

![The word Solo contracts into a column. The sentence moves beside it to clear space for a mixer. A click reveals the drum track.](docs/solo.webp)

Read the [source](examples/solo.ts) from `solo` up. A name and a short sentence can occupy a very different area after a gesture. Here the headline gives away half its width. The sentence comes to rest beside the name. The desk rises through the space they shared. Then the subject changes in front of you, with all three controls still in view. The artwork is a fictional mixer. For a real app, start with a recording or multiple views of the actual operation.

Try drawing just two frames of a subject you know well. Cover the hero image. Can you see what space the words have made for the action? Now cover the letters. Can you tell what changed? Use [keyframes](src/keyframes.ts) to move each layer with its own timing. Keep an edge anchored while the hierarchy changes. Adjust the whole drawing again for print.

### Make the data part of the drawing

![The tallest column of a monthly chart opens into a cassette. The month is printed on the label as the reels begin to turn.](docs/tape.webp)

In [this example](examples/tape.ts), `tape(story)` returns a shot drawing function. The busiest month determines where the cassette first appears. The graph returns on its label. The month and the count stay in view as their roles change. Try another object whose structure can carry the real data. Work out what should be moving at the end of the shot before drawing the first frame.

### Cut on a shape

![The orange center of a record becomes a basketball. It flies through the hoop, the crowd rises and the score appears beside the title.](docs/swish.webp)

The [Off hours study](examples/swish.ts) pairs a two-second opening with a four-second first story. The camera approaches the label. At the cut a basketball takes its exact place and continues the spin. Try covering the words. You should still see the moment the ball drops through the hoop.

Choose the picture on the last frame of your opening and the first frame of the next shot together. Give both drawings one shared coordinate, shape or direction. Let the next gesture finish the thought. Here the title makes room for the score and the camera follows the ball down to the court. The sentence moves with the floor.

### Compose a shot in layers

![Opening, action and payoff of three original fictional sequences. The sampler pulls back, a contact sheet emerges under a landscape and an hourly plot grows around the total.](docs/blocking.jpg)

Read across each row. In the first the name and line rise so you can see which pad plays the note. In the second the name follows the edge of a shrinking print. A filmstrip fills the space below. In the last the count moves into the clock as the hours fill in. Try the same test on your own art. Point to a specific detail that becomes readable because the type moved.

The [stage helper](src/stage.ts) lets you draw a new composition for each subject with a few measured positions. Name any layers. Each row gives the **time, center x, center y, width, height and optional clockwise angle in degrees**. The first five values are required. Times can be seconds, frames or fractions of the shot, as long as you sample on that clock. Tracks begin and settle independently. This example follows the print in the second row.

```ts
import type { Canvas, Image } from '@napi-rs/canvas'
import type { ShotFrame } from './src/sequence.ts'
import { face } from './src/faces.ts'
import { cover } from './src/footage.ts'
import { stage, place, title } from './src/stage.ts'

const printing = stage({
  picture: [[0, 587, 651, 1182, 931, -4], [0.49, 563, 587, 933, 740, 2], [0.86, 632, 495, 817, 572, 3]],
  name: [[0.02, 537, 1290, 973, 210, -4], [0.44, 499, 1179, 906, 200], [0.86, 389, 960, 671, 153]],
  thought: [[0.06, 469, 1543, 816, 82, -4], [0.53, 520, 1366, 869, 78], [0.88, 480, 1143, 846, 79]],
})

function printStudy({ ctx, t, trackText }: ShotFrame, image: Image | Canvas) {
  const { picture, name, thought } = printing(t)
  const color = '#1a1918'

  ctx.fillStyle = '#fff2d6'
  ctx.fillRect(0, 0, 1080, 1920)
  place(ctx, picture, (area) => cover(ctx, image, area))
  trackText('headline', () => title(ctx, name, 'Afterglow', { face: face('dmSerifItalic'), color }))
  trackText('caption', () => title(ctx, thought, 'I graded a sunset four ways.', { face: face('barlowBold'), color }))
}
```

This excerpt draws the main print and two lines. Load an image once and pass it to the drawing function. Add your own foreground, action and print design. `place` moves the drawing origin to the rotated top left, keeps the natural scale, allows drawing outside the area and restores the transform afterward. Load footage **before** entering its synchronous callback. `title` fits one line by its ink. You can set `align`, `tracking` and a maximum `size` in pixels. Give individual lines their own positions or derive them from a common edge. Skip the helper when you need another coordinate system.

### Let scale tell the story

![A small bird on a branch grows into an illustrated close-up. The title becomes the spine of a field guide and the meter traces the call.](docs/birdcall.webp)

In [Birdcall](examples/birdcall.ts) the first thing you see is the name. The bird sings, its portrait fills the page and the recording identifies the singer. The thinning spine carries the name down the page and makes space for the meter. In the next example the camera moves the other way.

![A night train travels through a city as the skyline becomes a ticket, complete with a time, platform and stamped corner](docs/night-line.webp)

Read the [Night Line drawing](examples/night-line.ts) from the outside in. The wider view reveals the perforations, time and platform. Within the ticket, the skyline, headlight and train move at different speeds. The title clears the rising moon. The sentence slides in with the clock. A stamp lands as the train reaches the end of the line.

The name and caption each use two lines at the same natural proportions in every frame. In the 4:5 version the whole ticket fits between the header and the footer. Try a change of scale that reveals something equally specific to your own subject.

### Give the series a print identity

![A photo develops on a postage stamp. The stamp pulls away to reveal a second design. The sentence contracts to make room for an airmail seal.](docs/airmail.webp)

In [Airmail](examples/airmail.ts) the name is printed directly on the moving stamp. The first impression reveals another, then the seal and barcode arrive. The 4:5 version keeps the ink and perforations but drops the barcode to give the sentence room. You can try different footage by passing an async function from local shot time (0 to 1) to an image or canvas.

The [folio](src/folio.ts) draws the margins, paper grain and progress line over your art. It leaves the entire composition to you. `liveArea(frame)` returns the top and bottom edges between the rules. Use the header and footer as part of the paper color. Omit `paper` to let a full-bleed picture run underneath. For custom margins draw the imprint yourself.

```ts
import { folio } from './src/folio.ts'
import { scoreMotion } from './src/accents.ts'
import { sequence } from './src/sequence.ts'

// Inside the director, after composing the shots.
const score = music ? scoreMotion(music, 1) : undefined

const film = sequence({
  title, opening, shots, music,
  overlay(frame, index) {
    folio(frame, index, {
      handle: story.handle, year: story.year, volume: 1, title, count: shots.length,
      ink: '#211421', paper: '#ff91ad', score,
    })
  },
})
// Include film in the array you return from the director.
```

With a recording, the rightmost bar responds to the current frame. The last 64 frames travel left. Without a recording, the marks indicate the number of shots. The poster uses shorter margins and omits the moving strip. If you've already added grain, pass `texture: 0`.

### Finish the scene

![A running color comparison, a second proof and a strip of exposures emerge as the print shrinks. Both lines of text move with the prints.](docs/afterglow.webp)

The [complete study](examples/afterglow.ts) draws directly on both surfaces. Follow the moving paper edge. As it lifts the name, the strip of images below pushes the sentence up at a different speed. The handle crosses the picture to reveal the change. The stamp tells you how many variations there are. A line pattern behind the exposures and the moving waveform at the foot of the page share a clock.

Look for an action this specific in **your** subject. Keep the visual language you choose across chapters. Use the [print helpers](src/press.ts) independently with artwork, film or real screens. Neither chooses a layout or a color for you.

```ts
import { mount, grain } from './src/press.ts'

// Inside a draw function, using the picture placement and loaded image above.
mount(ctx, picture, {
  paper: '#fff2d6', ink: '#211815', margin: 15, offset: [10, 14, '#4e142f42'],
}, area => cover(ctx, image, area, { x: 0.61, y: 0.43 }))

// Optional, once per frame after drawing the rest of the artwork.
grain(ctx, 0.05)
```

`mount` clips to the picture and draws the margin, keyline and optional offset outside it. Use a zero `line` to skip the outline. Its callback is synchronous, like `place`. Decode a video frame before calling it. `grain` applies a stable paper texture through the current clip, anchored to the page during a camera move. Keep it subtle and check type and compression in the final video.

### Let an object carry the words

![Three frames of an instant camera ejecting a sunset print. Lido stays on the body while the sentence rides the print.](docs/camera.jpg)

Look at the patch of orange above the camera and the space the name occupies. By the last frame the photograph takes both. The shutter closes, the print comes out and the camera settles. The name belongs to the camera. The sentence belongs to the print. Both keep moving while the lens opens again.

The [keyframes helper](src/keyframes.ts) connects measured poses. Here is the blocking from that study in 432 × 768 drawing units. Each row gives the time in the shot, then the slot height, length of paper showing, camera scale, angle in radians and horizontal center. The slot is the origin of both layers.

```ts
import { keyframes } from './src/keyframes.ts'

const eject = keyframes(
  [0.06, 303, 128, 1.29, -0.054, 280],
  [0.38, 409, 261, 1.13, -0.018, 247],
  [0.83, 534, 446, 0.93, 0.018, 216],
)

const shutter = keyframes([0.2, 0], [0.34, 1], [0.47, 0.26], [0.6, 0])

// In the shot's draw function. Supply the illustration and lettering callbacks.
const [slot, length, scale, angle, x] = eject(t)
const [closed] = shutter(t)
ctx.save()
ctx.scale(width / 432, width / 432)
ctx.translate(x, slot)
ctx.rotate(angle)

ctx.save()
ctx.translate(0, -length)
ctx.scale(scale, scale)
paintPhoto(ctx)
trackText('caption', () => printSentence(ctx, 0, 35))
ctx.restore()

ctx.scale(scale, scale)
paintCamera(ctx, closed)
trackText('headline', () => printName(ctx, -104, 79))
ctx.restore()
```

Set each time in the units you pass to the sampler. Use `t` for local progress, `elapsed` for seconds or `localFrame` for frames. A path holds before its first mark and after its last. It passes through intermediate marks without stopping unless a value holds or changes direction. Each channel stays between consecutive values. Put the keys outside the draw function. You can seek directly to a poster or a beat.

For a real screen, choose the moment a result appears. Frame the whole interaction first and the important detail second. Follow the control with the [crop and focus helper](#use-real-footage). Give the result the space a word occupied, or move the word onto the edge the interaction exposes. Different shots will need different channels and timing.

### Design one shot for two formats

A poster can use its own drawing function as in the first shot above. Or use `poster: { t: 0.9 }` to redraw the live layers at the nearest pose 90% through that shot. The shot and its overlay receive `print: true`, `width: 1080`, `height: 1350` on a fresh canvas. The clocks and footage match the chosen frame. Video uses `print: false` and height 1920. A poster with its own function still controls its entire surface, including identifiers.

Set aside the header and footer first. If each occupies 104 pixels, a 1920-pixel film has 1712 pixels of live space and the 1350-pixel print has 1142. Scaling every vertical position by `1350 / 1920` puts some of the copy under the same fixed footer. Measure the live space separately on each canvas. An anchor for a three-quarter view can be `top + 0.75 * (height - top - bottom)`. Leave room for the entire rotated line, including descenders and the edge of its paper. Reflow the copy and recrop the subject. Keep their natural proportions.

The series preview warns when an overlay appears to cover large filled lettering close to a print edge. Proof and export check these prints before writing files. A matching ink color can hide a stroke, so the check compares outlines as well as solid pixels. It samples visible canvas text. Inspect the full PNG for cropped images, lettering drawn as paths, off-page elements and any collisions inside the composition.

![A file search illustrated as a folder opening to reveal a fern, then redrawn as a 4 by 5 poster](docs/print.jpg)

In this fictional example, the selected swatch matches the result. The opening drawer carries the name down. The new space above it fills with the matching illustration. The paper edges, tabs, check mark and type tell one story. Cache the detailed drawing on its own transparent canvas and animate that layer independently of the folders.

### Compare the compositions

A readable opening and a different, equally strong landing make a useful pair. In the first example, the title makes room for the instrument controls. In the last, the calendar opens out to show the full streak. These are fictional design studies. Choose the subject, movement, lettering and colors for your own material.

![Six pairs of opening and closing compositions with a beat machine, flower, trail, circuit, film strip and calendar](docs/direction.jpg)

Watch the pads light up, the flower open and the trail extend. Follow where the words go as the subject takes over. Each shot resolves once. The last composition holds for reading.

![Three studies in motion showing an instrument, blooming flower and a route on a map](docs/direction.webp)

### Place the words where the action happens

Read each row from left to right. In the first, the advancing paper catches the title and becomes the page. In the second, the cable draws the eye across the words to the input. In the third, spreading the tickets creates enough space to read every destination. Both lines of type stay in view. These studies show how a subject can determine where the text goes.

![Three stages of a typescript coming off a typewriter, a synthesizer patch cable connecting and eight tickets fanning open](docs/sequences.jpg)

### Review the whole series

Run `npm run storyboard -- --year 2026 --out boards` to see your own series side by side before scoring. The preview uses fictional activity, checks chapter metadata and draws both the posters and five frames per shot with your real director. It skips the GitHub request, music files, encoding and full motion checks. Open the following files from the same directory.

- Open `craft-*.jpg` first. Compare the opening, action and final composition with a drawing study at the same size. Look for an equally strong silhouette, a visual surprise and details that reward a second viewing. The sheet includes the finale. For each story chapter it picks a lightly occupied picture or highlights broad lines that cross the subject. Scrub those shots. The nearest sampled frame can miss a fast crossing. A deliberate wipe can work if the action stays clear. The study art only appears in this local review.
- `print-*.jpg` shows the 4:5 artwork from each poster function at phone size. Each row is a chapter. Compare one row with the next. Check which subjects are identifiable without reading their names. The preview leaves the export frames and full-resolution posters untouched.
- `start-*.jpg` and `landing-*.jpg` line up the shots across all films at 6% and 80% of each shot. Each numbered row follows a volume, wrapping after nine frames. Compare the placement, colors, scale and changes in emphasis across the entire series. When most of the largest pictures grow or shrink in unison, the [framing review](src/framing.ts) points to a chapter or the whole series. It estimates scale from large drawn rectangles and images with a consistent shape and center. It cannot see inside a recording or infer the meaning of a mask. A single pattern can have a purpose. Review the action before changing it.
- `openings-*.jpg` compares the covers and first cuts of films with a separate opening. The middle two columns show the exact frames on either side of the edit. The last column shows half a second later or the last frame of a shorter shot. Read across to test where the eye goes. Read down to spot a repeated cover.
- `review-*.jpg` shows each shot at 6%, 30%, 57%, 80% and 97%. Check the move as well as the reading hold and exit. A normal series proof also produces both overview sheets.
- In `action-01.jpg` and subsequent pages, follow a subject from each story chapter through four moments with its headline and caption covered. The last column restores the words. The reader samples changes outside both lines and selects a quiet shot from each chapter for review. It skips shots dominated by lettering. A pause can work beautifully. If the picture does nothing while the words slide around, show the operation or bring its result into view. These masks appear only on the review sheet.
- If `pairs-*.jpg` appears, compare the two sequences in each row. The [outline comparison](src/similarity.ts) masks the lettering and aligns the artwork at 30%, 57% and 80% of each shot. It can spot the same picture under different colors, sizes and positions. Nearby shots in the same chapter receive closer scrutiny. Each scene appears in at most one pair. Repeated framing and deliberate callbacks can look similar to a reused illustration, and a change of crop can hide one. Decide by watching the subjects in context.
- In a draft, [`space.jpg`](src/space.ts) compares the opening, action and landing for up to six story shots. The last two panels outline where the letters will land over the opening frame, then where they started over the landing frame. Look for a real detail in one of those spaces. When both are empty, try staging the shot closer to the action. The sheet selects one example per volume for up to five volumes, plus a contrasting example when available.

![Two sample shots traced at the opening and landing. The synth fills the earlier caption area. In the next shot the filmstrip takes the place of the caption.](docs/space.jpg)

In the first row the sampler display fills the old caption area. In the second the name settles where the landscape used to be. A filmstrip takes the place of the caption.

This review estimates the paper color from each image and excludes the new text when inspecting an old position. It skips uncertain backgrounds, missing lines and tiny changes. With no comparable poses it omits the sheet. The command suggests a review when empty moves recur across at least half of eight or more story shots in multiple volumes. It never blocks an export. An intentional pause, a full-bleed photograph or a drawn texture can mislead this test. Judge the sequence in motion.

### Visible text check

Start with two useful compositions. Decide what the viewer sees first and what the action reveals. Move the words to make space for the reveal, then hold the new arrangement long enough to read. A title can become a small label attached to a detail. Keep the letters visible in between. Fade in before travel or fade out after the reading hold.

Before writing any media, `npm run wrapped` and `npm run proof` draw all 900 frames per reel on a separate canvas. They report motion problems across the series together. Keep every frame reproducible from its time. `sequence` starts each shot at the first frame on or after the cue time. In a custom timeline use `startFrame(cue.at)` from [series.ts](src/series.ts) for the same rounding, even on decimal boundaries such as 8.3 seconds.

- The [text check](src/text-motion.ts) watches for missing frames and abrupt jumps from the beginning of each shot through its end, including the opener. The middle 76% must still show visible travel or proportional resizing. An entrance and exit alone cannot earn motion credit.
- A smooth trip out and back can leave the layout unchanged. The check compares the change from start to finish with the largest detour through an intermediate frame, using the visible position and size of each line. It checks both the middle 76% and the full shot. It flags a return that leaves a line near its starting pose, a lone headline that doubles back and a headline and caption that both retrace their paths. Short overshoots, curved paths, changes of scale and holds can all lead to a new composition.
- In reels of at least four cues, the check flags three quarters or more repeating a round trip on the same line, a vertical swap, moving a tight headline and caption together as one block, or using nearly identical progress curves for both lines. It also flags repeated centered lettering with the same guides and changes of scale, even when mirrored or retimed. Reconsider how the type makes space for the subject. Arbitrarily nudging the words makes the problem worse.
- The [series check](src/composition.ts) compares opening and landing positions across two or more story volumes with at least eight combined cues. It flags the same broad placement of a headline or caption at both ends in 60% or more of the scenes across multiple volumes. It also flags repeated framing when at least two thirds of story scenes keep the two lines in opposing upper and lower areas. This includes switching which line is on top. A vertical title, a word spanning the middle or moving a label alongside its subject can change the reading order. Both checks exclude openings and the stats finale. The fast storyboard warns on sampled positions. Proof and export use the visible lettering in the full timeline. Make the words part of each interaction instead of varying the offset of a repeated strip.
- The same two centered lines can recur above, below or around the picture. The check flags a repeated centerline across at least three quarters of eight or more story shots in multiple chapters when the size and position of both lines change little. A chapter can deliberately use symmetry. Across the series, give words different roles in the action. In the [field guide](examples/birdcall.ts) the title becomes a spine. In the [arena](examples/swish.ts) the title shares a scoreboard with the result. The check also catches a recurring split when both lines start near the center and move to opposite sides as the display type shrinks. It uses the same threshold across multiple story chapters. Mirroring a gesture preserves the repetition.
- Off-center lettering can still feel stationary. Across multiple chapters with at least eight stories, the proof checks whether both lines make only small adjustments in at least three quarters of the scenes. It considers the full range of position and size, including the middle. One line making room for the action can change the whole shot. [Try the mixer study](#let-the-action-reshape-the-page). It also compares motion with the size of the actual words. A short change of position can free the space of a narrow spine while leaving a wide banner almost where it was. The check looks for both lines doing very little in at least half the shots across multiple chapters and at least one doing so in four fifths of the edit.

- The finale has its own check. It flags a run of five or more scenes when at least four fifths keep the fact and its caption in opposite upper and lower bands. Compare the silhouette of each chart. Try bringing a value and its unit together and letting the subject fill one edge. The opening and the other films don't affect this check.
- Reordering a few layouts across a long series can still produce identical shots. At 24 or more story cues across at least four chapters, the checker compares both lines together at five points. A path counts as recurring when the centers stay within 54 pixels on both axes at every sample in at least four chapters and at least half the story chapters. It flags a rotation covering three quarters or more of the series. Use the cited examples to compare the actions. Keep a motif and design the geometry around each subject.
- The series check also looks for one straight, fixed-size move repeated from different origins, even with reflected directions or different easing. It requires at least 80% of the scenes to use straight slides on the same role and at least two thirds of the scenes to share a similar displacement across volumes. When it flags a line, look at the object and the words together. What took the place of the old line? What does it point to now? Changing just the angle, scale or easing misses the underlying problem.
- An edge can look fixed even when each shot uses different coordinates. The check flags a line confined to the same outer third in at least five sixths of story scenes **when the other line also keeps most of its space in at least half the series** across volumes. It compares each visible rectangle with its first pose, looking for more than half of their combined area in common throughout. See the [instant print](#let-an-object-carry-the-words) for a way to make space. The checks can identify repetition. Only a viewer can judge whether the result deserves the space.
- The [artwork check](src/art-motion.ts) looks for jumps of at least 260 px between adjacent frames within a shot. It compares transformed positions of repeated rectangles, circles, ellipses and placed images. It allows a fresh composition at each declared cut. Anchor decorations per shot or animate their entire path. This is a heuristic. Custom paths, changing draw groups and the content inside an image still need visual review.

Canvas `fillText`, `strokeText` and [drawText](src/typography.ts) are observed automatically. The check compares pixels before the draw, after it and at the end of the frame. It checks the survival of the letter edges as well as the ink. A foreground block that matches the text color can erase a word while preserving every pixel inside it.

For prominent opaque fills it also renders the glyphs in isolation. This catches letters that disappeared into a photo before they could register as visible ink. It measures each line separately and keeps the best pass of repeated text in a role, such as a label with a shadow. Drafts warn on a sampled loss. A line with less than 65% of its sampled interiors legible for four consecutive frames blocks the full check. Inspect small type, strokes, paths, lettering in footage and edge crops directly.

The check follows the product name or a prominent recurring line and looks for a second persistent line. For changing numbers, reflowing lines, custom paths or images of lettering, identify each role explicitly. Inside your `frame` callback, wrap just the drawing for each role in a synchronous call.

```ts
frame.trackText('headline', () => drawNumber(frame.ctx, value, numberPosition))
frame.trackText('caption', () => drawLabel(frame.ctx, label, labelPosition))
```

Keep backgrounds and other artwork outside those calls. For a group of native text draws the check measures the combined visible lettering separately from its backing strip. For paths and images it compares the whole drawing operation. If it flags a cue, compare the first and last frames, then scrub through the reported turn. Check for low contrast, clipping, artwork crossing the text or a skipped draw. A different final coordinate alone cannot make a move meaningful. Review the action at normal speed and ask what the text revealed or now labels. Standalone directors and template renders retain their existing behavior.

### CLI options

| Option | Effect |
| --- | --- |
| `--include-private` | Include accessible nonpublic histories in all totals and add a private count. Requires appropriate GitHub access. |
| `--pushes` | Count repositories and organizations with push or force-push activity by your account. This adds REST calls for every repository. |
| `--storyboard` | Sample the personal director with `--series --demo` before running a full proof. |
| `--series` | Check product coverage, the multi-reel edit, motion and supplied video scores. Included in `npm run wrapped`. |
| `--director FILE` | Run a trusted local TypeScript module that controls every poster and video frame. |
| `--config PATH` | Provide a handle, organization aliases and local data. The director receives this JSON as `config`. |
| `--cards-only` | Export the posters and ZIP without encoding videos. |
| `--require-music` | Require a distinct playable track per reel. Also check music on a series proof with `--cards-only`. |
| `--theme NAME` | In template mode, replace the top-level theme. |
| `--artwork FILE` | In template mode, load custom drawings for the illustration area. |
| `--demo` | Use deterministic fictional data, including private and push metrics. No GitHub requests. |

## Direct a film

![Eight original covers from the stand-alone artwork experiment](docs/preview.jpg)

Run `npm run demo:art -- --out art-demo` to see the [original stand-alone drawings](examples/director.ts). This experiment holds the type in place for long stretches. Use [the complete edit](examples/issue.ts) to study how lettering and action move together.

The [TypeScript API](src/director.ts) gives you an empty canvas for each poster and every frame. For a personal recap, follow the [series plan](#plan-a-personal-series). For an explicit standalone film or a rendering experiment, `npm start -- --director ./director.ts` supports individual films without chapter metadata.

This small director makes one poster and one continuous shot. Each ray uses a day of commit activity. Replace the drawing with any scene you like.

```ts
import type { Director, Surface } from './src/director.ts'

const direct: Director = ({ year, stats }) => {
  const peak = Math.max(1, ...stats.days)

  function draw({ ctx, width, height }: Surface, time: number) {
    ctx.fillStyle = '#150c36'
    ctx.fillRect(0, 0, width, height)
    ctx.translate(width / 2, height / 2)
    ctx.fillStyle = '#fffaff'
    ctx.font = 'bold 160px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(String(year), 0, 55)
    ctx.rotate(time * Math.PI * 2)
    stats.days.forEach((value, i) => {
      ctx.rotate(2 * Math.PI / stats.days.length)
      ctx.fillStyle = i % 7 ? '#42efdd' : '#ff69af'
      ctx.fillRect(275, 0, 220 * value / peak, 4)
    })
  }

  return [{
    posters: [surface => draw(surface, 0)],
    frame: surface => draw(surface, surface.progress),
  }]
}

export default direct
```

```sh
npm start -- --demo --director ./director.ts --out proof
```

- **Story inputs.** `year`, `handle`, `config`, the daily, monthly and hourly arrays in `stats.days`, `stats.months` and `stats.hours`, and `stats.projects`. `stats.private` and `stats.personalPrivateRepos` are available with consent, and `stats.repos` and `stats.orgs` with `--pushes`. Demo data includes all four. `facts` provides computed copy keyed by each entry's `stat`, including the streak and peak dates. The collector supplies aggregate activity only.
- **Peak dates and counts.** Read `const day = story.facts.find(f => f.stat === 'day')!`. `day.line1` is the date and `day.line2` is the number of commits. The month and hour work the same way. Storyboard, full motion checks and stats posters [warn](src/figures.ts) when a visible full label appears without the matching number in the same frame of the cue. Review the rendered card and film as well. Split words, illustrations, alternate date formats or independent numbers with the same value can fool the check.
- **Composition.** Return films in playback order. Each film has one `frame` callback and can have any number of independent `posters`. The poster count has no bearing on the edit. Use `ctx`, `width` and `height` from the callback. Coordinates start at the top left. The full surface resets between frames, including transforms, clipping and pixels. Paint an opaque background for video.
- **Timing.** Video callbacks also receive `frame` (0–899), `frames` (900), `fps` (30), `seconds` and `progress` (0–1 inclusive). Use the 1080 × 1920 canvas for a single take or build a timeline with cuts, overlaps, custom easing and transitions. Each 1080 × 1350 poster has its own drawing function.
- **Assets.** Setup and drawing callbacks can be asynchronous. Load fonts, approved images, textures or rendered layers once in setup. You can draw using [Canvas](https://github.com/Brooooooklyn/canvas) or composite frames from your own renderer. Only load trusted local code. A director runs with your CLI permissions. Config JSON cannot select an executable module.
- **Sound.** Return `music: 'music/track.wav'` on each film. Relative tracks resolve from the config directory when supplied, otherwise from the working directory. `--require-music` checks the films returned by the director. Use licensed material.

## Capture a public interface

An official product page can render a real screen in HTML, even if the image list is empty. Check the full page for a recognizable feature, then isolate the detail that demonstrates it. With `url` set to the verified canonical HTTPS address of a public page you may reuse, try one of these commands.

```sh
npm run capture -- "$url" --out page.png
npm run capture -- "$url" --width 480 --features --out views.png
npm run capture -- "$url" --width 480 --heading 'Version history' --out history.png
npm run capture -- "$url" --width 430 --selector 'main article:first-of-type' --out detail.png
```

`--features` writes the sheet to `views.png` and up to 12 full-size images to `views-01.png`, `views-02.png` and so on. It looks at the first 48 headings. Panels with sizeable media or several rows of detail appear first and carry a `DETAIL` label on the sheet only. This is a visual hint. Verify that the selected panel shows the actual product in use. Repeated headings, very tall regions and panels over six megapixels need a manual crop. Use a fresh filename for each set.

[Capture](src/capture.ts) uses a fresh browser context with no saved login. It needs Chrome or a local Playwright Chromium installation (`npx playwright-core install chromium`). It never clicks through a sign-in. Supply the final URL without a query or fragment. For a feature crop, replace `Version history` with a unique, visible heading from the page. Match the full accessible name, including case. The command looks around that heading for a single panel and its example. If the heading is missing or the crop is wrong, use `--selector` instead. It must match one visible element. Choose a viewport width from 360 to 1920 CSS pixels. Up to 1440, output is double resolution. Use a selector for pages over 42 megapixels.

Open every PNG. Check fonts, placeholders, consent banners and the accuracy of the content. Dynamic pages can be incomplete. Choose a tighter crop to exclude account details, addresses and device settings. Save the original privately and keep the sources and screenshots out of Git.

## Use real footage

Find the clip that shows what changes. Choose a brief interaction with a visible result and check for private details. If the source is a store listing or a web page, isolate the actual app first. An editor with one change selected tells a clearer story at phone size than a whole landing page shrunk into a device frame.

Use [showScreen](src/press.ts) to keep the full screenshot visible while it moves. Set a center, a maximum width and height, and a rotation. It preserves the source proportions and fits the rotated corners inside `bounds`. If a corner would leave the area it shifts the center inward. Place the screen directly on the page before other transforms. Leave room outside the bounds for any optional paper border and shadow.

```ts
import { footage } from './src/footage.ts'
import { showScreen } from './src/press.ts'
import { startFrame } from './src/series.ts'
import { stage } from './src/stage.ts'
import type { Frame } from './src/director.ts'

// Prepare once in your async director, outside the drawing loop.
const action = await footage('assets/demo.mp4', { start: 5.2, duration: 3, maxEdge: 1280 })
const camera = stage({
  editor: [
    [0, 546, 915, 956, 980, -4],
    [0.48, 507, 775, 868, 828, -1],
    [0.91, 435, 619, 712, 813, 3],
  ],
})

// Call from an async film.frame during the relevant cue.
async function closeUp({ ctx, frame }: Frame, cueTime: number) {
  const local = frame - startFrame(cueTime)
  const source = await action.frame(Math.min(local, action.frames - 1))
  const pose = camera(Math.min(1, local / (action.frames - 1)))
  const point = showScreen(ctx, source, pose.editor, {
    bounds: { x: 52, y: 198, width: 976, height: 1470 },
    border: { paper: '#fff3d4', ink: '#211718', margin: 12, line: 4 },
  })

  // Choose the actual location of the control in the source.
  const control = point(0.64, 0.41)
  ctx.beginPath()
  ctx.arc(control.x, control.y, 36, 0, Math.PI * 2)
  ctx.lineWidth = 6
  ctx.strokeStyle = '#ff532a'
  ctx.stroke()
}
```

The same `showScreen` call accepts a still from `loadImage`. With a static source, move a cursor or mark the changing state. Use the point locator to follow the selected detail through a tilt. Source positions run from 0 to 1. The returned coordinates are already rotated. Set separate bounds for the 4:5 print. Check occlusion from other layers and the legibility of UI labels yourself.

- [footage](src/footage.ts) decodes the chosen interval at 30 fps without sound. Frame numbers are local to the clip. Request them in any order, including for a poster. Draw the returned canvas immediately. The next frame reuses it. Give the subject enough time to finish. A clip that ends too soon raises an error.
- The helper keeps a lossless PNG sequence in memory with a 192 MiB limit per clip. Use short intervals. Lower `maxEdge` for busy footage. The default is 1280 pixels on the long side. Use the same source interval for storyboards and exports.
- Use `contain(ctx, screen, box)` for a complete interface, title screen or document. It preserves the aspect ratio and leaves unused space for the paper or a caption. Anchor it to the top with `{ y: 0 }` as a fourth argument. A returned point locator works for stills and moving clips alike. At `point(0, 0)` and `point(1, 1)` you have the actual corners of the image. Keep the important parts within the visible page after rotation and overlays.
- `cover` fills a box by cropping. Use it for detail shots, such as a close view of a texture or an instrument knob. At zoom 1 it already cuts the edges if the aspect ratios differ. For a title screen or a row of controls, move the whole image instead. The returned point locator works inside your current transform and reports whether a source point is in the crop.

For a screenshot with important labels at both edges, compose around the image. This example marks the selected action in the lower right. Read the actual screenshot to choose the point.

```ts
import { contain } from './src/footage.ts'

const point = contain(ctx, screen, { x: 70, y: 320, width: 940, height: 840 }, { y: 0 })
const action = point(0.82, 0.73)
ctx.beginPath()
ctx.arc(action.x, action.y, 34, 0, Math.PI * 2)
ctx.strokeStyle = '#ff5327'
ctx.lineWidth = 6
ctx.stroke()
```

## Typography

Choose lettering that fits each project. Test the actual name alongside the artwork, and check captions and figures at phone size. The [example director](examples/director.ts) registers these font files from the pinned development dependencies installed by `npm ci`.

| Scene | Typeface | Role |
| --- | --- | --- |
| Paper Radio | Shrikhand | Rounded lettering inspired by vintage radio ads |
| Night Drive | Racing Sans One | A forward lean for the racing title |
| Drift | DM Serif Display Italic | Curves that echo the moving waveform |
| Side B | Unbounded Black | Heavy lettering on a cassette spine |
| Activity and small labels | Space Grotesk Bold and Space Mono Bold | Figures, clock markings and tuning readouts |

The installed fonts also include Anton for tall display type and Barlow Condensed for narrow measures. The sentence on the instant print uses `@expo-google-fonts/barlow-condensed/600SemiBold/BarlowCondensed_600SemiBold.ttf`. For a heavier condensed title try the `800ExtraBold` cut or `@expo-google-fonts/anton/400Regular/Anton_400Regular.ttf`. These choices belong to the examples. A personal director can register its own licensed fonts with `GlobalFonts.registerFromPath`. Check the return value and use a distinct alias for each cut.

To register a specific cut on demand, use `import { face } from './src/faces.ts'`. Pass `face('racing')` or another returned family name to `title` or `drawText`. The available keys are `anton`, `barlow`, `barlowBold`, `dmSerif`, `dmSerifItalic`, `interTight`, `interTightHeavy`, `racing`, `shrikhand`, `spaceGrotesk`, `spaceMono` and `unbounded`. Choose a few with contrasting shapes and use a consistent supporting face to tie them together.

The optional [drawText helper](src/typography.ts) anchors the visible ink at a vertical center. It measures the words in the selected face and reduces the font size when necessary. `maxWidth` and `maxHeight` are upper bounds. Short text keeps its natural width. For a different shape, change the line breaks or choose a typeface with the desired proportions.

Both `title` and `drawText` accept an array of lines or a string containing `\n`. The words keep the breaks you choose as the camera moves. One measured size fits the whole block. Choose `gap` in em between the visible edges of adjacent lines. The default is `0.1`. Wrap the entire call in one `trackText` when the words form one title or caption.

```ts
import { drawText } from './src/typography.ts'

// Inside a drawing callback, after registering a typeface as "Album title".
drawText(ctx, title, width / 2, height * 0.2, {
  face: 'Album title',
  size: 220,
  maxWidth: width - 120,
  align: 'center',
  color: '#181818',
})
```

## Optional template workflow

Without `--director`, the CLI builds a stats reel and any project reels you configure. Run `npm run demo:template -- --out template-demo` to try the original layout. The card count, text fields, color roles, drawing area and automatic transitions below apply only to this path.

Use a local JSON file. This example uses a different palette on each card, a custom illustration on the opener and a local image on the second card.

```json
{
  "handle": "@example",
  "theme": "auto",
  "stats_theme": ["carbon", "matcha", "cabaret", "linen"],
  "stats_music": "music/finale.wav",
  "reels": [
    {
      "theme": ["saffron", "canopy"],
      "music": "music/guitar.wav",
      "cards": [
        {
          "title": "Paper Radio",
          "line1": "I built a tiny FM radio",
          "line2": "One dial. No menus.",
          "art": "radio"
        },
        {
          "title": "Drift",
          "line1": "I drew sound in motion",
          "line2": "A visualizer for live sets.",
          "image": "images/player.png"
        }
      ]
    }
  ]
}
```

Supply the image and tracks, then run this from the repository root. The example uses the radio drawing in [examples/artwork.ts](examples/artwork.ts).

```sh
npm start -- --config local.json --artwork examples/artwork.ts --pushes --require-music --out my-year
```

Media paths resolve relative to the config. Use the top-level `font` field for a local TrueType font. A 30-second reel accepts 1–8 cards. Try 5–7 for comfortable reading. The last reel covers stats.

### Edit to a soundtrack

Listen to each full track before timing the animation. To locate attacks in a score or the AAC in an existing reel, use local files in playback order.

```sh
npm run --silent accents -- music/first.wav music/second.wav
```

The [accent finder](src/accents.ts) checks the first 30 seconds, measures rising energy in three frequency bands and reports up to 24 possible accents per track. Each row lists matching zero-based frame numbers and cue times in seconds. Audition them. A prominent kick might mark the moment a light switches on inside a shot, while a musical rest gives a headline space to land. The command leaves the cut to you. The series planner warns when at least three story reels with four or more cues share almost identical timing across two thirds of the story volumes.

Use the music to move a specific detail. [`scoreMotion`](src/accents.ts) reads one local track at setup and returns a function you can sample in any order. Pass an absolute integer film frame, including when you seek to a poster. In a silent storyboard, omit this call and draw the meter at rest.

```ts
import type { ShotFrame } from './src/sequence.ts'
import { scoreMotion } from './src/accents.ts'

const meter = scoreMotion('music/first.wav', 1)

function signal({ ctx, height, frame }: ShotFrame) {
  const { bass, attack } = meter(frame)

  ctx.fillStyle = '#211421'
  ctx.fillRect(64, height - 70, 940 * bass, 6)
  ctx.fillStyle = '#f44929'
  ctx.fillRect(64, height - 76, 12 + 45 * attack, 18)
}
```

The `bass`, `middle` and `treble` readings are relative levels in the mono mix, normalized independently across this track. `attack` highlights a sudden rise in energy. They all decay smoothly from 1 toward 0 and read zero outside the film. Use these for light, tension or a meter. Time the main performance by ear. A loud moment alone gives a word no reason to jump.

Each row also has a `listenFor` list. It calls attention to several long gaps occupying at least three of the first eight seconds, or to repeating energy patterns across the bass, middle and upper bands. It checks for three cycles in 14 seconds, then looks for longer phrases across 25 seconds. This catches a four-bar groove at 120 BPM that takes eight seconds to repeat. Personal series proofs and exports print the same warnings before encoding. Play those parts in context and compare another arrangement. The hints describe dynamics. They cannot tell whether a repeated figure suits the scene, and they never reject a song.

The CLI uses local tracks. For personal videos, every supplied score is checked. `--require-music` also rejects missing tracks. The [audio check](src/audio.ts) decodes the first 30 seconds in stereo and rejects duplicates, short tracks, silent openings or endings and extended silence. It compares the power of the mono fold-down to the mean channel power. A loss of at least 6 dB across the mix or four consecutive active half-second blocks flags likely cancellation on phone speakers. Check stereo polarity and listen in mono before replacing or correcting a track.

FFmpeg trims long tracks, adjusts loudness and fades the ending. Each scored personal MP4 is decoded again to check duration, silence and mono compatibility after encoding. [Audition each score](AGENTS.md#score-by-ear) against the picture as well. The standalone template path can loop shorter tracks and checks for byte-identical copies, missing tracks and missing audio streams with `--require-music`. For a silent preview, omit the flag and soundtrack fields. Use media you have permission to share.

For accounts representing the same organization, set a lowercase top-level mapping such as `"aliases": {"old-lab": "new-lab"}`. This combines organization push counts and matching repository names for push metrics only.

## Themes

![Color samples for all 24 template themes](docs/themes.png)

Try `npm run demo:template -- --theme canopy --out green`. Choose `theme` on the whole recap, on a reel or on a card. The closest setting wins. Use `stats_theme` for the finale.

| Setting | Result |
| --- | --- |
| `"auto"` or omitted at the top level | Moves through all 24 palettes in a reproducible order across reels. |
| `"saffron"` | Uses the same family with alternating light and dark treatments. On a single card this selects the base palette. |
| `["mint", "plum", "linen"]` | Cycles through these exact palettes in order. A reel list starts on its first card. Use a single-item list to lock a look. |
| A five-color object | Applies your exact colors. Use six-digit hex and at least 4.5:1 contrast between ink and paper. |

```json
{
  "theme": {
    "paper": "#251319",
    "ink": "#fff2dc",
    "primary": "#ff9066",
    "secondary": "#ed4565",
    "highlight": "#fff5a8"
  }
}
```

## Template illustrations

To replace the illustration within the template, see [examples/artwork.ts](examples/artwork.ts). The [drawing helpers](src/paint.ts) are optional. For control of the entire frame, [write a director](#direct-a-film).

Create an ignored `artwork.ts` at the repository root. For example, these expanding rings trace a pulsing beacon.

```ts
import type { Artwork } from './src/types.ts'

export default {
  beacon({ ctx, t, colors }) {
    for (let i = 0; i < 6; i++) {
      const phase = (t + i / 6) % 1
      ctx.globalAlpha = 1 - phase
      ctx.strokeStyle = i % 2 ? colors.primary : colors.ink
      ctx.lineWidth = 6 + 14 * phase
      ctx.beginPath()
      ctx.arc(0, 0, 16 + 290 * phase, 0, Math.PI * 2)
      ctx.stroke()
    }
  },
} satisfies Artwork
```

Set `"art": "beacon"` on a card and pass `--artwork ./artwork.ts`. The module path resolves from your working directory. It runs with the same permissions as the CLI. Use only code you wrote or reviewed. JSON selects a named drawing and cannot load code.

- Draw synchronously into `ctx` on a 1080 × 640 stage centered at (0, 0). The stage runs from −540 to 540 horizontally and −320 to 320 vertically. The renderer handles text, backgrounds, timing and transitions.
- `t` runs from 0 to 1 across a scene. The PNG uses 0.36. Derive movement from time so a single frame renders consistently. Load assets once at module scope.
- `colors` contains the resolved palette. `days` and `months` are read-only commit totals. No names or commit messages are passed to drawings.
- Choose one of `art` or `motion`. An `image` can stand on its own or float above either. With none of these fields, the CLI supplies a decorative animation.
- To restyle computed stats, use a top-level object such as `"stats_design": {"streak": {"art": "beacon", "theme": "canopy"}}`. The keys are `commits`, `streak`, `day`, `month`, `hour`, `projects`, `pushes` and `private`. Overrides change the artwork and palette only. Optional stats still require the corresponding collection flags.

## Motion gallery

These studies are a sketchbook for inspiration. The optional template renderer also accepts all 55 by name, for example `"motion": "vinyl"`. The gallery uses fictional data. In a real recap, `orbit` and `calendar` reflect daily commits, `skyline` shows up to the last 48 days and `stairs` plots the 12 monthly totals. The other illustrations are decorative.

### Original collection

![wave, grid, tunnel, orbit, ribbon](docs/motion-classic.gif)

### Sound and instruments

![vinyl, mixer, scope, cassette, strings, keys, sonar, drums, sequencer, horns](docs/motion-sound.gif)

### Code and hardware

![circuit, terminal, brackets, lattice, stack, packets, gears, cursor, branches, scan](docs/motion-code.gif)

### Games and play

![pinball, racers, maze, paddle, cards, confetti, blocks, targets, sparks, checkers](docs/motion-games.gif)

### Nature and science

![helix, bloom, eclipse, tides, peaks, rain, warp, globe, flock, vortex](docs/motion-nature.gif)

### Graphic forms and data

![prism, fan, stairs, loom, pendulum, shutter, paper, hourglass, calendar, skyline](docs/motion-graphics.gif)

## Combine clips

Pass the output filename first, then the input videos in playback order. The command accepts 1080 × 1920 MP4 reels, keeps each clip's soundtrack, and fills missing audio with silence when needed. It encodes at 30 fps and refuses to overwrite an existing file.

```sh
npm run combine -- full.mp4 demo/reel-01.mp4 demo/reel-02.mp4
```

## What counts

- GitHub GraphQL supplies default-branch history for the authenticated author. Each full commit ID counts once across repositories, including merges. A commit visible in both public and private histories counts as public. Distinct hashes with equivalent patches remain separate.
- GitHub returns history since the start of the year. The collector filters the author timestamps in your time zone, so a December change amended in January still counts in December. Backdated commits, rewritten or deleted history, work outside the default branch and limited access can change the totals. Rebuilding an older year can require paging through newer commits.
- The active-day count and streak use consecutive local dates with at least one commit. Peak ties select the earliest date, month or hour.
- `stats.personalPrivateRepos` counts currently private, personally owned non-forks with an authored default-branch commit during the period. It excludes team repositories. Repository visibility cannot tell you whether the product shipped.
- New projects are currently public, personally owned non-forks created in the year among scanned repositories. A repository creation date does not establish a product launch or visibility change.
- Pushes use repository activity filtered by actor. GitHub may record an initial publish as branch creation. History retention and access can limit old results. A merged contribution alone doesn't establish a push.
- Large organizations can take several minutes or hit API quotas. Check `gh api rate_limit` and retry after reset or narrow the scope. Errors stop collection.

## Privacy and development

The activity collector keeps API responses in memory. The separate discovery command writes a local, public-only research file. It never requests commit messages. Generated stats omit names and links, but totals and activity patterns may still be sensitive. All custom text and images are visible in exports. Review each frame before posting. Keep your local config, media and outputs outside version control. The included ignore file allowlists the source files.

See [AGENTS.md](AGENTS.md) for a guided workflow, music prompts and verification steps.

The CLI runs TypeScript directly with `tsx` and lives in [src/cli.ts](src/cli.ts). GitHub collection, card copy, rendering and video concatenation live in separate modules under [src](src/). Tests in [test](test/) run without GitHub credentials.

| Command | Purpose |
| --- | --- |
| `npm run discover -- --year 2026` | Find public repositories, publishers and launch leads through GitHub |
| `npm run storefront -- APP_STORE_URL` | Find sibling apps for a verified public publisher |
| `npm run storyboard -- --out boards` | Compare the opening and landing compositions across the series |
| `npm run wrapped` | Validate and render your personal series from `local.json` and `director.ts` |
| `npm run proof -- --out proof` | Check the personal edit, motion and local scores with fictional activity and export review sheets |
| `npm run study -- shot.ts --against day --out shot.jpg` | Compare one local drawing and its print with a complete shot |
| `npm run demo` | Check and render two original films and twelve posters with the fictional director |
| `npm run demo:art` | Render the eight original stand-alone artwork studies |
| `npm run demo:template` | Exercise the optional template workflow with fictional data |
| `npm run gallery` | Rebuild the poster preview, swatches and six animated galleries with fictional data and FFmpeg |
| `npm run format` | Apply ESLint fixes, including blank lines and braces, then run Prettier |
| `npm run lint` | Check source and tests without changing them |
| `npm run format:check` | Check both ESLint and Prettier |
| `npm run typecheck` | Check source and tests with strict TypeScript |
| `npm test` | Run the Node.js tests |
| `npm run check` | Run type checks, style checks and tests |

## License

[MIT](LICENSE) covers the project code. The example fonts retain their own licenses, included in their respective `@expo-google-fonts` packages. Supply your own licensed media.
