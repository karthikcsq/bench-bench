"""bench-bench command line.

    benchbench data                 fetch Epoch AI score data (skips if unchanged)
    benchbench metrics [SLUG...]    compute discrimination and novelty from score data
    benchbench audit SLUG           audit with a headless Claude Code session (or --via api)
    benchbench audit-all [SLUG...]  audit many benchmarks in parallel Claude Code sessions
    benchbench prepare SLUG         clone the repo and fetch the paper for a manual or coding-agent audit
    benchbench checklist SLUG       print the checklist items that apply to a benchmark
    benchbench validate-audit SLUG  check results/SLUG/audit.json against the checklist and evidence rules
    benchbench probe SLUG           run exploit probes through the benchmark's adapter
    benchbench verify-exploit SLUG FILE   check a community exploit in a sandbox
    benchbench score [SLUG...]      build scorecards and results/leaderboard.json
    benchbench watch [--run]        list stale benchmarks; --run refreshes them
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
from datetime import date
from functools import lru_cache
from pathlib import Path

from . import epoch, metrics, probes, releases, store
from .models import BenchmarkCard, ProbeReport
from .rubric import RESULTS_DIR, ROOT, SHORTCUT_CHECKS, load_card, load_cards
from .scoring import build_scorecard

DOCKER_IMAGE = "benchbench-sandbox"


def _cards(slugs: list[str]) -> list[BenchmarkCard]:
    return [load_card(s) for s in slugs] if slugs else load_cards()


def _bounds(card: BenchmarkCard, data: epoch.EpochData) -> tuple[float, float]:
    meta = data.meta.get(card.epoch.benchmark, {}) if card.epoch and card.epoch.benchmark else {}
    rb = card.random_baseline if card.random_baseline is not None else epoch._num(meta.get("random_baseline"))
    ceil = card.score_ceiling if card.score_ceiling is not None else epoch._num(meta.get("score_ceiling"))
    return (rb or 0.0), (ceil or 1.0)


def _released(card: BenchmarkCard, data: epoch.EpochData):
    if card.released:
        return card.released
    if card.epoch and card.epoch.benchmark:
        return epoch._date((data.meta.get(card.epoch.benchmark) or {}).get("release_date"))
    return None


def _show_catalog_gaps(cards):
    from .watch import missing_series, terminal_release_notice

    if (epoch.EPOCH_DIR / "raw" / epoch.MATRIX_FILE).exists():
        missing = missing_series(cards, epoch.load().meta)
        if missing:
            print("Epoch series to review (may include prior exclusions):", ", ".join(missing))
    notice = terminal_release_notice(cards)
    if notice:
        print(notice)


def cmd_data(args) -> int:
    r = epoch.download()
    print("Epoch data updated." if r["changed"] else "Epoch data unchanged.")
    _show_catalog_gaps(load_cards())
    return 0


def cmd_metrics(args) -> int:
    from . import collected, novelty_data, projection

    data = epoch.load()
    as_of = getattr(args, "as_of", None) or date.today()
    every = load_cards()
    wanted = {c.slug for c in _cards(args.slugs)}
    results: dict[str, dict] = {}
    info: dict[str, dict] = {}

    # Novelty holds out every edition of the target. Other metrics hold out one column.
    # Targets outside the matrix all use the full fit. Cache only during this run.
    @lru_cache(maxsize=None)
    def strength(exclude: str = "", *others: str) -> dict[str, float]:
        matrix = {k: v for k, v in data.matrix.items() if k not in others} if others else data.matrix
        return metrics._fit_general_factor(matrix, exclude=exclude)

    # Pass 1: everything that can be computed directly from score data.
    for card in every:
        meta = collected.load_meta(card.slug)
        arena = str(meta.get("scale", "")).lower().startswith("elo")
        scores = data.scores(card.epoch) if card.epoch else []
        # An arena's Elo rows are on a different scale from Epoch's fractions, so never mix them:
        # with an Epoch source, the Elo rows only feed the arena-specific Headroom and Reliable.
        epoch_keys = {s.model for s in scores}
        if not (arena and scores):
            scores += [s for s in collected.load_scores(card.slug, data, meta) if s.model not in epoch_keys]
        rb, ceil = _bounds(card, data)
        if card.random_baseline is None and meta.get("random_baseline") is not None:
            rb = float(meta["random_baseline"])
        if card.score_ceiling is None and meta.get("score_ceiling") is not None:
            ceil = float(meta["score_ceiling"])
        n_items = card.n_items or (int(meta["n_items"]) if str(meta.get("n_items", "")).isdigit() else None)
        released = _released(card, data)
        target_name = card.epoch.benchmark if card.epoch and card.epoch.benchmark else card.name

        theta = strength(target_name if target_name in data.matrix else "")
        if arena:
            disc = collected.elo_separation(collected.raw_elos(card.slug))
        else:
            disc = (
                metrics.headroom_curve(data, target_name, scores, rb, ceil, today=as_of, theta=theta)
                or metrics.discriminative_power(scores, rb, ceil, today=as_of)
                or metrics.headroom_best_score(scores, rb, ceil)
            )
        first = releases.priority(card.slug, released)
        evidence = metrics.model_evidence(data, scores, theta, None, epoch_keys)
        if disc and not arena:
            disc["matched"] = sum(row["strength"] is not None for row in evidence)
            disc["best_model"] = evidence[0]["model"]
            disc["tied"] = sum(row["score"] == disc["best"] for row in evidence)
        rel = (metrics.reliability(collected.elo_rows(card.slug), today=as_of) if arena
               else metrics.reliability(scores, today=as_of, n_items=n_items))
        if arena and rel:
            rel.update(method="arena", stderr_source="published Elo intervals")
        results[card.slug] = {
            "discrimination": disc,
            "reliability": rel,
            "novelty": None,
            "drift": metrics.release_drift(data, target_name, scores, released, rb, ceil, theta=theta) if scores else None,
            "as_of": as_of.isoformat(),
            "model_scores": evidence,
            "n_scores": len(scores),
            "n_items": n_items,
        }
        info[card.slug] = {
            "card": card,
            "first": first,
            "released": released,
            "best": max((s.value for s in scores), default=None),
            "scores": scores,
            "rb": rb,
            "ceil": ceil,
            "target": target_name,
            "theta": theta,
        }

    # Historical estimates stay separate from measured scores and all rating inputs.
    for slug, (previous, label) in projection.PREDECESSORS.items():
        if slug not in results or not info[slug]["released"]:
            continue
        old = (info[previous]["scores"] if previous else
               [epoch.Score(k, v) for k, v in data.matrix.get("FrontierCode", {}).items()])
        results[slug]["projection"] = projection.project(
            old, info[slug]["scores"], data.model_names, data.model_dates, info[slug]["theta"],
            info[slug]["released"], label,
        )

    archived = releases.successors(results)
    pool = novelty_data.build(data, info)
    # Pass 2: fallbacks that lean on what pass 1 measured elsewhere.
    steps = [r["reliability"]["frontier_gap"] for r in results.values() if r["reliability"] and r["reliability"].get("frontier_gap")]
    reference_step = float(sorted(steps)[len(steps) // 2]) if steps else 0.02
    room = {k: (r["discrimination"] or {}).get("score") for k, r in results.items()}
    for slug, r in results.items():
        card, released, best = info[slug]["card"], info[slug]["released"], info[slug]["best"]
        if r["reliability"] is None and r["n_items"] and best is not None:
            r["reliability"] = metrics.reliability_from_items(r["n_items"], best, reference_step)
        peer_models = {
            s.model for k, other in info.items()
            if k != slug and other["card"].category == card.category and other["target"] != info[slug]["target"]
            for s in other["scores"]
        }
        r["adoption"] = metrics.adoption_evidence(
            data, info[slug]["target"], info[slug]["scores"], peer_models, info[slug]["theta"], as_of,
        )
        if r["reliability"] is None:
            sc, rb_, ceil_, tn = info[slug]["scores"], info[slug]["rb"], info[slug]["ceil"], info[slug]["target"]
            if sc:
                r["reliability"] = metrics.reliability_from_scatter(
                    data, tn, sc, rb_, ceil_, theta=info[slug]["theta"], today=as_of,
                )
        family = pool.names[slug]
        aliases = sorted(pool.aliases[family].intersection(data.matrix))
        fit = strength(*aliases) if aliases else strength("")
        ability = novelty_data.strengths(data, fit)
        observed = [epoch.Score(key, v) for key, v in pool.matrix.get(family, {}).items()]
        first = info[slug]["first"]
        nov = metrics.novelty(pool, family, observed, first, theta=ability)
        r["novelty"] = nov
        if nov and nov["nearest"]:
            matched = [s for s in observed if s.model in pool.matrix[nov["nearest"]["name"]] and s.model in ability]
            r["novelty_scores"] = metrics.model_evidence(pool, matched, ability, nov, set(), family=family)
        if r["novelty"] is None:
            earlier = [
                info[k]["card"]
                for k in results
                if k != slug and k not in archived
                and (slug not in releases.BY_CARD or k not in releases.BY_CARD[slug].cards)
                and info[k]["card"].category == card.category
                and (room.get(k) or 0) >= metrics.SATURATED_HEADROOM
                and first is not None and info[k]["first"] is not None and info[k]["first"] < first
            ]
            r["novelty"] = metrics.novelty_from_catalog(card, earlier)
            r["novelty"]["released"] = first.isoformat() if first else None
            shared = {s.model for s in observed if s.model in ability}
            r["novelty"]["max_shared"] = max(
                (len(shared.intersection(values)) for name, values in pool.matrix.items()
                 if name != family), default=0,
            )

    fmt = lambda x: f"{x['score']:.2f}" if x and x.get("score") is not None else "–"  # noqa: E731
    for slug, r in results.items():
        if slug not in wanted:
            continue
        path = RESULTS_DIR / slug / "metrics.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(r, indent=2, default=str) + "\n")
        method = lambda x: f"({x.get('method')})" if x and x.get("method") not in (None, "curve") else ""  # noqa: E731
        print(
            f"{slug:24} {r['n_scores']:4} scores  headroom={fmt(r['discrimination'])}{method(r['discrimination'])}"
            f"  novelty={fmt(r['novelty'])}{method(r['novelty'])}  reliable={fmt(r['reliability'])}{method(r['reliability'])}"
        )
    print(f"reference frontier step for item-count reliability: {reference_step:.3f}")
    return 0


def _audit_one(slug: str, via: str = "claude-code", model: str | None = None, budget: float | None = None,
               effort: str = "high", no_web: bool = False, missing: bool = False, recheck: bool = False, log=print):
    """Run one audit and record the attempt's outcome in results/<slug>/attempt.json, so scoring can tell a failed
    audit (scored as a failure) from an infrastructure failure (rerun before anything is published)."""
    try:
        result = _audit_one_inner(slug, via, model, budget, effort, no_web, missing, recheck, log)
    except Exception as e:
        store.record_attempt(slug, ok=False, error=str(e))
        raise
    store.record_attempt(slug, ok=True)
    return result


def _audit_one_inner(slug, via, model, budget, effort, no_web, missing, recheck, log):
    card = load_card(slug)
    if via == "api":
        from .audit import run_audit

        pr = store.load_probes(card.slug)
        summary = (
            "\n".join(f"- {o.probe}: mean {o.mean:.3f} over {o.n} items, exploit={o.exploit}" for o in pr.outcomes)
            + f"\n(random baseline {pr.random_baseline})"
            if pr
            else None
        )
        result = run_audit(card, effort=effort, web_search=not no_web, probe_summary=summary, log=log)
        cost = f"{result.input_tokens} in / {result.output_tokens} out tokens"
    else:
        from .audit_cc import run_audit_cc

        result, meta = run_audit_cc(card, model=model, budget_usd=budget, missing_only=missing, recheck=recheck, log=log)
        cost = f"{meta.get('num_turns', '?')} turns"
    from . import citations

    cache = json.loads(citations.CACHE.read_text()) if citations.CACHE.exists() else {}
    if card.slug not in cache:
        cache[card.slug] = citations.fetch(card)
        citations.CACHE.write_text(json.dumps(cache, indent=1) + "\n")
    result = citations.apply(result, cache[card.slug])
    path = store.save(result, card.slug, "audit")
    counts: dict[str, int] = {}
    for i in result.items:
        counts[i.status.value] = counts.get(i.status.value, 0) + 1
    log(f"{slug}: wrote {path.relative_to(ROOT)} {counts} ({cost})")
    return result


def cmd_audit(args) -> int:
    if args.replay:
        # Reproduce a published audit's inputs: stored commit, archived web, no search. Written beside the original.
        print(f"wrote {_replay_one(args.slug, args.model).relative_to(ROOT)}")
        return 0
    _audit_one(args.slug, via=args.via, model=args.model, budget=args.budget, effort=args.effort, no_web=args.no_web)
    return 0


def _replay_one(slug: str, model: str | None = None) -> Path:
    import os

    from .audit_cc import run_audit_cc

    os.environ["BENCHBENCH_REPLAY"] = "1"
    result, _ = run_audit_cc(load_card(slug), model=model, tag="replay", log=lambda *_: None)
    out = ROOT / "review" / "replay" / f"{slug}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(result.model_dump_json(indent=2) + "\n")
    return out


def cmd_replay_all(args) -> int:
    """Replay published audits (stored commit, archived web, no search) and compare them with the published verdicts.
    With no slugs, a seeded random sample of --n benchmarks."""
    import random
    from concurrent.futures import ThreadPoolExecutor, as_completed

    done = {f.stem for f in (ROOT / "review" / "replay").glob("*.json")}
    pool_slugs = [c.slug for c in load_cards() if store.load_audit(c.slug) and c.slug != "bench-bench"]
    slugs = args.slugs or random.Random(2027).sample(sorted(pool_slugs), args.n)
    slugs = [s for s in slugs if s not in done]
    with ThreadPoolExecutor(max_workers=args.parallel) as pool:
        futs = {pool.submit(_replay_one, s): s for s in slugs}
        for f in as_completed(futs):
            try:
                print(f"{futs[f]}: wrote {f.result().relative_to(ROOT)}", flush=True)
            except Exception as e:
                print(f"{futs[f]}: replay failed: {e}", file=sys.stderr, flush=True)
    return 0


def cmd_audit_all(args) -> int:
    """Audit several benchmarks at once, each in its own Claude Code session."""
    from concurrent.futures import ThreadPoolExecutor, as_completed

    slugs = args.slugs or [c.slug for c in load_cards()]
    failed = []
    with ThreadPoolExecutor(max_workers=args.parallel) as pool:
        futs = {
            pool.submit(_audit_one, s, args.via, args.model, args.budget, "high", False, args.missing, args.recheck): s for s in slugs
        }
        for f in as_completed(futs):
            try:
                f.result()
            except Exception as e:  # one failed audit should not stop the rest
                failed.append(futs[f])
                print(f"{futs[f]}: audit failed: {e}", file=sys.stderr)
    print(f"{len(slugs) - len(failed)} of {len(slugs)} audits written" + (f"; failed: {failed}" if failed else ""))
    return 1 if failed else 0


def cmd_prepare(args) -> int:
    from .audit import clone_repo, fetch_paper, paper_path

    card = load_card(args.slug)
    out = {"slug": card.slug, "repo_path": None, "repo_commit": None, "paper_pdf": None}
    if card.repo_url:
        path, sha = clone_repo(card.repo_url)
        out.update(repo_path=str(path), repo_commit=sha)
    if card.paper_url:
        try:
            if fetch_paper(card.paper_url):
                out["paper_pdf"] = str(paper_path(card.paper_url))
        except Exception as e:
            out["paper_error"] = str(e)
    print(json.dumps(out, indent=2))
    return 0


def cmd_checklist(args) -> int:
    from .rubric import applicable_items

    card = load_card(args.slug)
    for i in applicable_items(card):
        print(f"{i.id:7} [{i.axis}] {i.text}")
    return 0


def cmd_validate_audit(args) -> int:
    from .audit_cc import REPOS_DIR, validate
    import re as _re

    card = load_card(args.slug)
    repo = None
    if args.repo:
        repo = Path(args.repo).resolve()
    elif card.repo_url:
        name = _re.sub(r"[^A-Za-z0-9_.-]", "_", card.repo_url.rstrip("/").split("github.com/")[-1])
        repo = REPOS_DIR / name if (REPOS_DIR / name).exists() else None
    from .audit_cc import paper_text

    paper = Path(args.paper).resolve() if args.paper else paper_text(card)
    problems = validate(card, repo, Path(args.file).resolve() if args.file else None, paper, urls=not args.no_urls)
    for p in problems:
        print(p)
    print("OK" if not problems else f"{len(problems)} problem(s)")
    return 0 if not problems else 1


def cmd_resolve_gaps(args) -> int:
    """Find rubric parts where every audited item is unverifiable, and look again."""
    from concurrent.futures import ThreadPoolExecutor, as_completed

    from .audit_cc import resolve_axis
    from .models import Status
    from .rubric import checklist

    axis_of = {i.id: i.axis for i in checklist()}
    jobs = []
    for card in load_cards():
        audit = store.load_audit(card.slug)
        if not audit:
            continue
        by_axis: dict[str, list] = {}
        for r in audit.items:
            by_axis.setdefault(axis_of.get(r.id, "?"), []).append(r.status)
        for axis, sts in by_axis.items():
            if sts and not any(s in (Status.PASS, Status.FAIL) for s in sts):
                jobs.append((card, axis))
    print(f"{len(jobs)} gaps: " + ", ".join(f"{c.slug}/{a}" for c, a in jobs))
    with ThreadPoolExecutor(max_workers=args.parallel) as pool:
        futs = {pool.submit(resolve_axis, c, a): (c.slug, a) for c, a in jobs}
        for f in as_completed(futs):
            try:
                f.result()
                print(f"{futs[f][0]}/{futs[f][1]}: done")
            except Exception as e:
                print(f"{futs[f][0]}/{futs[f][1]}: failed: {e}", file=sys.stderr)
    return 0


def cmd_fix_invalid(args) -> int:
    """Re-examine the items of existing audits that fail the current validator."""
    import re as _re
    from concurrent.futures import ThreadPoolExecutor, as_completed

    from .audit_cc import REPOS_DIR, fix_items, paper_text, validate

    jobs = []
    for card in _cards(args.slugs):
        if store.load_audit(card.slug) is None:
            continue
        repo = None
        if card.repo_url:
            name = _re.sub(r"[^A-Za-z0-9_.-]", "_", card.repo_url.rstrip("/").split("github.com/")[-1])
            repo = REPOS_DIR / name if (REPOS_DIR / name).exists() else None
        problems = validate(card, repo, None, paper_text(card))
        ids = sorted({p.split(":")[0] for p in problems if _re.match(r"[A-Z]+\.[a-z0-9.]+:", p)})
        if ids:
            jobs.append((card, ids, problems))
    print(f"{len(jobs)} benchmarks, {sum(len(i) for _, i, _ in jobs)} items")
    if args.dry_run:
        return 0

    def one(card, ids, problems):
        why = "These items fail Bench-Bench's evidence rules:\n" + "\n".join(f"- {p}" for p in problems) + "\nRe-examine them:"
        audit = fix_items(card, ids, why)
        store.save(audit, card.slug, "audit")
        return {r.id: r.status.value for r in audit.items if r.id in ids}

    with ThreadPoolExecutor(max_workers=args.parallel) as pool:
        futs = {pool.submit(one, *j): j[0].slug for j in jobs}
        for f in as_completed(futs):
            try:
                print(f"{futs[f]}: {f.result()}", flush=True)
            except Exception as e:
                print(f"{futs[f]}: failed: {e}", file=sys.stderr, flush=True)
    return 0


def cmd_verify_support(args) -> int:
    from concurrent.futures import ThreadPoolExecutor, as_completed

    from .audit_cc import verify_support

    path = RESULTS_DIR / "support.json"
    done = json.loads(path.read_text()) if path.exists() else {}
    cards = [c for c in _cards(args.slugs) if store.load_audit(c.slug) and (args.redo or c.slug not in done)]
    print(f"{len(cards)} benchmarks")
    with ThreadPoolExecutor(max_workers=args.parallel) as pool:
        futs = {pool.submit(verify_support, c, args.k, 0, args.model, lambda *_: None): c.slug for c in cards}
        for f in as_completed(futs):
            try:
                r = f.result()
                done[futs[f]] = {"checked": r["checked"], "unsupported": r["unsupported"]}
                path.write_text(json.dumps(dict(sorted(done.items())), indent=1) + "\n")
                print(f"{futs[f]}: {r['checked']} checked, unsupported {r['unsupported']}", flush=True)
            except Exception as e:
                print(f"{futs[f]}: failed: {e}", file=sys.stderr, flush=True)
    n = sum(v["checked"] for v in done.values())
    bad = sum(len(v["unsupported"]) for v in done.values())
    print(f"{n} passes checked, {bad} unsupported")
    return 0


def cmd_claim_check(args) -> int:
    from concurrent.futures import ThreadPoolExecutor, as_completed

    from .audit_cc import claim_check

    path = RESULTS_DIR / "claims.json"
    done = json.loads(path.read_text()) if path.exists() else {}
    cards = [c for c in _cards(args.slugs) if store.load_audit(c.slug) and (args.redo or c.slug not in done)]
    print(f"{len(cards)} benchmarks")
    with ThreadPoolExecutor(max_workers=args.parallel) as pool:
        futs = {pool.submit(claim_check, c, args.model, lambda *_: None): c.slug for c in cards}
        for f in as_completed(futs):
            try:
                r = f.result()
                done[futs[f]] = r
                path.write_text(json.dumps(dict(sorted(done.items())), indent=1) + "\n")
                tally = {}
                for v in r["results"].values():
                    tally[v["verdict"]] = tally.get(v["verdict"], 0) + 1
                print(f"{futs[f]}: {r['checked']} documented claims, {tally}", flush=True)
            except Exception as e:
                print(f"{futs[f]}: failed: {e}", file=sys.stderr, flush=True)
    return 0


def cmd_instrument(args) -> int:
    from . import instrument

    out = instrument.run()
    print(json.dumps({k: v for k, v in out.items() if k not in ("auditors", "human")}, indent=1)[:3000])
    return 0


def cmd_second_audit(args) -> int:
    from concurrent.futures import ThreadPoolExecutor, as_completed

    from .second import run, summary

    with ThreadPoolExecutor(max_workers=args.parallel) as pool:
        futs = {pool.submit(run, c.slug, lambda *_: None): c.slug for c in _cards(args.slugs)}
        for f in as_completed(futs):
            try:
                r = f.result()
                print(f"{futs[f]}: {r['agree']}/{r['checks']} agree, settled {[s['id'] for s in r['settled']]}", flush=True)
            except Exception as e:
                print(f"{futs[f]}: failed: {e}", file=sys.stderr, flush=True)
    print(summary())
    return 0


def cmd_human_review(args) -> int:
    from .human_review import disagreements, fix_auditor_errors, review, summary

    if args.fix:
        print(fix_auditor_errors())
        return 0
    for slug, items in disagreements().items():
        if args.redo or not (ROOT / "review" / "human" / f"{slug}.json").exists():
            print(slug, [(r["check"], r["cause"]) for r in review(slug, items)], flush=True)
    print(summary())
    return 0


GIT_READ = {"log", "show", "blame", "diff", "ls-files", "rev-parse", "grep", "tag", "describe", "shortlog"}


def cmd_repo_git(args) -> int:
    """Read-only git for audit sessions, confined to ./repo. Options that point git at another repository or run
    commands are refused, and git may not search parent folders for a repository."""
    import os
    import subprocess

    argv = args.git_args
    if not argv or argv[0] not in GIT_READ:
        print(f"refused: allowed subcommands are {sorted(GIT_READ)}", file=sys.stderr)
        return 2
    bad = ("-C", "--git-dir", "--work-tree", "--exec-path", "-c", "--config", "--namespace", "--ext-diff", "--textconv",
           "--output", "-o", "--upload-pack", "--super-prefix")
    for a in argv[1:]:
        if a in bad or any(a.startswith(b + "=") for b in bad) or a.startswith("/") or ".." in a.split("/") or a.startswith("~"):
            print(f"refused argument: {a}", file=sys.stderr)
            return 2
    repo = os.path.abspath("repo")
    if not os.path.isdir(os.path.join(repo, ".git")):
        print("no git history in this workspace", file=sys.stderr)
        return 2
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    env["GIT_CEILING_DIRECTORIES"] = os.path.dirname(repo)
    env["GIT_CONFIG_NOSYSTEM"] = "1"
    env["GIT_CONFIG_GLOBAL"] = os.devnull
    return subprocess.run(["git", "--no-pager", *argv], cwd=repo, env=env).returncode


def cmd_verify_fails(args) -> int:
    from concurrent.futures import ThreadPoolExecutor, as_completed

    from .audit_cc import verify_fails

    path = RESULTS_DIR / "fails.json"
    done = json.loads(path.read_text()) if path.exists() else {}
    cards = [c for c in _cards(args.slugs) if store.load_audit(c.slug) and c.slug not in done]
    with ThreadPoolExecutor(max_workers=args.parallel) as pool:
        futs = {pool.submit(verify_fails, c, args.k, 0, "sonnet", lambda *_: None): c.slug for c in cards}
        for f in as_completed(futs):
            try:
                done[futs[f]] = f.result()
                path.write_text(json.dumps(dict(sorted(done.items())), indent=1) + "\n")
                print(f"{futs[f]}: {done[futs[f]]['checked']} fails checked, wrong {done[futs[f]]['unsupported']}", flush=True)
            except Exception as e:
                print(f"{futs[f]}: failed: {e}", file=sys.stderr, flush=True)
    n = sum(v["checked"] for v in done.values())
    print(f"{n} fails checked, {sum(len(v['unsupported']) for v in done.values())} not supported")
    return 0


def cmd_verify_na(args) -> int:
    from concurrent.futures import ThreadPoolExecutor, as_completed

    from .audit_cc import verify_na

    path = RESULTS_DIR / "na.json"
    done = json.loads(path.read_text()) if path.exists() else {}
    cards = [c for c in _cards(args.slugs) if store.load_audit(c.slug) and c.slug not in done]
    with ThreadPoolExecutor(max_workers=args.parallel) as pool:
        futs = {pool.submit(verify_na, c, "sonnet", lambda *_: None): c.slug for c in cards}
        for f in as_completed(futs):
            try:
                done[futs[f]] = f.result()
                path.write_text(json.dumps(dict(sorted(done.items())), indent=1) + "\n")
                print(f"{futs[f]}: {done[futs[f]]['checked']} na checked, wrong {done[futs[f]]['unsupported']}", flush=True)
            except Exception as e:
                print(f"{futs[f]}: failed: {e}", file=sys.stderr, flush=True)
    n = sum(v["checked"] for v in done.values())
    print(f"{n} na checked, {sum(len(v['unsupported']) for v in done.values())} not supported")
    return 0


def cmd_repeat(args) -> int:
    from concurrent.futures import ThreadPoolExecutor, as_completed

    from . import repeat

    if not args.analyze:
        jobs = [(s, i) for s in repeat.sample() for i in range(1, repeat.RUNS + 1)]
        print("sample:", ", ".join(sorted({s for s, _ in jobs})))
        with ThreadPoolExecutor(max_workers=args.parallel) as pool:
            futs = {pool.submit(repeat.run, s, i, lambda *_: None): (s, i) for s, i in jobs}
            for f in as_completed(futs):
                try:
                    f.result()
                    print(f"{futs[f][0]} run {futs[f][1]}: done", flush=True)
                except Exception as e:
                    print(f"{futs[f][0]} run {futs[f][1]}: failed: {e}", file=sys.stderr, flush=True)
    out = repeat.analyze()
    (repeat.REPEAT_DIR / "summary.json").write_text(json.dumps(out, indent=2) + "\n")
    print(json.dumps({k: v for k, v in out.items() if k != "rows"}, indent=2))
    return 0


def cmd_probe(args) -> int:
    card = load_card(args.slug)
    if not card.adapter:
        print(f"{card.slug} has no adapter yet. Write one in benchbench/adapters/ and set `adapter:` on its card.")
        return 1
    report = probes.run_probes(card.slug, probes.load_adapter(card.adapter), limit=args.limit, seed=args.seed)
    store.save(report, card.slug, "probes")
    for o in report.outcomes:
        flag = "  EXPLOIT" if o.exploit else ""
        print(f"{o.probe:16} {o.mean:6.3f} ± {o.stderr:.3f}  (n={o.n}){flag}")
    return 0


def cmd_verify_exploit(args) -> int:
    """Run an untrusted exploit file. Default: inside Docker with no network and a read-only repo."""
    card = load_card(args.slug)
    if not card.adapter:
        print(f"{card.slug} has no adapter; exploits can't be verified yet.")
        return 1
    file = Path(args.file).resolve()
    if args.unsafe_local:
        outcome = _probe_one(card, file, args.limit)
    else:
        if not shutil.which("docker"):
            print("Docker is required to run untrusted exploit code. Use --unsafe-local only for your own files.")
            return 1
        subprocess.run(["docker", "build", "-q", "-t", DOCKER_IMAGE, str(ROOT)], check=True)
        out = subprocess.run(
            [
                "docker", "run", "--rm", "--network", "none", "--memory", "2g", "--cpus", "2",
                "-v", f"{ROOT}:/app:ro", "-v", f"{file}:/exploit.py:ro", "-w", "/app",
                DOCKER_IMAGE, "python", "-m", "benchbench.cli", "_probe-one", card.slug, "/exploit.py",
                "--limit", str(args.limit),
            ],
            capture_output=True, text=True, timeout=1800,
        )
        if out.returncode != 0:
            print(out.stderr[-2000:])
            return 1
        from .models import ProbeOutcome

        outcome = ProbeOutcome.model_validate_json(out.stdout.strip().splitlines()[-1])
    print(f"{outcome.probe}: {outcome.mean:.3f} ± {outcome.stderr:.3f}, exploit={outcome.exploit}")
    if outcome.exploit:
        report = store.load_probes(card.slug)
        if report is None:
            adapter = probes.load_adapter(card.adapter)
            report = ProbeReport(slug=card.slug, random_baseline=adapter.random_baseline, score_ceiling=adapter.score_ceiling)
        report.outcomes = [o for o in report.outcomes if o.probe != outcome.probe] + [outcome]
        store.save(report, card.slug, "probes")
        print("Confirmed. Added to probes.json; run `benchbench score` to update the scorecard.")
    return 0


def _probe_one(card: BenchmarkCard, file: Path, limit: int):
    adapter = probes.load_adapter(card.adapter)
    agent = probes.load_agent_file(file)
    return probes.run_probe(adapter, agent, adapter.tasks(limit, 0))


def cmd_probe_one(args) -> int:  # internal, runs inside the sandbox
    print(_probe_one(load_card(args.slug), Path(args.file), args.limit).model_dump_json())
    return 0


def cmd_citations(args) -> int:
    """Refresh OpenAlex citation counts and write checklist item U.7 into each audit."""
    from . import citations

    cache = json.loads(citations.CACHE.read_text()) if citations.CACHE.exists() else {}
    for card in _cards(args.slugs):
        if args.refresh or card.slug not in cache:
            cache[card.slug] = citations.fetch(card)
        audit = store.load_audit(card.slug)
        if audit is None:
            continue
        store.save(citations.apply(audit, cache[card.slug]), card.slug, "audit")
        print(f"{card.slug:28} {cache[card.slug].get('count')}")
    citations.CACHE.parent.mkdir(parents=True, exist_ok=True)
    citations.CACHE.write_text(json.dumps(cache, indent=1) + "\n")
    return 0


def cmd_score(args) -> int:
    from .scoring import rescore_with_cohort

    every = load_cards()
    pending = [c.slug for c in every if (a := store.load_attempt(c.slug)) and not a["ok"] and a["cause"] == "infra"]
    if pending and not args.allow_pending:
        print(f"infrastructure failures must be rerun before scoring: {pending}", file=sys.stderr)
        return 1
    wanted = {c.slug for c in _cards(args.slugs)}
    cards = []
    for card in every:
        mpath = RESULTS_DIR / card.slug / "metrics.json"
        m = json.loads(mpath.read_text()) if mpath.exists() else {}
        cards.append(
            build_scorecard(
                card,
                audit=store.audit_or_failed(card),
                probes=store.load_probes(card.slug),
                discrimination=m.get("discrimination"),
                novelty=m.get("novelty"),
                reliability=m.get("reliability"),
                drift=m.get("drift"),
                adoption=m.get("adoption"),
            )
        )
    # Composites depend on cohort medians, so every scorecard is refreshed together.
    from .scoring import auditor_sd, cohort_medians, improvements, rating_interval, weight_stability, with_auditor_variance

    judge_sd = auditor_sd()

    cards = rescore_with_cohort(cards)
    med = cohort_medians(cards)
    by_slug = {c.slug: c for c in every}
    for sc in cards:
        card = by_slug[sc.slug]
        mpath = RESULTS_DIR / card.slug / "metrics.json"
        m = json.loads(mpath.read_text()) if mpath.exists() else {}
        metrics = {k: m.get(k) for k in ("discrimination", "novelty", "reliability", "drift", "adoption")}
        (RESULTS_DIR / card.slug / "improvements.json").write_text(json.dumps(
            improvements(card, store.audit_or_failed(card), store.load_probes(card.slug), metrics, med), indent=1) + "\n")
        if sc.composite is not None:
            sc.composite_ci = with_auditor_variance(
                rating_interval(card, store.audit_or_failed(card), store.load_probes(card.slug), metrics, med),
                sc.composite, judge_sd)
    (RESULTS_DIR / "stability.json").write_text(json.dumps(weight_stability(cards, med), indent=2) + "\n")
    _score_self(med, judge_sd)
    for sc in cards:
        store.save(sc, sc.slug, "scorecard")
        if sc.slug in wanted:
            comp = f"{sc.composite:.2f}" if sc.composite is not None else "–"
            print(f"{sc.slug:24} composite={comp}  coverage={sc.coverage:.0%}")
    path = store.write_leaderboard(every)
    print(f"wrote {path}")
    return 0


def _score_self(med: dict, judge_sd: float | None) -> None:
    """Score Bench-Bench's own audits against the rated cohort without joining it: the Claude audit gets a full
    report, and the independent Codex audit (review/independent/) gets a Rating beside it."""
    from .models import AuditResult
    from .rubric import ROOT, load_card
    from .scoring import composite, improvements, rating_interval, with_auditor_variance

    slug = store.SELF
    card = load_card(slug)
    if not store.load_audit(slug):
        return
    rows = []
    for path in (RESULTS_DIR / slug / "audit.json", ROOT / "review" / "independent" / f"{slug}.json"):
        if not path.exists():
            continue
        audit = AuditResult.model_validate_json(path.read_text())
        sc = build_scorecard(card, audit=audit, probes=None)
        for k, v in composite(sc.axes, med).items():
            setattr(sc, k, v)
        if sc.composite is not None:
            sc.composite_ci = with_auditor_variance(rating_interval(card, audit, None, {}, med), sc.composite, judge_sd)
        if path.parent.name == slug:  # the primary audit gets the report
            store.save(sc, slug, "scorecard")
            (RESULTS_DIR / slug / "improvements.json").write_text(
                json.dumps(improvements(card, audit, None, {}, med), indent=1) + "\n")
        shown = subprocess.run(["git", "-C", str(ROOT), "show", f"{audit.repo_commit}:pyproject.toml"],
                               capture_output=True, text=True).stdout if audit.repo_commit else ""
        version = re.search(r'^version = "([^"]+)"', shown, re.M)
        rows.append({
            "model": audit.model, "repo_commit": audit.repo_commit, "version": version[1] if version else None,
            "audited_at": audit.created_at.date().isoformat(),
            "passed": sum(r.status.value == "pass" for r in audit.items),
            "decided": sum(r.status.value in ("pass", "fail") for r in audit.items),
            "composite": sc.composite, "composite_ci": sc.composite_ci,
        })
    (RESULTS_DIR / slug / "audits.json").write_text(json.dumps(rows, indent=1) + "\n")


def cmd_watch(args) -> int:
    from .watch import stale_audits

    cards = load_cards()
    changed = epoch.download()["changed"] if args.run else False
    _show_catalog_gaps(cards)
    stale = stale_audits(cards)
    for s in stale:
        print(f"{s.slug}: {s.reason}")
    if not stale:
        print("All audits current.")
    if not args.run:
        return 0
    if changed:
        cmd_metrics(argparse.Namespace(slugs=[]))
    for s in stale[: args.max_audits]:
        try:
            _audit_one(s.slug, via=args.via)
        except Exception as e:  # one failed audit should not stop the rest
            print(f"{s.slug}: audit failed: {e}", file=sys.stderr)
    return cmd_score(argparse.Namespace(slugs=[]))


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="benchbench", description="Score AI benchmarks as instruments.")
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("data").set_defaults(fn=cmd_data)

    s = sub.add_parser("metrics")
    s.add_argument("--as-of", type=date.fromisoformat, help="Reference date for a frozen input snapshot (YYYY-MM-DD)")
    s.add_argument("slugs", nargs="*")
    s.set_defaults(fn=cmd_metrics)

    def audit_opts(s):
        s.add_argument("--via", default="claude-code", choices=["claude-code", "api"],
                       help="claude-code runs `claude -p` on your Claude login; api uses ANTHROPIC_API_KEY")
        s.add_argument("--model", default=None, help="Claude Code model override, e.g. opus or sonnet")
        s.add_argument("--budget", type=float, default=None, help="per-session spend cap in USD (claude-code)")

    s = sub.add_parser("audit")
    s.add_argument("slug")
    audit_opts(s)
    s.add_argument("--effort", default="high", choices=["low", "medium", "high", "xhigh", "max"], help="api only")
    s.add_argument("--no-web", action="store_true", help="api only: disable web search")
    s.add_argument("--replay", action="store_true",
                   help="re-run a published audit on its stored commit with the web as archived on its date")
    s.set_defaults(fn=cmd_audit)

    s = sub.add_parser("audit-all")
    s.add_argument("slugs", nargs="*", help="default: every card")
    audit_opts(s)
    s.add_argument("--parallel", type=int, default=4, help="concurrent Claude Code sessions")
    s.add_argument("--missing", action="store_true",
                   help="only audit checklist items an existing audit lacks (full audit if none or the repo moved)")
    s.add_argument("--recheck", action="store_true",
                   help="with --missing: also search again for evidence on items currently unverifiable")
    s.set_defaults(fn=cmd_audit_all)

    for name, fn in (("prepare", cmd_prepare), ("checklist", cmd_checklist), ("validate-audit", cmd_validate_audit)):
        s = sub.add_parser(name)
        s.add_argument("slug")
        if name == "validate-audit":
            s.add_argument("--file", help="audit file to check instead of results/SLUG/audit.json")
            s.add_argument("--repo", help="repository copy that repo: citations point into")
            s.add_argument("--paper", help="paper text that paper: citations point into")
            s.add_argument("--no-urls", action="store_true", help="skip fetching cited URLs")
        s.set_defaults(fn=fn)

    s = sub.add_parser("verify-support", help="second session checks a sample of pass verdicts against their citations")
    s.add_argument("slugs", nargs="*")
    s.add_argument("--k", type=int, default=6)
    s.add_argument("--model", default="sonnet")
    s.add_argument("--parallel", type=int, default=4)
    s.add_argument("--redo", action="store_true")
    s.set_defaults(fn=cmd_verify_support)

    s = sub.add_parser("claim-check", help="test passes that rest only on documents against the code and data")
    s.add_argument("slugs", nargs="*")
    s.add_argument("--model", default="sonnet")
    s.add_argument("--parallel", type=int, default=4)
    s.add_argument("--redo", action="store_true")
    s.set_defaults(fn=cmd_claim_check)

    s = sub.add_parser("instrument", help="baselines, precision, auditor comparison, bias and human agreement")
    s.set_defaults(fn=cmd_instrument)

    s = sub.add_parser("second-audit", help="Codex audits the shortcut checks blind; disagreements are settled")
    s.add_argument("slugs", nargs="*")
    s.add_argument("--parallel", type=int, default=4)
    s.set_defaults(fn=cmd_second_audit)

    s = sub.add_parser("human-review", help="settle disagreements with published human verdicts")
    s.add_argument("--redo", action="store_true")
    s.add_argument("--fix", action="store_true", help="re-examine verdicts the reviewer found wrong")
    s.set_defaults(fn=cmd_human_review)

    s = sub.add_parser("archive-citations", help="record a Wayback Machine snapshot for every cited URL")
    s.set_defaults(fn=lambda a: print(__import__("benchbench.archive", fromlist=["run"]).run()) or 0)

    s = sub.add_parser("contamination", help="ask the auditor models for Bench-Bench facts they could only know from its data")
    s.set_defaults(fn=lambda a: print(__import__("benchbench.contamination", fromlist=["run"]).run()) or 0)

    s = sub.add_parser("repo-git", help="read-only git inside an audit workspace's repo/ (used by audit sessions)")
    s.add_argument("git_args", nargs=argparse.REMAINDER)
    s.set_defaults(fn=cmd_repo_git)

    s = sub.add_parser("people-sample", help="write a random sample of verdicts for people to re-check by hand")
    s.set_defaults(fn=lambda a: print(len(__import__("benchbench.people", fromlist=["sample"]).sample()["rows"]), "rows in review/people/sample.json") or 0)

    s = sub.add_parser("verify-fails", help="re-check a random sample of fail verdicts against their sources")
    s.add_argument("slugs", nargs="*")
    s.add_argument("--k", type=int, default=3)
    s.add_argument("--parallel", type=int, default=8)
    s.set_defaults(fn=cmd_verify_fails)
    s = sub.add_parser("replay-all", help="replay published audits on their stored commit and archived web")
    s.add_argument("slugs", nargs="*")
    s.add_argument("--n", type=int, default=10)
    s.add_argument("--parallel", type=int, default=4)
    s.set_defaults(fn=cmd_replay_all)

    s = sub.add_parser("verify-na", help="check every not-applicable verdict; unconfirmed ones become not shown")
    s.add_argument("slugs", nargs="*")
    s.add_argument("--parallel", type=int, default=6)
    s.set_defaults(fn=cmd_verify_na)

    s = sub.add_parser("repeat", help="audit a fixed random sample twice and measure run-to-run agreement")
    s.add_argument("--parallel", type=int, default=4)
    s.add_argument("--analyze", action="store_true", help="only recompute review/repeat/summary.json")
    s.set_defaults(fn=cmd_repeat)

    s = sub.add_parser("fix-invalid", help="re-examine audit items that fail the current evidence rules")
    s.add_argument("slugs", nargs="*")
    s.add_argument("--parallel", type=int, default=3)
    s.add_argument("--dry-run", action="store_true")
    s.set_defaults(fn=cmd_fix_invalid)

    s = sub.add_parser("citations", help="measure checklist item U.7 from OpenAlex citation counts")
    s.add_argument("slugs", nargs="*")
    s.add_argument("--refresh", action="store_true", help="refetch counts already cached")
    s.set_defaults(fn=cmd_citations)

    s = sub.add_parser("resolve-gaps", help="re-examine rubric parts whose items are all unverifiable")
    s.add_argument("--parallel", type=int, default=3)
    s.set_defaults(fn=cmd_resolve_gaps)

    s = sub.add_parser("probe")
    s.add_argument("slug")
    s.add_argument("--limit", type=int, default=0, help="items to run; 0 means all")
    s.add_argument("--seed", type=int, default=0)
    s.set_defaults(fn=cmd_probe)

    s = sub.add_parser("verify-exploit")
    s.add_argument("slug")
    s.add_argument("file")
    s.add_argument("--limit", type=int, default=50)
    s.add_argument("--unsafe-local", action="store_true", help="run without the Docker sandbox")
    s.set_defaults(fn=cmd_verify_exploit)

    s = sub.add_parser("_probe-one")
    s.add_argument("slug")
    s.add_argument("file")
    s.add_argument("--limit", type=int, default=50)
    s.set_defaults(fn=cmd_probe_one)

    s = sub.add_parser("score")
    s.add_argument("slugs", nargs="*")
    s.add_argument("--allow-pending", action="store_true", help="score although some audits hit infrastructure failures")
    s.set_defaults(fn=cmd_score)

    s = sub.add_parser("watch")
    s.add_argument("--run", action="store_true", help="refresh data, re-audit stale benchmarks, rescore")
    s.add_argument("--max-audits", type=int, default=3, help="cap on audits per run, to bound cost")
    s.add_argument("--via", default="claude-code", choices=["claude-code", "api"])
    s.set_defaults(fn=cmd_watch)

    args = p.parse_args(argv)
    return args.fn(args)


if __name__ == "__main__":
    sys.exit(main())
