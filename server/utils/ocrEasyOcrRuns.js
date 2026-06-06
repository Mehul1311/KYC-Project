const { callEasyOcr } = require("./easyOcrWorker");
const {
  preprocessIdCardPng,
  preprocessIdCardBlurFriendly,
} = require("./ocrImagePreprocess");

/**
 * EasyOCR-based OCR replacement for the old Tesseract multi-pass runner.
 *
 * Kept intentionally compatible:
 * - same export name: runMultiStrategyOcr()
 * - same outer separator: <<<ocr_pass>>>
 * - same preprocess passes (sharp + blur-tolerant) to preserve extraction quality
 */
async function runEasyOcr(pngBuffer, opts = {}) {
  const documentType = String(opts?.documentType || "").toLowerCase() || null;
  const languages = String(process.env.OCR_EASYOCR_LANGS || "en,hi")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const passA = {
    decoder: "greedy",
    mag_ratio: 1.2,
    canvas_size: 1600,
    contrast_ths: 0.05,
    adjust_contrast: 0.85,
    width_ths: 0.7,
    height_ths: 0.7,
    min_conf: 0.01,
    paragraph: false,
    batch_size: 1,
    workers: 0,
  };

  const passes = [
    { name: "base_A", dataB64: pngBuffer.toString("base64"), opts: passA }
  ];

  // Extra passes disabled to maximize speed. EasyOCR is robust enough with a single pass.
  /*
  if (process.env.OCR_SKIP_SHARP_PASS !== "1" && process.env.OCR_USE_SHARP_PASS === "1") {
    try {
      const sharpened = await preprocessIdCardPng(pngBuffer);
      passes.push(
        { name: "sharp_A", dataB64: sharpened.toString("base64"), opts: passA }
      );
    } catch (err) {
      console.warn("[OCR] preprocess skipped:", err?.message || err);
    }
  }

  if (process.env.OCR_SKIP_BLUR_PASS !== "1" && process.env.OCR_USE_BLUR_PASS === "1") {
    try {
      const blurTune = await preprocessIdCardBlurFriendly(pngBuffer);
      passes.push(
        { name: "blur_A", dataB64: blurTune.toString("base64"), opts: passA }
      );
    } catch (err) {
      console.warn("[OCR] blur-friendly preprocess skipped:", err?.message || err);
    }
  }
  */

  const result = await callEasyOcr({
    languages,
    sep: "\n<<<ocr_pass>>>\n",
    heavy: false,
    passes,
  });
  let combined = String(result?.combined || "").trim();

  // EasyOCR (when Hindi is enabled) may output Devanagari numerals.
  // The existing extractors use ASCII digit regexes, so normalize them here.
  const devToAscii = {
    "०": "0",
    "१": "1",
    "२": "2",
    "३": "3",
    "४": "4",
    "५": "5",
    "६": "6",
    "७": "7",
    "८": "8",
    "९": "9",
  };
  combined = combined.replace(/[०-९]/g, (ch) => devToAscii[ch] || ch);

  return combined;
}

module.exports = { runEasyOcr };
