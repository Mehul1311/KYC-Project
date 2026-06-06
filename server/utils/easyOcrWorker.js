const path = require("path");
const { spawn } = require("child_process");
const readline = require("readline");

let worker = null;
let rl = null;
let seq = 0;
const pending = new Map(); // id -> { resolve, reject, timer }

function cleanupWorker(reason) {
  if (worker) {
    try {
      worker.kill();
    } catch (_) {
      // ignore
    }
  }
  worker = null;
  if (rl) {
    try {
      rl.close();
    } catch (_) {
      // ignore
    }
  }
  rl = null;

  for (const [id, p] of pending.entries()) {
    clearTimeout(p.timer);
    p.reject(new Error(reason || "[OCR] EasyOCR worker stopped"));
    pending.delete(id);
  }
}

function ensureWorker(pyBin) {
  if (worker && worker.exitCode == null) return;

  const runnerPath = path.join(__dirname, "ocrEasyOcrRuns.py");
  worker = spawn(pyBin, [runnerPath, "--server"], {
    stdio: ["pipe", "pipe", "pipe"],
    env: {
      ...process.env,
      PYTHONUTF8: "1",
      PYTHONIOENCODING: "utf-8",
    },
    windowsHide: true,
  });

  worker.on("error", (err) => {
    cleanupWorker(`[OCR] EasyOCR worker error: ${err?.message || err}`);
  });
  worker.on("close", (code) => {
    cleanupWorker(`[OCR] EasyOCR worker exited (${code})`);
  });

  rl = readline.createInterface({ input: worker.stdout });
  rl.on("line", (line) => {
    const trimmed = String(line || "").trim();
    if (!trimmed) return;
    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch (_) {
      return;
    }
    const id = msg?.id;
    if (!id || !pending.has(id)) return;
    const p = pending.get(id);
    pending.delete(id);
    clearTimeout(p.timer);
    if (msg.ok) return p.resolve(msg.result || {});
    return p.reject(new Error(msg.error || "[OCR] EasyOCR failed"));
  });

  // If python prints errors, surface them so diagnosing is easier.
  worker.stderr.on("data", (d) => {
    const s = d.toString("utf8").trim();
    if (s) console.warn("[OCR][easyocr]", s.slice(0, 1000));
  });
}

async function callEasyOcr(payload) {
  const timeoutMs = Number(process.env.OCR_EASYOCR_TIMEOUT_MS || 120000);
  const candidates = [
    process.env.OCR_EASYOCR_PYTHON_BIN,
    "python",
    "python3",
    "py",
  ].filter(Boolean);

  let lastErr = null;
  for (const pyBin of candidates) {
    try {
      ensureWorker(pyBin);
      const id = `req_${Date.now()}_${(seq += 1)}`;
      const msg = { id, payload };
      const outLine = JSON.stringify(msg);

      const p = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error("[OCR] EasyOCR timed out"));
          cleanupWorker("[OCR] EasyOCR worker timed out");
        }, timeoutMs);
        pending.set(id, { resolve, reject, timer });
        worker.stdin.write(outLine + "\n");
      });
      return p;
    } catch (err) {
      lastErr = err;
      if (err && (err.code === "ENOENT" || /not recognized|not found/i.test(err.message))) {
        continue;
      }
      // Worker might be in a bad state; reset and let next attempt restart it.
      cleanupWorker(err?.message || "[OCR] EasyOCR worker failure");
      throw err;
    }
  }

  throw lastErr || new Error("[OCR] Could not start Python EasyOCR worker");
}

module.exports = { callEasyOcr };

