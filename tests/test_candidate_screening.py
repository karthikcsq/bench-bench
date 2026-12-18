import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_shortlist_matches_screening_and_excludes_rated_benchmarks():
    queue = json.loads((ROOT / "web/lib/audit-queue.json").read_text())
    rows = [line.split("|") for line in (ROOT / "research/screening/2026-12-18.md").read_text().splitlines()
            if line.startswith("| ") and not line.startswith("| Benchmark ")]
    assert len(rows) == len({r[1].strip() for r in rows}) == 65
    assert all(r[3].strip() and "https://" in r[4] for r in rows)
    decisions = {r[1].strip() for r in rows if r[2].strip() == "Next"}
    names = {r["name"] for r in queue}
    assert names == decisions and len(names) == len(queue)
    rated = json.loads((ROOT / "results/leaderboard.json").read_text())["benchmarks"]
    assert names.isdisjoint(b["name"] for b in rated)
    assert all(row["reason"] and row["source"] != row["additional"] for row in queue)
