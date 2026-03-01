"""
Invoice OCR Pipeline — clean, reliable, two-path extraction.

Path 1  →  Digital PDF     : pdfplumber extracts tables + text directly (NO OCR).
           Output: high-accuracy structured rows from embedded PDF text.

Path 2  →  Scanned PDF /   : pdftoppm converts to image, pytesseract reads text.
           Image Upload       Output: OCR text lines, parsed with regex heuristics.

JSON output (stdout):
{
  "text":         "<full extracted text>",
  "confidence":   0.0–1.0,
  "enginesTried": ["pdfplumber"|"tesseract"],
  "enginesUsed":  ["pdfplumber"|"tesseract", "opencv-preprocess"],
  "warnings":     ["..."],
  "bestEngine":   "pdfplumber"|"tesseract"|null
}
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Dict, List, Tuple


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _is_image(path: str) -> bool:
    return Path(path).suffix.lower() in {
        ".jpg",
        ".jpeg",
        ".png",
        ".tiff",
        ".tif",
        ".bmp",
        ".webp",
    }


def _run(cmd: List[str], timeout: int = 90) -> Tuple[bool, str, str]:
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        return r.returncode == 0, r.stdout, r.stderr
    except Exception as exc:  # noqa: BLE001
        return False, "", str(exc)


def _clean_line(line: str) -> str:
    return re.sub(r"\s+", " ", line).strip()


def _score(text: str) -> float:
    """Simple quality score 0–1 based on keyword hits and length."""
    if not text or len(text) < 40:
        return 0.0
    lowered = text.lower()
    hits = sum(
        1
        for kw in [
            "invoice",
            "hsn",
            "gst",
            "qty",
            "quantity",
            "amount",
            "total",
            "rate",
        ]
        if kw in lowered
    )
    length_score = min(0.5, len(text) / 4000)
    return round(min(1.0, length_score + hits * 0.06), 4)


# ---------------------------------------------------------------------------
# Path 1: pdfplumber — digital PDF with embedded text
# ---------------------------------------------------------------------------


def extract_with_pdfplumber(pdf_path: str) -> Tuple[str, List[str]]:
    """
    Extract text + table rows from a digital PDF using pdfplumber.
    Returns (text, warnings).
    """
    warnings: List[str] = []
    try:
        import pdfplumber  # type: ignore
    except ImportError:
        warnings.append("pdfplumber not installed — skipping direct PDF extraction.")
        return "", warnings

    lines: List[str] = []
    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page_num, page in enumerate(pdf.pages, 1):
                # --- Extract tables first (best for invoice line items) ---
                tables = page.extract_tables()
                for table in tables:
                    for row in table:
                        if row:
                            cells = [str(c).strip() if c else "" for c in row]
                            row_text = " | ".join(cells)
                            if _clean_line(row_text):
                                lines.append(_clean_line(row_text))

                # --- Also extract plain text (for header info: invoice no, date, etc.) ---
                page_text = page.extract_text(x_tolerance=3, y_tolerance=3) or ""
                for line in page_text.splitlines():
                    cleaned = _clean_line(line)
                    if cleaned and cleaned not in lines:
                        lines.append(cleaned)

                if page_num >= 4:  # Only first 4 pages for invoices
                    break

    except Exception as exc:  # noqa: BLE001
        warnings.append(f"pdfplumber error: {exc.__class__.__name__}: {str(exc)[:120]}")

    return "\n".join(lines), warnings


# ---------------------------------------------------------------------------
# Path 2: pytesseract — scanned PDF / image
# ---------------------------------------------------------------------------


def _preprocess_image(image_path: str, out_dir: str) -> str:
    """
    Apply OpenCV preprocessing and return path to cleaned image.
    Falls back to original image if OpenCV is not available.
    """
    try:
        import cv2  # type: ignore
        import numpy as np  # type: ignore
    except ImportError:
        return image_path

    try:
        img = cv2.imread(image_path)
        if img is None:
            return image_path

        # Scale up small images
        h, w = img.shape[:2]
        if w < 1600:
            scale = 1600 / w
            img = cv2.resize(
                img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_CUBIC
            )

        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

        # Deskew
        coords = np.column_stack(np.where(gray < 200))
        if len(coords) > 100:
            angle = cv2.minAreaRect(coords)[-1]
            if angle < -45:
                angle = 90 + angle
            if abs(angle) > 0.3:
                (gh, gw) = gray.shape
                M = cv2.getRotationMatrix2D((gw / 2, gh / 2), angle, 1.0)
                gray = cv2.warpAffine(
                    gray,
                    M,
                    (gw, gh),
                    flags=cv2.INTER_CUBIC,
                    borderMode=cv2.BORDER_REPLICATE,
                )

        # Denoise + Otsu threshold
        denoised = cv2.GaussianBlur(gray, (3, 3), 0)
        _, clean = cv2.threshold(denoised, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)

        out_path = os.path.join(out_dir, "preprocessed.png")
        cv2.imwrite(out_path, clean)
        return out_path
    except Exception:  # noqa: BLE001
        return image_path


def _pdf_to_images(pdf_path: str, out_dir: str, warnings: List[str]) -> List[str]:
    """Convert PDF to images using pdftoppm (poppler)."""
    pdftoppm = shutil.which("pdftoppm")
    if not pdftoppm:
        warnings.append("pdftoppm not found — install poppler: brew install poppler")
        return []

    prefix = os.path.join(out_dir, "page")
    ok, _, err = _run([pdftoppm, "-r", "300", "-png", pdf_path, prefix], timeout=60)
    if not ok:
        warnings.append(f"pdftoppm failed: {err[:120]}")
        return []

    images = sorted(Path(out_dir).glob("page-*.png"))
    return [str(p) for p in images[:3]]  # Max 3 pages


def extract_with_tesseract(file_path: str) -> Tuple[str, List[str]]:
    """
    Run Tesseract OCR on an image or scanned PDF.
    Returns (text, warnings).
    """
    warnings: List[str] = []

    if not shutil.which("tesseract"):
        warnings.append("tesseract not installed.")
        return "", warnings

    try:
        import pytesseract  # type: ignore
        from PIL import Image  # type: ignore
    except ImportError:
        warnings.append("pytesseract or Pillow not installed.")
        return "", warnings

    with tempfile.TemporaryDirectory(prefix="ocr-tess-") as tmp:
        # Determine input images
        if _is_image(file_path):
            raw_images = [file_path]
        else:
            raw_images = _pdf_to_images(file_path, tmp, warnings)
            if not raw_images:
                warnings.append(
                    "Could not render PDF pages. Only text PDFs supported without pdftoppm."
                )
                return "", warnings

        all_lines: List[str] = []
        for img_path in raw_images[:3]:
            processed = _preprocess_image(img_path, tmp)
            try:
                img = Image.open(processed)
                # PSM 6: assume a single uniform block of text (best for invoices)
                custom_cfg = r"--oem 1 --psm 6 -l eng"
                text = pytesseract.image_to_string(img, config=custom_cfg)
                for line in text.splitlines():
                    cleaned = _clean_line(line)
                    if cleaned:
                        all_lines.append(cleaned)
            except Exception as exc:  # noqa: BLE001
                warnings.append(
                    f"tesseract failed on {Path(img_path).name}: {exc.__class__.__name__}"
                )

        return "\n".join(all_lines), warnings


# ---------------------------------------------------------------------------
# Main pipeline decision
# ---------------------------------------------------------------------------


def _pdf_has_embedded_text(pdf_path: str) -> bool:
    """Quick check: does this PDF have real embedded text (not just blank pages)?"""
    try:
        import pdfplumber  # type: ignore

        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages[:2]:
                text = page.extract_text() or ""
                # Need at least 80 chars of real text to count as digital
                if len(text.strip()) >= 80:
                    return True
    except Exception:  # noqa: BLE001
        pass
    return False


def run_pipeline(file_path: str) -> Dict[str, object]:
    result: Dict[str, object] = {
        "text": "",
        "confidence": 0.0,
        "enginesTried": [],
        "enginesUsed": [],
        "warnings": [],
        "bestEngine": None,
    }
    warnings: List[str] = result["warnings"]  # type: ignore[assignment]
    engines_tried: List[str] = result["enginesTried"]  # type: ignore[assignment]
    engines_used: List[str] = result["enginesUsed"]  # type: ignore[assignment]

    is_image = _is_image(file_path)

    # ------------------------------------------------------------------
    # Path 1: Digital PDF via pdfplumber
    # ------------------------------------------------------------------
    if not is_image:
        engines_tried.append("pdfplumber")
        has_text = _pdf_has_embedded_text(file_path)

        if has_text:
            text, w = extract_with_pdfplumber(file_path)
            warnings.extend(w)
            confidence = _score(text)
            if confidence >= 0.3 and text.strip():
                result["text"] = text
                result["confidence"] = confidence
                result["bestEngine"] = "pdfplumber"
                engines_used.append("pdfplumber")
                return result
            else:
                warnings.append(
                    "pdfplumber extracted text but quality too low — falling back to OCR."
                )
        else:
            warnings.append("PDF has no embedded text (scanned) — using OCR.")

    # ------------------------------------------------------------------
    # Path 2: Tesseract OCR (scanned PDF or image)
    # ------------------------------------------------------------------
    engines_tried.append("tesseract")
    text, w = extract_with_tesseract(file_path)
    warnings.extend(w)
    confidence = _score(text)

    if text.strip():
        result["text"] = text
        result["confidence"] = max(0.4, confidence)  # Give OCR a reasonable baseline
        result["bestEngine"] = "tesseract"
        engines_used.append("tesseract")
        engines_used.append("opencv-preprocess")
    else:
        warnings.append(
            "No text could be extracted from this file. Check that it is a valid invoice PDF or clear image."
        )
        result["confidence"] = 0.0

    return result


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: python3 purchase_ocr.py <file_path>"}))
        sys.exit(1)

    input_path = sys.argv[1]
    if not os.path.exists(input_path):
        print(json.dumps({"error": f"File not found: {input_path}"}))
        sys.exit(1)

    output = run_pipeline(input_path)
    print(json.dumps(output, ensure_ascii=False))
