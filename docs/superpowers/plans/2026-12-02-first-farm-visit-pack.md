# First Farm Visit Pack Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a one-person first farm visit page, a printable call log and a bilingual farm request letter to the Kid Call kit.

**Architecture:** Three new static HTML pages in `website/products/kid-call/kit/` using the existing `kit.css` (plus a few added rules), linked from every kit page, the product page and the README. A new `node:test` file checks structure and links.

**Tech Stack:** Static HTML/CSS, Node 22+ `node:test`, existing headless browser check.

**Spec:** `docs/superpowers/specs/2026-12-02-first-farm-visit-pack-design.md`

## Global Constraints

- No build step, no new libraries or fonts; no change to `engine.js`, `field.js`, `app.js`, `session-report.cjs`.
- Kit nav on every kit page, in order: `visit.html` "First visit", `index.html` "Field kit", `protocol.html` "Protocol", `cards.html` "Trial cards".
- Recording limit stated on the page: under 3 minutes, at most 180 seconds and 20 MiB per file.
- Private data folder named on the page: `C:\Users\hadda\Documents\kid-call-visits\visit-1\` (shown generically as `Documents\kid-call-visits\visit-1`).
- Farm letter: no payment, no free equipment promised. Arabic section `lang="ar" dir="rtl"`.
- Commits on branch `first-farm-visit`, email `227237375+oasisagritech@users.noreply.github.com`. No push or deploy without Hicham.

## Review Focus

- Printing the call log or letter from Edge: each must fit one A4 page per sheet, no site header. Checked by eye in print preview (Task 4).
- Phone width 375 px: no horizontal scroll on the three new pages (`tests/browser.cjs` covers widths if pages are linked; checked by eye too).
- Arabic text renders right-to-left with correct punctuation; checked by eye, and flagged to Hicham for a native read.
- Relative links from the new pages (`../index.html`, `../field` notebook anchor) resolve both locally and on the live site: covered by the link test in Task 1.
- Dark screen theme: new elements (fold strip, tick boxes) stay readable in the screen colors and print black on white.

---

### Task 1: Page checks test

**Files:** Create `tests/kit-pages.test.cjs`

- [ ] Tests (node:test, read files from `website/products/kid-call/kit/`):
  - `visit, call-log and farm-request pages exist with a <title> ending "| Kid Call · Oasis Agritech"`
  - `every kit page nav lists visit, index, protocol, cards in that order`
  - `every relative href in kit pages points to an existing file` (strip `#…`; resolve against the page's folder; ignore `http`, `mailto`)
  - `visit page states the 180-second limit, the private folder and the go/stop rules` (contains `180`, `kid-call-visits`, `fewer than half`, `fewer than 3`)
  - `farm request has an Arabic section` (`lang="ar"` and `dir="rtl"`) `and promises no payment or equipment` (no match for /pay|free (kit|equipment)/i in the English part)
  - `call log has a fold-under answer column and Sure / Maybe / Couldn't tell`
  - `product page and README link to kit/visit.html`
- [ ] Run `node --test tests/kit-pages.test.cjs`: expect FAIL (files missing).
- [ ] Commit.

### Task 2: Visit page and nav

**Files:** Create `kit/visit.html`; modify nav in `kit/index.html`, `kit/protocol.html`, `kit/cards.html`; link from the "Cheapest test" callout in `kit/index.html`.

- [ ] Write `visit.html` with sections from spec §1 (What this visit answers + go/stop tables, Find a farm, Before you go, Day 1, Day 2, After the visit, Decide).
- [ ] Update the three nav blocks.
- [ ] Run Task 1 tests: nav and visit tests pass.
- [ ] Commit.

### Task 3: Call log and farm letter

**Files:** Create `kit/call-log.html`, `kit/farm-request.html`; append print/screen rules to `kit/kit.css`.

- [ ] Call log: screen intro + print button; one `.sheet` per day (Day 1, Day 2), header fields, 22 rows, fold-under column `.fold` with dashed left border, totals line.
- [ ] Farm letter: screen intro + print button; Arabic `.sheet` then English `.sheet`, content per spec §3, signature/date/deletion-date fields.
- [ ] Run Task 1 tests: all pass except product page/README.
- [ ] Commit.

### Task 4: Links, docs, full verification

**Files:** Modify `website/products/kid-call/index.html` (Build row), `README.md`, `CLAUDE.md`.

- [ ] Add the links; run `node --test tests/` (engine + kit pages) and `node tests/browser.cjs`: all pass.
- [ ] Serve locally, check the three pages at desktop and 375 px, and print preview of call log and letter.
- [ ] Commit.
