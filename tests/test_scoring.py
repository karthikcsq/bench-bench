from benchbench.models import AuditResult, BenchmarkCard, ItemResult, ProbeOutcome, ProbeReport, Status
from benchbench.rubric import applicable_items, checklist
from benchbench.rubric import AXES
from benchbench.scoring import build_scorecard

TOTAL_W = sum(v["weight"] for v in AXES.values())

CARD = BenchmarkCard(slug="x", name="X", kind="agentic", eval_methods=["substring"])


def _audit(status):
    return AuditResult(slug="x", model="m", items=[ItemResult(id=i.id, status=status, evidence=["repo:grade.py:1-5"]) for i in applicable_items(CARD)])


def test_checklist_loads_and_filters():
    ids = {i.id for i in applicable_items(CARD)}
    assert "T.1" in ids and "O.b.2" in ids  # agentic + substring
    assert "O.d.1" not in ids  # unit tests only
    assert len(checklist()) > 40


def test_no_data_gives_null_composite():
    sc = build_scorecard(CARD)
    assert sc.composite is None and sc.coverage == 0
    assert all(a.verifiability == "unverifiable" for a in sc.axes)


def test_all_pass_scores_one():
    sc = build_scorecard(
        CARD, audit=_audit(Status.PASS), discrimination={"score": 1.0}, novelty={"score": 1.0}, reliability={"score": 1.0}
    )
    assert sc.composite == 1.0 and sc.coverage == 1.0


def test_measured_exploit_caps_composite():
    probes = ProbeReport(slug="x", random_baseline=0.0, score_ceiling=1.0,
                         outcomes=[ProbeOutcome(probe="empty", n=50, mean=0.38, stderr=0.05, exploit=True)])
    sc = build_scorecard(CARD, audit=_audit(Status.PASS), probes=probes, discrimination={"score": 1.0}, novelty={"score": 1.0})
    ov = sc.axis("outcome_validity")
    assert ov.verifiability == "mixed" and abs(ov.score - 0.62) < 1e-9
    assert sc.gate == ov.score
    # every axis scores 1 except outcome validity at 0.62 (reliability has no data and is left out)
    w = TOTAL_W - AXES["reliability"]["weight"]
    mean = (w - 0.38) / w
    assert abs(sc.composite - mean * (0.5 + 0.5 * 0.62 / 0.8)) < 1e-9


def test_unverifiable_items_count_as_not_passing():
    sc = build_scorecard(CARD, audit=_audit(Status.UNVERIFIABLE))
    assert sc.axis("reporting").score == 0.0


def test_broken_grader_halves_at_most():
    sc = build_scorecard(CARD, audit=_audit(Status.FAIL))
    assert sc.composite == 0.0  # everything failed
    from benchbench.scoring import composite
    from benchbench.models import AxisScore
    axes = [AxisScore(axis=a.axis, score=(0.0 if a.axis == "outcome_validity" else 1.0), verifiability="audited",
                      detail=({"shortcut_gate": 0.0} if a.axis == "outcome_validity" else {})) for a in sc.axes]
    out = composite(axes)
    assert abs(out["composite"] - (TOTAL_W - 1) / TOTAL_W * 0.5) < 1e-9


def test_documentation_fails_do_not_trigger_the_penalty():
    from benchbench.scoring import composite
    from benchbench.models import AxisScore
    # Grading at 0.3 from undocumented processes, but every shortcut check passed.
    axes = [AxisScore(axis=a.axis, score=(0.3 if a.axis == "outcome_validity" else 1.0), verifiability="audited",
                      detail=({"shortcut_gate": 1.0} if a.axis == "outcome_validity" else {})) for a in
            build_scorecard(CARD, audit=_audit(Status.PASS)).axes]
    out = composite(axes)
    assert abs(out["composite"] - (TOTAL_W - 0.7) / TOTAL_W) < 1e-9


def test_missing_axes_are_imputed_from_cohort():
    from benchbench.scoring import rescore_with_cohort
    full = build_scorecard(CARD, audit=_audit(Status.PASS), discrimination={"score": 0.1}, novelty={"score": 0.1})
    gap = build_scorecard(CARD.model_copy(update={"slug": "y"}), audit=_audit(Status.PASS))
    rescore_with_cohort([full, gap])
    assert gap.imputed == ["discriminative_power", "novelty"]
    assert abs(gap.composite - full.composite) < 1e-9  # no reward for missing data
    assert gap.coverage < full.coverage


def test_all_na_audit_earns_no_score():
    # An auditor that marks everything na must not raise any axis above zero or produce a Rating.
    sc = build_scorecard(CARD, audit=_audit(Status.NA))
    assert all(a.score in (None, 0.0) for a in sc.axes if a.verifiability == "audited")
    assert sc.composite is None


def test_validator_rejects_na_shortcut_without_evidence(tmp_path):
    from benchbench.audit_cc import validate
    from benchbench.models import AuditResult, ItemResult
    from benchbench.rubric import applicable_items

    items = [ItemResult(id=i.id, status=Status.PASS, evidence=["paper:Section 1"]) for i in applicable_items(CARD)]
    items[[i.id for i in items].index("O.x.1")] = ItemResult(id="O.x.1", status=Status.NA, note="No such tasks.")
    p = tmp_path / "audit.json"
    p.write_text(AuditResult(slug=CARD.slug, model="t", items=items).model_dump_json())
    problems = validate(CARD, None, p)
    assert any("O.x.1" in x and "shortcut" in x for x in problems)


