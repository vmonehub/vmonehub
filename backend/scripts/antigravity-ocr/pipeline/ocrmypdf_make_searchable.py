import sys
import subprocess
import os
import shutil
import importlib.util


def make_pdf_searchable(input_pdf: str, output_pdf: str) -> bool:
    """
    Uses OCRmyPDF to add a searchable text layer to a scanned PDF.
    Command: ocrmypdf --deskew --rotate-pages --output-type pdf input.pdf output_ocr.pdf
    """
    if not os.path.exists(input_pdf):
        print(f"[Error] Input PDF not found: {input_pdf}", file=sys.stderr)
        return False

    ocrmypdf_bin = shutil.which("ocrmypdf")
    if ocrmypdf_bin:
        cmd = [
            ocrmypdf_bin,
            "--deskew",
            "--rotate-pages",
            "--output-type",
            "pdf",
            input_pdf,
            output_pdf,
        ]
    elif importlib.util.find_spec("ocrmypdf"):
        # PATH may not include venv/bin when called from Node child_process.
        # Use the current interpreter so installed module can still run.
        cmd = [
            sys.executable,
            "-m",
            "ocrmypdf",
            "--deskew",
            "--rotate-pages",
            "--output-type",
            "pdf",
            input_pdf,
            output_pdf,
        ]
    else:
        print(
            "[Error] ocrmypdf is not installed in PATH or current Python environment.",
            file=sys.stderr,
        )
        return False

    try:
        # Run quietly and only surface errors.
        subprocess.run(cmd, capture_output=True, text=True, check=True)
        return True
    except subprocess.CalledProcessError as e:
        message = (e.stderr or e.stdout or "").strip()
        print(f"[Error] OCRmyPDF failed: {message}", file=sys.stderr)
        return False


if __name__ == "__main__":
    import sys

    if len(sys.argv) > 2:
        make_pdf_searchable(sys.argv[1], sys.argv[2])
        print(f"Created searchable PDF: {sys.argv[2]}", file=sys.stderr)
