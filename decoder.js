// MIT · Scan Ledger contributors. Shared by the UI and scan-ledger.mjs.
// One in-flight frame per decoder. Never queue stale camera frames.
function createScanner({timeoutMs = 25000} = {}) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new RangeError('Invalid timeout');
  let worker, pending, closed = false;
  function start() {
    if (closed) throw new Error('Scanner closed');
    if (worker) return;
    const url = URL.createObjectURL(new Blob([workerSource], {type:'text/javascript'}));
    try { worker = new Worker(url) } finally { URL.revokeObjectURL(url) }
    worker.onmessage = ({data}) => {
      if (!pending) return;
      const task = pending;
      pending = null;
      clearTimeout(task.timer);
      if (data.error) task.reject(new Error(data.error));
      else task.resolve(data.hits);
    };
    worker.onerror = event => cancel(new Error(event.message || 'Decoder worker failed'));
    worker.onmessageerror = () => cancel(new Error('Invalid worker message'));
  }
  function cancel(error) {
    if (worker) {
      worker.onmessage = worker.onerror = worker.onmessageerror = null;
      worker.terminate();
      worker = null;
    }
    if (pending) {
      clearTimeout(pending.timer);
      pending.reject(error);
      pending = null;
    }
  }
  async function decode(frame, {live=false, transfer=false} = {}) {
    if (pending) throw new Error('Scanner busy');
    if (!(frame instanceof ImageData) || !frame.data.byteLength) throw new TypeError('Expected ImageData');
    start();
    return new Promise((resolve,reject) => {
      const timer = setTimeout(() => cancel(new Error('Decoder timeout')), timeoutMs);
      pending = {resolve,reject,timer};
      try { worker.postMessage({frame,live},transfer ? [frame.data.buffer] : []) }
      catch (error) { cancel(error) }
    });
  }
  function close() {
    closed = true;
    cancel(new DOMException('Scanner closed','AbortError'));
  }
  return {start,decode,close};
}
