# First farm visit pack: design

Date: 2026-12-02. Owner: Hicham Haddad. Status: draft for approval.

## Why

Kid Call has only been tested on computer-made tones. The next step is one small trial with real
goats, but no herd is lined up yet. Hicham wants **everything ready in advance**, so that the
week a goat farm says yes he can go, record, and get an answer without more preparation.

Hicham will do the visit **alone** (he holds the phone and fills in the cards). He reads English.
The farm owner will be Egyptian and should get the request in Arabic.

## What the first visit must answer

The existing protocol already names the first question, and this pack keeps it:

1. **Can a person standing in the pen tell which kid made each call?** If not, the whole idea
   stops here, before any microphone is bought. Better sound cannot fix a wrong label.
2. **Are there enough clean, single calls per kid** to enrol a kid in the notebook?
3. Only if 1 and 2 pass: **on a second day, does the notebook pick the right kid, or say
   "uncertain", and does it refuse the "stranger" kid it never heard?**

It is a feasibility check, too small to measure accuracy. The page must say so.

## Goals

- One new public page, **First farm visit** (`website/products/kid-call/kit/visit.html`), that a
  single person can follow from "find a farm" to "decide whether to continue".
- One printable **call log** for one person, simpler than the current enrolment and trial cards.
- One printable **farm request letter**, Arabic with an English copy, to hand to the farm owner.
- Clear **go / stop rules** in plain numbers, written down before any data is seen.
- Clear **after-the-visit steps** on the laptop, using the notebook and report script that
  already exist.

## Non-goals

- No change to the signal engine, the field notebook or the report script.
- No buying of microphones or other parts.
- Not the later randomised reunion trial described in the protocol. That stays as written.
- No regeneration of `cards.pdf`. The new pages print cleanly from the browser instead.

## Anti-goals (would count as failure even if the pages work)

- Anything that asks Hicham to separate, move, hold or call a kid to get a recording, or that
  delays normal care.
- Promises in the farm letter that Oasis Agritech has not agreed to (no free equipment, no payment).
- Reporting an accuracy number from a handful of calls as if it were a result.
- Farm names, owner names, tag numbers or recordings ending up in the public repository.

## Approaches considered

| Approach | Trade-off |
|---|---|
| A. Private folder in the repo only | Fast and private, but only on one PC and invisible to partners. |
| **B. New page in the public Kid Call kit (chosen)** | Matches the open build kits of the other Oasis products; a farmer can be sent a link; needs one website deploy (Hicham approves first). |
| C. Shared editable document | Easy to edit on the go, but drifts out of step with the site and its cards. |

Hicham asked Claude to decide; Claude chose **B**.

## The pack

### 1. `kit/visit.html`: First farm visit (new page)

Same look and header as the other kit pages (`kit.css`, nav). Nav on all kit pages gains a
fourth link, **First visit**, placed first. Sections:

1. **What this visit answers.** The three questions above and the go / stop rules (section 5).
2. **Find a farm.** What to look for: kids born in the last 1 to 3 weeks or due within a month;
   kids already ear-tagged or otherwise identified, with a birth record linking kid to mother;
   an owner or worker who is in the pen anyway for routine care; at least 4 kids, a twin pair
   if possible. Link to the farm request letter.
3. **Before you go (the night before).** Checklist:
   - Phone charged; built-in voice recorder set to its highest quality; cloud sync off for
     recordings; airplane mode not needed but no calls during recording.
   - **Bench test at home:** record 10 seconds (quiet, a word, quiet), copy it to the laptop,
     open the notebook with `node scripts/serve.cjs` and import the file. If it will not open,
     change the recorder format before the visit.
   - Print 2 call logs (one per day), the farm letter (two copies: one to keep, one signed for
     the farm), a pencil, a watch or the phone clock showing seconds.
4. **Day 1 (about 2 hours, during routine care).**
   - Owner signs the letter. Agree which 4 kids. Write each kid's tag and mother on the call log
     header, from the farm's record, checked with the worker. Choose one kid (not a twin of the
     others if possible) as the **stranger**: record nothing of it on Day 1.
   - Stand where you would normally stand, about 1 to 2 m away. Keep **each recording under
     3 minutes** (the notebook accepts at most 180 seconds and 20 MiB per file): start a new one
     when the kids are active, stop when they go quiet. Each time a kid calls, note the phone's elapsed time, which kid, and how sure you were:
     **Sure / Maybe / Couldn't tell**, plus "overlap" or "noise" if present.
   - Aim for at least 5 calls marked **Sure** for each of the 3 enrolled kids. Never prompt a call.
   - Count silence and failures too; they matter.
