# Bubesh R: portfolio

Live at https://bubesh27.github.io/

Static portfolio site: plain HTML, CSS and JavaScript, no build step and no dependencies.

- `index.html`: all content
- `style.css`: whiteboard design, chalkboard theme and layout
- `script.js`: menu, theme switch, scroll reveals, process tracker, SAP flow walkthrough, "Ask me like a client" picker, 1-minute summary, copy-email
- `assets/`: resume PDF, `photo.jpg` (hero portrait, 600 × 680) and `og.png` (link preview image, 1200 × 630)

## Browser features used

Each one has a fallback, so older browsers still get a working page.

| Feature | Used for | Fallback |
|---|---|---|
| View Transitions API | circular wipe when switching whiteboard / chalkboard | instant switch |
| Scroll-driven animations (`animation-timeline`) | reading progress bar, no JavaScript | script.js updates it on scroll |
| Invoker commands (`command`, `commandfor`) and `closedby` | open and close the summary dialog without JavaScript | script.js adds the same behaviour |
| `<dialog>`, `@starting-style`, `:has()` | summary pop-up, its entrance, print only the summary | plain dialog |
| `text-wrap: balance / pretty` | even headline and paragraph wrapping | normal wrapping |

The theme follows the visitor's system setting until they pick one, and the choice is remembered. Reduced-motion users get no wipes, walks or moving strip.

## Deploy

GitHub Pages, branch `main`, folder `/ (root)`.
