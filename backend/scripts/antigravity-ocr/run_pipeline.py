from __future__ import annotations

import json
import logging
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Tuple

from pipeline import classify_input as classifier
from pipeline import extract_tables_camelot as camelot_extractor
from pipeline import extract_text_pdfplumber as pdfplumber_extractor
from pipeline import layout_detect_regions as layout_detector
from pipeline import merge_and_validate as merger
from pipeline import ocrmypdf_make_searchable as ocrmypdf_wrapper
from pipeline import preprocess_images as preprocessor
from pipeline import regex_parse_fields as regex_parser
from pipeline import region_ocr_tesseract as tesseract_extractor
from pipeline import paddle_ocr as paddle_extractor


logging.basicConfig(
    level=logging.INFO,
    format="%(levelname)s: %(message)s",
    stream=sys.stderr,
)

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tiff", ".tif"}
TABLE_HEADER_ALIASES = {
    "description": [
        "item description",
        "description",
        "particular",
        "item name",
        "item",
        "product",
        "material",
        "goods",
        "service",
    ],
    "hsn": ["hsn", "sac", "hsn/sac"],
    "qty": ["quantity", "qty", "qnty", "nos"],
    "unit": ["unit", "uom", "per"],
    "rate": ["unit price", "rate", "price", "basic rate"],
    "taxable": ["taxable amount", "taxable", "assessable", "base amount"],
    "cgst": ["cgst"],
    "sgst": ["sgst"],
    "igst": ["igst"],
    "gst_rate": ["gst%", "gst %", "tax rate", "tax %", "gst rate"],
    "total": ["line total", "amount", "total", "value"],
}


def _is_image(path: str) -> bool:
    return Path(path).suffix.lower() in IMAGE_EXTENSIONS


def _append_unique(target: List[str], value: str):
    if value and value not in target:
        target.append(value)


def _is_enabled(value: str) -> bool:
    return str(value or "").strip().lower() in {"1", "true", "yes", "on"}


def _merge_text_blocks(parts: List[str]) -> str:
    seen = set()
    merged = []
    for part in parts:
        for line in str(part or "").splitlines():
            cleaned = " ".join(line.split()).strip()
            if not cleaned or cleaned in seen:
                continue
            seen.add(cleaned)
            merged.append(cleaned)
    return "\n".join(merged).strip()


def _confidence_sum(confidence_map: Any) -> float:
    if not isinstance(confidence_map, dict):
        return 0.0
    total = 0.0
    for value in confidence_map.values():
        if isinstance(value, (int, float)):
            total += float(value)
    return round(total, 4)


def _is_empty_field(value: Any) -> bool:
    if value is None:
        return True
    if isinstance(value, str):
        return value.strip() == ""
    if isinstance(value, (int, float)):
        return value == 0
    if isinstance(value, (list, tuple, set, dict)):
        return len(value) == 0
    return False


def _merge_fallback_data(base: Dict[str, Any], incoming: Dict[str, Any]) -> Dict[str, Any]:
    if not incoming:
        return base or {}
    if not base:
        return incoming

    merged: Dict[str, Any] = {**base}

    for section in ["supplier", "recipient", "invoice", "summary"]:
        merged_section = dict(merged.get(section) or {})
        incoming_section = dict(incoming.get(section) or {})
        for key, value in incoming_section.items():
            if _is_empty_field(merged_section.get(key)) and not _is_empty_field(value):
                merged_section[key] = value
        merged[section] = merged_section

    merged_confidence = dict(merged.get("confidence") or {})
    incoming_confidence = dict(incoming.get("confidence") or {})
    merged_confidence.update(incoming_confidence)
    merged["confidence"] = merged_confidence

    if _is_empty_field(merged.get("items")) and not _is_empty_field(incoming.get("items")):
        merged["items"] = incoming.get("items")

    return merged


def _clean_cell(value: Any) -> str:
    return " ".join(str(value or "").replace("\n", " ").split()).strip()


def _get_cell(cells: List[str], index: int) -> str:
    if index < 0 or index >= len(cells):
        return ""
    return cells[index]


def _to_number(value: Any) -> float:
    if isinstance(value, (int, float)):
        return float(value)
    cleaned = _clean_cell(value)
    if not cleaned:
        return 0.0
    cleaned = cleaned.replace(",", "").replace("₹", "")
    matches = re.findall(r"-?\d+(?:\.\d+)?", cleaned)
    if not matches:
        return 0.0
    for token in reversed(matches):
        try:
            parsed = float(token)
            if abs(parsed) <= 1_000_000_000:
                return parsed
        except Exception:
            continue
    return 0.0


def _extract_hsn(value: str) -> str:
    match = re.search(r"\b(\d{4,8})\b", value or "")
    return match.group(1) if match else ""


def _looks_like_totals_row(row_text: str) -> bool:
    lowered = (row_text or "").lower().strip()
    if not lowered:
        return False
    return bool(
        re.search(
            r"\b(sub\s*total|grand\s*total|net\s*amount|total\s*amount|invoice\s*total)\b",
            lowered,
        )
    )


