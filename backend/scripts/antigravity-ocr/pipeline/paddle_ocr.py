from __future__ import annotations

import sys
from typing import Any, Dict, List, Optional, Tuple


_PADDLE_OCR_MODEL: Any = None
_PADDLE_OCR_ERROR: Optional[str] = None


def _load_deps():
    try:
        import cv2
        from paddleocr import PaddleOCR
    except Exception as exc:
        return None, None, str(exc)
    return cv2, PaddleOCR, ""


def _get_model():
    global _PADDLE_OCR_MODEL
    global _PADDLE_OCR_ERROR

    if _PADDLE_OCR_MODEL is not None:
        return _PADDLE_OCR_MODEL
    if _PADDLE_OCR_ERROR is not None:
        return None

    _, PaddleOCR, err = _load_deps()
    if err:
        _PADDLE_OCR_ERROR = f"paddle deps missing: {err}"
        return None

    try:
        _PADDLE_OCR_MODEL = PaddleOCR(lang="en", use_angle_cls=True, show_log=False)
    except Exception as exc:
        _PADDLE_OCR_ERROR = f"paddle init failed: {exc}"
        return None
    return _PADDLE_OCR_MODEL


def _flatten_ocr_result(result: Any) -> Tuple[List[str], List[float]]:
    lines: List[str] = []
    confidences: List[float] = []
    if not result:
        return lines, confidences

    for block in result:
        if not isinstance(block, list):
            continue
        for line in block:
            if (
                isinstance(line, (list, tuple))
                and len(line) >= 2
                and isinstance(line[1], (list, tuple))
            ):
                text = str(line[1][0] if len(line[1]) > 0 else "").strip()
                conf_val = line[1][1] if len(line[1]) > 1 else 0.0
                try:
                    conf = float(conf_val)
                except Exception:
                    conf = 0.0
                if text:
                    lines.append(text)
                    confidences.append(max(0.0, min(1.0, conf)))
    return lines, confidences


def _dedupe_lines(lines: List[str]) -> List[str]:
    unique: List[str] = []
    seen = set()
    for line in lines:
        cleaned = " ".join(line.split()).strip()
        if not cleaned:
            continue
        key = cleaned.lower()
        if key in seen:
            continue
        seen.add(key)
        unique.append(cleaned)
    return unique


def ocr_images(image_paths: List[str]) -> Dict[str, Any]:
    """
    Optional PaddleOCR pass.
    Returns text + confidence; if PaddleOCR isn't installed, returns warning.
    """
    cv2, _, err = _load_deps()
    if err:
        msg = f"PaddleOCR unavailable: {err}"
        return {"text": "", "confidence": 0.0, "warnings": [msg]}

    model = _get_model()
    if model is None:
        msg = _PADDLE_OCR_ERROR or "PaddleOCR model unavailable"
        return {"text": "", "confidence": 0.0, "warnings": [msg]}

    collected_lines: List[str] = []
    confidences: List[float] = []
    warnings: List[str] = []

    for image_path in image_paths:
        image = cv2.imread(image_path)
        if image is None:
            warnings.append(f"PaddleOCR skipped unreadable image: {image_path}")
            continue
        try:
            result = model.ocr(image, cls=True)
        except Exception as exc:
            warnings.append(f"PaddleOCR failed on {image_path}: {exc}")
            continue

        lines, confs = _flatten_ocr_result(result)
        collected_lines.extend(lines)
        confidences.extend(confs)

    unique_lines = _dedupe_lines(collected_lines)
    overall_confidence = (
        round(sum(confidences) / len(confidences), 4) if confidences else 0.0
    )

    return {
        "text": "\n".join(unique_lines).strip(),
        "confidence": overall_confidence,
        "warnings": warnings,
    }
