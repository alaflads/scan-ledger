"""Run from the repo root. See BENCHMARK.md for dependencies and scope."""
import os
from io import BytesIO
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from pylibdmtx.pylibdmtx import decode
import zxingcpp

def score(engine, ref, codes):
    values = set(codes)
    print(engine, 'matched', len(ref & values), 'missing', len(ref-values),
          'unexpected', len(values-ref), 'repeats', len(codes)-len(values), flush=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    print(browser.version)
    for size, scale in [(n, 1) for n in (12,48,100,200)] + [(n, 0.35) for n in (100,200)]:
        path = Path('demo' + (str(size) if size != 12 else '') + '.png')
        ref = set(path.with_suffix('.txt').read_text(encoding='utf-8').splitlines())
        if len(ref) != size:
            raise ValueError(path)
        img = Image.open(path).convert('RGB')
        if scale != 1:
            img = img.resize(tuple(round(d * scale) for d in img.size), Image.Resampling.LANCZOS)
        buf = BytesIO()
        img.save(buf, format='PNG')
        print(path, img.size, flush=True)
        page = browser.new_page(offline=True)
        page.goto(Path('index.html').resolve().as_uri())
        page.set_input_files('#files', dict(name=path.name, mimeType='image/png', buffer=buf.getvalue()))
        page.wait_for_function("document.querySelector('#camera').textContent === 'Начать сканирование' && !document.querySelector('#photo').hidden")
        if not page.input_value('#scans') and not page.inner_text("#state").startswith("Коды не найдены"):
            raise RuntimeError(page.inner_text('#state'))
        score('Scan Ledger', ref, page.input_value('#scans').splitlines())
        page.close()
        hits = zxingcpp.read_barcodes(img, formats=zxingcpp.BarcodeFormat.DataMatrix)
        score('ZXing-C++', ref, [h.bytes.decode('ascii') for h in hits])
        hits = decode(img)
        score('libdmtx', ref, [h.data.decode('ascii') for h in hits])
    browser.close()