def _find_header_row(rows: List[List[str]]) -> int:
    best_index = -1
    best_score = 0
    for idx, row in enumerate(rows[:8]):
        cells = [_clean_cell(cell).lower() for cell in row if _clean_cell(cell)]
        if not cells:
            continue
        score = 0
        has_desc = False
        has_numeric_hint = False
        for cell in cells:
            if any(alias in cell for alias in TABLE_HEADER_ALIASES["description"]):
                has_desc = True
                score += 3
            if any(alias in cell for alias in TABLE_HEADER_ALIASES["qty"]):
                has_numeric_hint = True
                score += 2
            if any(alias in cell for alias in TABLE_HEADER_ALIASES["rate"]):
                has_numeric_hint = True
                score += 2
            if any(alias in cell for alias in TABLE_HEADER_ALIASES["total"]):
                has_numeric_hint = True
                score += 2
            if any(alias in cell for alias in TABLE_HEADER_ALIASES["hsn"]):
                score += 1
        if has_desc and has_numeric_hint:
            score += 2
        if score > best_score:
            best_score = score
            best_index = idx
    if best_score < 5:
        return -1
    return best_index


def _map_table_columns(header_cells: List[str]) -> Dict[str, int]:
    normalized = [_clean_cell(cell).lower() for cell in header_cells]

    def is_valid_alias_match(field: str, cell: str, alias: str) -> bool:
        if alias not in cell:
            return False
        if field == "unit" and ("price" in cell or "rate" in cell):
            return False
        if field == "rate" and ("taxable" in cell or "assessable" in cell):
            return False
        if field == "total" and (
            "taxable" in cell
            or "cgst" in cell
            or "sgst" in cell
            or "igst" in cell
            or "tax rate" in cell
        ):
            return False
        if field == "gst_rate" and ("amount" in cell and "%" not in cell and "rate" not in cell):
            return False
        return True

    mapping: Dict[str, int] = {}
    for field, aliases in TABLE_HEADER_ALIASES.items():
        best_idx = -1
        best_alias_len = 0
        for idx, cell in enumerate(normalized):
            for alias in aliases:
                if is_valid_alias_match(field, cell, alias) and len(alias) > best_alias_len:
                    best_idx = idx
                    best_alias_len = len(alias)
        mapping[field] = best_idx
    return mapping


def _extract_items_from_single_table(table_rows: List[List[Any]]) -> List[Dict[str, Any]]:
    rows = [[_clean_cell(cell) for cell in row] for row in table_rows if row]
    header_idx = _find_header_row(rows)
    if header_idx < 0:
        return _extract_items_headerless_table(rows)

    mapping = _map_table_columns(rows[header_idx])
    if mapping.get("description", -1) < 0:
        return _extract_items_headerless_table(rows)

    items: List[Dict[str, Any]] = []
    for row in rows[header_idx + 1 :]:
        cells = [_clean_cell(cell) for cell in row]
        joined = " ".join(cells).strip()
        if not joined:
            continue
        if _looks_like_totals_row(joined):
            break
        if re.search(r"\b(cgst|sgst|igst)\b.*\b(amount|amt)\b", joined.lower()):
            break

        description = _get_cell(cells, mapping.get("description", -1))
        if not description or len(description) < 2:
            continue
        lowered_desc = description.lower().strip()
        if lowered_desc in {
            "description",
            "item",
            "item description",
            "particulars",
            "particular",
            "amount",
            "total",
            "qty",
        }:
            continue
        if re.fullmatch(r"\d+(?:\.\d+)?", description):
            continue

        qty = _to_number(_get_cell(cells, mapping.get("qty", -1)))
        rate = _to_number(_get_cell(cells, mapping.get("rate", -1)))
        taxable = _to_number(_get_cell(cells, mapping.get("taxable", -1)))
        cgst = _to_number(_get_cell(cells, mapping.get("cgst", -1)))
        sgst = _to_number(_get_cell(cells, mapping.get("sgst", -1)))
        igst = _to_number(_get_cell(cells, mapping.get("igst", -1)))
        gst_rate = _to_number(_get_cell(cells, mapping.get("gst_rate", -1)))
        total = _to_number(_get_cell(cells, mapping.get("total", -1)))

        if qty <= 0:
            if rate > 0 and taxable > 0:
                qty = taxable / rate
            elif rate > 0 and total > 0:
                qty = total / rate
            else:
                qty = 1.0

        if taxable <= 0 and qty > 0 and rate > 0:
            taxable = qty * rate
        if rate <= 0 and qty > 0 and taxable > 0:
            rate = taxable / qty

        tax_amount = cgst + sgst + igst
        if tax_amount <= 0 and taxable > 0 and gst_rate > 0:
            tax_amount = taxable * gst_rate / 100.0
        if total <= 0 and taxable > 0:
            total = taxable + tax_amount
        if taxable <= 0 and total > 0 and tax_amount >= 0:
            taxable = max(0.0, total - tax_amount)

        if cgst == 0 and sgst == 0 and igst == 0 and tax_amount > 0:
            cgst = tax_amount / 2.0
            sgst = tax_amount / 2.0

        if qty <= 0 or qty > 1_000_000:
            continue
        if rate <= 0 and total <= 0:
            continue
        if total <= 0 and taxable <= 0:
            continue
        base_check = taxable if taxable > 0 else (qty * rate)
        if base_check > 0 and total > (base_check * 2.5) and total > base_check + 10:
            continue

        hsn = _get_cell(cells, mapping.get("hsn", -1))
        if not hsn:
            hsn = _extract_hsn(description)
        else:
            hsn = _extract_hsn(hsn) or hsn
        unit = _get_cell(cells, mapping.get("unit", -1))
        if len(unit) > 12:
            unit = unit[:12]

        items.append(
            {
                "description": description,
                "hsn": hsn,
                "qty": round(float(qty), 4),
                "unit": unit,
                "rate": round(float(rate), 4),
                "discount": 0.0,
                "taxable": round(float(max(0.0, taxable)), 4),
                "cgst": round(float(max(0.0, cgst)), 4),
                "sgst": round(float(max(0.0, sgst)), 4),
                "igst": round(float(max(0.0, igst)), 4),
                "total": round(float(max(0.0, total)), 4),
            }
        )
    if items:
        return items
    return _extract_items_headerless_table(rows)


