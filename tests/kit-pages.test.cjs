'use strict';
// Structure and link checks for the static Kid Call kit pages. No browser needed.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const product = path.join(root, 'website', 'products', 'kid-call');
const kit = path.join(product, 'kit');
const read = (file) => fs.readFileSync(file, 'utf8');
const kitPages = ['visit.html', 'index.html', 'protocol.html', 'cards.html', 'call-log.html', 'farm-request.html'];
const newPages = ['visit.html', 'call-log.html', 'farm-request.html'];

test('visit, call-log and farm-request pages exist with the kit title suffix', () => {
  for (const page of newPages) {
    const html = read(path.join(kit, page));
    assert.match(html, /<title>[^<]+\| Kid Call · Oasis Agritech<\/title>/, page);
  }
});

test('every kit page nav lists visit, index, protocol, cards in that order', () => {
  for (const page of kitPages) {
    const nav = read(path.join(kit, page)).match(/<nav class="oa-subnav" aria-label="In this project">([\s\S]*?)<\/nav>/);
    assert.ok(nav, `${page} has a kit nav`);
    const hrefs = [...nav[1].matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(hrefs, ['visit.html', 'index.html', 'protocol.html', 'cards.html'], page);
  }
});

test('every relative href in kit pages points to an existing file', () => {
  for (const page of kitPages) {
    for (const [, href] of read(path.join(kit, page)).matchAll(/href="([^"]+)"/g)) {
      if (/^(https?:|mailto:|#)/.test(href)) continue;
      if (href.startsWith('/')) continue; // shared site header and footer, served by the main oasisagritech.org Worker
      const target = path.resolve(kit, href.split('#')[0]);
      assert.ok(fs.existsSync(target), `${page} -> ${href}`);
    }
  }
});

test('visit page states the 180-second limit, the private folder and the go/stop rules', () => {
  const html = read(path.join(kit, 'visit.html'));
  for (const text of ['180', 'kid-call-visits', 'fewer than half', 'fewer than 3', 'serve.cjs', 'session-report.cjs']) {
    assert.ok(html.includes(text), text);
  }
});

test('farm request has an Arabic section and promises no payment or equipment', () => {
  const html = read(path.join(kit, 'farm-request.html'));
  assert.match(html, /<section[^>]*lang="ar"[^>]*dir="rtl"/);
  const english = html.match(/<section[^>]*lang="en"[^>]*>([\s\S]*?)<\/section>/);
  assert.ok(english, 'English section present');
  assert.doesNotMatch(english[1], /\bpay|free (kit|equipment)/i);
});

test("call log has a fold-under answer column and Sure / Maybe / Couldn't tell", () => {
  const html = read(path.join(kit, 'call-log.html'));
  assert.match(html, /class="fold"/);
  assert.ok(html.includes("Sure / Maybe / Couldn’t tell") || html.includes("Sure / Maybe / Couldn't tell"));
  assert.equal((html.match(/class="sheet/g) || []).length, 2, 'one sheet per day');
});

test('product page and README link to the visit page', () => {
  assert.match(read(path.join(product, 'index.html')), /href="kit\/visit\.html"/);
  assert.match(read(path.join(root, 'README.md')), /website\/products\/kid-call\/kit\/visit\.html/);
});
