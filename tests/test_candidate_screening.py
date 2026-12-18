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
    followup = (ROOT / "research/screening/shortlist.md").read_text().splitlines()
    reviews = [line.split("|") for line in followup if line.startswith("| ") and not line.startswith("| Benchmark ")]
    assert len(reviews) == len(decisions) == 9
    assert {r[1].strip() for r in reviews} == decisions
    assert names == {r[1].strip() for r in reviews if r[2].strip() == "Hold"}
    assert len(names) == len(queue)
    assert {r[1].strip() for r in reviews if r[2].strip() == "Subset"} == {"HLE-Diamond"}
    rated = json.loads((ROOT / "results/leaderboard.json").read_text())["benchmarks"]
    assert names.isdisjoint(b["name"] for b in rated)
    assert all(row["reason"] and row["source"] != row["additional"] for row in queue)

    audited = {r[3].split("[")[1].split("]")[0] for r in reviews if r[2].strip() == "Rated"}
    assert len(audited) == 7
    assert audited <= {b["slug"] for b in rated if b["composite"] is not None}
    from benchbench import audit_cc, instrument, rubric
    for slug in audited:
        assert not audit_cc.validate(rubric.load_card(slug), None, urls=False)
    assert not (audited & {item["slug"] for item in instrument.material(instrument._audits())["flagged"]})