def _extract_items_headerless_table(rows: List[List[str]]) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for row in rows:
        cells = [_clean_cell(cell) for cell in row if _clean_cell(cell)]
        if len(cells) < 3:
            continue
        joined = " ".join(cells).strip()
        lowered = joined.lower()
        if _looks_like_totals_row(lowered):
            continue
        if re.search(r"\b(cgst|sgst|igst)\b.*\b(amount|amt)\b", lowered):
            continue

        headerish_hits = len(
            re.findall(
                r"\b(description|item|particular|hsn|sac|qty|quantity|rate|amount|taxable|total)\b",
                lowered,
            )
        )
        if headerish_hits >= 3 and not re.search(r"\d", joined):
            continue

        desc_idx = -1
        description = ""
        for idx, cell in enumerate(cells):
            cl = cell.lower()
            if not re.search(r"[a-z]", cl):
                continue
            if cl in {
                "description",
                "item",
                "item description",
                "particular",
                "particulars",
                "hsn",
                "qty",
                "quantity",
                "rate",
                "amount",
                "total",
            }:
                continue
            if _looks_like_totals_row(cl):
                continue
            if len(cell) > len(description):
                description = cell
                desc_idx = idx
        if not description:
            continue

        hsn = ""
        hsn_idx = -1
        for idx, cell in enumerate(cells):
            token = _extract_hsn(cell)
            if token:
                hsn = token
                hsn_idx = idx
                break
        if not hsn:
            hsn = _extract_hsn(description)

        numeric_cells: List[Tuple[int, float]] = []
        for idx, cell in enumerate(cells):
            if idx == desc_idx:
                continue
            val = _to_number(cell)
            if val <= 0 or val > 1_000_000_000:
                continue
            numeric_cells.append((idx, val))
        if len(numeric_cells) < 2:
            continue

        numeric_cells.sort(key=lambda item: item[0])
        total = max(numeric_cells, key=lambda item: item[1])[1]
        gst_rate = 0.0
        for _, value in numeric_cells:
            if 0 < value <= 60 and round(value, 2) in {3.0, 5.0, 12.0, 18.0, 28.0}:
                gst_rate = value
                break

        seq = [entry for entry in numeric_cells if entry[0] > max(desc_idx, hsn_idx)]
        if not seq:
            seq = numeric_cells

        qty = seq[0][1] if len(seq) >= 1 else 1.0
        rate = seq[1][1] if len(seq) >= 2 else 0.0
        if seq:
            total = seq[-1][1]
        if seq[-1][1] > total:
            total = seq[-1][1]
        if total <= 0:
            total = max(value for _, value in seq)

        if qty <= 0:
            qty = 1.0
        if qty > 1_000_000:
            continue

        estimated_base = qty * rate if qty > 0 and rate > 0 else 0.0
        taxable_candidates = [value for _, value in seq if 0 < value <= total]
        taxable = 0.0
        if taxable_candidates:
            if estimated_base > 0:
                taxable = min(
                    taxable_candidates,
                    key=lambda value: abs(value - estimated_base),
                )
            elif len(taxable_candidates) >= 2:
                taxable = sorted(taxable_candidates)[-2]
        if taxable >= total and len(taxable_candidates) >= 2:
            taxable = sorted(taxable_candidates)[-2]

        if taxable <= 0 and qty > 0 and rate > 0:
            taxable = qty * rate
        if taxable <= 0 and total > 0 and gst_rate > 0:
            taxable = total / (1.0 + gst_rate / 100.0)
        if rate <= 0 and qty > 0 and taxable > 0:
            rate = taxable / qty

        tax_amount = 0.0
        if total > taxable > 0:
            tax_amount = total - taxable
        elif taxable > 0 and gst_rate > 0:
            tax_amount = taxable * gst_rate / 100.0

        cgst = 0.0
        sgst = 0.0
        igst = 0.0
        if tax_amount > 0:
            # Conservative split for intra-state invoices when IGST is not explicit.
            cgst = tax_amount / 2.0
            sgst = tax_amount / 2.0

        if total <= 0 and taxable > 0:
            total = taxable + tax_amount
        if rate <= 0 and total <= 0:
            continue
        if total <= 0 and taxable <= 0:
            continue

        base_check = taxable if taxable > 0 else qty * rate
        if base_check > 0 and total > (base_check * 2.5) and total > base_check + 10:
            continue

        items.append(
            {
                "description": description,
                "hsn": hsn,
                "qty": round(float(qty), 4),
                "unit": "",
                "rate": round(float(max(0.0, rate)), 4),
                "discount": 0.0,
                "taxable": round(float(max(0.0, taxable)), 4),
                "cgst": round(float(max(0.0, cgst)), 4),
                "sgst": round(float(max(0.0, sgst)), 4),
                "igst": round(float(max(0.0, igst)), 4),
                "total": round(float(max(0.0, total)), 4),
            }
        )
    return items


