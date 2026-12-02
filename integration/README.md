# Kid Call site integration

**Published December 2, 2026.** The [product page](https://oasisagritech.org/products/kid-call/) and [GitHub repository](https://github.com/haddad32-cyber/oasis-kid-call) are public. The rendered Oasis homepage links the product and build kit. All twelve product assets matched the release bytes, and the live catalog contained eight distinct entries. The shared index and catalog changes are recorded in [website commit 958f325](https://github.com/haddad32-cyber/oasisagritech-website/commit/958f325) and [Drumline commit 97ee019](https://github.com/haddad32-cyber/oasis-drumline/commit/97ee019).

**Pre-publication review, December 1, 2026.** The working name is Kid Call, the proposed public repository is `haddad32-cyber/oasis-kid-call`, and the product path is `/products/kid-call/`. Direct HTTP reads returned 404 for both the slash and slashless product URL. The GitHub repository lookup returned 404 and the owner-scoped repository search returned no match. Both shared patches are local. The GitHub link inside the site patch becomes usable after the corresponding repository is public.

## What serves each page

| Resource | Observed state | Review file |
| --- | --- | --- |
| Shared species research index | The website repository asks for independent projects and entries in `animal-monitoring/index.html`. Its source contains Fish, Chicken sounds and Wool Ridge. The live `/animal-monitoring/` returned HTTP 200 with the homepage title and hero, so applying this source edit by itself cannot establish a public index route. | [Site index patch](site-index.patch) |
| Product assets | The proposed route returned the site's 404 page. The independent project contains a complete static subtree. | [Product source](../website/products/kid-call/index.html) |
| Homepage catalog | Live `/data/products.json` returned seven entries, each with a unique ID and URL: ptadsp, fish, chicken, pivoteye, hatch, drumline, wool-ridge. The homepage contained no Kid Call text. | [Shared Worker patch](catalog-worker.patch) |
| Homepage illustrations | Live `/assets/js/home.js` included both Drumline's and Wool Ridge's visual. An unknown illustration key falls back to thermal imaging. The proposed entry instead registers the goat-and-phone illustration used on the product page. | Same shared Worker patch |

The site's static source and the effective production catalog have different owners. Drumline's committed Wrangler configuration declares its own product route and the shared JSON and homepage-script routes on both apex and www. Its Worker appends Drumline and Wool Ridge to the upstream array and augments the homepage renderer. The observed live response is consistent with that source. Cloudflare account configuration and deployment revision were outside this read-only check. [Site project policy](https://github.com/haddad32-cyber/oasisagritech-website/blob/main/README.md) · [Site index](https://github.com/haddad32-cyber/oasisagritech-website/blob/main/animal-monitoring/index.html) · [Worker routing](https://github.com/haddad32-cyber/oasis-drumline/blob/main/website/worker/wrangler.json) · [Worker source](https://github.com/haddad32-cyber/oasis-drumline/blob/main/website/worker/src/index.js)

## Design references

Drumline opens with the sensing device, labels its simulation, gives the lab its own section, explains the decision, and links a build kit. Its English product page uses a skip link, compact brand/navigation row, Unbounded display type, IBM Plex Sans body type and IBM Plex Mono for instrument labels. The live stylesheet includes system fallbacks. The shared species index uses Segoe UI, mint links, a dark teal background and relative product links. PivotEye's local demo and bench instructions establish a separate milestone for field calibration. Its Arabic/English operator dashboard is specific to that product. [Drumline product source](https://github.com/haddad32-cyber/oasis-drumline/blob/main/website/products/drumline/index.html) · [PivotEye offline demo and research status](https://github.com/haddad32-cyber/oasis-pivoteye/blob/main/README.md) · [PivotEye build notes](https://github.com/haddad32-cyber/oasis-pivoteye/blob/main/docs/build/hub.md)

## Reproduce the local review

Use fresh local checkouts of the two referenced projects. In PowerShell from the Kid Call repository, set the two paths to the review checkouts. The first pair checks patch applicability without changing files. The second pair applies just the local changes needed by the test.

```powershell
$siteCheckout = '../oasisagritech-website'
$workerCheckout = '../oasis-drumline'
$sitePatch = (Resolve-Path integration/site-index.patch).Path
$workerPatch = (Resolve-Path integration/catalog-worker.patch).Path
git -C $siteCheckout apply --check $sitePatch
git -C $workerCheckout apply --check $workerPatch
git -C $siteCheckout apply $sitePatch
git -C $workerCheckout apply $workerPatch
node integration/check.cjs $siteCheckout $workerCheckout
```

Verified source Git blobs were `501627906890d9035b89c113b0ac35faa7b8c56c` (site HTML) and `34188480fb0effb597cb449f5b87853b7cc73f66` (Worker JS). Both patches passed Git's applicability check on those originals. The Node smoke test passed using the patched source and simulated upstream responses. It checks the site links, legacy products, unique product IDs and slash/slashless route aliases, repeated decoration, all existing visuals, and pass-through of unrelated requests. The test exercises the Worker function locally.

## Publication sequence after authorization

1. Recheck the HTTP routes, repository slug and live catalog. Publish the independent repository and verify that its exact public GitHub URL resolves. If the name changes, update the site patch.
2. Serve the complete `website/products/kid-call/` subtree at the product route on the responsible static origin or a product-only route. Verify the page, lab, kit downloads, and `#build` from the published URL.
3. Review the one-section index patch in the shared site repository. Confirm where the monitoring HTML is served and verify the relative product link from that location.
4. If the homepage is to list Kid Call, review the separate patch with the owner of the two existing shared routes. Confirm route ownership again before any deployment. The patch keeps existing products and visuals and suppresses an added listing if the same ID or relative product path is already present. It requires no second Worker on the shared paths.
5. In the owner's preview verify the seven prior IDs and Kid Call each occur once, each prior card still renders, the synthetic tone illustration appears, and the product and kit URLs resolve. Roll back an approved catalog change by reverting just these additions in the same owner. Removing shared routes would also affect existing projects.
