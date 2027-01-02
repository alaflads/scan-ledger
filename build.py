from pathlib import Path as P
from base64 import b64encode
import json
n=P('node_modules')
z=n/'zxing-wasm'
def b(p):return b64encode(P(p).read_bytes()).decode()
def read(p):return P(p).read_text()
worker=read(z/'dist/iife/reader/index.js')+'\n'+read('reader.js').replace('@@WASM@@',b(z/'dist/reader/zxing_reader.wasm'))
notices='ZXing-WASM 2.2.1\n'+read(z/'LICENSE')+'\nZXing-C++ and SheetJS Community Edition 0.18.5 (SheetJS LLC) — Apache 2.0\n'+read(n/'xlsx/LICENSE')
from html import escape
import re
core='const workerSource='+json.dumps(worker)+';\n'+read('decoder.js')
module_licenses=notices.split('ZXing-C++ and SheetJS')[0]+'ZXing-C++ — Apache 2.0\n'+read(n/'xlsx/LICENSE')+'\n'+read('LICENSE')
P('scan-ledger.mjs').write_text('/*! '+module_licenses.replace('*/','* /')+' */\n'+core+'\nexport {createScanner};\n')
base='\n'.join([read(n/'xlsx/dist/xlsx.mini.min.js'),read('ledger.js'),core,
    'const sampleCodes='+json.dumps(read('demo.txt'))+';',
    'const sheets='+json.dumps({n:read(f'demo{n}.txt') for n in (48,100,200)})+';'])
translations=json.loads(read('en.json'))
def translate(source):
    pattern='|'.join(map(re.escape,sorted(translations,key=len,reverse=True)))
    output=re.sub(pattern,lambda m:translations[m[0]],source)
    if re.search('[А-Яа-яЁё]',output):
        raise ValueError([line for line in output.splitlines() if re.search('[А-Яа-яЁё]',line)])
    return output
for language in ('ru','en'):
    template=read('template.html')
    scanner=read('scanner.js')
    if language=='en':
        template=translate(template).replace('<html lang="ru">','<html lang="en">')
        template=template.replace('href="en.html" lang="en" hreflang="en">English','href="index.html" lang="ru" hreflang="ru">Русский')
        scanner=translate(scanner)
    js=base+'\n'+scanner
    html=template.replace('@@DEMO@@',b('demo.png')).replace('@@LICENSE@@',escape(notices+'\n'+read('LICENSE'))).replace('@@JS@@',js.replace('</script','<\\/script'))
    P('index.html' if language=='ru' else 'en.html').write_text(html)
