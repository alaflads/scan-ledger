'use strict';
// Codes are opaque. Preserve leading zeros, spaces and ASCII group separators.
function reconcile(expected, observed) {
  function index(input) {
    const rows = new Map();
    input.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).forEach((value,i)=>{
      if (!value) return;
      if (!rows.has(value)) rows.set(value, []);
      rows.get(value).push(i+1);
    });
    return rows;
  }
  const a=index(expected), b=index(observed);
  const issues=[];
  let matched=0;
  for (const code of new Set([...a.keys(),...b.keys()])) {
    const left=a.get(code)||[], right=b.get(code)||[];
    const flags=[];
    if (!left.length) flags.push('unexpected');
    if (!right.length) flags.push('missing');
    if (left.length>1) flags.push('manifest_duplicate');
    if (right.length>1) flags.push('rescan');
    if (code.trim()!==code) flags.push('edge_space');
    if (flags.length) issues.push({code,expectedLines:left,scanLines:right,flags});
    else matched++;
  }
  return {ok:matched>0 && issues.length===0,matched,expectedUnique:a.size,observedUnique:b.size,issues};
}
if (typeof module!=='undefined') module.exports={reconcile};
