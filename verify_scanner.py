"""Offline regression check of the shipped HTML. Requires Python and Playwright."""
import base64
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
SWEEP = """async url => {
  const img = new Image();
  img.src = url;
  await img.decode();
  const cam = document.createElement('canvas');
  const g = cam.getContext('2d');
  cam.width = cam.videoWidth = 1200;
  cam.height = cam.videoHeight = 900;
  const id = start('live');
  try {
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 5; i++) {
        const x = (img.width - cam.width) * (j % 2 ? 4-i : i) / 4;
        const y = (img.height - cam.height) * j / 3;
        g.drawImage(img, -x, -y);
        await scan(cam, id);
      }
    }
  } finally { stop(); }
}"""


def verify(browser, size, sweep):
    page = browser.new_page(offline=True)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto((ROOT / "index.html").as_uri())
    image = ROOT / f"demo{size}.png"
    wanted = image.with_suffix(".txt").read_text(encoding="utf-8").splitlines()
    if len(set(wanted)) != size or len(wanted) != size:
        raise ValueError(f"Bad fixture for {size}")
    page.click("#tests summary")
    page.click(f'[data-sheet="{size}"]')
    if sweep:
        page.evaluate(SWEEP, "data:image/png;base64," +
                      base64.b64encode(image.read_bytes()).decode())
    else:
        page.set_input_files("#files", image)
        page.wait_for_function("document.querySelector('#scans').value.length > 0")
    scanned = page.input_value("#scans").splitlines()
    if sorted(scanned) != sorted(wanted) or page.inner_text("#result") != "Все коды совпали" or errors:
        raise RuntimeError(f"{size} sweep={sweep}: got {len(scanned)}, "
                           f"missing {set(wanted)-set(scanned)}, "
                           f"unexpected {set(scanned)-set(wanted)}, errors {errors}")
    print("sweep" if sweep else "still", size, "exact match", flush=True)
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        print("Chromium", browser.version)
        for size in (48, 100, 200):
            verify(browser, size, False)
        for size in (100, 200):
            verify(browser, size, True)
        browser.close()
