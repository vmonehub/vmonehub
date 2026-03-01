#!/usr/bin/env python3
"""
Benchmark purchase-invoice OCR extraction accuracy against labeled samples.

Dataset JSON format:
{
  "samples": [
    {
      "file": "samples/invoice_001.pdf",
      "expected": {
        "invoice": {"number": "INV-001", "date": "01/02/2026"},
        "supplier": {"gstin": "33ABCDE1234F1Z5"},
        "summary": {"total": 12345.67}
      }
    }
  ]
}
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from statistics import mean
from typing import Any, Dict, Iterable, List, Optional, Tuple

from run_pipeline import process_file_to_dict


def _is_scalar(value: Any) -> bool:
    return isinstance(value, (str, int, float, bool))


def _is_empty_expected(value: Any) -> bool:
    if value is None:
        return True
    if isinstance(value, str):
        return value.strip() == ""
    return False


def _flatten_expected(data: Any, prefix: str = "") -> Dict[str, Any]:
    flat: Dict[str, Any] = {}
    if isinstance(data, dict):
        for key, value in data.items():
            path = f"{prefix}.{key}" if prefix else str(key)
            if isinstance(value, dict):
                flat.update(_flatten_expected(value, path))
            elif isinstance(value, list):
                # List comparison is intentionally skipped unless caller flattens it manually.
                continue
            elif _is_scalar(value) and not _is_empty_expected(value):
                flat[path] = value
    return flat


def _get_nested(data: Dict[str, Any], path: str) -> Any:
    current: Any = data
    for part in path.split("."):
        if not isinstance(current, dict):
            return None
        current = current.get(part)
    return current


def _normalize_text(value: str) -> str:
    lowered = value.lower()
    lowered = re.sub(r"\s+", "", lowered)
    lowered = re.sub(r"[^a-z0-9./-]", "", lowered)
    return lowered


def _to_number(value: Any) -> Optional[float]:
    if isinstance(value, (int, float)):
        return float(value)
    if not isinstance(value, str):
        return None
    normalized = re.sub(r"[^\d.\-+]", "", value)
    if not normalized:
        return None
    try:
        return float(normalized)
    except Exception:
        return None


def _compare_values(expected: Any, predicted: Any) -> bool:
    if isinstance(expected, bool):
        return bool(predicted) is expected

    expected_num = _to_number(expected)
    predicted_num = _to_number(predicted)
    if expected_num is not None and predicted_num is not None:
        tolerance = max(1.0, abs(expected_num) * 0.01)
        return abs(expected_num - predicted_num) <= tolerance

    expected_text = _normalize_text(str(expected))
    predicted_text = _normalize_text(str(predicted or ""))
    if not expected_text:
        return False
    if expected_text == predicted_text:
        return True
    # Allow containment match for mild OCR noise.
    if len(expected_text) >= 6 and (
        expected_text in predicted_text or predicted_text in expected_text
    ):
        return True
    return False


def _load_dataset(path: Path) -> List[Dict[str, Any]]:
    payload = json.loads(path.read_text(encoding="utf-8"))
    samples = payload.get("samples")
    if not isinstance(samples, list):
        raise ValueError("Dataset JSON must contain a top-level 'samples' array.")
    return [sample for sample in samples if isinstance(sample, dict)]


def run_benchmark(dataset_path: Path, root_dir: Path) -> Dict[str, Any]:
    samples = _load_dataset(dataset_path)
    if not samples:
        raise ValueError("No benchmark samples found in dataset.")

    total_fields = 0
    matched_fields = 0
    per_doc_scores: List[float] = []
    ocr_confidence_scores: List[float] = []
    exact_match_count = 0
    field_breakdown: Dict[str, Dict[str, int]] = {}
    sample_reports: List[Dict[str, Any]] = []

    for sample in samples:
        rel_file = str(sample.get("file") or "").strip()
        expected = sample.get("expected", {})
        expected_flat = _flatten_expected(expected)

        if not rel_file:
            sample_reports.append(
                {
                    "file": rel_file,
                    "error": "Missing file path in sample.",
                }
            )
            continue

        invoice_path = Path(rel_file)
        if not invoice_path.is_absolute():
            invoice_path = (root_dir / invoice_path).resolve()

        if not invoice_path.exists():
            sample_reports.append(
                {
                    "file": str(invoice_path),
                    "error": "Invoice file not found.",
                }
            )
            continue

        prediction = process_file_to_dict(str(invoice_path))
        confidence = prediction.get("confidence")
        if isinstance(confidence, (int, float)):
            ocr_confidence_scores.append(float(confidence))

        evaluated = 0
        matched = 0
        mismatches: List[Dict[str, Any]] = []

        for field_path, expected_value in expected_flat.items():
            evaluated += 1
            predicted_value = _get_nested(prediction, field_path)
            is_match = _compare_values(expected_value, predicted_value)
            stats = field_breakdown.setdefault(field_path, {"matched": 0, "total": 0})
            stats["total"] += 1
            if is_match:
                matched += 1
                stats["matched"] += 1
            else:
                mismatches.append(
                    {
                        "field": field_path,
                        "expected": expected_value,
                        "predicted": predicted_value,
                    }
                )

        doc_score = (matched / evaluated) if evaluated > 0 else 0.0
        per_doc_scores.append(doc_score)
        total_fields += evaluated
        matched_fields += matched
        if evaluated > 0 and matched == evaluated:
            exact_match_count += 1

        sample_reports.append(
            {
                "file": str(invoice_path),
                "evaluatedFields": evaluated,
                "matchedFields": matched,
                "fieldAccuracy": round(doc_score, 4),
                "ocrConfidence": confidence if isinstance(confidence, (int, float)) else 0.0,
                "bestEngine": prediction.get("bestEngine"),
                "mismatches": mismatches,
                "warnings": prediction.get("warnings", []),
            }
        )

    overall_field_accuracy = (matched_fields / total_fields) if total_fields else 0.0
    field_accuracy_breakdown = {
        field: {
            "accuracy": round(
                stats["matched"] / stats["total"] if stats["total"] else 0.0, 4
            ),
            "matched": stats["matched"],
            "total": stats["total"],
        }
        for field, stats in sorted(field_breakdown.items(), key=lambda item: item[0])
    }

    return {
        "dataset": str(dataset_path.resolve()),
        "rootDir": str(root_dir.resolve()),
        "totalSamples": len(samples),
        "evaluatedSamples": len(sample_reports),
        "overallFieldAccuracy": round(overall_field_accuracy, 4),
        "meanDocumentAccuracy": round(mean(per_doc_scores), 4) if per_doc_scores else 0.0,
        "exactDocumentMatchRate": round(
            exact_match_count / len(sample_reports), 4
        )
        if sample_reports
        else 0.0,
        "meanOcrConfidence": round(mean(ocr_confidence_scores), 4)
        if ocr_confidence_scores
        else 0.0,
        "fieldBreakdown": field_accuracy_breakdown,
        "samples": sample_reports,
    }


def main(argv: Iterable[str]) -> int:
    parser = argparse.ArgumentParser(
        description="Benchmark OCR extraction accuracy for purchase invoices."
    )
    parser.add_argument(
        "--dataset",
        required=True,
        help="Path to benchmark dataset JSON.",
    )
    parser.add_argument(
        "--root-dir",
        default=".",
        help="Base directory used for relative invoice sample paths.",
    )
    parser.add_argument(
        "--output",
        default="",
        help="Optional path to write benchmark report JSON.",
    )
    args = parser.parse_args(list(argv))

    dataset_path = Path(args.dataset).resolve()
    root_dir = Path(args.root_dir).resolve()

    if not dataset_path.exists():
        print(json.dumps({"error": f"Dataset not found: {dataset_path}"}))
        return 1

    try:
        report = run_benchmark(dataset_path=dataset_path, root_dir=root_dir)
    except Exception as exc:
        print(json.dumps({"error": str(exc)}))
        return 1

    rendered = json.dumps(report, indent=2, ensure_ascii=False)
    if args.output:
        Path(args.output).write_text(rendered + "\n", encoding="utf-8")
    print(rendered)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