def _extract_structured_from_tables(tables: List[Any]) -> Dict[str, Any]:
    if not tables:
        return {}

    merged_items: List[Dict[str, Any]] = []
    seen = set()
    for dataframe in tables:
        try:
            rows = dataframe.fillna("").astype(str).values.tolist()
        except Exception:
            continue
        table_items = _extract_items_from_single_table(rows)
        for item in table_items:
            key = (
                re.sub(r"\s+", " ", str(item.get("description") or "").lower()).strip(),
                round(float(item.get("qty") or 0.0), 4),
                round(float(item.get("rate") or 0.0), 4),
                round(float(item.get("total") or 0.0), 4),
            )
            if key in seen:
                continue
            seen.add(key)
            merged_items.append(item)

    if not merged_items:
        return {}

    taxable = round(sum(float(i.get("taxable") or 0.0) for i in merged_items), 4)
    cgst = round(sum(float(i.get("cgst") or 0.0) for i in merged_items), 4)
    sgst = round(sum(float(i.get("sgst") or 0.0) for i in merged_items), 4)
    igst = round(sum(float(i.get("igst") or 0.0) for i in merged_items), 4)
    grand_total = round(sum(float(i.get("total") or 0.0) for i in merged_items), 4)

    return {
        "items": merged_items,
        "summary": {
            "taxable": taxable,
            "cgst": cgst,
            "sgst": sgst,
            "igst": igst,
            "grandTotal": grand_total,
            "total": grand_total,
        },
        "confidence": {
            "table_items": round(min(0.97, 0.74 + 0.02 * len(merged_items)), 4),
            "table_summary": 0.82,
        },
    }


