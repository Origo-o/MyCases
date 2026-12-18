# MyCases — Legal Suite (Adv. Indrajit Vasant Chavan)

Single-file office app for case tracking, cause lists, fees/bills, Nakal (प्रमाणित नकल)
applications, limitation calculators and a day-wise Work Register (कामाची नोंदवही).
Everything lives in `index.html`; data is kept in
`localStorage` and mirrored to Firebase Realtime Database.

## Running it

Open `index.html` directly, or serve the folder:

```bash
python3 -m http.server 8080 --bind 0.0.0.0
```

Deployed through GitHub Pages (`.nojekyll` is present), so relative asset paths are used
throughout — the app works at the site root **and** under `/MyCases/`.

## Layout / responsive behaviour

The UI keeps its Windows-2000 "desktop window" look on a monitor and reflows into a
phone-shaped app on small screens. All size rules live in one block at the end of the
`<style>` sheet, marked `RESPONSIVE LAYER`, and every breakpoint query is `screen`-scoped
so printing an application or statement is never affected by the phone layout
(A4 at 96 dpi is ~794 px wide and used to trigger it).

| Condition | What happens |
| --- | --- |
| `≥ 1400px` | larger type, roomier table cells and cards, wider home grid |
| `≥ 1900px` | window is capped at 1840 px and centred, so lines stay readable |
| `≤ 900px` (or a short landscape phone) | title bar + search row stick, menu bar folds into the bottom navigation, toolbars wrap, forms go to one column, dialogs become bottom sheets |
| `≤ 620px` | every grid collapses to a single column |
| `≤ 420px` | denser home grid, smaller header/bottom-nav, no card descriptions |
| `pointer: coarse` at `≥ 901px` | tablets keep the desktop layout but get 34–38 px controls |

Phone-specific details:

* 44 px minimum touch targets; inputs render at 16 px so iOS/Safari does not
  zoom-jump on focus.
* `env(safe-area-inset-*)` padding plus `viewport-fit=cover` for notch and home bar.
* Long tables scroll sideways inside their own box and keep their header row pinned.
* The 7–11 px inline font sizes the legacy theme carries on labels and notes are
  lifted to a readable size on phones (matched via `[style*=…]` because an inline
  declaration cannot be beaten by a class rule).
* The global toolbar's secondary actions (Records, Backup, Messages, Bulk Import,
  Shortcuts, Print) fold into the **☰ Tools** sheet on phones so the sticky header
  stays one row tall.

### Deep links

`index.html#causelist`, `#allcases`, `#nip`, `#disposed`, `#workregister`, `#nakal`, `#billing` … open that
screen directly, and the current screen is kept in the address bar. This is what the launcher
shortcuts in `manifest.webmanifest` point at.

## Disposed (शब्दांकन रद्द / shredded) cases

A case can be flagged **Disposed** when its physical file has been destroyed. The flag is
deliberate, not a status dropdown: marking a case writes a permanent entry into a disposal
register and hides the file from the working screens.

* Marking: **All Cases** row → 🗑️, the case window, the edit form, the Disposed screen
  (single or **🧺 Bulk** — paste CNR numbers, or take every case decided on/before a date),
  or from a No Instruction Pursis (🗑️).
* Each entry records disposal date, mode (Shredded / Returned to Client / Burnt / Court Record
  Room / e-Filing deleted / Other), file + page count, reason, authorisation and remarks.
  Tick *clear the next hearing date* to drop a stale listing at the same time.
* Effect: `getStatus()` returns `disposed`, the row gets a red badge and strikethrough, and the
  case leaves the cause list, court-card counts, home stats and the pending-fee filter. It stays
  in All Cases, search and the case record.
* Printing: **🖨️ Print List** is an A4 register (landscape or portrait, From/To date filter,
  one row per case, totals, certification block and signature line); **🖨️ One-page Summary**
  groups the same entries by year and mode as a certificate of records destroyed; 🖨️ on a single
  row prints a disposal memo for the file.
* **♻️ Restore** reverses a disposal on a live case (the register entry is removed, and the
  removal is written to the audit trail). Deleting a case never deletes its register entry, so
  the proof of destruction survives.

