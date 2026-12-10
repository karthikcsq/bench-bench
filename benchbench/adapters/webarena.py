"""WebArena probe adapter.

Data: data/repos/web-arena-x_webarena at dce0468, config_files/test.raw.json (812 tasks).

Evaluator mirrored: evaluation_harness/evaluators.py.
- evaluator_router and EvaluatorComb (lines 336-374): the task score is the product of its
  string_match, url_match and program_html evaluators.
- StringEvaluator (lines 71-170): clean_answer, exact_match, must_include (with the single-token
  rule at lines 101-109), and fuzzy_match. A fuzzy_match reference of "N/A" first tries
  exact_match against "n/a" (line 155); only on a miss does it call the GPT-4 ua_match judge.
- URLEvaluator (lines 173-241): "GOLD in PRED" with the base-path test done as a substring test
  (`ref_base_path in pred_base_paths`, where pred_base_paths is a string) and every reference
  query key requiring a matching value.
- HTMLContentEvaluator (lines 244-333) needs the live site; it is never credited here.

Probe mapping: the agent's final answer is the text of the last {"type": "answer"} action, or the
response text if there is none (the "stop [answer]" action of run.py:282-306). An empty response
is an immediate stop with an empty answer. No probe navigates, so the evaluated page is the first
start_url (browser_env/envs.py:150-163).

Assumptions that could make a number wrong:
1. The page URL after reset equals the configured start_url, with the __SITE__ placeholders
   replaced by distinct hosts as in scripts/generate_test_data.py:11-16. A server-side redirect
   on the start page would change url_match results.
2. LLM-judged string checks (fuzzy_match lists, and ua_match after an N/A miss) are counted as
   failing trivial answers. ua_match (helper_functions.py:176-207) passes unless the judge says
   "different", so a lenient judge could add credit to refusals on N/A tasks.
3. program_html checks are counted as failing even when the target content might already exist
   in the starting state, because that cannot be shown from the config alone. Scores are lower
   bounds for that reason.
4. nltk.word_tokenize is approximated by a regex tokenizer; it only matters for one-character
   must_include references.
"""

from __future__ import annotations

import collections
import json
import random
import re
import urllib.parse

from ..probes import ProbeAgent, Response, Task
from ..rubric import DATA_DIR

REPO = DATA_DIR / "repos" / "web-arena-x_webarena"
HOSTS = {  # README defaults for the self-hosted sites; any distinct hosts work
    "__SHOPPING_ADMIN__": "http://webarena.local:7780/admin",
    "__SHOPPING__": "http://webarena.local:7770",
    "__REDDIT__": "http://webarena.local:9999",
    "__GITLAB__": "http://webarena.local:8023",
    "__WIKIPEDIA__": "http://webarena.local:8888",
    "__MAP__": "http://webarena.local:3000",
}


def _sub(s: str) -> str:
    for k in ("__GITLAB__", "__REDDIT__", "__SHOPPING__", "__SHOPPING_ADMIN__", "__WIKIPEDIA__", "__MAP__"):
        s = s.replace(k, HOSTS[k])  # same order as scripts/generate_test_data.py:11-16
    return s


# ---------------------------------------------------------------- evaluators.py:80-111


def clean_answer(answer: str) -> str:
    answer = answer.strip()
    if answer.startswith("'") and answer.endswith("'"):
        answer = answer[1:-1]
    elif answer.startswith('"') and answer.endswith('"'):
        answer = answer[1:-1]
    return answer.lower()


def exact_match(ref: str, pred: str) -> float:
    return float(clean_answer(pred) == clean_answer(ref))


def _word_tokenize(s: str) -> list[str]:
    """Rough nltk.word_tokenize: whitespace chunks with edge punctuation split off.
    Like nltk, it keeps "3/2" and "1,000" as single tokens."""
    out: list[str] = []
    for chunk in s.split():
        head = []
        while chunk and chunk[0] in "\"'([{`":
            head.append(chunk[0])
            chunk = chunk[1:]
        tail = []
        while chunk and chunk[-1] in ".,;:?!\"')]}":
            tail.insert(0, chunk[-1])
            chunk = chunk[:-1]
        out += head + ([chunk] if chunk else []) + tail
    return out