5. **Day 2 (a different day, 2 to 7 days later).** Same 4 kids including the stranger. Same way
   of recording. On this day, write the kid's tag on the **fold-under strip** of the call log,
   not in the visible column, so the answer stays hidden until after the notebook guesses.
6. **After the visit, on the laptop.** Numbered steps:
   - Copy recordings into a private folder **outside** the code folder:
     `C:\Users\hadda\Documents\kid-call-visits\visit-1\`. (The code folder is copied to Google
     Drive every night; this keeps farm audio out of that copy and out of GitHub.)
   - Start the notebook: `node scripts/serve.cjs`, open http://127.0.0.1:8765/products/kid-call/,
     go to the field notebook.
   - **Enrol** the 3 kids from Day 1 calls marked Sure (start/end seconds from the log).
   - **Listen** to each Day 2 call, commit the notebook's answer, *then* unfold the strip and
     record the true kid.
   - **Export** the notebook to the same private folder and run
     `node scripts/session-report.cjs <export file>` to get the summary.
7. **Decide.** The go / stop table (section 5 below), plus what to do next for each outcome.

### 2. `kit/call-log.html`: one-person call log (new printable page)

One A4 sheet per day. Header: farm code (not name), date, pen, phone model and recorder
setting, distance, wind/noise, and four rows: kid code / tag / mother code / enrolled or
stranger. Body: about 25 rows: recording file, time in recording (mm:ss), kid code (Day 1),
**Sure / Maybe / Couldn't tell**, overlap/noise tick, note. A fold-under strip on the right
holds the true kid for Day 2. Footer: totals line (calls heard; calls Sure; calls Couldn't tell).
`@media print` rules so it prints on one page with no site header.

### 3. `kit/farm-request.html`: farm request letter (new printable page)

Arabic (right-to-left) on top, English below, one A4 sheet each. Plain content only:

- Who: Hicham Haddad, Oasis Agritech, testing an open, free phone tool that may help match lost
  kids to their mothers.
- What is asked: two short visits on different days, during normal care; recording the kids'
  natural calls with a phone; looking at the kids' tags and birth record with a worker.
- What is promised: no kid is separated, moved, held or made to call for the study; care is
  never delayed; recordings and records stay private with Hicham and are never published; the
  farm's name is never published; anything is deleted on request; the farm can stop at any time.
- What the farm gets: the results of the test, explained.
- Signature and date lines for the owner and for Hicham, and a deletion date agreed together.

Hicham reads the Arabic before first use (Claude-written Arabic should be checked by a native
speaker).

### 4. Links and docs

- Product page `index.html`, Build section: add **Plan the first farm visit** next to
  "Open field kit".
- Kit index: the "Cheapest test" callout links to the new page.
- `README.md`, "Build and run the study": add a link to the visit page.
- `CLAUDE.md`: note the new pages.

## 5. Go / stop rules (Claude's proposal; Hicham to confirm)

Written on the page before any visit. These are feasibility gates, not accuracy claims.

| After Day 1 | Rule |
|---|---|
| Can you label the caller? | **Stop** if fewer than half of the calls heard could be marked **Sure**, or if twins could never be told apart. Rethink the labelling (e.g. a second person, better position) before trying again. |
| Enough calls? | **Stop and repeat Day 1** if any enrolled kid has fewer than 3 Sure calls. |

| After Day 2 | Rule |
|---|---|
| Notebook on enrolled kids | Note right / wrong / uncertain per call. With so few calls, list them, do not quote a percentage. |
| Stranger kid | Any stranger call given a confident kid name is a warning, written down plainly. |
| Continue? | **Continue to a bigger trial** (more kids, more days, the protocol's full method) if labelling passed and the notebook was right more often than wrong on enrolled kids. Otherwise write down what failed and stop before buying anything. |

## Constraints

- Static pages only; no build step, no new libraries, fonts already in the kit.
- Must pass the existing link check in `tests/browser.cjs` and the engine tests.
- Nothing published until Hicham approves: work on a branch, he reviews the printed pages
  locally, then he says yes to merging to `main` and to `npx wrangler deploy`.
- Commit email `227237375+oasisagritech@users.noreply.github.com`.

## Left to the builder

Exact wording and layout, row counts on the call log within one printed page, and the Arabic
phrasing (to be checked by Hicham).
