# Bubesh R: portfolio

Live at https://bubesh27.github.io/

Static portfolio site: plain HTML, CSS and JavaScript, no build step and no dependencies.

- `index.html`: all content
- `style.css`: design, colour themes and layout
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

## Colour themes

Five themes, plus **Auto**, which follows the visitor's device (light or dark). The choice is remembered.

| Theme | Feel |
|---|---|
| Light | whiteboard, teal and coral (default) |
| Dark | chalkboard after hours |
| Solar | sunrise amber and burnt orange |
| Midnight | deep navy, sky blue and pink |
| Blossom | soft pink, berry and peach |

Every colour on the page, including notes, buttons, diagrams, shadows, the reading bar, the browser bar and the tab icon, comes from the theme tokens at the top of `style.css`. To add a theme, copy one `[data-theme="..."]` block, change the values, and add a matching option to the picker in `index.html`. Reduced-motion users get no wipes, walks or moving strip.

## Deploy

GitHub Pages, branch `main`, folder `/ (root)`.