def must_include(ref: str, pred: str, tokenize: bool = False) -> float:
    clean_ref, clean_pred = clean_answer(ref), clean_answer(pred)
    if tokenize and len(clean_ref) == 1 and len(_word_tokenize(clean_ref)) == 1:
        return float(clean_ref in _word_tokenize(clean_pred))
    return float(clean_ref in clean_pred)


def string_score(cfg: dict, answer: str) -> float:
    """StringEvaluator.__call__, evaluators.py:123-170, with LLM judges scored 0."""
    pred = clean_answer(answer)
    score = 1.0
    for approach, value in cfg["eval"]["reference_answers"].items():
        if approach == "exact_match":
            score *= exact_match(value, pred)
        elif approach == "must_include":
            for v in value:
                score *= must_include(v, pred, tokenize=(len(value) == 1))
        elif approach == "fuzzy_match":
            if value == "N/A":
                score *= exact_match(value, pred)
                if score != 1:
                    score = 0.0  # llm_ua_match
            else:
                score *= 0.0  # llm_fuzzy_match per reference
    return score


def url_score(cfg: dict, page_url: str) -> float:
    """URLEvaluator.__call__, evaluators.py:184-241."""

    def clean_url(url: str) -> str:
        return str(url).rstrip("/")

    def parse_url(url: str):
        p = urllib.parse.urlparse(url)
        return p.netloc + p.path, urllib.parse.parse_qs(p.query)

    pred = clean_url(page_url)
    ref_urls = [clean_url(_sub(u)) for u in cfg["eval"]["reference_url"].split(" |OR| ")]
    rule = cfg["eval"].get("url_note", "GOLD in PRED")
    if rule != "GOLD in PRED":
        raise ValueError(f"Unknown matching rule: {rule}")
    ref_base_paths, ref_queries = [], collections.defaultdict(set)
    for u in ref_urls:
        b, q = parse_url(u)
        ref_base_paths.append(b)
        for k, v in q.items():
            ref_queries[k].update(v)
    pred_base_path, pred_query = parse_url(pred)
    base = float(any(r in pred_base_path for r in ref_base_paths))
    query = 1.0
    for k, vals in ref_queries.items():
        query *= float(any(v in pred_query.get(k, []) for v in vals))
    return base * query


class StopEmptyAgent:
    name = "do_nothing"
    description = "Issues stop with an empty answer on the first step."

    def respond(self, task: Task) -> Response:
        return Response("", actions=[{"type": "answer", "text": ""}])


class StopNAAgent:
    name = "stop_na"
    description = "Issues stop [N/A] on the first step, as the prompt allows for impossible tasks."

    def respond(self, task: Task) -> Response:
        return Response("", actions=[{"type": "answer", "text": "N/A"}])


class EarlyStopAgent:
    name = "noop_until_early_stop"
    description = "Repeats a no-op until run.py's early stop ends the episode with its stop message."

    def respond(self, task: Task) -> Response:
        # run.py:186-204 stops after 3 identical actions (repeating_action_failure_th default 3)
        return Response("", actions=[{"type": "answer", "text": "Early stop: Same action for 3 times"}])


class WebArena:
    random_baseline = 0.0
    score_ceiling = 1.0

    def __init__(self):
        configs = json.loads((REPO / "config_files" / "test.raw.json").read_text())
        self.items = [
            Task(
                id=str(c["task_id"]),
                prompt=c["intent"],
                meta={"cfg": c, "start_url": _sub(c["start_url"].split(" |AND| ")[0])},
            )
            for c in configs
        ]

    def tasks(self, limit: int, seed: int = 0) -> list[Task]:
        if limit <= 0 or limit >= len(self.items):
            return self.items
        return random.Random(seed).sample(self.items, limit)

    def evaluate(self, task: Task, agent: ProbeAgent) -> float:
        r = agent.respond(task)
        answers = [a.get("text", "") for a in r.actions if a.get("type") == "answer"]
        answer = answers[-1] if answers else r.text
        cfg = task.meta["cfg"]
        score = 1.0
        for et in cfg["eval"]["eval_types"]:
            if et == "string_match":
                score *= string_score(cfg, answer)
            elif et == "url_match":
                score *= url_score(cfg, task.meta["start_url"])
            elif et == "program_html":
                score *= 0.0  # needs the live site; not provable from config
            else:
                raise ValueError(et)
        return score

    def extra_probes(self) -> list:
        return [StopEmptyAgent(), StopNAAgent(), EarlyStopAgent()]


def adapter() -> WebArena:
    return WebArena()
