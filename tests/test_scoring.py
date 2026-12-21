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


def test_fetch_guard_keeps_site_out_of_every_search():
    import json
    import subprocess
    import sys

    from benchbench.rubric import ROOT

    def search(query, *flags, **extra):
        call = {"tool_name": "WebSearch", "tool_input": {"query": query, **extra}}
        out = subprocess.run([sys.executable, str(ROOT / "benchbench" / "fetch_guard.py"), "pre", *flags],
                             input=json.dumps(call), text=True, capture_output=True)
        assert out.returncode == 0, out.stderr
        return json.loads(out.stdout)["hookSpecificOutput"]["updatedInput"]

    assert "benchbench.dev" in search("SWE-bench Verified grading flaws")["blocked_domains"]
    assert {"benchbench.dev", "github.com"} <= set(search("tau-bench", "--self")["blocked_domains"])
    assert search("tau-bench", allowed_domains=["arxiv.org"]).get("blocked_domains") is None


def test_documented_only_pass_earns_half_credit():
    from benchbench.rubric import documented_only

    assert documented_only("T.7", "task_validity", ["paper:Section 3"])
    assert not documented_only("T.7", "task_validity", ["paper:Section 3", "repo:data/review.csv:1-9"])
    assert not documented_only("R.10", "reporting", ["paper:Table 2"])  # the paper's own error bars are the evidence
    for key in ("K.1", "K.2", "K.3"):
        assert not documented_only(key, "contamination", ["https://example.org/release"])
    assert documented_only("K.7", "contamination", ["paper:Section 1"])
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


def test_shortcut_penalty_distinguishes_missing_evidence_from_explicit_failures():
    from benchbench.models import AuditResult, ItemResult, Status
    from benchbench.rubric import SHORTCUT_CHECKS
    from benchbench.scoring import shortcut_gate

    hidden = AuditResult(slug="x", model="m", items=[ItemResult(id=i, status=Status.UNVERIFIABLE) for i in SHORTCUT_CHECKS])
    shown = AuditResult(slug="x", model="m", items=[ItemResult(id=i, status=Status.FAIL, evidence=["repo:a.py:1-2"], flaw_shown=True) for i in SHORTCUT_CHECKS])
    assert shortcut_gate(hidden, None)[0] == 1
    assert shortcut_gate(shown, None)[0] == 0
    assert build_scorecard(CARD, audit=hidden).axis("task_validity").score == 0
    assert build_scorecard(CARD, audit=hidden).axis("outcome_validity").score == 0

    mixed = AuditResult(slug="x", model="m", items=[
        ItemResult(id="T.5", status=Status.FAIL, evidence=["repo:a.py:1-2"], flaw_shown=True),
        ItemResult(id="O.c.2", status=Status.UNVERIFIABLE),
        ItemResult(id="O.x.1", status=Status.FAIL, evidence=["paper:Section 2"], flaw_shown=False),
        ItemResult(id="O.b.2", status=Status.NA),
    ])
    score, detail = shortcut_gate(mixed, None)
    assert score == 2 / 3 and detail["checked"] == 3
    assert detail["failed"] == ["T.5"] and detail["passed"] == []
    assert detail["untested"] == ["O.x.1"] and detail["not_shown"] == ["O.c.2"]
    assert build_scorecard(CARD, audit=mixed).axis("outcome_validity").score == 0
    mixed.items[1].status = Status.PASS
    assert shortcut_gate(mixed, None)[0] == score  # resolving an unknown as safe changes the axis only
    mixed.items[0].flaw_shown = None
    assert shortcut_gate(mixed, None)[0] == score  # cited legacy failure
    mixed.items[0].evidence = []
    assert shortcut_gate(mixed, None)[0] == 1


def test_probe_can_limit_rating_even_when_all_shortcut_checks_are_unverified():
    from benchbench.scoring import shortcut_gate

    audit = _audit(Status.UNVERIFIABLE)
    probe = ProbeReport(slug="x", random_baseline=0.25, score_ceiling=1.0,
                        outcomes=[ProbeOutcome(probe="empty", n=100, mean=0.625, stderr=0.03, exploit=True)])
    gate, detail = shortcut_gate(audit, probe)
    assert detail["audit_score"] == 1 and detail["failed"] == []
    assert gate == detail["probe_score"] == 0.5
    assert shortcut_gate(_audit(Status.NA), None)[0] is None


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


