# Bubesh R: portfolio

Live at https://bubesh27.github.io/

Static portfolio site: plain HTML, CSS and JavaScript, no build step and no dependencies.

- `index.html`: all content
- `style.css`: design, colour themes and layout
- `tools.js`: the four workbench tools (see below)
- `script.js`: menu, theme picker, scroll reveals, process tracker, SAP flow walkthrough, "Ask me like a client" picker, 1-minute summary, copy-email
- `assets/`: resume PDF, `photo.jpg` (hero portrait, 600 × 680) and `og.png` (link preview image, 1200 × 630)

## Browser features used

Each one has a fallback, so older browsers still get a working page.

| Feature | Used for | Fallback |
|---|---|---|
| View Transitions API | circular wipe when switching theme | instant switch |
| Popover API and CSS anchor positioning | theme picker that opens under its button | script toggles the panel; it sits under the nav |
| `color-mix()` | shadows, tape and glows tinted from each theme's colours | n/a (widely supported) |
| Scroll-driven animations (`animation-timeline`) | reading progress bar, no JavaScript | script.js updates it on scroll |
| Invoker commands (`command`, `commandfor`) and `closedby` | open and close the summary dialog without JavaScript | script.js adds the same behaviour |
| `<dialog>`, `@starting-style`, `:has()` | summary pop-up, its entrance, print only the summary | plain dialog |
| `text-wrap: balance / pretty` | even headline and paragraph wrapping | normal wrapping |
| Native CSS nesting | one block per theme world | the page keeps its themed colours without the extra layout |
| `offset-path`, `mask`, `font-size-adjust` | butterflies, flower icons, handwriting sizes | butterflies sit still; icons and sizes fall back to defaults |

## Themes are worlds

Five themes, plus **Auto**, which follows the visitor's device (light or dark). The choice is remembered. Each theme is its own place, not just its own colours:

| Theme | World | Type | Shapes and layout | Graphics and motion |
|---|---|---|---|---|
| Light | Whiteboard | Bricolage Grotesque | hard offset shadows, two-column hero | doodles draw themselves, a paper plane crosses the hero, highlighter swipes under headings |
| Dark | Chalkboard in a wooden frame | Caveat | dashed chalk borders with hand-drawn wobbly corners, hero and headings centred | chalk dust, headings are written on, chalk underlines, chalk doodles |
| Solar | Sunrise | Fraunces | pill buttons and nav, soft warm shadows, arched photo board, wave dividers | a sun that climbs and sets as you scroll, a sky that shifts dawn to dusk, clouds, birds, hills, rising sparks, shimmering name |
| Midnight | Night sky | Space Grotesk | glass cards with gradient borders, nav as a bottom dock, hero mirrored | starfield with parallax and shooting stars, aurora, moon, ringed planet, constellation, orbit rings with satellites, glowing headings |
| Blossom | Paper garden | DM Serif Display and Nunito | stitched dashed borders, washi-tape corners, pebble-shaped board, centred timeline for the process, two-column skills | falling petals, swaying blossom branches, butterflies flying on a path, drifting blobs, flowers bloom on headings, cards wiggle on hover |

Some words change too: each world has its own greeting, captions and sign-off. The facts never change.

How it is built:

- Colours, border style, corner roundness, shadow style and typeface are tokens at the top of `style.css`. A theme sets them, and most of the page follows.
- Layout and graphics live in one nested block per theme near the end of `style.css`. Hero scenery is one `<div class="sc sc-NAME">` per theme in `index.html`, and only the active one is shown.
- `initFx` in `script.js` draws the moving particles on one canvas: chalk dust, sparks, stars, petals. It pauses when the tab is hidden and uses fewer particles on phones.
- A theme's typefaces load only when it is picked (or when the picker opens), so the first visit downloads just the active theme's fonts.
- Flavour copy is `<span class="t-light|t-dark|t-solar|t-midnight|t-blossom">`; only the active theme's span shows.

To add a theme: copy a `[data-theme="..."]` token block, add a nested world block and a scenery layer, and add an option to the picker.

Reduced-motion visitors get the final, still version of every world: no canvas, no drawing, flying, drifting or wipes. Without JavaScript the page shows the Light world with everything drawn.

## Workbench tools

Four working prototypes open from the cards in the Workbench section. They run entirely in the browser: nothing pasted or uploaded is sent anywhere. They are rule-based, not an AI model, and are written generically so they suit any company. Each one's settings are plain data at the top of `tools.js`.

| Tool | What it does | Where to adapt it |
|---|---|---|
| DTW template checker | Checks a pasted or uploaded CSV before import: missing or misspelt headings, empty required values, wrong numbers, dates and emails, too-long values, bad codes and duplicates. Gives a plain fix for each and a downloadable list. | `TEMPLATES` (columns, types, limits), or pick "Custom" and type your own columns |
| Notes to FDD | Turns workshop notes into user stories, acceptance criteria, rules, a process flow, test scenarios and open questions, with a standard / configuration / development hint for each need. Copy or download as Markdown. | `ROLES`, `FIT_HINTS` |
| Ask SAP B1 in plain English | Turns a question into a read-only SQL query (SQL Server or HANA) and explains each clause. Covers customers, vendors, items, invoices, orders, deliveries and payments, with dates, amounts and names. | `ENTITIES`, `ENT_WORDS`, `DIALECTS` |
| End-user help assistant | Answers "How do I...?" from how-to notes, says so when it does not know, and accepts a company's own training notes pasted in the page. | `KB` |

When a question or note is not understood, each tool says so instead of guessing. Tests: `tests/bubesh-v4.mjs`.

## Deploy

GitHub Pages, branch `main`, folder `/ (root)`.