Keys: `cases_v2` (flag + `disposal` object) and `disposedRecV1` (the register).

## No Instruction Pursis (NIP)

For clients who stop attending and stop giving instructions: a numbered notice, sent from the
app, with a record of every one issued.

* Pick a matter by CNR / party / case number (or paste the reference on any other screen and
  press `Enter` or use **📪 Pursis**) — the client (मराठी नावासह), court, case line, parties,
  last and next date, pendency days, notes, fee position and pending documents are pulled from
  MyCases and shown side by side.
* To send **one client letter for several matters**, select the first case, then tick cases in
  **Matters in this letter**. Exact matches on either party are suggested, and search finds other
  cases by name, case number or CNR. Select all shown matches if appropriate, but verify each
  belongs to the addressee; names alone do not establish identity. The first case remains the
  target of case, billing and disposal actions. A single register entry links all selected cases.
  The combined Marathi or English client notice lists each case's identifiers, hearing dates,
  status and recorded dues, and includes the same file-destruction warning as the single-case
  notice. Court and custom templates remain single-case only. The no-instruction date, calculated
  days and reply period are shared across all selected cases: the suggested date is a hearing
  date, not verified contact, so correct it and review the whole notice before sending.
* Edit the **Advocate & office on this notice** fields directly in the NIP tab; they are saved
  with the notice and restored on reload. Use **⚙ Office & templates** to change the defaults.
* Built-in templates: मराठी अंतिम सूचना, English final notice and a Court Pursis (a पेशीस
  slip to file); the Marathi one warns that the file is due for shredding after the reply date.
  Reference numbers auto-increment as `NIP/ICH/YYYY/NNN` (prefix editable in ⚙️).
* **🖨️ Print/PDF** (A4, own window), **💬 WhatsApp** to the client's number with the notice text,
  📋 copy, ⬇️ .html, and a history list with 🖨️ per notice. **🗑️** hands the matter to the
  disposal dialog with the reason pre-filled.
* **Your own HTML**: *Import my HTML* takes a pasted file, upload or local path and stores it as a
  template — styles kept. `{{token}}` placeholders are filled from the selected case, and 🔍
  reports which fields your page uses before you save.
  Tokens include every raw case column plus `{{caseTitle}} {{client}} {{clientMr}} {{respondentMr}}
  {{courtMr}} {{advocate}} {{days}} {{fromDate}} {{replyBy}} {{noticeNo}} {{docsBlock}}
  {{remarkBlock}} {{note1}} {{note2}}` … with filters `|raw |date |longdate |upper |bold |dotted`.
  To drive the screen from a page kept outside the app, use `window.NIP` (`cases()`, `search()`,
  `find()`, `tokens()`, `select()`, `preview()`, `print()`, `whatsapp()`, `save()`, `disposed()`,
  `dispose()`, `merge()`) or post `{nip:'cases'|'select'|'print'|'save'|'whatsapp'|'preview'}`
  messages; ⚙️ → *Use my own NIP page* embeds that page in the tab and feeds it the case data.
* Records, templates and settings sync like everything else: `nipRecV1`, `nipTplV1`, `nipSetV1`,
  included in the cloud snapshot, in 🔧 Backup / Restore and re-rendered on a remote change.
* Printing the register: **🗂️ Print Register** on the NIP screen lists notices sent with dates,
  channel used and the reply deadline.

## Work Register (कामाची नोंदवही)

**📝 Work Register** is the day-book: one row per piece of work with the date *and* time it was
entered, the case type, case number, client, the work itself and a ⏳ Pending / ✓ पूर्ण Done
toggle. It lives in `index.html` as its own screen (`#workregister`) — menu bar, home grid,
☰ Tools sheet and the PWA shortcut all reach it.

* Click or type in any cell and the row stamps itself; double-click the stamp to re-stamp.
  **Enter / ↑ ↓** move between rows, **Alt+Enter** breaks a line, **Ctrl+D** fills down, and a
  block copied from Excel pastes straight into the grid. Headings sort and drag-resize.
* Rows tint by state — blue *work entered*, yellow *pending*, green *done* — and the summary
  line counts total / work / pending / done. Search, status and From–To date filters narrow the
  view; **PDF / Print** (A4 landscape), **Excel** and **CSV** export what is on screen, and
  **Import CSV** brings a spreadsheet back in.