def _extract_items_from_ocr_text(text: str) -> Dict[str, Any]:
    def parse_ocr_number(token: str) -> float:
        raw = str(token or "").strip()
        if not raw:
            return 0.0
        if "," in raw and "." in raw:
            normalized = raw.replace(",", "")
        elif "," in raw and "." not in raw:
            # OCR often emits decimal comma in Indian invoices: 12345,67
            if re.search(r",\d{1,2}$", raw):
                normalized = raw.replace(",", ".")
            else:
                normalized = raw.replace(",", "")
        else:
            normalized = raw
        try:
            value = float(normalized)
        except Exception:
            return 0.0
        if not (0.0 < value <= 50_000_000):
            return 0.0
        return value

    skip_head_keywords = {
        "ack",
        "document",
        "transaction",
        "supplier",
        "recipient",
        "gstin",
        "date",
        "state",
        "place",
        "party",
        "invoice no",
        "piece of supply",
    }
    lines = [" ".join(str(line or "").split()) for line in str(text or "").splitlines()]
    lines = [line for line in lines if line]
    if not lines:
        return {}

    items: List[Dict[str, Any]] = []
    candidate_rates: List[float] = []
    seen = set()

    for line in lines:
        lowered = line.lower()
        if any(word in lowered for word in ["grand total", "subtotal", "tot inv", "round off"]):
            continue
        if len(line) < 18:
            continue
        hsn_match = re.search(r"\b(\d{4,8})\b", line)
        if not hsn_match:
            continue

        hsn = hsn_match.group(1)
        head = line[:hsn_match.start()].strip(" -:|")
        tail = line[hsn_match.end() :]
        if not head or len(head) < 3:
            continue
        keyword_match = re.search(
            r"\b(supply|service|item|material|product|goods)\b",
            head.lower(),
        )
        if keyword_match and keyword_match.start() > 0:
            head = head[keyword_match.start() :]
        head = re.sub(r"^[^A-Za-z]+", "", head).strip(" -:|")
        head = re.sub(r"[\[\]{}|]+$", "", head).strip(" -:|")
        if not head:
            continue
        if not re.search(r"[A-Za-z]{3,}", head):
            continue
        if not re.search(r"\b(supply|service|item|material|product|goods)\b", head.lower()):
            continue
        if any(keyword in head.lower() for keyword in skip_head_keywords):
            continue
        if re.search(r"\b(item|description|hsn|qty|tax rate)\b", head.lower()):
            continue

        raw_numeric_tokens = re.findall(r"\d+(?:,\d{1,3})*(?:\.\d+)?", tail)
        numeric_tokens = [parse_ocr_number(token) for token in raw_numeric_tokens]
        numeric_tokens = [num for num in numeric_tokens if num > 0]
        if len(numeric_tokens) < 2:
            continue

        gst_candidates = [num for num in numeric_tokens if 0 < num <= 60]
        fixed_gst = [3.0, 5.0, 12.0, 18.0, 28.0]
        gst_rate = 0.0
        for candidate in gst_candidates:
            rounded = round(candidate, 2)
            if any(abs(rounded - fixed) <= 0.2 for fixed in fixed_gst):
                gst_rate = rounded
                break
        if gst_rate <= 0 and gst_candidates:
            non_qty_candidates = [num for num in gst_candidates if num >= 2.0]
            gst_rate = max(non_qty_candidates) if non_qty_candidates else gst_candidates[0]

        decimal_candidates = [num for num in numeric_tokens if abs(num - round(num)) > 0.001]
        if decimal_candidates:
            total = max(decimal_candidates)
        else:
            total = max(numeric_tokens)
        taxable_candidates = [num for num in numeric_tokens if 100 <= num < total * 0.995]
        if taxable_candidates:
            if gst_rate > 0:
                expected_base = total / (1.0 + gst_rate / 100.0)
                taxable = min(taxable_candidates, key=lambda value: abs(value - expected_base))
                if (
                    taxable < expected_base * 0.75
                    or taxable > expected_base * 1.25
                ):
                    taxable = expected_base
            else:
                taxable = max(taxable_candidates)
        else:
            taxable = total / (1.0 + gst_rate / 100.0) if gst_rate > 0 else total

        qty = 1.0
        rate = taxable
        if taxable <= 0 or total <= 0:
            continue
        if gst_rate > 0 and taxable >= total * 0.97:
            taxable = total / (1.0 + gst_rate / 100.0)
            rate = taxable
        repeated_large_values = [
            num for num in numeric_tokens
            if num >= 100 and abs(num - total) <= max(10.0, total * 0.01)
        ]
        if gst_rate > 0 and len(repeated_large_values) >= 2:
            # OCR often repeats taxable value twice and drops the true line total.
            # In that case, infer total from taxable + GST.
            taxable = max(repeated_large_values)
            rate = taxable
            total = taxable * (1.0 + gst_rate / 100.0)
        if gst_rate > 0 and total <= taxable * 1.02:
            # Some OCR lines miss the final total and only keep taxable + GST%.
            high_tokens = [num for num in numeric_tokens if num >= taxable * 0.7]
            if len(high_tokens) >= 2:
                total = taxable * (1.0 + gst_rate / 100.0)

        if total > taxable * 1.6:
            continue

        tax_amount = max(0.0, total - taxable)
        if taxable > 0 and gst_rate > 0:
            inferred_rate = (tax_amount / taxable) * 100.0
            if abs(inferred_rate - gst_rate) > 8.0:
                # Prefer GST-consistent reconstruction over dropping useful line item.
                taxable = total / (1.0 + gst_rate / 100.0)
                rate = taxable
                tax_amount = max(0.0, total - taxable)
                inferred_rate = (tax_amount / taxable) * 100.0 if taxable > 0 else 0.0
                if abs(inferred_rate - gst_rate) > 8.0:
                    continue
        cgst = 0.0
        sgst = 0.0
        igst = 0.0
        if tax_amount > 0:
            # For most local GST invoices in this workflow, split tax equally.
            cgst = tax_amount / 2.0
            sgst = tax_amount / 2.0

        key = (
            re.sub(r"\s+", " ", head.lower()).strip(),
            hsn,
            round(total, 2),
        )
        if key in seen:
            continue
        seen.add(key)
        candidate_rates.append(gst_rate)

        items.append(
            {
                "description": head,
                "hsn": hsn,
                "qty": round(qty, 4),
                "unit": "",
                "rate": round(rate, 4),
                "discount": 0.0,
                "taxable": round(taxable, 4),
                "cgst": round(cgst, 4),
                "sgst": round(sgst, 4),
                "igst": round(igst, 4),
                "total": round(total, 4),
            }
        )

    if not items:
        return {}

    # Merge repeated OCR rows by normalized description+HSN and drop obvious OCR artifacts.
    def _normalize_desc_key(text: str) -> str:
        lowered = str(text or "").lower()
        lowered = lowered.replace("0", "o").replace("1", "l")
        lowered = re.sub(r"[^a-z\s]", " ", lowered)
        raw_tokens = [tok for tok in lowered.split() if len(tok) >= 2]
        normalized_tokens: List[str] = []
        for tok in raw_tokens:
            if tok in {"oth", "loth", "lot", "oth"}:
                continue
            if tok in {"oo", "ooo", "loo", "looo"}:
                continue
            if tok.endswith("i") and len(tok) >= 4:
                # Common OCR confusion: panel -> panei.
                tok = f"{tok[:-1]}l"
            normalized_tokens.append(tok)
        return " ".join(normalized_tokens[:8]).strip()

    def _hsn_as_number(value: Any) -> float:
        raw = str(value or "").strip()
        if not re.fullmatch(r"\d{4,8}", raw):
            return 0.0
        try:
            return float(raw)
        except Exception:
            return 0.0

    def _item_quality(item: Dict[str, Any]) -> Tuple[float, float]:
        desc = str(item.get("description") or "")
        hsn = str(item.get("hsn") or "").strip()
        taxable_val = float(item.get("taxable") or 0.0)
        total_val = float(item.get("total") or 0.0)
        rate_val = float(item.get("rate") or 0.0)
        cgst_val = float(item.get("cgst") or 0.0)
        sgst_val = float(item.get("sgst") or 0.0)
        igst_val = float(item.get("igst") or 0.0)
        tax_val = cgst_val + sgst_val + igst_val
        rate_est = (tax_val / taxable_val * 100.0) if taxable_val > 0 else 0.0
        reliability = 0.0
        if taxable_val > 0 and total_val > taxable_val:
            reliability += 2.0
        if tax_val > 0:
            reliability += 2.0
        if total_val > 1000:
            reliability += 1.0
        if 0 <= rate_est <= 60:
            reliability += 1.0
        if abs(total_val - round(total_val)) > 0.001:
            reliability += 0.4
        if abs(rate_val - round(rate_val)) > 0.001:
            reliability += 0.2
        if re.fullmatch(r"\d{4,8}", hsn):
            reliability += 0.5
        weird_chars = len(re.findall(r"[^A-Za-z0-9\s&()/.-]", desc))
        if weird_chars == 0:
            reliability += 0.4
        return (reliability, total_val)

    merged: Dict[str, Dict[str, Any]] = {}
    for item in items:
        taxable_val = float(item.get("taxable") or 0.0)
        total_val = float(item.get("total") or 0.0)
        rate_val = float(item.get("rate") or 0.0)
        hsn_num = _hsn_as_number(item.get("hsn"))
        if hsn_num > 0:
            if any(
                abs(hsn_num - candidate) <= max(1.0, candidate * 0.01)
                for candidate in [taxable_val, total_val, rate_val]
                if candidate > 0
            ):
                # OCR occasionally shifts amount into HSN column.
                continue

        key = _normalize_desc_key(item.get("description") or "")
        if not key:
            continue
        existing = merged.get(key)
        if existing is None:
            merged[key] = item
            continue

        existing_total = float(existing.get("total") or 0.0)
        current_total = float(item.get("total") or 0.0)
        if existing_total > 0 and current_total > 0:
            hi = max(existing_total, current_total)
            lo = min(existing_total, current_total)
            if hi >= lo * 1.5:
                # Same logical row but one value is inflated by OCR (often x10).
                merged[key] = existing if existing_total <= current_total else item
                continue

        if _item_quality(item) > _item_quality(existing):
            merged[key] = item
    items = list(merged.values())

    taxable = round(sum(float(i.get("taxable") or 0.0) for i in items), 4)
    cgst = round(sum(float(i.get("cgst") or 0.0) for i in items), 4)
    sgst = round(sum(float(i.get("sgst") or 0.0) for i in items), 4)
    igst = round(sum(float(i.get("igst") or 0.0) for i in items), 4)
    grand_total = round(sum(float(i.get("total") or 0.0) for i in items), 4)
    avg_gst = (
        sum(candidate_rates) / len(candidate_rates)
        if candidate_rates
        else 0.0
    )

    return {
        "items": items,
        "summary": {
            "taxable": taxable,
            "cgst": cgst,
            "sgst": sgst,
            "igst": igst,
            "grandTotal": grand_total,
            "total": grand_total,
        },
        "confidence": {
            "ocr_text_items": round(min(0.88, 0.54 + 0.022 * len(items)), 4),
            "ocr_text_summary": 0.64,
            "ocr_text_gst": round(min(0.86, 0.4 + avg_gst / 50.0), 4) if avg_gst > 0 else 0.42,
        },
    }