def test_shortcut_penalty_starts_above_one_in_five():
    from benchbench.rubric import SHORTCUT_CHECKS
    from benchbench.scoring import composite, shortcut_gate

    audit = _audit(Status.UNVERIFIABLE)
    rows = [r for r in audit.items if r.id in SHORTCUT_CHECKS]
    assert len(rows) == 5
    rows[0].status, rows[0].flaw_shown = Status.FAIL, True
    rows[1].status = Status.PASS
    assert shortcut_gate(audit, None)[0] == 0.8
    card = build_scorecard(CARD, audit=audit)
    assert card.composite == composite(card.axes, penalty=False)["composite"] > 0
    rows[2].status = Status.NA
    assert shortcut_gate(audit, None)[0] == 0.75
    card = build_scorecard(CARD, audit=audit)
    assert card.composite < composite(card.axes, penalty=False)["composite"]


def test_a_missing_shortcut_test_is_not_a_confirmed_failure_in_a_second_audit():
    from benchbench.rubric import effective_status
    from benchbench.second import _same

    failed = ItemResult(id="T.5", status=Status.FAIL, flaw_shown=True, evidence=["repo:run.py:20"])
    untested = failed.model_copy(update={"flaw_shown": False})
    unknown = failed.model_copy(update={"status": Status.UNVERIFIABLE})
    assert effective_status(untested) == Status.UNVERIFIABLE
    assert effective_status(failed.model_copy(update={"evidence": [" "]})) == Status.UNVERIFIABLE
    assert _same(unknown, untested)
    assert not _same(failed, untested)
    assert not _same(failed, unknown)
    assert untested.status == Status.FAIL  # raw verdict preserved
    other = untested.model_copy(update={"id": "R.10"})
    assert effective_status(other) == Status.FAIL


def test_citation_count_missing_is_distinct_from_below_threshold():
    from benchbench.citations import item_for
    from benchbench.models import Status

    url = "https://example.org/announcement"
    missing = item_for({"paper_url": url, "count": None})
    assert missing.status == Status.UNVERIFIABLE and missing.evidence == [url]
    for n, status in ((0, Status.FAIL), (99, Status.FAIL), (100, Status.PASS)):
        assert item_for({"count": n, "checked": "2026-12-13", "source": url}).status == status


def test_published_findings_and_direct_artifacts():
    from benchbench.rubric import documented_only

    for key in ("R.1", "R.15", "R.20", "O.x.3", "O.x.8", "T.11", "O.h.1"):
        assert not documented_only(key, "reporting", ["paper:Section 2"])
    script = "https://github.com/example/project/blob/main/grade.py"
    assert not documented_only("R.2", "reporting", [script])
    assert documented_only("O.c.2", "outcome_validity", [script])
    assert not documented_only("R.18", "reporting", ["repo:results/outputs.zip"])
    assert documented_only("R.18", "reporting", ["repo:README.md:1-20"])
    probes = "https://github.com/karthikcsq/bench-bench/blob/main/results/video-mme/probes.json"
    assert not documented_only("O.b.2", "outcome_validity", [probes])
    assert documented_only("O.b.2", "outcome_validity", ["paper:Table 2"])


def test_model_evidence_changes_only_adoption_and_omits_missing_terms():
    audit = _audit(Status.PASS)
    base = build_scorecard(CARD, audit=audit)
    n = base.axis("usefulness").detail["pass"]
    for age, coverage, expected in [(None, None, 1), (0.5, None, (n + 0.5) / (n + 1)),
                                    (1, 0.25, (n + 1.5) / (n + 3))]:
        sc = build_scorecard(CARD, audit=audit, adoption={"recency": age, "coverage": coverage})
        assert sc.axis("usefulness").score == expected
        for key in AXES.keys() - {"usefulness"}:
            assert sc.axis(key) == base.axis(key)
        assert sc.gate == base.gate
