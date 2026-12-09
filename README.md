# Lumorena: fictional pharma brand site on AEM Edge Delivery Services

Fictional pharma brand site on AEM Edge Delivery Services, built to get hands-on with EDS.

> **Fictional demo site. Not medical information.** Lumorena and Halvren Therapeutics are invented. Before using them I checked that neither matches or sounds like a real drug or pharma company (FDA NDC, Drugs@FDA and drug label data via openFDA, NIH RxNorm, and a web search).

## Live site

- Live: https://main--aem-edge-delivery-services-demo--zocum.aem.live/
- Preview: https://main--aem-edge-delivery-services-demo--zocum.aem.page/
- Pages: [Home](https://main--aem-edge-delivery-services-demo--zocum.aem.live/) · [Side effects & safety](https://main--aem-edge-delivery-services-demo--zocum.aem.live/side-effects) · [FAQ](https://main--aem-edge-delivery-services-demo--zocum.aem.live/faq)

<!-- TODO: screenshots (desktop + mobile) and the PageSpeed Insights result -->

## What's in here

Content is authored in **Document Authoring (da.live)**. Code is vanilla JS (ES modules) and CSS on top of the [AEM boilerplate](https://github.com/adobe/aem-boilerplate): no framework, no build step. Every block uses the boilerplate's own helpers (`loadFragment`, `buildBlock`, `getMetadata`, `toClassName`) and is scoped to its block class.

The target is **WCAG 2.2 AA**. Each block below lists the accessibility decisions it makes and the success criteria they address.

### `isi-tray`: Important Safety Information

US prescription drug sites must show the drug's risks alongside its benefits ("fair balance"). The usual pattern is the full ISI at the end of every page, plus a tray pinned to the bottom of the screen.

- **One source of truth.** The ISI is authored once as a fragment (`/fragments/isi`) and auto-blocked onto every page in `scripts.js`. A page can point to a different fragment with `isi` metadata, or opt out with `isi: off`.
- **Focus Not Obscured (2.4.11).** A fixed tray can hide the element a keyboard user just tabbed to. The page gets `scroll-padding-bottom` equal to the tray's collapsed height, so the browser never scrolls focus underneath it. The expanded tray closes when focus moves out of it. The boilerplate's fixed mobile header got the same treatment at the top (`scroll-padding-top`).
- **Disclosure semantics (4.1.2, 2.1.1).** The toggle is a real `<button>` with `aria-expanded` and `aria-controls`, and its name stays "Important Safety Information" in both states. Esc closes the tray and returns focus to the toggle. The tray is an `<aside>` placed *after* `<main>`, because a complementary landmark should be top level.
- **No half-read preview.** The collapsed preview is `inert`: links that are cut off can't take focus, and screen readers don't read half a sentence. The tray hides once the inline ISI is on screen (IntersectionObserver), so the information isn't repeated where it's already visible.
- **Reflow and resize (1.4.10, 1.4.4).** It works at 320 px. On short viewports (≤ 480 px tall, e.g. 200 % zoom on a laptop) the collapsed tray shows only its title bar.
- **No layout shift, reduced motion.** The tray is `position: fixed` and slides with `transform`, so CLS is 0. The slide is disabled for `prefers-reduced-motion`, and the tray doesn't print.

### `accordion`: FAQ

- **Heading + `<button aria-expanded>` rather than `<details>/<summary>`.** `<summary>` acts as a button and flattens any heading inside it, so FAQ questions inside `<details>` can't be headings. Screen reader users navigate an FAQ by heading, so every question here is a real heading (1.3.1) containing a button (4.1.2).
- **No skipped heading levels (1.3.1).** The question level is one below the nearest heading above the block (shared helper in `scripts/headings.js`).
- **Find-in-page still works.** `<details>` opens when the browser's find-in-page matches hidden text. Closed panels here use `hidden="until-found"`, and the `beforematch` event opens the matching item properly.
- 48 px tall targets (2.5.8). The chevron follows the text colour, so it also works in Windows high-contrast (forced colors) mode.

### `tabs`: side effects

- **WAI-ARIA APG tabs pattern** with automatic activation: `tablist` / `tab` / `tabpanel`, roving `tabindex` (one Tab stop), Left/Right arrows with wrap-around, Home and End (2.1.1, 4.1.2). The tablist is labelled by the heading above the block.
- Panels have `tabindex="0"`, so a panel with no links in it is still reachable with the keyboard.
- **The selected tab isn't shown by colour alone (1.4.1):** bold label, a 4 px bar and darker text. Tabs wrap onto a second row instead of scrolling sideways (1.4.10).
- **Without JavaScript:** EDS hides the whole `<body>` until its scripts run, so no block works with JS turned off. As a fallback, the block first builds plain headed sections and then turns them into tabs: if the tabs code fails, readers get the sections, and printing shows every panel with its heading. A block with a single row stays a plain section. A link to `#…-tab` opens that tab.

### Design: "evergreen & honey"

Deep evergreen for trust, sage-mist panels and soft teal-tinted shadows for calm, honey-gold only as decoration. Every text colour pair was checked before use: all pass AA (lowest: teal links on mist at 5.4:1). Links in running text are underlined (1.4.1), the hero keeps white text at 6.2:1 or better even over a pure white photo (1.4.3), and the current page in the nav is marked with `aria-current="page"` plus weight and a bar, not colour alone. Fonts are system humanist stacks: nothing to download, so no layout shift from font swapping.

### 404 page

One `h1`, the big "404" is decorative (`aria-hidden`), no ISI (an error page makes no product claims), and the "Go back" button is added before first paint so nothing shifts.

### Demo banner

"Fictional demo site. Not medical information." is added to every page in `loadEager`, before the page becomes visible (no layout shift). It sits between `<header>` and `<main>` as a labelled region.

## How authoring works

In EDS a block is a table in the document whose first row names the block. A table headed `Tabs` becomes `<div class="tabs">`, and `scripts/aem.js` loads `blocks/tabs/tabs.js` and `tabs.css` and calls their `decorate(block)`. The folder name is the registration.

| Page | Block table |
|---|---|
| `/side-effects` | `Tabs`, one row per tab: label \| content |
| `/faq` | `Accordion`, one row per question: question \| answer |
| `/fragments/isi` | no block: Heading 2 "Important Safety Information", then text, Heading 3 sub-sections and lists |

## EDS and "classic" AEM Sites

This project uses **Edge Delivery Services** with document-based authoring. Many AEM projects, especially long-running enterprise ones, use **AEM Sites** instead: components are HTL templates backed by Sling Models, front-end code is bundled into clientlibs (often through a `ui.frontend` webpack/Vite module), Core Components are extended and styled through the Style System, and authors place components from the page editor or Universal Editor.

The front-end skills carry over directly: accessible vanilla JS and CSS components, the ISI pattern, WCAG 2.2 and performance. In AEM Sites the same three components would be HTL components with clientlibs, and their behaviour and accessibility decisions would stay the same. This demo doesn't show HTL or clientlibs.

## Testing

- `npm run lint` (ESLint airbnb-base + Stylelint standard) is clean.
- Every block was tested in headless Chrome at 1440×900, 320×640 and 640×400 (≈ 200 % zoom on a laptop): axe-core with 0 violations; a full Tab and Shift+Tab walk checking that no focused element is hidden behind the tray or the header; keyboard interaction for every key in each pattern; reflow; duplicate IDs; layout shift.
<!-- TODO: PageSpeed Insights (mobile + desktop) on .aem.live, axe CLI per page, VoiceOver check -->

## Run it locally

Requires Node 18 or later.

```sh
npm ci
npm install -g @adobe/aem-cli
aem up            # http://localhost:3000, local code with previewed content
npm run lint
```

## How this was built

Built with Claude Code as my pair programmer.
