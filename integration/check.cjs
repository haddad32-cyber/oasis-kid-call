// Run against local copies of the website and Worker AFTER applying their patches.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {Script} = require('node:vm');

async function check(site, drumline) {
  const catalogPage = readFileSync(path.join(site, 'animal-monitoring/index.html'), 'utf8');
  assert.equal(catalogPage.match(/id="kid-call"/g)?.length, 1);
  assert.equal(catalogPage.match(/href="\.\.\/products\/kid-call\/"/g)?.length, 1);
  assert.equal(catalogPage.match(/href="https:\/\/github.com\/haddad32-cyber\/oasis-kid-call"/g)?.length, 1);
  for (const id of ['fish', 'chickens', 'wool-ridge']) assert.ok(catalogPage.includes('id="' + id + '"'));
  const code = readFileSync(path.join(drumline, 'website/worker/src/index.js'), 'utf8');
  const worker = (await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))).default;
  const originalFetch = global.fetch;
  async function through(route, body, status = 200) {
    global.fetch = async () => new Response(body, {status});
    return worker.fetch(new Request('https://oasisagritech.org' + route));
  }
  async function enrich(products) {
    const response = await through('/data/products.json', JSON.stringify({products}));
    return (await response.json()).products;
  }
  try {
    const upstream = ['ptadsp','fish','chicken','pivoteye','hatch'].map(id => ({id}));
    const products = await enrich(upstream);
    assert.deepEqual(products.map(p => p.id), [...upstream.map(p => p.id),'drumline','wool-ridge','kid-call']);
    assert.deepEqual(products.slice(0, upstream.length), upstream);
    assert.deepEqual(await enrich(products), products);
    for (const url of ['/products/kid-call', '/products/kid-call/']) {
      const aliased = [...upstream, {id:'independent-alias',url}];
      assert.equal((await enrich(aliased)).filter(p => p.url?.replace(/\/+$/, '') === '/products/kid-call').length, 1);
    }
    const catalog = '/data/products.json';
    assert.equal(await (await through(catalog, 'missing', 404)).text(), 'missing');
    assert.equal(await (await through(catalog, 'malformed')).text(), 'malformed');
    const homePath = '/assets/js/home.js';
    const base = 'const visuals = { thermal(canvas){return () => {}} };';
    const decorated = await (await through(homePath, base)).text();
    assert.equal(await (await through(homePath, decorated)).text(), decorated);
    for (const visual of ['vibration','woolRidge','kidCall','thermal']) {
      assert.equal(decorated.split(visual + '(canvas)').length - 1, 1);
    }
    // Parse the decorated module body after stubbing the one external static import.
    new Script(decorated.replace(/^import .*?;$/m, 'const drawDrumline = () => {};'));
    assert.equal(await (await through('/products/pivoteye/', 'original')).text(), 'original');
    console.log('PASS · index links, legacy products, duplicate IDs and route aliases, visuals, repeat rewrites and passthrough');
  } finally {
    global.fetch = originalFetch;
  }
}
check(...process.argv.slice(2)).catch(error => {console.error(error); process.exitCode = 1;});
