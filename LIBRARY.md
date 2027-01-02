# Scan Ledger browser decoder

Copy [scan-ledger.mjs](scan-ledger.mjs) into a web project and serve it as JavaScript. No npm install or external model is needed at runtime. The module embeds ZXing-WASM, a worker and license notices. It requires a browser with WebAssembly, Worker, Blob URLs and ImageData. Content security policies must allow your worker and WebAssembly. Build from source using the instructions in the README.

## Decode a canvas

```js
import { createScanner } from './scan-ledger.mjs';

export async function readCanvas(canvas) {
  const scanner = createScanner();
  try {
    const ctx = canvas.getContext('2d');
    const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const hits = await scanner.decode(frame);
    return hits.filter(hit => !hit.unread).map(hit => hit.text);
  } finally {
    scanner.close();
  }
}
```

## Decode a live stream

Pass a playing video with camera permission already granted. The caller owns the stream and should stop the tracks on exit. Reuse one scanner, await each result, and sample the latest frame. This example skips repeats within a session.

```js
import { createScanner } from './scan-ledger.mjs';

export async function sweep(video, onCode, signal) {
  const scanner = createScanner();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const seen = new Set();
  try {
    while (!signal.aborted && !video.ended && !video.paused) {
      await new Promise(requestAnimationFrame);
      if (signal.aborted || video.readyState < 2) continue;
      const w = video.videoWidth, h = video.videoHeight;
      if (!w || !h) continue;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.drawImage(video, 0, 0);
      const frame = ctx.getImageData(0, 0, w, h);
      const hits = await scanner.decode(frame, { live: true, transfer: true });
      if (signal.aborted) break;
      for (const hit of hits) {
        if (hit.unread || !hit.text || seen.has(hit.text)) continue;
        seen.add(hit.text);
        onCode(hit.text, hit.position);
      }
    }
  } finally {
    scanner.close();
  }
}
```

## Contract

- `createScanner({ timeoutMs: 25000 })` creates an independent reader. Call `start()` to create the worker early or let the first decode do it.
- `decode(imageData, options)` returns a promise of up to 255 Data Matrix hits. A successful hit has text and position with topLeft, topRight, bottomRight and bottomLeft in input pixels. The decoder does not deduplicate, capture video, store results or render overlays.
- `live` defaults to false. Live mode disables inversion retries and may include unread candidates with `unread: true` and position only. Never count them as serials.
- `transfer` defaults to false. Enabling it detaches the image buffer. A concurrent call rejects with Scanner busy. Timeouts terminate the worker and allow a fresh attempt.
- `close()` releases the worker, aborts a pending call and permanently closes the reader. Handle promise rejections at your UI boundary.
- Run `python verify_module.py` after installing Playwright and Chromium. It tests a standalone import, exact recovery, concurrent calls, buffer ownership, cancellation and language switching.
