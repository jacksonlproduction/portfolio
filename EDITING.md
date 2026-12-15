# Editing the site

Everything that's placeholder lives in a few small files. You never need to touch the animation code.

## Projects (hero reel + Selected Work)
Selected Work shows the projects marked `top: true`, up to four (the one marked `featured: true` goes full width and, with four, the other three sit side by side). Card numbers count what's showing, so a filtered list always starts at 01. Every project (the top picks included, so each filter shows everything of that kind) sits underneath in the "More work" strip: one sideways row with its own filter chips and arrows (drag it with the mouse, swipe it on a phone), ending in a "See all work" tile that opens the All work page. New projects in `projects.js` appear in the strip automatically, in the same order.

`assets/js/projects.js` — one line per project.

| Field | What to put |
| --- | --- |
| `title`, `kind` | Shown on the reel frames, cards and player. `kind` also creates the filter chips (they appear once there are two or more kinds). |
| `featured` | `true` shows it as a full-width card. Keep featured projects at the top of the list. |
| `stat` | Optional proof point, e.g. `160K views on TikTok`. Shows as a badge on the card, on the reel frame and in the player. |
| `blurb` | Optional. A one-line pitch shown under the title in the video player. |
| `client` | Optional. Who it was for, shown next to the kind, e.g. "Carlsbad High Football · Hype edit". |
| `year`, `length` | Optional. Leave them `''` and they're hidden. |
| `youtube` | The video ID from the link: `youtube.com/watch?v=`**`ID`**, `youtu.be/`**`ID`** or `youtube.com/shorts/`**`ID`**. Clicking plays it, and the YouTube thumbnail is used automatically. |
| `vertical` | `true` for Shorts / 9:16 videos — they get a phone-shaped frame and a tall player. |
| `poster` | Optional still image instead of the YouTube thumbnail, e.g. `assets/img/projects/kids-for-peace.jpg`. |
| `preview` | Optional short silent loop (3–6s, ~720p `.mp4`). Without one, hovering a card (or the front reel frame) on desktop plays the YouTube video itself, muted. |
| `tint` | Two colours for the backdrop while the thumbnail loads. |

Order in the file = order on the reel and in the grid. With fewer than 9 projects, the reel repeats them around the loop.

## About (photo fan + bio)
In `index.html`, search for `about-fan`. The five polaroids sit in a fan that spreads apart on hover (a swipeable row on phones); `--k` on each one is its place in the fan, from `-2` (left) to `2` (right), and `--k2` is that number squared.
- Photos: put images in `assets/img/scrapbook/` and add `<img src="assets/img/scrapbook/your-photo.jpg" alt="what's in it">` inside a `.snap-photo` div (you can delete the `ph-label` span).
- The portrait next to the bio is `assets/img/scrapbook/about-me.jpg` (cropped from the original in `assets/img/src/`); search `about-portrait` in `index.html` to change it. Phone photos in HEIC need converting to JPG first; browsers can't show HEIC.
- The fan shows seven photos, left to right: gimbal, New York skyline, Blueface selfie, Mike Sherm stage, filming Blueface, golden hour, hot seat (`--k` runs -3 to 3, `--k2` is its square); originals are in `assets/img/src/`. Cardiff and Vista polaroids are ready but commented out in `index.html` until `assets/img/scrapbook/cardiff.jpg` and `assets/img/scrapbook/vista-muay-thai.jpg` exist. Polaroids with the `bw` class show the photo in black and white with heavier film grain. Nudge the crop with `object-position` on the `<img>`.
- Captions are the `<figcaption>` text. Wrap a place name in `<span class="loc">` to set it as a small spaced-out location line. **Don't use numbers in captions** — see the font note below.
- Bio text, the quick facts (city, year, etc.) and the "Shoots on" kit line are just above the photo fan.

## Contact
- The form is the only way to get in touch: there's no email address on the site. Social links sit under "Follow the work" as places to see more.
- Form: only a name and an email *or* phone number are required; budget, date and location are tucked under "Add budget, date or location". What someone types is kept in their browser until they send it, and "Want one like this?" in the video player jumps to the form with that project's type picked.
- Sending: messages go through Formspree (form `mnpjdbba`) to the inbox on your Formspree account. Change the notification email, see past messages or adjust spam settings at formspree.io. The endpoint is `FORM_ENDPOINT` at the top of `assets/js/contact.js`.
- Social links (Instagram, TikTok, YouTube) are in the contact section and the phone menu in `index.html`.

## Signature intro
On a visitor's first page load, "JL" writes itself in the hero with the slogan underneath, then glides into the nav logo. It plays once per visit, and any scroll, click or key press skips it. To change the slogan, search `assets/js/intro.js` for `Every frame, on purpose.` (no numbers: it's not in the script font, but keep it short so it stays on one line).

## Headline copy
Hero: search `index.html` for `hit harder`. Work, About and Contact intros are right under each section's heading.

## Fonts — before launch
- **Aston Script is a demo file.** It replaces numbers with an "Aston" watermark, which is why nothing set in the script font contains digits. Buy the full licence and replace `fonts/src/Aston Script.ttf`, then regenerate `fonts/aston-script.woff2`.
- **Bidena** isn't used anymore (originals kept in `fonts/src/`).
- Webfont licences: make sure each font's licence allows use on a website.

## Previewing locally
From the repo folder run `python3 -m http.server` and open http://localhost:8000.

## Business page (/carlsbad-videographer)
`carlsbad-videographer.html` is the landing page for local business clients ("Video for Businesses" in the nav and phone menu). The three project cards are written straight into the HTML (title, client/kind and a caption each) so search engines can read them; clicking one opens the site's video player. To swap a project, change its `data-yt` (the YouTube ID, which must also be in `projects.js`), thumbnail links, title and caption. The quote form at the bottom is the same Formspree form as the homepage.

## "How did you hear about me?"
Optional chips on both forms (ChatGPT, Google, Instagram, Referral, Other). The answer arrives in the Formspree email as `heard_about`; it's left out when blank. Each message also says which `page` it was sent from.

## Search engines
- `build.sh` runs `tools/prerender.js`, which writes the project titles and captions from `projects.js` into the homepage and /work HTML (the cards themselves are drawn by JavaScript, which many crawlers don't run).
- `404.html` makes unknown addresses return a real "not found" (without it, Cloudflare Pages answers every address with the homepage).
- `robots.txt` allows everything and names OAI-SearchBot (ChatGPT search) explicitly; `sitemap.xml` lists the three pages.
