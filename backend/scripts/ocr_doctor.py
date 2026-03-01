#!/usr/bin/env python3
"""OCR environment diagnostics for purchase invoice extraction."""

from __future__ import annotations

import importlib.util
import shutil
import subprocess
import sys
from dataclasses import dataclass


@dataclass
class Check:
    name: str
    ok: bool
    detail: str


def has_python_module(module: str) -> bool:
    return importlib.util.find_spec(module) is not None


def run_command(command: list[str]) -> tuple[bool, str]:
    try:
        process = subprocess.run(
            command,
            capture_output=True,
            text=True,
            timeout=20,
            check=False,
        )
        if process.returncode == 0:
            return True, (process.stdout or "").strip()
        return False, (process.stderr or process.stdout or "").strip()
    except Exception as error:  # noqa: BLE001
        return False, str(error)


def main() -> int:
    checks: list[Check] = []

    tesseract_path = shutil.which("tesseract")
    checks.append(
        Check(
            "tesseract",
            bool(tesseract_path),
            tesseract_path or "not found",
        )
    )

    if tesseract_path:
        ok, output = run_command(["tesseract", "--list-langs"])
        has_eng = ok and ("eng" in output.splitlines())
        checks.append(
            Check(
                "tesseract-eng-data",
                has_eng,
                "eng language pack found" if has_eng else "eng language pack missing",
            )
        )

    pdftoppm_path = shutil.which("pdftoppm")
    sips_path = shutil.which("sips")
    checks.append(
        Check(
            "pdf-renderer",
            bool(pdftoppm_path or sips_path),
            f"pdftoppm={pdftoppm_path or 'missing'}, sips={sips_path or 'missing'}",
        )
    )

    checks.append(
        Check(
            "opencv-python (cv2)",
            has_python_module("cv2"),
            "installed" if has_python_module("cv2") else "not installed",
        )
    )
    checks.append(
        Check(
            "pytesseract",
            has_python_module("pytesseract"),
            "installed" if has_python_module("pytesseract") else "not installed",
        )
    )
    checks.append(
        Check(
            "layoutparser",
            has_python_module("layoutparser"),
            "installed" if has_python_module("layoutparser") else "not installed",
        )
    )
    checks.append(
        Check(
            "detectron2",
            has_python_module("detectron2"),
            "installed" if has_python_module("detectron2") else "not installed",
        )
    )
    checks.append(
        Check(
            "pdfplumber",
            has_python_module("pdfplumber"),
            "installed" if has_python_module("pdfplumber") else "not installed",
        )
    )
    checks.append(
        Check(
            "camelot",
            has_python_module("camelot"),
            "installed" if has_python_module("camelot") else "not installed",
        )
    )
    checks.append(
        Check(
            "paddleocr (optional)",
            has_python_module("paddleocr"),
            "installed" if has_python_module("paddleocr") else "not installed",
        )
    )

    print("OCR Doctor Report")
    print("=================")
    for check in checks:
        status = "OK" if check.ok else "MISSING"
        print(f"- [{status}] {check.name}: {check.detail}")

    has_tesseract = any(check.ok for check in checks if check.name == "tesseract")
    has_pytesseract = any(check.ok for check in checks if check.name == "pytesseract")
    has_layoutparser = any(check.ok for check in checks if check.name == "layoutparser")
    has_detectron2 = any(check.ok for check in checks if check.name == "detectron2")
    has_layout_model = has_layoutparser and has_detectron2
    has_renderer = any(check.ok for check in checks if check.name == "pdf-renderer")
    has_preprocess = any(check.ok for check in checks if check.name == "opencv-python (cv2)")

    print("\nRecommendations")
    print("---------------")
    if not has_renderer:
        print("- Install poppler tools (`pdftoppm`) for robust PDF-to-image conversion.")
    if not has_tesseract:
        print("- Install Tesseract OCR binary and ensure it is on PATH.")
    if not has_pytesseract:
        print("- Install Python wrapper: `python3 -m pip install pytesseract`.")
    if not has_preprocess:
        print("- Install opencv-python for better OCR preprocessing/accuracy.")
    if not has_layoutparser:
        print("- Install layoutparser for invoice region detection.")
    if has_layoutparser and not has_detectron2:
        print("- Install detectron2 so LayoutParser can run deep-learning region models.")
    if not any(check.ok for check in checks if check.name == "paddleocr (optional)"):
        print("- Optional: install paddleocr if you want Paddle OCR fallback (`OCR_ENABLE_PADDLE=1`).")
    if has_renderer and has_tesseract and has_pytesseract and has_preprocess:
        if has_layout_model:
            print("- OCR stack is ready: Tesseract + pytesseract + LayoutParser + OpenCV.")
        else:
            print("- OCR stack works with OpenCV fallback. Install detectron2 for LayoutParser deep models.")
    else:
        print("- Current setup will run with fallbacks, but accuracy may be lower.")

    print("\nInstall Hints")
    print("-------------")
    print("- macOS (brew): `brew install tesseract poppler`")
    print("- Python deps: `python3 -m pip install opencv-python pytesseract layoutparser pdfplumber camelot-py`")
    print("- Optional Paddle deps: `python3 -m pip install paddleocr`")
    print("- Optional layout model backend: install Detectron2 per your OS/CUDA setup.")

    if has_renderer and has_tesseract and has_pytesseract and has_preprocess:
        return 0
    return 1


if __name__ == "__main__":
    sys.exit(main())
