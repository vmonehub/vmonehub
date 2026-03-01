import sys


def extract_text_pdf(pdf_path: str) -> str:
    """
    Extracts plain text from a digital or searchable PDF using pdfplumber.
    """
    texts = []
    try:
        import pdfplumber

        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages:
                extracted = page.extract_text(x_tolerance=3, y_tolerance=3)
                if extracted:
                    texts.append(extracted)
    except Exception as e:
        print(f"[Warning] Failed to extract text from {pdf_path}: {e}", file=sys.stderr)

    return "\n".join(texts)


if __name__ == "__main__":
    import sys

    if len(sys.argv) > 1:
        text = extract_text_pdf(sys.argv[1])
        print(text, file=sys.stderr)