* **Case Type** is a datalist seeded from the office's own `CASES` types, so the register speaks
  the same vocabulary as All Cases.

### Backup, sync and portability

The register is deliberately wired into the same portability the rest of MyCases already has:

* it keeps its own `work_register_v1` localStorage key (the same key the standalone page used,
  so existing entries carry over untouched);
* every edit also arms the app's cloud sync — `window.WR.snapshot()` travels inside the
  Firebase snapshot (`workRegister`), and a remote snapshot is adopted back through
  `window.WR.apply()`, so two devices see the same day-book;
* 🔧 **Backup → Download** embeds `workRegister` in the JSON, and both import paths (file upload
  and paste) restore it through `restoreWorkRegister()` / `window.WR.replace()` — the restore is
  undoable, like the register's own **Restore** button;
* 🔒 **Ctrl+S / Save all** flushes pending edits first (`window.WR.flush()`).

### Revision guard (why a second device cannot wipe the first)

The office sync is a single last-writer-wins blob, so folding the register into it would
otherwise let any device's copy replace every other device's. The register therefore carries
`rev` + `updatedAt` inside its snapshot:

* `window.WR.apply()` adopts a copy only when it is **strictly newer**, or at the same `rev`
  when it holds **at least as many entries** — so an older copy, or an empty one from a
  backgrounded tab, is rejected outright. A rejected copy immediately re-arms the sync loop,
  which pushes this device's newer copy back, and both devices converge on the truth.
* An accepted copy **lands on the undo stack** instead of clearing it, and the rows it replaces
  are written to `work_register_v1_prev` first — so a bad sync is recoverable with **↶ Undo**
  or the **↩ Recover** button on the toolbar.
* `rev` only advances when the content actually changes (`touch()`), so identical registers on
  two devices never ping-pong writes; row ids and blank filler rows are ignored for that
  comparison. An explicit **Clear all** or **Restore** bumps `rev`, so it may legitimately
  overwrite older copies.
* Rejected and adopted syncs are written to the 📜 Activity log (`audit()`), so a clobber
  attempt is visible instead of silent.

The screen exposes `window.WR` — `show()`, `print()`, `snapshot()`, `apply()`, `replace()`,
`flush()`, `count()`, `rev()`, `undo()`, `redo()` and `undoCount()` — and every element id is
prefixed `wr-` with all CSS scoped to
`#view-workregister`, so the register's styling never leaks into the legacy desktop theme (or
out of it). Printing goes through the app's usual `openPrint()` document rather than the page's
print stylesheet.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | the whole application |
| `manifest.webmanifest` | installable web app: name, icons, theme, shortcuts |
| `icon.svg` | favicon + maskable app icon |
| `icon-192.png`, `icon-512.png` | launcher / home-screen icons |

## Billing: services and installments

Open **Bills & Invoices**, search for a case and select the client. The **Services &
Payments** ledger shows each bill's services, service date, debit (charge), credit
(payments) and remaining balance. Choose **New Service Bill** to add multiple services;
set a date on each service or leave it blank to use the bill date. Add the same service
more than once for different dates. Use the service search in the ledger to find it later.
Select **Bill Due**,
**Partial** or **Paid in Full**, then **Save Bill (selected payment)**. A bill can have
any number of installments: use **+ Credit payment** beside a service or the bill-level
button, then enter the date, amount, mode and reference. Payments cannot exceed the
selected service or bill balance. The ledger statement includes service balances and
payment history.

Bill-wide payments (including payments on existing bills) are applied to services in
listed order; service-specific payments are applied to the selected service. Bill
discounts are apportioned across services in proportion to their original charges,
rounded to paise. Existing standalone receipts are shown in collections, but are not
implicitly applied to individual bills; their amounts are identified separately. Nakal
collections remain separate and are available in the Unified view. Billing is stored in
the existing `billingLedgerV1` data and included in the existing backup/cloud sync.

Run the regression checks with `node tests/billing.test.js`, `node tests/nip.test.js`
and `node tests/workregister.test.js` (Work Register screen, scoped styles and its
backup / cloud-snapshot hand-off).
