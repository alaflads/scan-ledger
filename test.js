const {test}=require('node:test');
const assert=require('node:assert/strict');
const {reconcile:r}=require('./ledger');
test('empty',()=>assert.equal(r('','').ok,false));
test('BOM, order, CRLF',()=>assert.ok(r('\uFEFFa\r\nb','b\na').ok));
test('leading zero',()=>assert.equal(r('01','1').issues.length,2));
test('case',()=>assert.equal(r('A','a').matched,0));
test('group separator',()=>assert.equal(r('a\x1db','ab').ok,false));
test('spaces',()=>assert.deepEqual(r(' a',' a').issues[0].flags,['edge_space']));
test('both duplicates',()=>assert.deepEqual(r('a\na','a\na').issues[0].flags,['manifest_duplicate','rescan']));
test('blank rows',()=>assert.deepEqual(r('a','a\n\na').issues[0].scanLines,[1,3]));
test('unknown repeat',()=>assert.deepEqual(r('','x\nx').issues[0].flags,['unexpected','rescan']));
test('missing',()=>assert.deepEqual(r('x','').issues[0].flags,['missing']));
test('large input',()=>{const s=Array.from({length:50000},(_,i)=>String(i)).join('\n');assert.equal(r(s,s).matched,50000)});

const fs = require('node:fs');
const path = require('node:path');
for (const size of [48, 100, 200]) {
  test('equal counts can hide a substituted serial in sheet ' + size, () => {
    const expected = fs.readFileSync(path.join(__dirname, 'demo' + size + '.txt'), 'utf8');
    const codes = expected.trimEnd().split(/\r?\n/);
    assert.equal(codes.length, size);
    assert.equal(new Set(codes).size, size);
    assert.ok(r(expected, [...codes].reverse().join('\n')).ok);
    const missing = codes.pop();
    codes.push('SL-UNEXPECTED');
    const report = r(expected, codes.join('\n'));
    assert.equal(report.ok, false);
    assert.equal(report.matched, size - 1);
    assert.deepEqual(report.issues.map(i => [i.code, i.flags]),
      [[missing, ['missing']], ['SL-UNEXPECTED', ['unexpected']]]);
  });
}
