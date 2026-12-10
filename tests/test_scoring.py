from benchbench.models import AuditResult, BenchmarkCard, ItemResult, ProbeOutcome, ProbeReport, Status
from benchbench.rubric import applicable_items, checklist
from benchbench.scoring import build_scorecard

CARD = BenchmarkCard(slug="x", name="X", kind="agentic", eval_methods=["substring"])


def _audit(status):
    return AuditResult(slug="x", model="m", items=[ItemResult(id=i.id, status=status, evidence=["e"]) for i in applicable_items(CARD)])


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
    sc = build_scorecard(CARD, audit=_audit(Status.PASS), discrimination={"score": 1.0}, novelty={"score": 1.0})
    assert sc.composite == 1.0 and sc.coverage == 1.0


def test_measured_exploit_caps_composite():
    probes = ProbeReport(slug="x", random_baseline=0.0, score_ceiling=1.0,
                         outcomes=[ProbeOutcome(probe="empty", n=50, mean=0.38, stderr=0.05, exploit=True)])
    sc = build_scorecard(CARD, audit=_audit(Status.PASS), probes=probes, discrimination={"score": 1.0}, novelty={"score": 1.0})
    ov = sc.axis("outcome_validity")
    assert ov.verifiability == "mixed" and abs(ov.score - 0.62) < 1e-9
    assert sc.gate == ov.score and sc.composite < 0.8  # gate pulls the composite down


def test_unverifiable_items_do_not_count():
    sc = build_scorecard(CARD, audit=_audit(Status.UNVERIFIABLE))
    assert sc.axis("reporting").score is None
