import sys
import os


def classify_pdf(pdf_path: str) -> bool:
    """
    Classifies a PDF as digital (True) or scanned (False) by trying to extract text
    from the first page.
    Heuristic: If extracted text length > 50 chars -> digital. Else -> scanned.
    """
    if not os.path.exists(pdf_path):
        raise FileNotFoundError(f"File {pdf_path} not found.")

    try:
        import pdfplumber

        with pdfplumber.open(pdf_path) as pdf:
            if len(pdf.pages) == 0:
                return False

            first_page = pdf.pages[0]
            text = first_page.extract_text(x_tolerance=3, y_tolerance=3) or ""

            is_digital = len(text.strip()) > 50
            return is_digital
    except Exception as e:
        print(f"[Warning] Failed to classify {pdf_path}: {e}", file=sys.stderr)
        return False


if __name__ == "__main__":
    import sys

    if len(sys.argv) > 1:
        path = sys.argv[1]
        is_digital = classify_pdf(path)
        print(f"Classification for {path}: {'Digital' if is_digital else 'Scanned'}", file=sys.stderr)
