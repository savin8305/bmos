# BizMemory — Visual Documentation

A self-contained, animated documentation site for **Business Memory OS (BizMemory)**.
Zero dependencies, zero build step — just static HTML, CSS, and vanilla JS.

## How to view it

**Easiest:** double-click `index.html` (or open it in any browser). Everything works over `file://`.

**Or serve it** (nicer URLs, no CDN-font caveats):

```bash
# from this folder
npx serve .          # then open the printed http://localhost:3000
# or
python -m http.server 8080   # then open http://localhost:8080
```

## What's inside

A 36-page guide across six sections, reachable from the left sidebar or `⌘K` search:

| Section | Pages |
| --- | --- |
| **Orientation** | What it is · the problem · how it works · architecture · who it's for |
| **Quick Setup** | 5-minute quick start · choosing an LLM · database · verify & deploy |
| **Complete Tutorial** | 8 hands-on walkthroughs (onboarding → foresight) |
| **Module Reference** | All 18 intelligence modules, with the real algorithms and routes |
| **Operations & Value** | Security & multi-tenancy · ROI · troubleshooting & FAQ |

## Features

- **16 animated SVG diagrams** (knowledge graph, extraction pipeline, trust flow, agent lifecycle, risk gauge, audit chain, predictions, continuity, providers, and more) — pure CSS + SMIL, no libraries.
- **Light / dark theme** toggle (top-right), persisted.
- **Full-text search** across every page (`⌘K`).
- Scroll-reveal animations, animated counters, scroll progress, an "on this page" mini-TOC, and a responsive sidebar.

## Files

- `index.html` — the shell (top bar, sidebar, content area, search).
- `styles.css` — the complete design system + animations.
- `diagrams.js` — the animated SVG diagram engine (`window.DIAGRAMS`).
- `app.js` — the router, block renderer, search, theme, and interactions.
- `content/` — all page content as structured data; each `NN-*.js` registers one section.

To edit a page, find its block array in the relevant `content/*.js` file and adjust the data — no rebuild needed, just refresh.
