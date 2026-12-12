"""Item analysis of the checklist itself: does each scored check do its job?

A scored check passes when it
  1. applies to at least MIN_N benchmarks, so it can be judged at all;
  2. separates benchmarks: between 5% and 95% of them pass;
  3. is settled by public evidence: at most 20% Not shown;
  4. does not run against the rest of its rubric part: item-rest correlation above -0.1;
  5. gets the same verdict from a second, independent auditor at least 80% of the time
     (only where review/codex/ has a blind re-audit covering it on at least 5 benchmarks);
  6. holds up: of its passes that the claim check tested against code and data, at least 80% were
     confirmed (only where at least 5 were tested; results/claims.json).
Checks applying to fewer than MIN_N benchmarks are reported as "too few to judge".
"""

from __future__ import annotations

import json
import math
from pathlib import Path

from .models import ItemResult
from .rubric import RESULTS_DIR, ROOT, checklist, effective_status, load_cards

MIN_N = 10
REVIEW = ROOT / "review" / "codex"


def _audits() -> dict[str, dict[str, str]]:
    out = {}
    # Self-audits and archived cards outside the catalog are not leaderboard entries.
    for card in load_cards():
        f = RESULTS_DIR / card.slug / "audit.json"
        if not f.exists():
            continue
        a = json.loads(f.read_text())
        out[card.slug] = {r["id"]: effective_status(ItemResult.model_validate(r)).value for r in a["items"]}
    return out


REVIEW2 = ROOT / "review" / "codex2"
REWORDED = ROOT / "review" / "reworded.json"


def _codex() -> dict[str, dict[str, str]]:
    """The second auditor's verdicts. Checks reworded after the first round use the second
    round, which was audited blind against the new wording."""
    reworded = set(json.loads(REWORDED.read_text())) if REWORDED.exists() else set()
    out: dict[str, dict[str, str]] = {}
    for f in REVIEW.glob("*.json"):
        a = json.loads(f.read_text())
        out[a["slug"]] = {r["id"]: r["status"] for r in a["items"] if r["id"] not in reworded}
    # Later rounds re-audited reworded checks blind; each round replaces the earlier verdicts.
    rounds = [(REVIEW2, "reworded3.json"), (ROOT / "review" / "codex3", "reworded4.json"), (ROOT / "review" / "codex4", None)]
    for rnd, later_name in rounds:
        later = ROOT / "review" / later_name if later_name else None
        drop = set(json.loads(later.read_text())) if later and later.exists() else set()
        for f in rnd.glob("*.json"):
            a = json.loads(f.read_text())
            d = out.setdefault(a["slug"], {})
            if rnd != REVIEW2:
                for k in [k for k in d if k in {r["id"] for r in a["items"]}]:
                    d.pop(k)
            d.update({r["id"]: r["status"] for r in a["items"] if r["id"] not in drop})
    return out


CLAIMS = RESULTS_DIR / "claims.json"


def _claims() -> dict[str, list[str]]:
    """Claim-check verdicts per check, leaving out claims code and data cannot test."""
    out: dict[str, list[str]] = {}
    if CLAIMS.exists():
        for slug, r in json.loads(CLAIMS.read_text()).items():
            if slug == "bench-bench":  # the self-audit is not part of the rated set
                continue
            for v in r.get("results", {}).values():
                if v["verdict"] != "outside":
                    out.setdefault(v["id"], []).append(v["verdict"])
    return out


def _corr(x: list[float], y: list[float]) -> float | None:
    n = len(x)
    if n < 3:
        return None
    mx, my = sum(x) / n, sum(y) / n
    sx = math.sqrt(sum((a - mx) ** 2 for a in x))
    sy = math.sqrt(sum((b - my) ** 2 for b in y))
    if not sx or not sy:
        return None
    return sum((a - mx) * (b - my) for a, b in zip(x, y)) / (sx * sy)


def _norm(s: str) -> str:
    # Not shown scores like a fail, so for agreement the two count as one verdict.
    return "fail" if s == "unverifiable" else s


def analyze() -> dict:
    items = {i.id: i for i in checklist()}
    audits, codex, claims = _audits(), _codex(), _claims()
    rows = []
    for cid, it in items.items():
        xs, rest, unshown, n = [], [], 0, 0
        for slug, st in audits.items():
            v = st.get(cid)
            if v in (None, "na"):
                continue
            n += 1
            unshown += v == "unverifiable"
            others = [1.0 if st[k] == "pass" else 0.0 for k in st
                      if k != cid and k in items and items[k].axis == it.axis and items[k].scored and st[k] != "na"]
            if others:
                xs.append(1.0 if v == "pass" else 0.0)
                rest.append(sum(others) / len(others))
        pairs = [(_norm(audits[s][cid]), _norm(c[cid])) for s, c in codex.items()
                 if s in audits and cid in c and cid in audits[s] and cid != "U.7"]
        agree = sum(a == b for a, b in pairs) / len(pairs) if len(pairs) >= 5 else None
        share = sum(xs) / len(xs) if xs else 0.0
        tested = claims.get(cid, [])
        holds = sum(v == "confirmed" for v in tested) / len(tested) if len(tested) >= 5 else None
        r = _corr(xs, rest)
        tests = {
            "applies": n >= MIN_N,
            "separates": 0.05 <= share <= 0.95,
            "settled": (unshown / n if n else 0) <= 0.2,
            "consistent": r is None or r > -0.1,
            "agreement": agree is None or agree >= 0.8,
            "holds_up": holds is None or holds >= 0.8,
        }
        status = "too few" if n < MIN_N else ("good" if all(tests.values()) else "weak")
        rows.append({
            "id": cid, "axis": it.axis, "scored": it.scored, "n": n, "pass_share": share,
            "unshown_share": unshown / n if n else 0.0, "item_rest_r": r, "agreement": agree,
            "agreement_n": len(pairs), "holds_up": holds, "holds_up_n": len(tested), "tests": tests, "status": status,
        })
    judged = [r for r in rows if r["scored"] and r["status"] != "too few"]
    good = [r for r in judged if r["status"] == "good"]
    pairs_all = [(_norm(audits[s][k]), _norm(v)) for s, c in codex.items() if s in audits
                 for k, v in c.items() if k in audits[s] and k in items and items[k].scored and k != "U.7"]
    overall = sum(a == b for a, b in pairs_all) / len(pairs_all) if pairs_all else None
    tested_all = [v for vs in claims.values() for v in vs]
    return {
        "score": len(good) / len(judged) if judged else None,
        "judged": len(judged), "good": len(good),
        "too_few": sum(r["status"] == "too few" for r in rows if r["scored"]),
        "tracked": sum(not r["scored"] for r in rows),
        "agreement": overall, "agreement_n": len(pairs_all), "agreement_benchmarks": len(codex),
        "holds_up": sum(v == "confirmed" for v in tested_all) / len(tested_all) if tested_all else None,
        "holds_up_n": len(tested_all),
        "checks": rows,
    }
