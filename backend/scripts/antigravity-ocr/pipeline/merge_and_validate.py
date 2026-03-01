import sys
from typing import Dict, Any, List
import json
import os
import re

SCHEMA_PATH = os.path.join(
    os.path.dirname(__file__), "../schemas/invoice_output_schema.json"
)


def load_schema() -> Dict[str, Any]:
    try:
        with open(SCHEMA_PATH, "r") as f:
            return json.load(f)
    except FileNotFoundError:
        return {}


def _to_float(value: Any) -> float:
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        cleaned = (
            value.strip()
            .replace(",", "")
            .replace("₹", "")
            .replace("Rs.", "")
            .replace("Rs", "")
        )
        if not cleaned:
            return 0.0
        try:
            return float(cleaned)
        except Exception:
            return 0.0
    return 0.0


def _is_invalid_primary_value(category: str, key: str, value: Any) -> bool:
    if value is None:
        return True

    if isinstance(value, str):
        cleaned = value.strip()
    else:
        cleaned = str(value).strip()

    if cleaned == "":
        return True

    if category == "supplier" and key == "gstin":
        return re.fullmatch(r"\d{2}[A-Z]{5}\d{4}[A-Z]\d[Z][A-Z0-9]", cleaned.upper()) is None

    if category == "invoice" and key == "number":
        normalized = re.sub(r"\s+", "", cleaned)
        return len(normalized) < 4 or re.search(r"\d", normalized) is None

    if category == "invoice" and key == "date":
        return re.search(
            r"\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}[/-]\d{1,2}[/-]\d{1,2})\b",
            cleaned,
        ) is None

    if key == "name" and category in {"supplier", "recipient"}:
        lowered = cleaned.lower()
        if len(cleaned) < 3:
            return True
        if "supplier : recipient" in lowered or "recipient : supplier" in lowered:
            return True
        return False

    return False


def merge_and_validate(
    primary_data: Dict[str, Any], fallback_data: Dict[str, Any] = None
) -> Dict[str, Any]:
    """
    Merges data from primary extraction and fallback extraction.
    Validates logical conditions (e.g., GSTIN format, Totals match up).
    """
    schema = load_schema()
    # Start with the standard schema structure
    final_output = {
        "docType": schema.get("docType", "tax_invoice"),
        "supplier": primary_data.get("supplier", {}),
        "recipient": primary_data.get("recipient", {}),
        "invoice": primary_data.get("invoice", {}),
        "items": primary_data.get("items", []),
        "summary": primary_data.get("summary", {}),
        "confidence": primary_data.get("confidence", {}),
        "warnings": [],
    }

    # If primary confidence is low, and fallback is available, merge fields
    if fallback_data:
        for cat in ["supplier", "recipient", "invoice", "summary"]:
            for key, fallback_val in fallback_data.get(cat, {}).items():
                primary_val = final_output.get(cat, {}).get(key)

                # Override if primary is empty OR clearly invalid and fallback has value.
                if _is_invalid_primary_value(cat, key, primary_val) and fallback_val:
                    final_output[cat][key] = fallback_val
                    final_output["warnings"].append(
                        f"Used fallback value for {cat}.{key}"
                    )

    # Validation Checks
    warnings = final_output["warnings"]

    # Check totals roughly
    summary = final_output.get("summary", {})
    taxable = _to_float(summary.get("taxable"))
    cgst = _to_float(summary.get("cgst"))
    sgst = _to_float(summary.get("sgst"))
    igst = _to_float(summary.get("igst"))
    total = _to_float(summary.get("grandTotal"))
    if total <= 0:
        total = _to_float(summary.get("total"))

    items = final_output.get("items", [])
    if isinstance(items, list) and items:
        item_taxable = round(
            sum(_to_float(item.get("taxable")) for item in items if isinstance(item, dict)),
            4,
        )
        item_cgst = round(
            sum(_to_float(item.get("cgst")) for item in items if isinstance(item, dict)),
            4,
        )
        item_sgst = round(
            sum(_to_float(item.get("sgst")) for item in items if isinstance(item, dict)),
            4,
        )
        item_igst = round(
            sum(_to_float(item.get("igst")) for item in items if isinstance(item, dict)),
            4,
        )
        item_total = round(
            sum(_to_float(item.get("total")) for item in items if isinstance(item, dict)),
            4,
        )
        if taxable <= 0 and item_taxable > 0:
            taxable = item_taxable
        if cgst <= 0 and item_cgst > 0:
            cgst = item_cgst
        if sgst <= 0 and item_sgst > 0:
            sgst = item_sgst
        if igst <= 0 and item_igst > 0:
            igst = item_igst
        if total <= 0 and item_total > 0:
            total = item_total

        item_calc_total = item_taxable + item_cgst + item_sgst + item_igst
        if total > 0 and item_total > 0:
            current_delta = abs((taxable + cgst + sgst + igst) - total)
            item_delta = abs(item_calc_total - item_total)
            if item_delta < current_delta and item_delta <= max(1.0, item_total * 0.03):
                taxable = item_taxable
                cgst = item_cgst
                sgst = item_sgst
                igst = item_igst
                total = item_total

    if total > 0:
        summary["grandTotal"] = total
        summary["total"] = total
    summary["taxable"] = taxable
    summary["cgst"] = cgst
    summary["sgst"] = sgst
    summary["igst"] = igst

    calculated_total = taxable + cgst + sgst + igst
    tolerance = max(1.0, total * 0.02)
    if total > 0 and abs(calculated_total - total) > tolerance:
        warnings.append("Validation Error: Taxable + Taxes != Total Amount")

    if igst > 0 and (cgst > 0 or sgst > 0):
        warnings.append("Validation Warning: IGST is present along with CGST/SGST")

    # Compute overall confidence
    confidence_obj = final_output.get("confidence", {})
    conf_values = []
    if isinstance(confidence_obj, dict):
        conf_values = [
            float(value)
            for value in confidence_obj.values()
            if isinstance(value, (int, float))
        ]
    if conf_values:
        final_output["confidence"]["overall"] = round(
            sum(conf_values) / len(conf_values), 4
        )
    else:
        final_output["confidence"]["overall"] = 0.0

    return final_output
