from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATASET = ROOT / "data" / "evaluation" / "component_selection_cases.json"


def post_json(url: str, body: dict[str, Any], timeout: float) -> dict[str, Any]:
    payload = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        value = json.loads(resp.read().decode("utf-8"))
        if not isinstance(value, dict):
            raise ValueError("The API response was not a JSON object")
        return value


def safe_div(n: float, d: float) -> float:
    return n / d if d else 0.0


def main() -> int:
    parser = argparse.ArgumentParser(description="Evaluate Circuitra AI component selection against a reviewed JSON dataset.")
    parser.add_argument("--base-url", default="http://127.0.0.1:8000", help="Circuitra backend base URL")
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET, help="JSON benchmark dataset")
    parser.add_argument("--timeout", type=float, default=240.0, help="Per-case timeout in seconds")
    parser.add_argument("--limit", type=int, default=0, help="Only run first N cases (0 = all)")
    args = parser.parse_args()

    try:
        dataset = json.loads(args.dataset.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"Cannot read dataset: {exc}", file=sys.stderr)
        return 2
    cases = dataset.get("cases", [])
    if args.limit > 0:
        cases = cases[:args.limit]
    if not cases:
        print("Dataset contains no cases.", file=sys.stderr)
        return 2

    totals = {"tp": 0, "fp": 0, "fn": 0, "exact": 0, "invalid": 0, "passed": 0}
    rows = []
    for index, case in enumerate(cases, start=1):
        expected = set(case.get("expectedComponentIds", []))
        started = time.monotonic()
        try:
            result = post_json(
                f"{args.base_url.rstrip('/')}/api/agents/select-components",
                {"query": case["query"]},
                args.timeout,
            )
            actual = {part.get("componentId") for part in result.get("selectedComponents", []) if isinstance(part, dict)}
            actual.discard(None)
            tp = len(expected & actual)
            fp = len(actual - expected)
            fn = len(expected - actual)
            exact = int(actual == expected)
            invalid = int(result.get("quality", {}).get("rejectedUnknownIdCount", 0))
            totals["tp"] += tp
            totals["fp"] += fp
            totals["fn"] += fn
            totals["exact"] += exact
            totals["invalid"] += invalid
            totals["passed"] += int(bool(result.get("selectedComponents")))
            rows.append({"id": case.get("id", index), "expected": sorted(expected), "actual": sorted(actual), "exactSetMatch": bool(exact), "precision": round(safe_div(tp, tp + fp), 3), "recall": round(safe_div(tp, tp + fn), 3), "durationSeconds": round(time.monotonic() - started, 2), "status": result.get("status")})
            print(f"[{index}/{len(cases)}] {case.get('id', index)}: exact={bool(exact)} precision={rows[-1]['precision']:.3f} recall={rows[-1]['recall']:.3f}")
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError) as exc:
            rows.append({"id": case.get("id", index), "error": str(exc)})
            print(f"[{index}/{len(cases)}] {case.get('id', index)}: ERROR {exc}")

    precision = safe_div(totals["tp"], totals["tp"] + totals["fp"])
    recall = safe_div(totals["tp"], totals["tp"] + totals["fn"])
    f1 = safe_div(2 * precision * recall, precision + recall)
    exact_accuracy = safe_div(totals["exact"], len(cases))
    report = {
        "dataset": str(args.dataset), "cases": len(cases), "successfulResponses": totals["passed"],
        "componentPrecisionMicro": round(precision, 4), "componentRecallMicro": round(recall, 4),
        "componentF1Micro": round(f1, 4), "exactSetAccuracy": round(exact_accuracy, 4),
        "exactSetAccuracyTarget": 0.99, "targetReached": exact_accuracy >= 0.99,
        "unknownIdRejectedTotal": totals["invalid"],
        "importantNote": "Scores measure performance only on this dataset. A 99% claim requires a sufficiently large, representative, independently reviewed held-out test set.",
        "results": rows,
    }
    out = ROOT / "data" / "evaluation" / "latest_report.json"
    out.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print("\nSummary")
    print(json.dumps({k: v for k, v in report.items() if k != "results"}, indent=2))
    print(f"Detailed report: {out}")
    return 0 if totals["passed"] == len(cases) else 1


if __name__ == "__main__":
    raise SystemExit(main())
