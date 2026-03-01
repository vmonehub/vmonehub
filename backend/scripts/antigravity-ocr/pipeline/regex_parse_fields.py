from __future__ import annotations

import re
import sys
from typing import Any, Dict, Iterable, Optional


GSTIN_REGEX = r"\b\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]\b"
AMOUNT_REGEX = r"[-+]?\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?|[-+]?\d+(?:\.\d{1,2})?"

INVOICE_NO_PATTERNS = [
    r"(?i)\b(?:invoice|tax invoice|bill|document)\s*(?:no\.?|number|#|num)\s*[:\-]?\s*([A-Z0-9][A-Z0-9\/\-_]{2,})",
    r"(?i)\binv(?:oice)?\s*[:\-#]?\s*([A-Z0-9][A-Z0-9\/\-_]{2,})",
]
DATE_PATTERNS = [
    r"(?i)\b(?:invoice\s*date|bill\s*date|date)\s*[:\-]?\s*(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})\b",
    r"\b(\d{4}[\/\-.]\d{1,2}[\/\-.]\d{1,2})\b",
    r"\b(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})\b",
]


def _base_result() -> Dict[str, Any]:
    return {
        "invoice": {"number": "", "date": ""},
        "supplier": {"name": "", "gstin": ""},
        "recipient": {"gstin": ""},
        "summary": {"taxable": 0.0, "cgst": 0.0, "sgst": 0.0, "igst": 0.0, "total": 0.0},
        "items": [],
        "confidence": {},
    }


def _clean_text(value: str) -> str:
    return re.sub(r"\s+", " ", value or "").strip()


def _to_amount(raw: str) -> Optional[float]:
    normalized = re.sub(r"[^\d.\-+]", "", raw or "")
    if not normalized or normalized in {"-", "+", ".", "-.", "+."}:
        return None
    try:
        return float(normalized)
    except Exception:
        return None


def _find_first(patterns: Iterable[str], text: str) -> Optional[str]:
    for pattern in patterns:
        match = re.search(pattern, text)
        if match and match.group(1):
            return _clean_text(match.group(1))
    return None


def _find_labeled_amount(text: str, labels: Iterable[str]) -> Optional[float]:
    for label in labels:
        pattern = rf"(?i)\b{label}\b[^0-9\-+]{{0,24}}({AMOUNT_REGEX})"
        match = re.search(pattern, text)
        if not match:
            continue
        value = _to_amount(match.group(1))
        if value is not None:
            return value
    return None


def _extract_supplier_name(lines: list[str], supplier_gstin: str) -> Optional[str]:
    label_pattern = re.compile(
        r"(?i)\b(?:supplier|vendor|seller|bill from|from|party)\b\s*[:\-]\s*(.+)$"
    )
    for line in lines[:30]:
        match = label_pattern.search(line)
        if not match:
            continue
        candidate = _clean_text(match.group(1))
        lowered = candidate.lower()
        if "recipient" in lowered or "gstin" in lowered:
            continue
        if candidate and len(candidate) >= 3:
            return candidate

    # Common OCR structure:
    # Supplier :
    # GSTIN : XXXXX
    # COMPANY NAME
    for idx, line in enumerate(lines[:80]):
        if not re.search(r"(?i)^\s*supplier\s*:?\s*$", line):
            continue
        for look_ahead in range(1, 6):
            if idx + look_ahead >= len(lines):
                break
            candidate = _clean_text(lines[idx + look_ahead])
            lowered = candidate.lower()
            if (
                not candidate
                or "gstin" in lowered
                or "recipient" in lowered
                or "supplier" in lowered
                or "party details" in lowered
            ):
                continue
            if re.search(r"[a-zA-Z]{3,}", candidate) and len(candidate) <= 120:
                return candidate

    if supplier_gstin:
        for idx, line in enumerate(lines[:40]):
            if supplier_gstin in line.upper():
                if idx > 0:
                    prev = _clean_text(lines[idx - 1])
                    prev_lower = prev.lower()
                    if (
                        2 <= len(prev) <= 90
                        and "supplier" not in prev_lower
                        and "recipient" not in prev_lower
                        and "gstin" not in prev_lower
                    ):
                        return prev
                if idx + 1 < len(lines):
                    nxt = _clean_text(lines[idx + 1])
                    nxt_lower = nxt.lower()
                    if (
                        2 <= len(nxt) <= 120
                        and "recipient" not in nxt_lower
                        and "gstin" not in nxt_lower
                    ):
                        return nxt
                break
    return None


