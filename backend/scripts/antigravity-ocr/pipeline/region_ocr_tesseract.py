from __future__ import annotations

import sys
from typing import Any, Dict, List, Optional, Tuple


BBox = Tuple[int, int, int, int]


def _load_deps():
    try:
        import cv2
        import pytesseract
    except Exception as exc:
        return None, None, str(exc)
    return cv2, pytesseract, ""


def _build_config(psm: int, lang: str) -> str:
    return f"--oem 1 --psm {psm} -l {lang}"


def _preprocess_for_ocr(image: Any, cv2: Any) -> Any:
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    denoised = cv2.GaussianBlur(gray, (3, 3), 0)
    normalized = cv2.normalize(denoised, None, 0, 255, cv2.NORM_MINMAX)
    binary = cv2.adaptiveThreshold(
        normalized,
        255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY,
        31,
        11,
    )
    return binary


def _parse_word_confidence(data: Dict[str, List[Any]]) -> float:
    conf_values: List[float] = []
    for raw in data.get("conf", []):
        try:
            val = float(raw)
        except Exception:
            continue
        if val >= 0:
            conf_values.append(val / 100.0)
    if not conf_values:
        return 0.0
    return round(sum(conf_values) / len(conf_values), 4)


def _ocr_np_image(image: Any, psm: int = 6, lang: str = "eng") -> Dict[str, Any]:
    cv2, pytesseract, err = _load_deps()
    if err:
        return {"text": "", "confidence": 0.0, "error": err}

    if image is None:
        return {"text": "", "confidence": 0.0}

    config = _build_config(psm, lang)
    try:
        processed = _preprocess_for_ocr(image, cv2)
        text = pytesseract.image_to_string(processed, config=config).strip()
        data = pytesseract.image_to_data(
            processed,
            config=config,
            output_type=pytesseract.Output.DICT,
        )
        confidence = _parse_word_confidence(data)
        return {"text": text, "confidence": confidence}
    except Exception as exc:
        return {"text": "", "confidence": 0.0, "error": str(exc)}


def ocr_image_with_confidence(image_path: str, psm: int = 6, lang: str = "eng") -> Dict[str, Any]:
    cv2, _, err = _load_deps()
    if err:
        print(f"[Warning] OCR dependencies missing: {err}", file=sys.stderr)
        return {"text": "", "confidence": 0.0, "warnings": [err]}

    image = cv2.imread(image_path)
    if image is None:
        return {"text": "", "confidence": 0.0, "warnings": ["Could not load image"]}

    result = _ocr_np_image(image, psm=psm, lang=lang)
    if result.get("error"):
        print(f"[Warning] Tesseract OCR failed on {image_path}: {result['error']}", file=sys.stderr)
    return result


def ocr_image(image_path: str, psm: int = 6) -> str:
    """
    OCR a full image using pytesseract and OpenCV preprocessing.
    """
    result = ocr_image_with_confidence(image_path, psm=psm, lang="eng")
    return str(result.get("text") or "").strip()


def ocr_bbox(image_path: str, bbox: BBox, psm: int = 6) -> str:
    """
    Crop an image region (x, y, w, h) and OCR only that region.
    """
    cv2, _, err = _load_deps()
    if err:
        print(f"[Warning] OCR dependencies missing: {err}", file=sys.stderr)
        return ""

    image = cv2.imread(image_path)
    if image is None:
        return ""

    h_img, w_img = image.shape[:2]
    x, y, w, h = bbox
    x = max(0, min(int(x), w_img - 1))
    y = max(0, min(int(y), h_img - 1))
    w = max(1, min(int(w), w_img - x))
    h = max(1, min(int(h), h_img - y))
    crop = image[y : y + h, x : x + w]
    result = _ocr_np_image(crop, psm=psm, lang="eng")
    if result.get("error"):
        print(f"[Warning] BBox OCR failed: {result['error']}", file=sys.stderr)
    return str(result.get("text") or "").strip()


def ocr_regions(
    image_path: str,
    regions: Optional[Dict[str, List[BBox]]] = None,
    lang: str = "eng",
) -> Dict[str, Any]:
    """
    OCR full image by region map. Region keys can include:
    header, table, body, summary.
    """
    cv2, _, err = _load_deps()
    if err:
        msg = f"OCR dependencies missing: {err}"
        print(f"[Warning] {msg}", file=sys.stderr)
        return {
            "full_text": "",
            "region_text": {},
            "region_confidence": {"overall": 0.0},
            "boxes_ocr": [],
            "warnings": [msg],
        }

    image = cv2.imread(image_path)
    if image is None:
        return {
            "full_text": "",
            "region_text": {},
            "region_confidence": {"overall": 0.0},
            "boxes_ocr": [],
            "warnings": ["Could not load image for region OCR"],
        }

    h_img, w_img = image.shape[:2]
    regions = regions or {}
    if not any(regions.values()):
        full = _ocr_np_image(image, psm=6, lang=lang)
        return {
            "full_text": str(full.get("text") or ""),
            "region_text": {"full": str(full.get("text") or "")},
            "region_confidence": {"overall": float(full.get("confidence") or 0.0)},
            "boxes_ocr": [],
            "warnings": [],
        }

    category_order = ["header", "table", "body", "summary"]
    psm_by_category = {"header": 6, "table": 6, "body": 11, "summary": 6}

    region_text: Dict[str, str] = {}
    region_confidence: Dict[str, float] = {}
    boxes_ocr: List[Dict[str, Any]] = []
    all_text_parts: List[str] = []
    all_confidences: List[float] = []

    for category in category_order:
        boxes = regions.get(category, [])
        if not boxes:
            continue
        category_parts: List[str] = []
        category_conf: List[float] = []
        sorted_boxes = sorted(boxes, key=lambda box: (box[1], box[0]))
        for box in sorted_boxes:
            x, y, w, h = [int(v) for v in box]
            x = max(0, min(x, w_img - 1))
            y = max(0, min(y, h_img - 1))
            w = max(1, min(w, w_img - x))
            h = max(1, min(h, h_img - y))
            crop = image[y : y + h, x : x + w]

            ocr_result = _ocr_np_image(crop, psm=psm_by_category.get(category, 6), lang=lang)
            text = str(ocr_result.get("text") or "").strip()
            confidence = float(ocr_result.get("confidence") or 0.0)
            if text:
                category_parts.append(text)
                all_text_parts.append(text)
            category_conf.append(confidence)
            all_confidences.append(confidence)
            boxes_ocr.append(
                {
                    "category": category,
                    "bbox": [x, y, w, h],
                    "confidence": confidence,
                    "text": text,
                }
            )

        if category_parts:
            region_text[category] = "\n".join(category_parts)
        if category_conf:
            region_confidence[category] = round(
                sum(category_conf) / len(category_conf),
                4,
            )

    region_confidence["overall"] = (
        round(sum(all_confidences) / len(all_confidences), 4)
        if all_confidences
        else 0.0
    )

    if not all_text_parts:
        # If all boxes failed, fallback to full page OCR.
        full = _ocr_np_image(image, psm=6, lang=lang)
        fallback_text = str(full.get("text") or "").strip()
        if fallback_text:
            region_text["full"] = fallback_text
            all_text_parts.append(fallback_text)
            region_confidence["overall"] = max(
                region_confidence["overall"],
                float(full.get("confidence") or 0.0),
            )

    return {
        "full_text": "\n".join(all_text_parts).strip(),
        "region_text": region_text,
        "region_confidence": region_confidence,
        "boxes_ocr": boxes_ocr,
        "warnings": [],
    }
