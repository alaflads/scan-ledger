# Scan Ledger · 0.2.0

[Open the live scanner](https://alaflads.github.io/scan-ledger/) · [Test sheet for a second screen](https://alaflads.github.io/scan-ledger/demo.png)

## Live scanning

On a phone, choose **Начать сканирование** and allow the rear camera. Sweep across the labels. The counter updates on each new detection. Stop with **Стоп**. The worker takes the latest frame after it finishes decoding, so old frames do not queue up. File video is processed separately at three samples per second. Photos are optional.

Для проверки без товара откройте тестовый лист на компьютере и направьте на него камеру телефона. Проведите по рядам дважды. Ожидается 12 уникальных кодов. Если часть не прочиталась, поднесите камеру ближе и пройдите ещё раз.

A local Data Matrix scanner and reconciliation tool for serialized shipments. Compare a manifest against detections from photos, a camera or a video without uploading the labels. The interface is in Russian.

## Try it without hardware

Download index.html with the GitHub **Download raw file** button and open it in a current desktop browser. It contains the decoder, workbook writer and sample. For camera access use HTTPS or run `python3 -m http.server 8000 --bind 127.0.0.1` in this directory and open http://localhost:8000 on that computer.

Select **Распознать пример**. The app decodes the sample image on your device. Expect 12 unique scans, 11 clean matches, one missing serial and one unexpected serial. The two discrepancies are deliberate. The sample is separate from real scans.

## Быстрый старт

1. Откройте сканер. Нажмите «Распознать пример» или начните свою партию с «Очистить всё».
2. Загрузите документ TXT в UTF-8 или вставьте полные коды по одному на строку. Порядок не важен.
3. Разрешите камеру или выберите снимок либо видео. Держите этикетки в фокусе. При бликах смените угол. Сравните счётчик с числом упаковок.
4. Проверьте расхождения и сохраните отчёт до закрытия страницы. В Excel и CSV разделитель ASCII GS показан как ␝. JSON сохраняет исходные строки. Открывайте CSV как текст, чтобы сохранить ведущие нули.
5. Нажмите «Очистить всё» перед следующей партией.

## Limits

Only use with unique serials. Same-frame duplicates are flagged. Detections across frames and photos are deduplicated and cannot prove that two different physical items have different labels. Manual repeats in the text area are reported. Live overlays lag behind motion. Video sampling can miss brief appearances. No guarantee of completeness, authenticity or regulatory compliance. No registry lookups. Codes containing NUL or line breaks cannot be imported from the scanner. No automatic scanner-prefix removal. Session data is held in memory. Treat downloaded reports as sensitive.

## Development

Use Node.js 22+ and Python 3. Run `npm ci --ignore-scripts`, then `npm run build` and `npm test`. The build inlines ZXing-WASM and SheetJS in index.html. SheetJS is used only to write spreadsheets. No CDN is needed at runtime. Third-party notices are included in the app. Original code is MIT licensed.

The pure Node module also works separately:

    const { reconcile } = require('./ledger.js');
    const result = reconcile('001\n002', '001\n001');
    console.log(result.ok, result.issues);

Report browser, device, lighting and expected versus actual counts. Use synthetic examples only. Do not post real identifiers, manifests or client photographs.
