import base64
import json
import os
import sys
from typing import Any, Dict, List, Tuple

try:
    # Ensure EasyOCR/torch log output never crashes due to Windows codepages.
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
except Exception:
    pass


def _decode_image_b64(b64: str):
    """
    Decode a base64-encoded PNG/JPEG into an OpenCV RGB image (numpy array).
    """
    import numpy as np
    import cv2

    img_bytes = base64.b64decode(b64)
    arr = np.frombuffer(img_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not decode image bytes")
    # OpenCV uses BGR; EasyOCR expects RGB
    img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    return img


def _should_use_gpu() -> bool:
    """
    Decide whether to use GPU for EasyOCR.
    - If OCR_EASYOCR_GPU is explicitly set to 0/1, follow it.
    - Otherwise, auto-detect CUDA via torch.
    """
    raw = os.environ.get("OCR_EASYOCR_GPU", "").strip().lower()
    if raw in {"0", "false", "no"}:
        return False
    if raw in {"1", "true", "yes"}:
        return True

    try:
        import torch  # noqa: F401

        return bool(torch.cuda.is_available())
    except Exception:
        return False


def _reader(languages: List[str], gpu: bool):
    import easyocr

    # EasyOCR downloads weights on first run and caches them locally.
    return easyocr.Reader(languages, gpu=gpu)


def _heavy_preprocess_rgb(img_rgb):
    """
    Extra preprocessing aimed at ID-card scans:
    - CLAHE contrast on luminance
    - mild denoise
    """
    import cv2

    # CLAHE on grayscale then back to RGB
    gray = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2GRAY)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    gray2 = clahe.apply(gray)
    den = cv2.fastNlMeansDenoising(gray2, None, h=6, templateWindowSize=7, searchWindowSize=21)
    rgb = cv2.cvtColor(den, cv2.COLOR_GRAY2RGB)
    return rgb


def _read_one(reader, img_rgb, opts: Dict[str, Any]) -> str:
    # EasyOCR parameters: documented in their `readtext` signature.
    decoder = opts.get("decoder", "wordbeamsearch")
    beamWidth = int(opts.get("beamWidth", 10))
    batch_size = int(opts.get("batch_size", 1))
    workers = int(opts.get("workers", 0))

    canvas_size = int(opts.get("canvas_size", 3200))
    mag_ratio = float(opts.get("mag_ratio", 1.6))
    contrast_ths = float(opts.get("contrast_ths", 0.05))
    adjust_contrast = float(opts.get("adjust_contrast", 0.85))
    width_ths = float(opts.get("width_ths", 0.7))
    height_ths = float(opts.get("height_ths", 0.7))
    min_conf = float(opts.get("min_conf", 0.2))
    allowlist = opts.get("allowlist", None)
    blocklist = opts.get("blocklist", None)
    paragraph = bool(opts.get("paragraph", True))

    # `paragraph=True` tends to produce more coherent lines for field extraction.
    results = reader.readtext(
        img_rgb,
        detail=1,
        paragraph=paragraph,
        decoder=decoder,
        beamWidth=beamWidth,
        batch_size=batch_size,
        workers=workers,
        canvas_size=canvas_size,
        mag_ratio=mag_ratio,
        contrast_ths=contrast_ths,
        adjust_contrast=adjust_contrast,
        width_ths=width_ths,
        height_ths=height_ths,
        allowlist=allowlist,
        blocklist=blocklist,
    )

    # results: [ [bbox, text, confidence], ... ]
    texts: List[str] = []
    for item in results or []:
        text = str(item[1] or "").strip() if len(item) > 1 else ""
        conf = float(item[2]) if len(item) > 2 and item[2] is not None else None
        if not text:
            continue
        if conf is not None and conf < min_conf:
            continue
        texts.append(text)

    # Preserve EasyOCR ordering; keep per-pass blocks dense.
    return "\n".join(texts).strip()


