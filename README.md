# Scan Ledger

Compare a shipment manifest with scanner output locally. Designed for **serialized items** where each full code should appear exactly once. A duplicate scan must never compensate for a missing unit.

## Try it
Open index.html alongside ledger.js in a browser and select **Пример**. The Russian demo shows one clean match, one missing serial, one repeated scan and one unexpected serial. No server, npm install or API key. Use **Сверить** to compare and **Скачать отчёт JSON** to export exceptions.

## Сверка при приёмке
Слева вставьте полный список кодов по документам, справа — считанные коды в том же формате. Один код на строку. Нажмите «Сверить». Проверьте указанные строки и повторно отсканируйте спорные единицы. В отчёте коды с несколькими замечаниями учитываются один раз.

## Integrate with Node.js
    const { reconcile } = require('./ledger.js');
    const result = reconcile('001\n002', '001\n001');
    console.log(result.ok, result.issues); // false, rescan and missing

Input is plain text, not CSV. Blank lines and the initial BOM are ignored. Line numbers are one-based. Order does not matter. Whitespace at either edge is flagged. Case, leading zeros and embedded ASCII GS are significant. A literal escape and a control character differ. Check scanner prefixes, separators and truncation before comparing. Empty input on both sides never passes.

No camera decoding, authenticity checks, registry queries or stock updates. Matching two incomplete lists cannot prove completeness. JSON contains raw exception codes. Keep real data private.

## Development
Run node --test test.js with Node 22 or 24. The test suite includes 50,000 synthetic serials. Browser UI is independent of Node.

## Pilot feedback
Report scanner model, export format, expected vs actual behavior and a minimal **synthetic** case. Never upload real serials, customer files or screenshots containing identifiers. For changes, add a regression test and explain how the discrepancy output changes.
