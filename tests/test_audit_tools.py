import pytest
from anthropic.lib.tools import ToolError

from benchbench.audit import RepoTools, build_tools
from benchbench.models import BenchmarkCard

CARD = BenchmarkCard(slug="x", name="X", kind="static", eval_methods=["multiple_choice"])


@pytest.fixture
def repo(tmp_path):
    (tmp_path / "grader.py").write_text("def grade(a, b):\n    return b in a\n")
    (tmp_path.parent / "secret.txt").write_text("nope")
    return RepoTools(tmp_path)


def test_read_and_search(repo):
    assert "2\t    return b in a" in repo.read_file("grader.py")
    assert "grader.py:2" in repo.search(r"return b in")


def test_cannot_escape_repo(repo):
    with pytest.raises(ToolError):
        repo.read_file("../secret.txt")


def test_record_item_validates(repo):
    results = {}
    tools = {t.to_dict()["name"]: t for t in build_tools(repo, CARD, results)}
    rec = tools["record_item"]
    out = rec.call({"item_id": "T.5", "status": "fail", "evidence": ["repo:grader.py:2"], "note": "n"})
    assert "Recorded T.5" in out and results["T.5"].status.value == "fail"
    with pytest.raises(ToolError):
        rec.call({"item_id": "T.1", "status": "pass", "evidence": ["x"], "note": ""})  # agentic-only item
    with pytest.raises(ToolError):
        rec.call({"item_id": "T.7", "status": "pass", "evidence": [], "note": ""})  # no evidence
