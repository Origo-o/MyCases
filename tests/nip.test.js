// Run with: node tests/nip.test.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const script = fs.readFileSync('index.html', 'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
new vm.Script(script);
const nip = script.slice(script.indexOf('        function nipDocCSS(fs)'), script.indexOf('        // ── office settings + template manager ──'));
const els = {};
for (const id of ['nip-client','nip-client-mr','nip-mobile','nip-case','nip-court','nip-next','nip-from','nip-no','nip-date','nip-address','nip-due','nip-warn','nip-docs','nip-remark','nip-mode','nip-title','nipLang','nipTpl','nipSearch','nipDropdown','nipMatters','nipMatterResults','nipCasePanel','nipCaseBadge','nipToks','nipFrame','nipDocTitle','nipTokWarn','nipI','nipHist','nipHistCount','nipQ','nhFrom','nhTo']) els[id] = {value:'',innerHTML:'',style:{},checked:false};
const cases = [
 { _i:0, cino:'C1', type_name:'RCS', reg_no:'1', reg_year:'2025', case_no:'B1', petparty_name:'ABC', resparty_name:'X', date_last_list:'2025-01-01' },
 { _i:1, cino:'C2', type_name:'RCS', reg_no:'2', reg_year:'2025', case_no:'B2', petparty_name:'ABC', resparty_name:'Y' },
 { _i:2, cino:'C3', type_name:'RCS', reg_no:'3', reg_year:'2025', case_no:'B3', petparty_name:'Different', resparty_name:'ABC' }
];
const ctx = {CASES:cases, nipRecords:[], nipTemplates:[], nipSelectedCases:[], currentNIPCino:'', currentNIPTpl:'nip-en', nipShellBuilt:true, currentTab:'nip',
 nipSettings:{officeName:'Office',officeAddr:'Address',advocate:'Advocate',place:'City',prefix:'NIP/',dueDays:7,warnDays:30,fontSize:13}, feeData:{}, TD:'2026-01-01',
 g:id=>els[id] || null, today:()=> '2026-01-01', fmtDS:x=>x||'—', fdl:x=>x||'—', esc:x=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'), escA:x=>String(x??'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;'),
 profile:()=>({documents:[]}), isDisposedCase:()=>false, getStatus:()=>'', statusBadge:()=>'', tr:x=>x||'', searchCases:q=>cases.filter(c=>JSON.stringify(c).toLowerCase().includes(q.toLowerCase())),
 showToast:x=>ctx.message=x, confirm:()=>true, audit(){}, saveAllData(){}, setTimeout:fn=>{fn();return 1}, clearTimeout(){}, openPrint:x=>ctx.printed=x, goTab(){}, console };
vm.createContext(ctx); vm.runInContext(nip, ctx);
ctx.nipFillFromCase('C1'); els['nip-date'].value='2026-01-01'; els.nipLang.value='en';
assert.match(els.nipMatters.innerHTML,/B2/); assert.doesNotMatch(els.nipMatters.innerHTML,/B3/);
ctx.nipAddMatter(1); ctx.nipAddMatter(1); assert.equal(ctx.nipSelectedCases.length,2);
let doc=ctx.nipBuildDoc(); assert.match(doc.doc,/B1/); assert.match(doc.doc,/B2/); assert.match(doc.text,/C2/); assert.doesNotMatch(doc.doc,/B3/);
ctx.nipSave(); assert.equal(ctx.nipRecords.length,1); assert.deepEqual(Array.from(ctx.nipRecords[0].cinos),['C1','C2']);
assert(ctx.nipRecordHasCase(ctx.nipRecords[0],'C2')); assert(ctx.nipRecordHasCase({cino:'C1'},'C1'));
els.nipQ.value='C2'; assert.equal(ctx.nipFilteredHistory().length,1); els.nipQ.value='';
ctx.nipRemoveMatter(1); assert.equal(ctx.nipSelectedCases.length,1); ctx.nipLoadRecord(0); assert.equal(ctx.nipSelectedCases.length,2); assert.match(ctx.nipBuildDoc().text,/B2/);
ctx.nipPrint(); assert.match(ctx.printed,/B2/); assert.equal(ctx.nipRecords[0].channel,'Print');
ctx.currentNIPTpl='nip-court'; ctx.printed=''; ctx.nipPrint(); assert.equal(ctx.printed,''); assert.match(ctx.message,/multiple matters/);
ctx.nipSave(); assert.equal(ctx.nipRecords.length,1);
ctx.currentNIPTpl='nip-en'; ctx.nipFillFromCase('C3'); assert.equal(ctx.nipSelectedCases.length,1); assert.equal(ctx.nipSelectedCases[0].cino,'C3');
ctx.nipLoadRecord(0); cases.splice(0,1); ctx.nipLoadRecord(0); assert.match(ctx.nipBuildDoc().text,/B1/); ctx.nipSave(); assert.equal(ctx.nipRecords[0].cino,'C1');
console.log('NIP multi-matter tests passed');
