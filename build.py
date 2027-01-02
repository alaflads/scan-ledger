from pathlib import Path as P
from base64 import b64encode
import json
n=P('node_modules')
z=n/'zxing-wasm'
def b(p):return b64encode(P(p).read_bytes()).decode()
def read(p):return P(p).read_text()
worker=read(z/'dist/iife/reader/index.js')+'\n'+read('reader.js').replace('@@WASM@@',b(z/'dist/reader/zxing_reader.wasm'))
notices='ZXing-WASM 2.2.1\n'+read(z/'LICENSE')+'\nZXing-C++ and SheetJS Community Edition 0.18.5 (SheetJS LLC) — Apache 2.0\n'+read(n/'xlsx/LICENSE')
js='\n'.join([read(n/'xlsx/dist/xlsx.mini.min.js'),read('ledger.js'),'const workerSource='+json.dumps(worker)+';', 'const sampleCodes='+json.dumps(read('demo.txt'))+';','const sheets='+json.dumps({n:read(f'demo{n}.txt') for n in (48,100,200)})+';',read('scanner.js')])
from html import escape
P('index.html').write_text(read('template.html').replace('@@DEMO@@',b('demo.png')).replace('@@LICENSE@@',escape(notices+'\n'+read('LICENSE'))).replace('@@JS@@',js.replace('</script','<\\/script')))