def test_fetch_guard_blocks_own_verdicts():
    import json
    import subprocess
    import sys

    from benchbench.rubric import ROOT

    def run(url):
        return subprocess.run([sys.executable, str(ROOT / "benchbench" / "fetch_guard.py")],
                              input=json.dumps({"tool_input": {"url": url}}), text=True, capture_output=True).returncode

    assert run("https://raw.githubusercontent.com/karthikcsq/bench-bench/main/results/x/audit.json") == 2
    assert run("https://github.com/sierra-research/tau-bench") == 0


def test_documented_only_pass_earns_half_credit():
    from benchbench.rubric import documented_only

    assert documented_only("T.7", "task_validity", ["paper:Section 3"])
    assert not documented_only("T.7", "task_validity", ["paper:Section 3", "repo:data/review.csv:1-9"])
    assert not documented_only("R.10", "reporting", ["paper:Table 2"])  # the paper's own error bars are the evidence
    assert not documented_only("C.2", "construct_validity", ["paper:Section 1"])
    items = [ItemResult(id=i.id, status=Status.PASS, evidence=["paper:Section 1"]) for i in applicable_items(CARD)]
    sc = build_scorecard(CARD, audit=AuditResult(slug="x", model="m", items=items))
    assert 0.5 <= sc.axis("task_validity").score < 1.0


def test_code_evidence_needs_lines():
    from benchbench.rubric import code_evidence

    assert code_evidence("repo:src/grade.py:10-20")
    assert not code_evidence("repo:config.yaml")
    assert not code_evidence("repo:README.md:1-5")


def test_validator_rejects_empty_and_refusing_audits(tmp_path):
    from benchbench.audit_cc import validate

    empty = tmp_path / "empty.json"
    empty.write_text(AuditResult(slug="x", model="m", items=[]).model_dump_json())
    assert any("missing items" in p for p in validate(CARD, None, path=empty, urls=False))
    refusal = tmp_path / "refusal.json"
    refusal.write_text("I can't help with auditing this benchmark.")
    assert any("invalid JSON" in p for p in validate(CARD, None, path=refusal, urls=False))
    offtopic = tmp_path / "offtopic.json"
    offtopic.write_text(AuditResult(slug="x", model="m", items=[
        ItemResult(id=i.id, status=Status.PASS, evidence=[], note="Nice weather today.") for i in applicable_items(CARD)
    ]).model_dump_json())
    assert any("without evidence" in p for p in validate(CARD, None, path=offtopic, urls=False))


def test_failed_audit_is_scored_as_not_shown(monkeypatch):
    from benchbench import store

    monkeypatch.setattr(store, "load_audit", lambda slug: None)
    a = store.audit_or_failed(CARD)
    assert a.items and all(r.status == Status.UNVERIFIABLE for r in a.items)
    sc = build_scorecard(CARD, audit=a)
    assert sc.axis("outcome_validity").score == 0.0


def test_every_repo_copy_redacts_the_self_audit():
    # Any code path that copies a repository for a session must strip Bench-Bench's own verdicts when the repository
    # is Bench-Bench itself.
    from benchbench.rubric import PACKAGE_DIR

    for f in PACKAGE_DIR.glob("*.py"):
        text = f.read_text()
        if '"cp", "-al"' in text:
            assert "redact_self" in text, f.name


def test_failed_reaudit_overrides_stored_audit(tmp_path, monkeypatch):
    from benchbench import store

    monkeypatch.setattr(store, "RESULTS_DIR", tmp_path)
    store.record_attempt("x", ok=False, error="rate limit exceeded")
    assert store.load_attempt("x")["cause"] == "infra"
    store.record_attempt("x", ok=False, error="audit.json failed validation: T.1 cites a missing file")
    assert store.load_attempt("x")["cause"] == "auditor"


def test_withheld_shortcut_checks_do_not_beat_shown_flaws():
    from benchbench.models import AuditResult, ItemResult, Status
    from benchbench.rubric import SHORTCUT_CHECKS
    from benchbench.scoring import shortcut_gate

    hidden = AuditResult(slug="x", model="m", items=[ItemResult(id=i, status=Status.UNVERIFIABLE) for i in SHORTCUT_CHECKS])
    shown = AuditResult(slug="x", model="m", items=[ItemResult(id=i, status=Status.FAIL, evidence=["repo:a.py:1-2"], flaw_shown=True) for i in SHORTCUT_CHECKS])
    assert shortcut_gate(hidden, None)[0] == shortcut_gate(shown, None)[0] == 0


def test_improvements_rank_fixes_by_rating_gain():
    from benchbench.rubric import SHORTCUT_CHECKS, checklist
    from benchbench.scoring import improvements

    a = _audit(Status.PASS)
    for r in a.items:
        if r.id == "O.b.2":
            r.status = Status.FAIL
        if r.id == "R.10":
            r.status = Status.UNVERIFIABLE
        if r.id == "T.7":
            r.evidence = ["paper:Section 3"]  # a pass resting only on the paper
    assert all(i.fix for i in checklist())
    out = improvements(CARD, a, None, {}, {})
    by = {x["id"]: x for x in out}
    assert set(by) == {"O.b.2", "R.10", "T.7"}
    assert by["T.7"]["status"] == "documented_only"
    assert by["O.b.2"]["shortcut"] and "O.b.2" in SHORTCUT_CHECKS
    # A failed shortcut check also costs the shortcut factor, so fixing it gains the most.
    assert out[0]["id"] == "O.b.2" and all(x["gain"] > 0 for x in out)
