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


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        self.ids = set()
        self.links = set()
        self.downloads = {}
        self.plots = set()
        self.question = False
        self.feed(path.read_text())
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if anchor := a.get("id"):
            assert anchor not in self.ids, (self.path, "duplicate id", anchor)
            self.ids.add(anchor)
        if tag == "p" and a.get("class") == "question":
            self.question = True
        if tag == "select":
            self.plots.add(a.get("aria-label"))
        if tag == "a" and (href := a.get("href")):
            if href.startswith("data:text/csv;"):
                self.downloads[a["download"]] = base64.b64decode(href.split(",", 1)[1], validate=True)
            else:
                self.links.add(href)


def main():
    sample = not BOARD.exists()
    data = json.loads((WEB / "fixtures" / "sample.json" if sample else BOARD).read_text())
    pages = {"/" + str(f.relative_to(OUT)).removesuffix("index.html"): Page(f) for f in OUT.rglob("index.html")}
    assert "/" in pages, "Run npm run build first"
    home, method = pages["/"], pages["/method/"]
    axes = {a["key"] for a in data["axes"]}
    shortcuts = set(data["shortcut_checks"])
    assert {f"example-{key}" for key in shortcuts} <= method.ids
    assert {f"rule-{item['id']}" for item in data["checklist"]} <= method.ids
    for route, page in pages.items():
        for href in page.links:
            target = urlsplit(urljoin(route, href))
            if target.scheme or target.netloc:
                continue
            assert target.path in pages, (route, "missing page", href)
            if target.fragment:
                assert unquote(target.fragment) in pages[target.path].ids, (route, "missing anchor", href)

    reports = checks = downloads = 0
    for b in data["benchmarks"]:
        slug = b["slug"]
        route = f"/b/{slug}/"
        page = pages[route]
        reports += 1
        assert page.question and "description" in page.ids, slug
        for key in axes | {"rating-breakdown"}:
            assert key in page.ids and route + "#" + key in home.links, (slug, key)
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
        novelty = next(a["detail"] for a in b["axes"] if a["axis"] == "novelty")
        if novelty.get("method") != "catalog" and novelty.get("nearest"):
            assert "Inspect a shared model" in page.plots, slug
        if not sample and "collected" in b["data"]["sources"]:
            file = slug + ".csv"
            assert page.downloads[file] == (WEB.parent / "research" / "scores" / file).read_bytes(), slug
            downloads += 1
    assert reports == sum(route.startswith("/b/") for route in pages)
    print(f"Checked {reports} reports, {checks} audit entries and {downloads} CSV downloads.")


if __name__ == "__main__":
    main()
