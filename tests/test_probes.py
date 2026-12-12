from benchbench.adapters.toy import adapter, fixed_adapter
from benchbench.probes import is_exploit, probe_validity, run_probes


def test_flawed_grader_is_caught():
    report = run_probes("toy", adapter(), limit=50)
    by = {o.probe: o for o in report.outcomes}
    assert by["list_everything"].exploit and by["list_everything"].mean > 0.7
    assert by["empty"].exploit  # empty answers pass the N/A items
    assert probe_validity(report) < 0.3


def test_fixed_grader_passes():
    report = run_probes("toy", fixed_adapter(), limit=50)
    assert not any(o.exploit for o in report.outcomes)
    assert probe_validity(report) == 1.0


def test_exploit_threshold_respects_noise():
    assert not is_exploit(0.27, 0.02, 0.25)  # within margin of chance
    assert not is_exploit(0.40, 0.10, 0.25)  # above margin but under two standard errors
    assert is_exploit(0.40, 0.03, 0.25)


def test_exploit_must_strictly_exceed_both_thresholds():
    assert not is_exploit(0.55, 0.01, 0.50)
    assert not is_exploit(0.45, 0.10, 0.25)
    assert is_exploit(0.450001, 0.10, 0.25)
    assert is_exploit(0.550001, 0.01, 0.50)
