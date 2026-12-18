// Run with: node tests/workregister.test.js
// Work Register (कामाची नोंदवही) — screen wiring, scoped styles, and the
// backup / cloud-snapshot hand-off that keeps the day-book portable.
// Includes the regression for the sync wipe: a stale or empty copy coming
// back from another device must never overwrite what this device holds.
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

// ── the revision guard that stopped the cross-device wipe ──
assert.match(wr, /function isStale\(d\)/, 'stale copies are detected before they are adopted');
assert.match(wr, /undo\.push\(before\)/, 'a remote apply keeps the replaced rows on the undo stack');
assert.ok(!/undo = \[\]; redo = \[\]; render\(\); return true/.test(wr), 'apply() no longer destroys the undo stack');
assert.match(wr, /work_register_v1_prev|PREV_KEY/, 'a previous copy is kept for ↩ Recover');
assert.match(html, /id="wr-b_rec"/, '↩ Recover button exists');
assert.match(wr, /isStale\(d\)[\s\S]{0,600}?return false;/, 'a rejected copy triggers an immediate push of the newer one');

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
const audits = [];
const ctx = {
    console, setTimeout: fn => { fn(); return 1; }, clearTimeout() {}, confirm: () => true, alert() {},
    audit: (action, detail) => audits.push(action + ' — ' + detail),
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
assert.ok(ctx.WR.snapshot().rev >= 1, 'every copy carries a revision (' + ctx.WR.snapshot().rev + ')');
assert.ok(ctx.WR.snapshot().updatedAt > 0, 'every copy carries a timestamp');

// ── regression: a stale/empty copy from another device must never win ──
// (the incident: a backgrounded mobile tab pushed its old blob over the rows
//  just typed on the laptop, and the old apply() wiped them outright)
const snap0 = ctx.WR.snapshot();
const rowsNow = ctx.WR.count();
assert.strictEqual(ctx.WR.apply({ rows: [], rev: 0, updatedAt: 0 }), false, 'an older EMPTY copy is rejected');
assert.strictEqual(ctx.WR.count(), rowsNow, 'the typed rows survive the stale push');
assert.strictEqual(ctx.WR.apply({ rows: [row('old')], rev: Math.max(0, snap0.rev - 1), updatedAt: 1 }), false, 'an older revision is rejected');
assert.strictEqual(ctx.WR.count(), rowsNow, 'rows unchanged after an older revision');
assert.strictEqual(ctx.WR.apply({ rows: [], rev: snap0.rev, updatedAt: snap0.updatedAt + 1000 }), false, 'an empty copy never shrinks the register at the same revision');
assert.strictEqual(ctx.WR.count(), rowsNow, 'rows unchanged after the same-revision empty copy');
// a device that keeps retrying the same old copy must not flood the Activity log
const rejectsBefore = audits.filter(a => a.includes('older copy')).length;
assert.ok(rejectsBefore >= 1, 'the rejected copy was logged once');
const flood = { rows: [], rev: 0, updatedAt: 777 };
ctx.WR.apply(flood); ctx.WR.apply(flood); ctx.WR.apply(flood);
assert.strictEqual(audits.filter(a => a.includes('older copy')).length, rejectsBefore + 1,
    'three retries of the same stale copy log exactly one entry');
assert.strictEqual(ctx.WR.count(), rowsNow, 'rows still intact after the retries');
assert.strictEqual(ctx.WR.apply({ nope: true }), false, 'apply() ignores payloads without rows');

// a genuinely newer copy is adopted — and the rows it replaces survive on the
// undo stack and in localStorage (↩ Recover) instead of being destroyed
const undoBefore = ctx.WR.undoCount();
assert.ok(ctx.WR.apply({ rows: [row('c')], rev: snap0.rev + 5, updatedAt: Date.now() + 10000 }), 'a newer revision is adopted');
assert.strictEqual(ctx.WR.count(), 1, 'apply() swapped the rows');
assert.strictEqual(ctx.WR.undoCount(), undoBefore + 1, 'the replaced rows are kept on the undo stack');
const prev = JSON.parse(store.work_register_v1_prev);
assert.ok(prev && prev.rows.filter(r => r.cat).length === rowsNow, 'the replaced copy was saved for ↩ Recover');
ctx.WR.undo();
assert.strictEqual(ctx.WR.count(), rowsNow, 'undo brings back the rows the sync replaced');

// ↩ Recover button restores the copy saved before the last remote apply
ctx.WR.replace({ rows: [row('x')] });
assert.strictEqual(ctx.WR.count(), 1, 'setup: register holds one entry');
els['wr-b_rec'].onclick();
assert.strictEqual(ctx.WR.count(), rowsNow, '↩ Recover restored the previous copy');

// an explicit clear is itself a new revision, so it may overwrite older copies
const revBeforeClear = ctx.WR.snapshot().rev;
assert.ok(ctx.WR.replace({ rows: [] }), 'replace() with no rows clears to blanks');
assert.strictEqual(ctx.WR.count(), 0, 'cleared register holds only filler rows');
assert.ok(ctx.WR.snapshot().rev > revBeforeClear, 'an explicit clear is stamped as a fresh revision');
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