def _convert_pdf_to_images(pdf_path: str, max_pages: int = 3) -> Tuple[List[str], str, List[str]]:
    warnings: List[str] = []
    pdftoppm = shutil.which("pdftoppm")
    if not pdftoppm:
        warnings.append("pdftoppm not found. Install poppler for region OCR on scanned PDFs.")
        return [], "", warnings

    temp_dir = tempfile.mkdtemp(prefix="ag-ocr-pages-")
    prefix = os.path.join(temp_dir, "page")
    cmd = [
        pdftoppm,
        "-r",
        "300",
        "-f",
        "1",
        "-l",
        str(max_pages),
        "-png",
        pdf_path,
        prefix,
    ]
    run = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if run.returncode != 0:
        stderr = (run.stderr or run.stdout or "").strip()
        warnings.append(f"pdftoppm failed: {stderr[:220]}")
        return [], temp_dir, warnings

    images = sorted(Path(temp_dir).glob("page-*.png"))
    return [str(path) for path in images], temp_dir, warnings


def _run_layout_region_ocr(
    image_paths: List[str],
    engines_tried: List[str],
    engines_used: List[str],
    warnings: List[str],
) -> Tuple[Dict[str, Any], str]:
    combined_parts: List[str] = []
    region_confidence_scores: List[float] = []
    fallback_data: Dict[str, Any] = {}

    _append_unique(engines_tried, "layoutparser")
    _append_unique(engines_tried, "tesseract")
    _append_unique(engines_tried, "opencv")

    for image_path in image_paths:
        regions, detector_name = layout_detector.detect_regions(image_path)
        if detector_name == "layoutparser":
            _append_unique(engines_used, "layoutparser")
        elif detector_name.startswith("opencv"):
            _append_unique(engines_used, "opencv")
            warning_msg = "LayoutParser model unavailable or failed. Using OpenCV contour-based layout detection."
            if warning_msg not in warnings:
                warnings.append(warning_msg)

        region_result = tesseract_extractor.ocr_regions(image_path, regions)
        region_text = str(region_result.get("full_text") or "").strip()
        if region_text:
            combined_parts.append(region_text)
            _append_unique(engines_used, "tesseract")

        for warn in region_result.get("warnings", []):
            warnings.append(str(warn))

        conf_map = region_result.get("region_confidence", {})
        if isinstance(conf_map, dict):
            conf_val = conf_map.get("overall")
            if isinstance(conf_val, (int, float)):
                region_confidence_scores.append(float(conf_val))

    combined_text = _merge_text_blocks(combined_parts)
    if combined_text:
        fallback_data = regex_parser.parse_fields(combined_text)
        fallback_data.setdefault("confidence", {})
        if region_confidence_scores:
            fallback_data["confidence"]["layout_region_ocr"] = round(
                sum(region_confidence_scores) / len(region_confidence_scores),
                4,
            )

    return fallback_data, combined_text


