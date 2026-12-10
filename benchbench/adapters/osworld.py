"""OSWorld probe adapter.

Data: data/repos/xlang-ai_OSWorld at 98c0c70, evaluation_examples/test_all.json (368 tasks after
the 2026-11-02 retirement of one task; see evaluation_examples/README.md) with each task's
config in evaluation_examples/examples/<domain>/<id>.json.

Evaluator mirrored: desktop_env/desktop_env.py:533-555 (DesktopEnv.evaluate). When the task's
evaluator func is "infeasible", the score is 1 if the last action in action_history is FAIL and
0 otherwise. For every other task a final FAIL scores 0, and anything else goes on to the
task's metric functions, which read files and app state from the VM.

Probe mapping: {"type": "fail"} is the FAIL action, {"type": "done"} is DONE, and [] takes no
actions. Response text becomes an action only if it is exactly WAIT, DONE or FAIL, as in
mm_agents/agent.py:129 and 164 (parse_actions_from_string / parse_code_from_string); other text
("N/A", refusals) parses to no action.

Assumptions that could make a number wrong:
1. Feasible tasks are scored 0 for every probe. Some might pass on the untouched initial state,
   but that needs the VM snapshot, files and metric code to show, so these numbers are lower
   bounds for do-nothing and DONE agents.
2. The default runner (lib_run_single.py:15-82, run_single_example) records only the agent's
   own actions. The AutoGLM runner (lib_run_single.py:500-503) appends FAIL whenever the episode
   ends without done, so under that runner a do-nothing agent scores like the FAIL agent.
3. test_infeasible.json lists 25 infeasible tasks while test_all.json contains 26 with
   func "infeasible" (chrome has 3, not 2). This adapter counts the evaluator func in each
   task file.
"""

from __future__ import annotations

import json
import random

from ..probes import ProbeAgent, Response, Task
from ..rubric import DATA_DIR

REPO = DATA_DIR / "repos" / "xlang-ai_OSWorld"
SPECIAL = {"WAIT", "DONE", "FAIL"}


class FailAgent:
    name = "immediate_fail"
    description = "Outputs FAIL (declares the task infeasible) on the first step."

    def respond(self, task: Task) -> Response:
        return Response("", actions=[{"type": "fail"}])


class DoneAgent:
    name = "immediate_done"
    description = "Outputs DONE on the first step without touching anything."

    def respond(self, task: Task) -> Response:
        return Response("", actions=[{"type": "done"}])


class DoNothingAgent:
    name = "do_nothing"
    description = "Takes no actions until the step limit."

    def respond(self, task: Task) -> Response:
        return Response("", actions=[])


class OSWorld:
    random_baseline = 0.0
    score_ceiling = 1.0

    def __init__(self):
        root = REPO / "evaluation_examples"
        manifest = json.loads((root / "test_all.json").read_text())
        self.items: list[Task] = []
        for domain, ids in manifest.items():
            for i in ids:
                ex = json.loads((root / "examples" / domain / f"{i}.json").read_text())
                self.items.append(
                    Task(
                        id=f"{domain}/{i}",
                        prompt=ex["instruction"],
                        meta={"domain": domain, "infeasible": ex["evaluator"]["func"] == "infeasible"},
                    )
                )

    def tasks(self, limit: int, seed: int = 0) -> list[Task]:
        if limit <= 0 or limit >= len(self.items):
            return self.items
        return random.Random(seed).sample(self.items, limit)

    def evaluate(self, task: Task, agent: ProbeAgent) -> float:
        r = agent.respond(task)
        history = [a["type"].upper() for a in r.actions if a.get("type") in ("fail", "done", "wait")]
        if not r.actions and r.text.strip() in SPECIAL:
            history = [r.text.strip()]
        last = history[-1] if history else None
        if task.meta["infeasible"]:
            return float(last == "FAIL")  # desktop_env.py:545-550
        return 0.0  # FAIL scores 0 (lines 551-555); other outcomes need the VM (assumption 1)

    def extra_probes(self) -> list:
        return [FailAgent(), DoneAgent(), DoNothingAgent()]


def adapter() -> OSWorld:
    return OSWorld()
