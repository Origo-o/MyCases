// Run with: node tests/workregister.test.js
// Work Register (कामाची नोंदवही) — screen wiring, scoped styles, and the
// backup / cloud-snapshot hand-off that keeps the day-book portable.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const html = fs.readFileSync('index.html', 'utf8');

// ── both application scripts must parse ──
const blocks = html.match(/<script>([\s\S]*?)<\/script>/g).map(s => s.replace(/^<script>/, '').replace(/<\/script>$/, ''));
const main = blocks[0];
const wr = blocks.find(b => b.includes("'work_register_v1'"));
assert.ok(main && wr, 'main script and work-register script are present');
new vm.Script(main);
new vm.Script(wr);

// ── screen wiring ──
assert.match(html, /id="view-workregister"/, 'view markup exists');
assert.match(html, /onclick="goTab\('workregister'\)"/, 'menu bar entry');
assert.match(html, /home-card" onclick="goTab\('workregister'\)"/, 'home card entry');
assert.match(html, /\['workregister', '📝', 'Work Register'\]/, '☰ Tools sheet entry');
assert.match(main, /if \(name === 'workregister' && window\.WR\) window\.WR\.show\(\);/, 'goTab opens the register');
assert.match(main, /else if \(currentTab === 'workregister' && window\.WR\) window\.WR\.print\(\);/, 'global 🖨️ Print prints the register');
assert.match(main, /openHashTab/, 'deep links are honoured');
assert.match(fs.readFileSync('manifest.webmanifest', 'utf8'), /#workregister/, 'PWA shortcut opens the register');

// every element id the module looks up exists in the markup (ids are wr- prefixed)
const need = ['b_add', 'b_add10', 'b_undo', 'b_redo', 'q', 'fs', 'df', 'dt', 'b_reset', 'b_pdf',
    'b_xls', 'b_csv', 'b_imp', 'b_bak', 'b_res', 'b_fm', 'b_fp', 'b_clr', 'f_csv', 'f_json',
    'sv', 'sum', 'tbl', 'cg', 'hr', 'tb', 'ct'];
need.forEach(id => assert.ok(html.includes(`id="wr-${id}"`), `markup has wr-${id}`));
assert.match(html, /list="wr-ct"/, 'case-type datalist is wired');
assert.ok(!html.includes('id="ct"') && !html.includes('id="tbl"'), 'no unscoped register ids leak into the page');

// ── styles are scoped, and the register never imposes a page size on the app ──
const headCSS = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
assert.ok(!headCSS.includes('@page'), 'head stylesheet carries no @page rule');
['#view-workregister table', '#view-workregister th', '#view-workregister td input', '#view-workregister button']
    .forEach(sel => assert.ok(headCSS.includes(sel), `scoped selector ${sel}`));
assert.ok(headCSS.includes('#view-workregister.active'), 'register prints only while it is the open screen');

// ── backup + cloud snapshot integration ──
assert.match(main, /workRegister: \(window\.WR && window\.WR\.snapshot\(\)\) \|\| null/, 'cloudSnapshot + exportAll carry the register');
assert.strictEqual((main.match(/workRegister: \(window\.WR && window\.WR\.snapshot\(\)\) \|\| null/g) || []).length, 2, 'both cloudSnapshot() and exportAll() include it');
assert.strictEqual((main.match(/if \(cloud\.workRegister && window\.WR\) window\.WR\.apply\(cloud\.workRegister\);/g) || []).length, 2, 'applyCloudSnapshot + loadCloudData adopt remote rows');
assert.strictEqual((main.match(/restoreWorkRegister\(data\);/g) || []).length, 2, 'both import paths restore the register');
assert.match(main, /function restoreWorkRegister\(data\)/, 'restore helper defined');
assert.match(main, /if \(window\.WR\) window\.WR\.flush\(\)/, 'save-all flushes pending register edits');

// ── module API + data model, run against a minimal DOM stub ──
const els = {};
const makeEl = id => ({
    id, innerHTML: '', textContent: '', value: '', dataset: {}, children: [],
    style: { setProperty() {}, width: '' },
    classList: { add() {}, remove() {}, toggle() {}, contains: () => id === 'view-workregister' },
    addEventListener() {}, removeEventListener() {}, insertAdjacentHTML() {},
    querySelector: () => null, querySelectorAll: () => [], focus() {}, scrollIntoView() {}
});
const store = {};
const ctx = {
    console, setTimeout: fn => { fn(); return 1; }, clearTimeout() {}, confirm: () => true, alert() {},
    document: {
        readyState: 'complete',
        getElementById: id => (els[id] = els[id] || makeEl(id)),
        addEventListener() {}, createElement: () => makeEl('a')
    },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    scheduleCloudSync() {}, openPrint: html => { ctx.printed = html; }
};
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(wr, ctx);

assert.ok(ctx.WR && typeof ctx.WR.show === 'function', 'window.WR API published');
assert.strictEqual(ctx.WR.count(), 0, 'starts empty (blank filler rows are not entries)');

const row = id => ({ id, ts: 1700000000000, cat: 'R.C.S.', no: '123/2026', client: 'पक्षकार', work: 'Draft vetting', st: 'd', dts: 1700003600000 });
assert.ok(ctx.WR.replace({ rows: [row('a'), row('b')] }), 'replace() accepts a backup payload');
assert.strictEqual(ctx.WR.count(), 2, 'restore replaces the rows');
const saved = JSON.parse(store.work_register_v1);
assert.strictEqual(saved.rows.length, 25, 'restore pads back to the working grid');
assert.ok(saved.rows.some(r => r.cat === 'R.C.S.'), 'restore is written to work_register_v1');
assert.strictEqual(typeof ctx.WR.snapshot().rows[0].cat, 'string', 'snapshot() is JSON-ready for the cloud');
assert.ok(ctx.WR.apply({ rows: [row('c')] }), 'apply() adopts a remote snapshot');
assert.strictEqual(ctx.WR.count(), 1, 'apply() swapped the rows');
assert.ok(!ctx.WR.apply({ nope: true }), 'apply() ignores payloads without rows');
assert.ok(ctx.WR.replace({ rows: [] }), 'replace() with no rows clears to blanks');
assert.strictEqual(ctx.WR.count(), 0, 'cleared register holds only filler rows');
assert.strictEqual(typeof ctx.WR.flush, 'function', 'flush() is exposed for save-all / Ctrl+S');
ctx.WR.flush();
assert.ok(store.work_register_v1, 'edits are persisted to work_register_v1');

ctx.WR.replace({ rows: [row('p')] });
ctx.WR.print();
assert.match(ctx.printed, /Work Register/, 'print document is built');
assert.match(ctx.printed, /@page\{size:A4 landscape/, 'register prints A4 landscape');
assert.match(ctx.printed, /R\.C\.S\./, 'print document carries the rows');
assert.doesNotMatch(ctx.printed, /undefined/, 'print document has no undefined holes');

console.log('Work register tests passed');
