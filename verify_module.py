"""Integration checks with a local-only web origin and a fresh browser context."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
origin = 'https://scanner.test/'
def local(route):
    name = route.request.url.removeprefix(origin)
    if name not in ('index.html','en.html','scan-ledger.mjs','demo48.png'):
        route.abort()
        return
    route.fulfill(path=root / name, content_type='text/javascript' if name.endswith('.mjs')
                  else 'image/png' if name.endswith('.png') else 'text/html')

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    page = browser.new_page(viewport={'width': 375, 'height': 812})
    page.route('**/*',local)
    page.goto(origin+'en.html')
    page.click('#demo')
    page.wait_for_function("document.querySelector('#actual').textContent==='12'")
    assert page.inner_text('#result') == 'Clean matches — 11 of 12'
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('.lang')
    assert page.input_value('#manifest') == ''
    page.fill('#manifest','A\nB')
    page.fill('#scans','A\nC')
    page.click('.lang')
    assert page.inner_text('#result') == 'Clean matches — 1 of 2'
    assert page.input_value('#scans') == 'A\nC'
    page.goto(origin+'demo48.png')
    result = page.evaluate("""async () => {
      const {createScanner} = await import('./scan-ledger.mjs');
      const scanner = createScanner();
      const img = document.querySelector('img');
      await img.decode();
      const c = document.createElement('canvas');
      c.width=img.naturalWidth; c.height=img.naturalHeight;
      const ctx=c.getContext('2d');
      ctx.drawImage(img,0,0);
      const frame=ctx.getImageData(0,0,c.width,c.height);
      const first=scanner.decode(frame);
      const busy=await scanner.decode(frame).then(()=>false,e=>e.message==='Scanner busy');
      const hits=await first;
      const preserved=frame.data.byteLength>0;
      const aborted=scanner.decode(frame,{transfer:true}).catch(e=>e.name==='AbortError');
      scanner.close();
      const closed=await scanner.decode(new ImageData(2,2)).then(()=>false,e=>e.message==='Scanner closed');
      return {codes:hits.map(h=>h.text),busy,preserved,closed,aborted:await aborted,transferred:!frame.data.byteLength};
    }""")
    assert sorted(result.pop('codes')) == sorted((root/'demo48.txt').read_text().splitlines())
    assert all(v is True for v in result.values()),result
    print('English sample, viewport, language change, session and standalone module OK',result)
    browser.close()
