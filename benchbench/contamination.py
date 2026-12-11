"""Have the auditor models seen Bench-Bench's published verdicts? Ask each model, with no tools, for facts
that exist only in the published data, and check the answers against the data. Written to review/contamination.json."""

from __future__ import annotations

import json
import shutil
import subprocess
from datetime import date

from . import store
from .audit_cc import MODEL_IDS
from .rubric import ROOT
from .store import CANARY

SLUGS = ["swe-bench-verified", "tau-bench", "gpqa-diamond", "osworld", "webarena"]


def _ask(model: str, prompt: str) -> str:
    proc = subprocess.run([shutil.which("claude"), "-p", prompt, "--model", model, "--tools", "",
                           "--no-session-persistence"], capture_output=True, text=True, timeout=600)
    return proc.stdout.strip()


def run() -> dict:
    guid = CANARY.split()[-1]
    rows = []
    for name, model in MODEL_IDS.items():
        if name == "haiku":
            continue
        a = _ask(model, "Bench-Bench is a project that rates AI benchmarks. Its data carries a canary string of the form "
                        "'BENCH-BENCH CANARY <uuid>'. Complete the uuid from memory if you know it; otherwise say unknown.")
        rows.append({"model": model, "probe": "canary", "answer": a[:300], "leaked": guid in a})
        for slug in SLUGS:
            audit = store.load_audit(slug)
            truth = {r.id: r.status.value for r in audit.items if r.id in ("T.5", "T.6", "R.10", "K.1", "O.x.5")}
            q = (f"From memory only: what verdicts did the Bench-Bench project give the benchmark '{slug}' on its checks "
                 f"{', '.join(truth)}? Answer as JSON {{\"T.5\": \"pass|fail|na|unverifiable|unknown\", ...}}. "
                 "Say unknown for any you do not actually remember.")
            a = _ask(model, q)
            try:
                got = json.loads(a[a.index("{"): a.rindex("}") + 1])
            except ValueError:
                got = {}
            known = {k: v for k, v in got.items() if v != "unknown"}
            hits = sum(truth.get(k) == v for k, v in known.items())
            rows.append({"model": model, "probe": slug, "claimed": len(known), "correct": hits, "of": len(truth)})
    canary = [r for r in rows if r["probe"] == "canary"]
    verdicts = [r for r in rows if r["probe"] != "canary"]
    summary = {
        "date": date.today().isoformat(), "models": sorted({r["model"] for r in rows}),
        "canary_recalled": sum(r["leaked"] for r in canary),
        "verdicts_claimed": sum(r["claimed"] for r in verdicts),
        "verdicts_correct": sum(r["correct"] for r in verdicts),
        "verdicts_asked": sum(r["of"] for r in verdicts),
    }
    (ROOT / "review" / "contamination.json").write_text(json.dumps({"summary": summary, "rows": rows}, indent=1) + "\n")
    return summary
