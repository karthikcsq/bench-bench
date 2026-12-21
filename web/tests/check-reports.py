"""Check the static export after npm run build. No server or network required."""

import base64
import json
import os
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

WEB = Path(__file__).resolve().parents[1]
OUT = WEB / "out"
BOARD = Path(os.environ.get("LEADERBOARD_PATH", WEB.parent / "results" / "leaderboard.json"))


REPORT_ORDER = [
    "novelty", "construct_validity", "usefulness", "discriminative_power",
    "reporting", "reliability", "contamination", "outcome_validity", "task_validity",
]


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        self.ids = set()
        self.links = set()
        self.downloads = {}
        self.plots = set()
        self.categories = []
        self.pickers = []
        self.rules = {}
        self.definitions = 0
        self.shortcut_outcomes = {}
        self.novelty_decisions = []
        self.model_examples = 0
        self.example_select = False
        self.question = False
        self.has_search = False
        self.feed(path.read_text())
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "input" and a.get("role") == "combobox" and a.get("aria-label") == "Find a benchmark":
            self.has_search = True
        if anchor := a.get("id"):
            assert anchor not in self.ids, (self.path, "duplicate id", anchor)
            self.ids.add(anchor)
        if anchor in ("novelty-models", "headroom-models"):
            assert tag != "details", (self.path, "hidden plot", anchor)
        if tag == "p" and a.get("class") == "measure-definition":
            self.definitions += 1
        if tag == "p" and a.get("class") == "question":
            self.question = True
        if tag == "details" and a.get("name", "").startswith("rules-"):
            self.rules.setdefault(a["name"][6:], []).append("open" in a)
        if tag == "details" and a.get("name") == "check-picker":
            self.pickers.append("open" in a)
        if tag == "details" and "category-report" in a.get("class", "").split():
            assert a.get("name") == "report"
            if anchor == "shortcuts":
                assert "open" not in a
                return
            assert "open" not in a, (self.path, "category open by default", anchor)
            self.categories.append(anchor)
        if tag == "article" and anchor and anchor.startswith("shortcut-"):
            self.shortcut_outcomes[anchor.removeprefix("shortcut-")] = a["data-outcome"]
        if "data-decision" in a:
            self.novelty_decisions.append(a["data-decision"])
        if tag == "select":
            self.plots.add(a.get("aria-label"))
            self.example_select = a.get("aria-label") == "Inspect a shared model"
        if tag == "option" and self.example_select:
            self.model_examples += 1
        if tag == "a" and (href := a.get("href")):
            if href.startswith("data:text/csv;"):
                self.downloads[a["download"]] = base64.b64decode(href.split(",", 1)[1], validate=True)
            else:
                self.links.add(href)

    def handle_endtag(self, tag):
        if tag == "select":
            self.example_select = False


def check_novelty(page, axis):
    d = axis["detail"]
    near = d.get("nearest")
    examples = 0
    if axis["score"] is None:
        decision = "missing"
    elif d.get("method") == "catalog":
        decision = "design" if near else "no-design"
    elif near:
        decision = "overlap" if near["r_low"] > 0 else "uncertain"
        examples = near["n"]
        assert {"novelty-models", "novelty-calculation"} <= page.ids, page.path
        assert "Inspect a shared model" in page.plots, page.path
    elif not d["considered"]:
        decision = "no-pairs"
    elif all(c["r"] is None for c in d["comparisons"]):
        decision = "no-estimate"
    else:
        decision = "no-positive"
    assert page.novelty_decisions == [decision], (page.path, decision, page.novelty_decisions)
    assert page.model_examples == examples, (page.path, "shared models", page.model_examples, examples)


