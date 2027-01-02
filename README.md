# Scan Ledger · 0.4.0

[English demo](https://alaflads.github.io/scan-ledger/en.html) · [Русская версия](https://alaflads.github.io/scan-ledger/) · [Test sheet for a second screen](https://alaflads.github.io/scan-ledger/demo.png)

**Scan a shipment by sweeping a phone camera across Data Matrix labels.** Scan Ledger compares unique serials against a packing list and flags missing, unexpected and repeated codes. Matching counts can hide a substituted item. The built-in example shows this with 12 expected and 12 scanned labels.

The English and Russian browser app runs locally without a backend. The standalone [reconciliation module](ledger.js) has no runtime dependencies and works in Node.js. The browser decoder uses ZXing-WASM.

**Try it in 30 seconds.** Open the scanner in a fresh browser session and choose **Scan sample** (Распознать пример). The expected result is 11 clean matches, one missing serial and one unexpected serial. No camera permission is needed for this example.

## Use the decoder in your project

[Browser module and live video example](LIBRARY.md) · [Decoder comparison](BENCHMARK.md) · [Report a device test](https://github.com/alaflads/scan-ledger/issues/new?title=Camera%20test%20report)

Copy `scan-ledger.mjs` to your own site. The same worker code powers both interfaces. The module accepts ImageData and returns decoded strings and corner positions. No account or network calls are required for decoding.

## Help test on real devices

Open the [48-code sheet](https://alaflads.github.io/scan-ledger/demo48.png) on another screen. Choose **Test with a reference sheet → 48** on the phone and leave Target empty. Sweep across the sheet once and then back. Report the first-pass count, final matched count, any unexpected codes, phone model, browser and lighting in GitHub Issues. Describe any drifting outlines. Only share synthetic data. Reports in English or Russian are welcome.

## Reproduce the checks

Run `node --test test.js` with Node.js 22+ for the reconciliation suite. It includes a substitution test for each dense sheet, whitespace and separator checks, and a 50,000-row case. GitHub Actions runs this suite on pushes and pull requests.

For an optional offline browser check, run the following in a Python virtual environment from the repository root. Installation needs network access. Set `CHROMIUM_PATH` to use an existing compatible Chromium executable instead of installing one.

```sh
python -m pip install playwright
python -m playwright install chromium
python verify_scanner.py
python verify_module.py
```

| Synthetic sheet | Full PNG | 20 overlapping crops |
| --- | --- | --- |
| [48](demo48.png) | 48/48 | Not tested |
| [100](demo100.png) | 100/100 | 100/100 |
| [200](demo200.png) | 200/200 | 200/200 |

These are local results with Chromium 131 and the 0.4.0 HTML. [The browser check](verify_scanner.py) compares every decoded string to its reference list and checks the displayed reconciliation result. Each sweep feeds a 1200 × 900 canvas into the live decoder in four alternating rows, awaiting each frame. It bypasses the camera, overlay tracker and real-time scheduling. It cannot measure phone throughput or field accuracy.

**Known limitation.** Separate timed simulations of a 1.25-second pass sometimes captured only 21 of 24 codes. One repeated run ended in a browser crash. More device testing is needed. Use overlapping passes and check missing serials before accepting a shipment.

## Live scanning

On a phone, choose **Start scanning** (Начать сканирование) and allow the rear camera. Sweep across the labels. The counter updates on each new detection. Stop with **Stop** (Стоп). The worker takes the latest frame after it finishes decoding, so old frames do not queue up. File video is processed separately at three samples per second. Photos are optional.

Для проверки без товара откройте тестовый лист на компьютере и направьте на него камеру телефона. Проведите по рядам дважды. Ожидается 12 уникальных кодов. Если часть не прочиталась, поднесите камеру ближе и пройдите ещё раз.

For a camera test, open a linked sheet on a second screen. Expand **Test with a reference sheet** (Проверка по тестовому листу) on the phone and select its size. This replaces the current batch after confirmation. Leave the manual goal empty so only expected serials count.

## Проверка поточного режима

На компьютере откройте [48 кодов](https://alaflads.github.io/scan-ledger/demo48.png), [100 кодов](https://alaflads.github.io/scan-ledger/demo100.png) или [200 кодов](https://alaflads.github.io/scan-ledger/demo200.png). На телефоне раскройте «Проверка по тестовому листу», выберите такое же число и начните сканирование. Выбор заменит текущую партию после подтверждения. Ручную цель оставьте пустой. Увеличьте лист и ведите камеру по рядам с перекрытием. После остановки проверьте надпись «Все коды совпали». Отдельные списки доступны в [demo48.txt](demo48.txt), [demo100.txt](demo100.txt) и [demo200.txt](demo200.txt).

На двух больших листах размер и угол меняются, на каждой десятой метке есть небольшой белый дефект. Это синтетические данные. Проверка исходных PNG не измеряет скорость камеры. На телефоне кнопка «На весь экран» разворачивает камеру в пределах окна, если браузер не поддерживает системный полноэкранный режим.

## Try it without hardware

Download index.html with the GitHub **Download raw file** button and open it in a current desktop browser. It contains the decoder, workbook writer and sample. For camera access use HTTPS or run `python3 -m http.server 8000 --bind 127.0.0.1` in this directory and open http://localhost:8000 on that computer.

The built-in example uses synthetic serials. Clear the test batch before working with actual labels.

## Быстрый старт

1. Откройте сканер. Нажмите «Распознать пример» или начните свою партию с «Очистить всё».
2. Загрузите документ TXT в UTF-8 или вставьте полные коды по одному на строку. Порядок не важен.
3. Разрешите камеру или выберите снимок либо видео. Держите этикетки в фокусе. При бликах смените угол. Сравните счётчик с числом упаковок.
4. Проверьте расхождения и сохраните отчёт до закрытия страницы. В Excel и CSV разделитель ASCII GS показан как ␝. JSON сохраняет исходные строки. Открывайте CSV как текст, чтобы сохранить ведущие нули.
5. Нажмите «Очистить всё» перед следующей партией.

## Limits

Only use with unique serials. Same-frame duplicates are flagged. Detections across frames and photos are deduplicated and cannot prove that two different physical items have different labels. Manual repeats in the text area are reported. Live overlays lag behind motion. Video sampling can miss brief appearances. No guarantee of completeness, authenticity or regulatory compliance. No registry lookups. Codes containing NUL or line breaks cannot be imported from the scanner. No automatic scanner-prefix removal. The active manifest, scans, target and duplicate flags are saved in localStorage in this browser until cleared. Other pages on the same origin can access them. Use a trusted device, one tab at a time, and clear the batch after exporting. Storage may be unavailable or evicted. Camera frames are never saved by Scan Ledger. Treat downloaded reports as sensitive.

## Development

Use Node.js 22+ and Python 3. Run `npm ci --ignore-scripts`, then `npm run build` and `npm test`. Edit template.html, scanner.js and en.json for UI changes. The build generates index.html, en.html and scan-ledger.mjs. The build inlines ZXing-WASM and SheetJS in index.html. SheetJS is used only to write spreadsheets. No CDN is needed at runtime. Third-party notices are included in the app. Original code is MIT licensed.

The pure Node module also works separately:

    const { reconcile } = require('./ledger.js');
    const result = reconcile('001\n002', '001\n001');
    console.log(result.ok, result.issues);

Report browser, device, lighting and expected versus actual counts. Use synthetic examples only. Do not post real identifiers, manifests or client photographs.