def _run_paddle_ocr(
    image_paths: List[str],
    engines_tried: List[str],
    engines_used: List[str],
    warnings: List[str],
) -> Tuple[Dict[str, Any], str]:
    _append_unique(engines_tried, "paddleocr")
    paddle_result = paddle_extractor.ocr_images(image_paths)

    for warn in paddle_result.get("warnings", []):
        warnings.append(str(warn))

    text = str(paddle_result.get("text") or "").strip()
    confidence = float(paddle_result.get("confidence") or 0.0)
    if text:
        _append_unique(engines_used, "paddleocr")
        parsed = regex_parser.parse_fields(text)
        parsed.setdefault("confidence", {})
        parsed["confidence"]["paddleocr"] = confidence
        return parsed, text
    return {}, ""


def process_file_to_dict(file_path: str) -> Dict[str, Any]:
    if not os.path.exists(file_path):
        logging.error("File not found: %s", file_path)
        return {"error": "File not found"}

    is_image = _is_image(file_path)
    warnings: List[str] = []
    engines_tried: List[str] = []
    engines_used: List[str] = []
    extracted_text = ""
    tables = []
    fallback_data: Dict[str, Any] = {}
    temporary_image_dir = ""
    enable_paddle = _is_enabled(os.getenv("OCR_ENABLE_PADDLE", "0"))

    working_file = file_path
    is_digital = False

    if is_image:
        logging.info("Input is an image. Preprocessing with OpenCV...")
        _append_unique(engines_tried, "opencv")
        try:
            working_file = preprocessor.preprocess_image(file_path)
            _append_unique(engines_used, "opencv")
        except Exception as exc:
            warnings.append(f"Image preprocessing failed: {exc}")
            working_file = file_path

        _append_unique(engines_tried, "tesseract")
        image_ocr = tesseract_extractor.ocr_image_with_confidence(working_file, psm=6)
        tesseract_text = str(image_ocr.get("text") or "").strip()
        extracted_text = _merge_text_blocks([extracted_text, tesseract_text])
        if tesseract_text:
            _append_unique(engines_used, "tesseract")
        elif not extracted_text:
            warnings.append("Tesseract returned empty text from image.")
    else:
        logging.info("Input is a PDF. Classifying as digital/scanned...")
        _append_unique(engines_tried, "pdfplumber")
        is_digital = classifier.classify_pdf(file_path)
        logging.info("Classification: %s", "Digital" if is_digital else "Scanned")

        if is_digital:
            logging.info("Running digital extraction (pdfplumber + camelot)...")
            extracted_text = pdfplumber_extractor.extract_text_pdf(file_path)
            if extracted_text.strip():
                _append_unique(engines_used, "pdfplumber")

            _append_unique(engines_tried, "camelot")
            tables = camelot_extractor.extract_tables(file_path)
            if tables:
                _append_unique(engines_used, "camelot")
        else:
            logging.info("Running scanned extraction (OCRmyPDF + pdfplumber)...")
            _append_unique(engines_tried, "ocrmypdf")
            root, ext = os.path.splitext(file_path)
            searchable_pdf = f"{root}_ocr{ext or '.pdf'}"
            success = ocrmypdf_wrapper.make_pdf_searchable(file_path, searchable_pdf)
            if success:
                _append_unique(engines_used, "ocrmypdf")
                extracted_text = pdfplumber_extractor.extract_text_pdf(searchable_pdf)
                if extracted_text.strip():
                    _append_unique(engines_used, "pdfplumber")
            else:
                warnings.append("OCRmyPDF failed; region OCR fallback will be used.")

    logging.info("Parsing primary fields with regex...")
    primary_data = regex_parser.parse_fields(extracted_text)

    raw_tables = []
    if tables:
        for dataframe in tables:
            raw_tables.append(dataframe.fillna("").astype(str).values.tolist())

    table_data = _extract_structured_from_tables(tables)
    table_items_count = len(table_data.get("items") or [])
    if table_items_count > 0:
        primary_data["items"] = table_data.get("items", [])
        merged_summary = dict(primary_data.get("summary") or {})
        for key, value in dict(table_data.get("summary") or {}).items():
            if isinstance(value, (int, float)) and value > 0:
                merged_summary[key] = value
        primary_data["summary"] = merged_summary
        merged_conf = dict(primary_data.get("confidence") or {})
        merged_conf.update(dict(table_data.get("confidence") or {}))
        primary_data["confidence"] = merged_conf
    elif tables:
        warnings.append(
            "Camelot detected table regions but could not map reliable line items."
        )

    primary_confidence = _confidence_sum(primary_data.get("confidence", {}))

    needs_fallback = (
        is_image
        or (not is_digital)
        or primary_confidence < 1.2
        or not tables
        or (bool(tables) and table_items_count == 0)
    )
    if needs_fallback:
        logging.info("Running LayoutParser/OpenCV region OCR fallback...")
        warnings.append("Triggered fallback: layout-aware OCR pass.")

        image_paths: List[str] = []
        if is_image:
            image_paths = [working_file]
        else:
            rendered_paths, temporary_image_dir, render_warnings = _convert_pdf_to_images(
                file_path, max_pages=3
            )
            warnings.extend(render_warnings)
            image_paths = rendered_paths

            # Preprocess rendered pages before OCR.
            prepared = []
            for image_path in image_paths:
                try:
                    preprocessed = preprocessor.preprocess_image(image_path)
                    prepared.append(preprocessed)
                    _append_unique(engines_used, "opencv")
                except Exception:
                    prepared.append(image_path)
            image_paths = prepared

        if image_paths:
            if enable_paddle:
                paddle_data, paddle_text = _run_paddle_ocr(
                    image_paths=image_paths,
                    engines_tried=engines_tried,
                    engines_used=engines_used,
                    warnings=warnings,
                )
                fallback_data = _merge_fallback_data(fallback_data, paddle_data)
                extracted_text = _merge_text_blocks([extracted_text, paddle_text])

            layout_data, fallback_text = _run_layout_region_ocr(
                image_paths=image_paths,
                engines_tried=engines_tried,
                engines_used=engines_used,
                warnings=warnings,
            )
            fallback_data = _merge_fallback_data(fallback_data, layout_data)
            extracted_text = _merge_text_blocks([extracted_text, fallback_text])
        else:
            warnings.append("Fallback OCR skipped: could not prepare images from document.")

    # Final recovery for difficult scanned invoices:
    # derive structured line items directly from OCR text when table extraction fails.
    if not primary_data.get("items"):
        text_item_data = _extract_items_from_ocr_text(extracted_text)
        if text_item_data.get("items"):
            primary_data["items"] = text_item_data.get("items", [])
            summary = dict(primary_data.get("summary") or {})
            for key, value in dict(text_item_data.get("summary") or {}).items():
                if isinstance(value, (int, float)) and value > 0:
                    summary[key] = value
            primary_data["summary"] = summary
            conf = dict(primary_data.get("confidence") or {})
            conf.update(dict(text_item_data.get("confidence") or {}))
            primary_data["confidence"] = conf
            warnings.append("Recovered line items from OCR text fallback parser.")

    logging.info("Merging and validating final extraction...")
    final_output = merger.merge_and_validate(primary_data, fallback_data or None)
    final_output.setdefault("warnings", [])
    final_output["warnings"].extend(warnings)

    confidence_fields = final_output.get("confidence", {})
    numeric_confidence = 0.0
    if isinstance(confidence_fields, dict):
        overall = confidence_fields.get("overall")
        if isinstance(overall, (int, float)):
            numeric_confidence = float(overall)
    numeric_confidence = max(0.0, min(1.0, numeric_confidence))

    best_engine = None
    if "pdfplumber" in engines_used and is_digital:
        best_engine = "pdfplumber"
    elif "layoutparser" in engines_used and "tesseract" in engines_used:
        best_engine = "tesseract+layoutparser"
    elif "paddleocr" in engines_used and "tesseract" in engines_used:
        best_engine = "paddleocr+tesseract"
    elif "paddleocr" in engines_used:
        best_engine = "paddleocr"
    elif "tesseract" in engines_used:
        best_engine = "tesseract"
    elif "ocrmypdf" in engines_used:
        best_engine = "ocrmypdf"

    final_output["text"] = extracted_text
    final_output["confidenceFields"] = confidence_fields
    final_output["confidence"] = round(numeric_confidence, 4)
    final_output["enginesTried"] = engines_tried
    final_output["enginesUsed"] = engines_used
    final_output["bestEngine"] = best_engine
    final_output["rawTables"] = raw_tables

    if temporary_image_dir:
        shutil.rmtree(temporary_image_dir, ignore_errors=True)

    return final_output


def process_file(file_path: str) -> str:
    return json.dumps(process_file_to_dict(file_path), indent=2, ensure_ascii=False)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: python run_pipeline.py <path_to_invoice>"}))
        sys.exit(1)

    print(process_file(sys.argv[1]))
