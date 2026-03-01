from __future__ import annotations

import os
import sys
from typing import Any, Dict, List, Optional, Tuple


BBox = Tuple[int, int, int, int]
RegionMap = Dict[str, List[BBox]]

_REGION_KEYS = ("header", "table", "body", "summary")
_LP_MODEL: Any = None
_LP_MODEL_ERROR: Optional[str] = None


def _empty_regions() -> RegionMap:
    return {key: [] for key in _REGION_KEYS}


def _clip_box(box: BBox, width: int, height: int) -> BBox:
    x, y, w, h = box
    x = max(0, min(x, width - 1))
    y = max(0, min(y, height - 1))
    w = max(1, min(w, width - x))
    h = max(1, min(h, height - y))
    return (x, y, w, h)


def _sorted_regions(regions: RegionMap) -> RegionMap:
    for key in regions:
        regions[key] = sorted(regions[key], key=lambda box: (box[1], box[0]))
    return regions


def approximate_regions(image_path: str) -> RegionMap:
    """
    OpenCV fallback region detector.
    Returns rough zones for invoice header, line-item table, body text and totals.
    """
    try:
        import cv2
    except Exception:
        return _empty_regions()

    img = cv2.imread(image_path)
    if img is None:
        return _empty_regions()

    height, width = img.shape[:2]
    if height <= 0 or width <= 0:
        return _empty_regions()

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    binary = cv2.adaptiveThreshold(
        gray,
        255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY_INV,
        31,
        10,
    )

    # Join nearby text into larger blocks so OCR can run on meaningful chunks.
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (max(20, width // 35), 10))
    dilated = cv2.dilate(binary, kernel, iterations=1)

    contours, _ = cv2.findContours(dilated, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    min_area = (width * height) * 0.0005

    regions = _empty_regions()
    for contour in contours:
        x, y, w, h = cv2.boundingRect(contour)
        if w < width * 0.08 or h < height * 0.01:
            continue
        if (w * h) < min_area:
            continue

        box = _clip_box((x, y, w, h), width, height)
        mid_y = y + (h / 2.0)

        if mid_y < height * 0.28:
            regions["header"].append(box)
        elif mid_y > height * 0.72:
            regions["summary"].append(box)
        elif w > width * 0.55 and h > height * 0.06:
            regions["table"].append(box)
        else:
            regions["body"].append(box)

    # Guarantee at least one table-like region for invoices if contours are sparse.
    if not regions["table"]:
        regions["table"].append(
            _clip_box(
                (
                    int(width * 0.04),
                    int(height * 0.28),
                    int(width * 0.92),
                    int(height * 0.42),
                ),
                width,
                height,
            )
        )

    return _sorted_regions(regions)


def _load_layoutparser_model():
    global _LP_MODEL
    global _LP_MODEL_ERROR

    if _LP_MODEL is not None:
        return _LP_MODEL
    if _LP_MODEL_ERROR is not None:
        return None

    try:
        import layoutparser as lp
    except Exception as exc:
        _LP_MODEL_ERROR = f"layoutparser import failed: {exc}"
        return None

    model_config = os.getenv(
        "OCR_LAYOUTPARSER_MODEL_CONFIG",
        "lp://PubLayNet/faster_rcnn_R_50_FPN_3x/config",
    )
    try:
        score_threshold = float(os.getenv("OCR_LAYOUTPARSER_SCORE_THRESHOLD", "0.5"))
    except ValueError:
        score_threshold = 0.5

    enforce_cpu = os.getenv("OCR_LAYOUTPARSER_CPU", "").strip().lower() in {
        "1",
        "true",
        "yes",
    }

    try:
        _LP_MODEL = lp.Detectron2LayoutModel(
            model_config,
            label_map={0: "Text", 1: "Title", 2: "List", 3: "Table", 4: "Figure"},
            extra_config=["MODEL.ROI_HEADS.SCORE_THRESH_TEST", score_threshold],
            enforce_cpu=enforce_cpu,
        )
    except Exception as exc:
        _LP_MODEL_ERROR = f"layoutparser model init failed: {exc}"
        return None

    return _LP_MODEL


def _layout_to_regions(layout: Any, width: int, height: int) -> RegionMap:
    regions = _empty_regions()

    for block in layout:
        coordinates = getattr(block, "coordinates", None)
        if not coordinates or len(coordinates) != 4:
            continue

        x1, y1, x2, y2 = [int(round(val)) for val in coordinates]
        if x2 <= x1 or y2 <= y1:
            continue

        box = _clip_box((x1, y1, x2 - x1, y2 - y1), width, height)
        block_type = str(getattr(block, "type", "")).lower()

        if "table" in block_type:
            region_key = "table"
        elif (y1 + y2) / 2.0 < height * 0.28:
            region_key = "header"
        elif (y1 + y2) / 2.0 > height * 0.72:
            region_key = "summary"
        else:
            region_key = "body"

        regions[region_key].append(box)

    if not any(regions.values()):
        return regions

    return _sorted_regions(regions)


def detect_regions(image_path: str) -> Tuple[RegionMap, str]:
    """
    Detect document regions using LayoutParser if available, else OpenCV fallback.
    Returns (regions, detector_name).
    """
    try:
        import cv2
    except Exception:
        return _empty_regions(), "none"

    image = cv2.imread(image_path)
    if image is None:
        return _empty_regions(), "none"

    height, width = image.shape[:2]
    model = _load_layoutparser_model()

    if model is not None:
        try:
            layout = model.detect(image)
            regions = _layout_to_regions(layout, width, height)
            if any(regions.values()):
                return regions, "layoutparser"
        except Exception as exc:
            print(
                f"[Warning] LayoutParser detect failed. Falling back to OpenCV: {exc}",
                file=sys.stderr,
            )

    return approximate_regions(image_path), "opencv-contours"


def get_layoutparser_regions(image_path: str):
    """
    Backward-compatible helper used by older pipeline stages.
    """
    regions, _ = detect_regions(image_path)
    return regions
