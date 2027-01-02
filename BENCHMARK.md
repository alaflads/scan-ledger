# Data Matrix recovery on six synthetic images

How much detail can a phone scanner afford to lose? This check measures which serials survive resizing before decoding. It does not measure phone autofocus, motion blur, battery use, elapsed time or warehouse performance.

## Results

Each cell counts distinct expected strings recovered in a single image. All three paths returned zero unexpected strings. Scan Ledger deduplicates results in the UI, so its counts cannot measure raw repeat detections.

| Source | Input in pixels | Expected | Scan Ledger 0.4.0 | ZXing-C++ | libdmtx |
|---|---:|---:|---:|---:|---:|
| [12](demo.png) | 1200 × 900 | 12 | 12 | 12 | 12 |
| [48](demo48.png) | 1200 × 900 | 48 | 48 | 48 | 48 |
| [100](demo100.png) | 2400 × 2400 | 100 | 100 | 100 | 100 |
| [200](demo200.png) | 3000 × 1500 | 200 | 200 | 200 | 200 |
| 100 at 35% | 840 × 840 | 100 | 100 | 100 | 100 |
| 200 at 35% | 1050 × 525 | 200 | 102 | 103 | 87 |

All three recovered all 360 serials at full resolution. On the smallest dense input, even the best result missed 97 labels. Move closer and sweep overlapping rows when scanning a crowded shelf. A second pass from the same distance may repeat the same omissions.

## Method and limitations

Run [compare.py](compare.py) from the repository root. It opens each file as RGB, resizes the last two inputs with Pillow Lanczos, and feeds the same pixels to all three paths. The browser uses its photo input with the network disabled. The other readers process the entire image using their standard Python bindings with Data Matrix selected. The reference is the adjacent TXT file. No tuning per image or retries. One run per input, synthetic ASCII payloads only.

Scan Ledger uses ZXing-WASM 2.2.1, itself based on ZXing-C++. The direct ZXing-C++ run is a related implementation baseline. libdmtx is an independent decoder. These results do not establish superiority over other scanner apps.

Tested with Python 3.12, Chromium 131.0.6778.0, Playwright 1.62.0, Pillow 13.0.0, zxing-cpp 3.2.3, pylibdmtx 0.1.10 and system libdmtx 0.7.5. Install libdmtx through your OS first. In a virtual environment run

```sh
python -m pip install playwright pillow zxing-cpp pylibdmtx
python -m playwright install chromium
python compare.py
```

Set CHROMIUM_PATH to use a local browser executable. Record your versions when comparing results. See [the recorded output](benchmark-output.txt) and the [separate overlapping crop test](verify_scanner.py).
