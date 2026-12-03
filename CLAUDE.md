# Kid Call: working notes for Claude

A phone listens to a lost kid's call in the kidding pen, compares it with calls already recorded
for each kid, and suggests (or refuses to suggest) which kid it is. The handler confirms the kid
independently, then the notebook shows its dam from the farm record. The field question: does this
get kid and dam back together faster, without wrong pairings?

Stage: Research prototype, field study pending. Everything measured so far is on generated
(synthetic) tones; zero real goats. Read `README.md` first, then `integration/README.md` and
`website/products/kid-call/kit/protocol.html` (the field protocol).

Live page: https://oasisagritech.org/products/kid-call/

## First farm visit pack

`website/products/kid-call/kit/visit.html` is the one-person plan for the first real herd test
(Hicham does it alone; no herd lined up yet as of 2026-12-02). With it: `kit/call-log.html`
(printable, two days, fold-under answer strip) and `kit/farm-request.html` (Arabic + English
letter; no payment or equipment promised). Farm audio goes in `Documents\kid-call-visits\`,
never in this repo. Design: `docs/superpowers/specs/2026-12-02-first-farm-visit-pack-design.md`.
`tests/kit-pages.test.cjs` checks kit nav, links and key wording.

## How the site is served

- The product page and kit (`website/products/kid-call/`) are served by this repo's **own**
  Cloudflare Worker `oasis-kid-call` (`wrangler.json`, routes `/products/kid-call*` on apex and www).
  Deploy = `npx wrangler deploy` from the repo root. Ask Hicham first.
- The **homepage card** for Kid Call is not here: it comes from the Drumline overlay Worker
  (`C:\Users\hadda\code\oasis-drumline\website\worker\src\index.js`, `KID_CALL` and `KID_VISUAL`),
  which adds Kid Call to `/data/products.json` and its picture to `/assets/js/home.js`.
  Changing the card text means editing and deploying the Drumline Worker, not this repo.
- Line endings: the live files match the repo exactly once Windows CRLF vs LF is ignored
  (checked 2026-12-02). Compare with `tr -d '\r'` on both sides.

## Checks

```powershell
node --test tests/engine.test.cjs   # 11 tests
node scripts/demo.cjs               # synthetic bench: 32 queries, 20 accepted, 14 correct, 6 false accepts
node tests/browser.cjs              # headless Edge workflow test
node scripts/serve.cjs              # local lab at http://127.0.0.1:8765/products/kid-call/
```

Never commit partner audio, private exports, consent records or farm records (`private/` and
`kid-call-field-v1-*.json` are git-ignored).

## Owner and priorities (all Oasis Agritech projects)

- Owner: Hicham Haddad (GitHub `oasisagritech`). He is not a programmer: explain in plain
  words and lead with what it means on the farm.
- Projects are for Egyptian farms, built cheap and simple first, offline, with no paid cloud services.
- Ask before anything public or outward: merging or pushing to `main`, deploying the website,
  changing GitHub settings, buying anything.
- Commit email: `227237375+oasisagritech@users.noreply.github.com`. Never commit the personal email.

## Where things live

| What | Where |
|---|---|
| This repo on this PC | `C:\Users\hadda\code\oasis-kid-call` (nightly Drive copy via `C:\Users\hadda\code\backup_to_drive.py`) |
| Homepage card overlay | `C:\Users\hadda\code\oasis-drumline\website\worker` (Worker `oasis-drumline`) |
| Main site source | `C:\Users\hadda\code\oasisagritech-site`, Worker `oasis-agritech-project-catalog` |
| Other products | oasis-chicken-sounds-monitoring, oasis-fish-monitoring, ptadsp-observation-tools, oasis-drumline, oasis-camel-curd-optics, oasis-wool-ridge, oasis-hatch-listener, oasis-pivoteye (folder `pivoteye`), all under `C:\Users\hadda\code\` |

Cloud "project threads" on claude.ai may open pull requests from `claude/project-thread-*`
branches. Check open PRs before changing the same files.