def main():
    try:
        payload = json.loads(sys.stdin.read() or "{}")
    except Exception:
        print(json.dumps({"error": "Invalid JSON input"}))
        sys.exit(2)

    languages = payload.get("languages") or ["en", "hi"]
    sep = payload.get("sep") or "\n<<<ocr_pass>>>\n"
    heavy = bool(payload.get("heavy", True))
    passes = payload.get("passes") or []

    gpu = _should_use_gpu()
    reader = _reader(list(languages), gpu=gpu)

    pass_texts: List[str] = []
    for p in passes:
        data_b64 = p.get("dataB64") or ""
        opts = p.get("opts") or {}
        if not data_b64:
            pass_texts.append("")
            continue

        img_rgb = _decode_image_b64(data_b64)
        if heavy:
            try:
                img_rgb = _heavy_preprocess_rgb(img_rgb)
            except Exception:
                # Preprocess is best-effort; OCR should still run.
                pass

        text = _read_one(reader, img_rgb, opts)
        pass_texts.append(text)

    combined_parts = [t for t in pass_texts if t and t.strip()]
    combined = sep.join(combined_parts).strip()
    out = {"combined": combined, "passes": pass_texts}
    print(json.dumps(out, ensure_ascii=False))


def server_loop():
    """
    Persistent mode: read one JSON per line from stdin.
    Input: {"id": "...", "payload": {...}}
    Output: {"id": "...", "ok": true, "result": {...}} OR {"id": "...", "ok": false, "error": "..."}
    """
    readers: Dict[str, Any] = {}

    def get_reader(langs: List[str]):
        gpu = _should_use_gpu()
        key = ("gpu" if gpu else "cpu") + ":" + ",".join(langs)
        if key in readers:
            return readers[key]
        r = _reader(list(langs), gpu=gpu)
        readers[key] = r
        return r

    for line in sys.stdin:
        line = (line or "").strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
            req_id = msg.get("id")
            payload = msg.get("payload") or {}
            if not req_id:
                continue
            # Reuse the main logic by temporarily swapping stdin read.
            # Call core logic inline for speed.
            languages = payload.get("languages") or ["en", "hi"]
            sep = payload.get("sep") or "\n<<<ocr_pass>>>\n"
            heavy = bool(payload.get("heavy", True))
            passes = payload.get("passes") or []

            reader = get_reader(list(languages))

            pass_texts: List[str] = []
            for p in passes:
                data_b64 = p.get("dataB64") or ""
                opts = p.get("opts") or {}
                if not data_b64:
                    pass_texts.append("")
                    continue
                img_rgb = _decode_image_b64(data_b64)
                if heavy:
                    try:
                        img_rgb = _heavy_preprocess_rgb(img_rgb)
                    except Exception:
                        pass
                # Support per-pass overrides
                if "paragraph" in opts:
                    # We'll just pass through; _read_one reads paragraph=True currently.
                    pass
                text = _read_one(reader, img_rgb, opts)
                pass_texts.append(text)

            combined_parts = [t for t in pass_texts if t and t.strip()]
            combined = sep.join(combined_parts).strip()
            result = {"combined": combined, "passes": pass_texts}
            sys.stdout.write(json.dumps({"id": req_id, "ok": True, "result": result}, ensure_ascii=False) + "\n")
            sys.stdout.flush()
        except Exception as e:
            try:
                req_id = None
                try:
                    req_id = json.loads(line).get("id")
                except Exception:
                    req_id = None
                if req_id:
                    sys.stdout.write(json.dumps({"id": req_id, "ok": False, "error": str(e)}, ensure_ascii=False) + "\n")
                    sys.stdout.flush()
            except Exception:
                continue


if __name__ == "__main__":
    try:
        if "--server" in sys.argv:
            server_loop()
        else:
            main()
    except Exception as e:
        # Ensure Node can show meaningful errors.
        err = {"error": str(e)}
        print(json.dumps(err), file=sys.stderr)
        sys.exit(1)

