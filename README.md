# Oasis Agritech · Kid Call

Kid Call is a phone-based research instrument for a naturally occurring separation in a kidding pen. It compares a short call with an enrolled gallery. After the handler independently identifies the kid, the notebook can retrieve its recorded dam link. The field question is whether this sequence shortens time to a correctly verified reunion.

**Status, December 1, 2026.** Research prototype with a synthetic bench evaluation and zero field animals. Microphone range, USB routing on a physical phone and reunion benefit require field testing. [Product page](https://oasisagritech.org/products/kid-call/)

## Quick start

Extract the entire archive. From the extracted `oasis-kid-call` directory, run the following with Node.js 22 or newer. Development checks used Node 26.13.1 on Windows. No package download, account, API key or internet connection is needed.

```powershell
node scripts/serve.cjs
```

Open [the listening lab](http://127.0.0.1:8765/products/kid-call/). Leave the terminal running and press Ctrl+C to stop. Use the same port and browser profile for later visits to the field notebook. If that port is occupied, run `node scripts/serve.cjs 8766` and use port 8766. Each browser origin has its own records.

For the visitor exercise alone, open [the product HTML](website/products/kid-call/index.html) directly from the intact checkout. The supported notebook preview is localhost. On a phone, an offline recorder can capture a native file for later import on the review computer. To run the notebook directly on a phone, serve the static folder on that device’s localhost or under trusted HTTPS. Test the handset’s capture, export and local storage before field use. The development server listens only on the computer’s loopback address.

## Try one successful match and a rejection

1. Play enrolled voices A and B, then the mystery call. Choose an identity and select **Reveal**. The generator key and the baseline decision are displayed separately. Pitch and loudness are synthesized. The waveform shows amplitude over seconds. Brighter spectrogram bands indicate more energy.
2. Open **Try a difficult recording** and analyze simultaneous callers. The overlap fixture returns **Uncertain** with a competing/weak pitch reason. The other menu items exercise silence, adult-like pitch, machinery, clipping and unfamiliar callers.
3. Read the [synthetic results](website/products/kid-call/bench.html). Replay the same inputs from a fresh checkout:

```powershell
node scripts/demo.cjs
node --test tests/engine.test.cjs
```

Expected synthetic result at maximum distance 0.55 and minimum margin 0.10: 32 held-out queries, 20 accepted, 14 correct among the 20, six false accepts among 16 unfamiliar queries. All six false accepts were near neighbours. The replay verifies four original WAV fixtures and the stored report byte for byte. The 11 regression tests cover clean identities, rejection, empty and stale galleries, duplicate data, session leakage, ambiguous scores, changed dam records and report denominators. [Input design](examples/v1/design.json) · [Per-query results](examples/v1/expected.json) · [WAV and report download](website/products/kid-call/synthetic-bench-v1.zip)

## Field notebook

- **Enroll** at least two distinct calls per kid and at least two kids to measure a ranking margin. Obtain permission, enter the original capture time, session, device, observed source, segment boundaries and pseudonymous IDs. Confirm the dam from the existing farm record. **Inspect selected segment** shows the waveform, spectrogram, pitch contour, duration and quality reason. Observed interference forces an abstention.
- **Listen** to a single new query from a separate encounter. Capture locally using the microphone or import an original audio file your browser can decode. For bundled fixtures, select *Synthetic bench input*. The notebook compares only records with the same provenance. The model computes distance to templates and can abstain. Distances have no calibrated probability interpretation on animals.
- **Review** the suggestion or abstention and record the handler decision. Enter the independently verified kid to retrieve its current gallery link, then check the farm register. Save the independent outcome and observed physical times when applicable. Use the trial card for blinding, additional assignments, incomplete observation and field metadata. Reopen previous queries using the saved-query selector.

Browser IndexedDB stores original audio with SHA-256, timestamps and segment offsets, versioned enrollments, historical predictions and their gallery snapshots, operator decisions, and independently recorded outcomes. Local edits use a database transaction. Correction and deletion affect the active gallery. Historical records retain the enrollment versions used at prediction time. Deletion can remove an unreferenced original. Exported and historical copies need separate retention management. Clearing site data removes the local notebook.

The private version 1 JSON export contains base64 original files, including original filenames. Keep the consent record and identification key locally. Do not commit partner audio, private exports or farm records. Export before clearing storage or changing port. Imports up to 20 MiB and 180 seconds are supported, with up to 10 seconds per analysis segment. The single local notebook is designed for a small pilot. Browser storage quotas and decode support vary. The archive is portable for offline inspection and reporting. The current UI opens its local database and has no archive-restore control.

Generate a summary beside a private session export using:

```powershell
node scripts/session-report.cjs private/session.json
```

The report separates field and synthetic inputs, counts missing confirmations, and gives session-cluster intervals. Time is measured from operator-observed times. The digital first-assignment endpoint covers the first assigned pair per attempt. Use the blinded paper trial records to analyze repeated wrong pairings and censored attempts in a prospective trial.

## Build and run the study

[First farm visit: one-person plan, call log and farm letter](website/products/kid-call/kit/visit.html) · [Field kit, parts and assembly drawing](website/products/kid-call/kit/index.html) · [Printable two-page PDF](website/products/kid-call/kit/cards.pdf) · [Research, dataset rights and field protocol](website/products/kid-call/kit/protocol.html)

Start with one documented herd, the existing phone and four independently identified kids. During ordinary care, enroll three and reserve one entire animal as unfamiliar. Reobserve on another day. Record who actually called, how the observer verified it, and how often overlap makes that impossible. Include a twin pair if available. If the observer cannot reliably label a spontaneous caller, stop before purchasing a microphone. Acquire a second device only for a later paired-device check. Neither recording nor verification should delay routine care.

The two primary recognition studies and a prior individual-ID experiment are summarized in the protocol with age, observer conditions, recording methods, classification units and data rights. The prototype includes generated tones only. It includes no trained embedding, scraped audio, partner data or measured field performance. Adult-like and motor-like synthetic tests exercise particular signals. A real motor or a different kid can still pass the gates. The calibrated distance and margin were selected on synthetic development sessions. Real deployment requires a new development split and a locked field evaluation.

## Checkout and verification

- [Shared signal engine](website/products/kid-call/engine.js) implements framing, autocorrelation, spectral features, matching and abstention.
- [Visitor lab](website/products/kid-call/app.js) and [operator notebook](website/products/kid-call/field.js) use the same engine.
- [Integration checks and release sequence](integration/README.md) cover both the shared species index and the existing Worker. The proposed public paths were unoccupied when checked. Review the patches locally before any publication.
- [Browser workflow test](tests/browser.cjs) launches a temporary headless Chromium profile and a temporary loopback server. It exercises the file-input path with synthetic WAVs, correction, deletion, duplicate rejection, local persistence, lookup, independent confirmation, export and download contents. It checks mobile and desktop widths and the local page links. Its camera and microphone use is zero. Windows Edge is the default. Set the `BROWSER` environment variable to another Chromium executable when needed.

```powershell
node tests/browser.cjs
```

The website is buildless. To deliberately regenerate the fixture report and the portable archives, use Node and Python 3:

```powershell
node scripts/demo.cjs --write
python scripts/package.py ../oasis-kid-call.zip
```

The static product Worker is configured in [wrangler.json](wrangler.json). From the repository root, an authorized publisher can run `npx wrangler deploy`. All paths for the public product work relative to `website/products/kid-call/`.