def main():
    sample = not BOARD.exists()
    data = json.loads((WEB / "fixtures" / "sample.json" if sample else BOARD).read_text())
    pages = {"/" + str(f.relative_to(OUT)).removesuffix("index.html"): Page(f) for f in OUT.rglob("index.html")}
    assert "/" in pages, "Run npm run build first"
    home, method = pages["/"], pages["/method/"]
    axes = {a["key"] for a in data["axes"]}
    shortcuts = set(data["shortcut_checks"])
    assert len(method.pickers) == len(shortcuts) and sum(method.pickers) == 1
    assert {"novelty-method", "headroom-method", "reliability-method", "rating-method",
            "signal-noise", "detectable-gains", "score-simulation", "model-strength",
            "release-drift", "audit-method"} <= method.ids
    if data.get("categories"):
        assert "coverage-method" in method.ids
    for axis in {item["axis"] for item in data["checklist"]}:
        assert len(method.rules[axis]) == sum(item["axis"] == axis for item in data["checklist"])
        assert sum(method.rules[axis]) == 1, axis
    assert "adoption-method" in method.ids
    assert set(REPORT_ORDER) == axes
    assert {"shortcut-formula", "shortcut-checks", "missing-evidence", "grader-tests"} <= method.ids
    assert {f"example-{key}" for key in shortcuts} <= method.ids
    assert {"Highlight a model on both graphs", "Inspect a Headroom result"} <= method.plots
    assert {f"rule-{item['id']}" for item in data["checklist"]} <= method.ids
    for route, page in pages.items():
        for href in page.links:
            target = urlsplit(urljoin(route, href))
            if target.scheme or target.netloc:
                continue
            assert target.path in pages, (route, "missing page", href)
            if target.fragment:
                assert unquote(target.fragment) in pages[target.path].ids, (route, "missing anchor", href)

    current = [b for b in data["benchmarks"] if not b.get("superseded_by") and b["composite"] is not None]
    points = [int(100 * b["composite"] + 0.5) for b in current]
    reports = checks = downloads = 0
    own = (data.get("self_audit") or {}).get("report")
    if own:
        # Bench-Bench's own report is reached from Method only, never ranked or listed with the others.
        assert f"/b/{own['slug']}/" in method.links and "self-audit-changelog" in method.ids
        assert all(f"/b/{own['slug']}/" not in pages[r].links for r in pages if r != "/method/" and not r.startswith("/b/"))
    for b in data["benchmarks"] + ([own] if own else []):
        slug = b["slug"]
        route = f"/b/{slug}/"
        page = pages[route]
        if b is own:
            assert "Self-audit · not ranked" in page.path.read_text().replace("<!-- -->", ""), slug
        elif b in current:
            rank = 1 + sum(value > int(100 * b["composite"] + 0.5) for value in points)
            body = page.path.read_text().replace("<!-- -->", "")
            assert f"Rank {rank} of {len(current)}<" in body, slug
            if b.get("composite_ci"):
                assert "/method/#rank-span" in page.links, slug
                start, _, end = body.split("Rank span ", 1)[1].split("<", 1)[0].partition("–")
                assert 1 <= int(start) <= rank <= int(end or start) <= len(current), slug
        reports += 1
        assert page.definitions == len(REPORT_ORDER) + 1, slug
        assert page.categories == REPORT_ORDER, (slug, page.categories)
        assert {"factor", "shortcuts", "scores", "sources"} <= page.ids, slug
        assert "model-coverage" in page.ids or b is own, slug
        assert page.has_search, slug
        assert page.question and "description" in page.ids, slug
        latest = b.get("superseded_by")
        if latest:
            assert f"/b/{latest}/" in page.links and route in pages[f"/b/{latest}/"].links
        for key in axes | {"rating-breakdown"}:
            assert key in page.ids
            assert (route + "#" + key in home.links) == (not latest and b is not own), (slug, key)
            if latest:
                assert route + "#" + key not in pages[f"/coverage/{b['category']}/"].links
        assert {"/method/#" + axis for axis in axes} <= page.links, slug
        for f in b["findings"]:
            checks += 1
            assert "check-" + f["id"] in page.ids, (slug, f["id"])
            if f["id"] in shortcuts and f["status"] != "na":
                assert "shortcut-" + f["id"] in page.ids, (slug, f["id"])
        if b["data"]["n_scores"]:
            assert "model-scores" in page.ids, slug
        if b["data"]["methods"]["headroom"] == "curve":
            assert "Inspect a Headroom result" in page.plots, slug
        check_novelty(page, next(a for a in b["axes"] if a["axis"] == "novelty"))
        cuts = next(a["detail"]["shortcuts"] for a in b["axes"] if a["axis"] == "outcome_validity")
        failed = {k for k, v in page.shortcut_outcomes.items() if v == "fail"}
        unknown = {k for k, v in page.shortcut_outcomes.items() if v == "unknown"}
        assert len(page.pickers) == len(page.shortcut_outcomes), slug
        assert sum(page.pickers) == int(bool(page.pickers)), slug
        assert {"#" + k for k in axes | {"scores", "shortcuts"}} <= page.links, slug
        assert failed == set(cuts["failed"]), (slug, "failed shortcuts", failed)
        assert unknown == set(cuts["not_shown"] + cuts["untested"]), (slug, "unverified shortcuts", unknown)
        if not sample and "collected" in b["data"]["sources"]:
            file = slug + ".csv"
            assert page.downloads[file] == (WEB.parent / "research" / "scores" / file).read_bytes(), slug
            downloads += 1
    assert reports == sum(route.startswith("/b/") for route in pages)
    print(f"Checked {reports} reports, {checks} audit entries and {downloads} CSV downloads.")


if __name__ == "__main__":
    main()
