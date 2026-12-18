"""Render the independent review packet or validate a returned file offline."""
import json
import sys
from pathlib import Path

from .people import blind_sample
from .rubric import ROOT


def validate_return(packet: dict) -> dict:
    original = blind_sample()
    rows = packet.get("rows", [])
    if packet.get("seed") != original["seed"] or len(rows) != len(original["rows"]):
        raise ValueError("Wrong review packet or number of rows")
    counts = dict(pass_count=0, fail_count=0, unsure_count=0)
    for index, (row, expected) in enumerate(zip(rows, original["rows"]), 1):
        if {**row, "person": None, "evidence": []} != expected:
            raise ValueError(f"Changed check at row {index}")
        decision = row.get("person")
        if decision not in ("pass", "fail", "unsure"):
            raise ValueError(f"Missing decision at row {index}")
        sources = row.get("evidence")
        if not isinstance(sources, list) or not sources or not all(isinstance(s, str) and s.strip() for s in sources):
            raise ValueError(f"Missing source at row {index}")
        counts[decision + "_count"] += 1
    return counts


def render() -> str:
    payload = json.dumps(blind_sample()).replace("<", r"\u003c")
    return (ROOT / "review/people/form.html").read_text().replace("/*PACKET*/", payload)


if __name__ == "__main__":
    if len(sys.argv) == 2:
        print(validate_return(json.loads(Path(sys.argv[1]).read_text())))
    else:
        path = ROOT / "data/review/round-two.html"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(render())
        print(path)