def parse_fields(text: str) -> Dict[str, Any]:
    """
    Extract structured purchase invoice fields from OCR text.
    """
    result = _base_result()
    cleaned_text = text or ""
    lines = [_clean_text(line) for line in cleaned_text.splitlines() if _clean_text(line)]

    if not cleaned_text.strip():
        return result

    # 1) GSTIN extraction
    gstins = []
    seen = set()
    for gstin in re.findall(GSTIN_REGEX, cleaned_text.upper()):
        if gstin in seen:
            continue
        seen.add(gstin)
        gstins.append(gstin)

    if gstins:
        result["supplier"]["gstin"] = gstins[0]
        result["confidence"]["supplier_gstin"] = 0.92
    if len(gstins) > 1:
        result["recipient"]["gstin"] = gstins[1]
        result["confidence"]["recipient_gstin"] = 0.82

    # 2) Invoice number
    invoice_no = _find_first(INVOICE_NO_PATTERNS, cleaned_text)
    if invoice_no:
        result["invoice"]["number"] = invoice_no
        result["confidence"]["invoice_number"] = 0.86

    # 3) Invoice date
    invoice_date = _find_first(DATE_PATTERNS, cleaned_text)
    if invoice_date:
        result["invoice"]["date"] = invoice_date
        result["confidence"]["invoice_date"] = 0.8

    # 4) Supplier name
    supplier_name = _extract_supplier_name(lines, result["supplier"]["gstin"])
    if supplier_name:
        result["supplier"]["name"] = supplier_name
        result["confidence"]["supplier_name"] = 0.72

    # 5) Summary amounts
    total = _find_labeled_amount(
        cleaned_text,
        [
            r"grand\s*total",
            r"invoice\s*total",
            r"total\s*invoice\s*amount",
            r"net\s*amount",
            r"amount\s*payable",
            r"total\s*inv\s*amt",
            r"total",
        ],
    )
    taxable = _find_labeled_amount(
        cleaned_text,
        [r"taxable\s*amount", r"taxable", r"assessable\s*value", r"taxable\s*value"],
    )
    cgst = _find_labeled_amount(cleaned_text, [r"cgst(?:\s*amount)?"])
    sgst = _find_labeled_amount(cleaned_text, [r"sgst(?:\s*amount)?"])
    igst = _find_labeled_amount(cleaned_text, [r"igst(?:\s*amount)?"])

    if taxable is not None:
        result["summary"]["taxable"] = taxable
        result["confidence"]["summary_taxable"] = 0.78
    if cgst is not None:
        result["summary"]["cgst"] = cgst
        result["confidence"]["summary_cgst"] = 0.8
    if sgst is not None:
        result["summary"]["sgst"] = sgst
        result["confidence"]["summary_sgst"] = 0.8
    if igst is not None:
        result["summary"]["igst"] = igst
        result["confidence"]["summary_igst"] = 0.8

    if total is None:
        amount_candidates = [_to_amount(match) for match in re.findall(AMOUNT_REGEX, cleaned_text)]
        finite_values = [val for val in amount_candidates if val is not None and val >= 0]
        if finite_values:
            total = max(finite_values)
            result["confidence"]["summary_total"] = 0.45
    else:
        result["confidence"]["summary_total"] = 0.88

    if total is not None:
        result["summary"]["total"] = total

    return result


if __name__ == "__main__":
    if len(sys.argv) > 1:
        import json

        parsed = parse_fields(sys.argv[1])
        print(json.dumps(parsed, indent=2, ensure_ascii=False), file=sys.stderr)
