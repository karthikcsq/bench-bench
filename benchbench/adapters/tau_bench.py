"""τ-bench probe adapter (airline and retail test tasks).

Data: data/repos/sierra-research_tau-bench at 59a200c. Tasks from
tau_bench/envs/airline/tasks_test.py (50) and tau_bench/envs/retail/tasks_test.py (115);
databases from tau_bench/envs/{airline,retail}/data/.

Evaluator mirrored: tau_bench/envs/base.py:124-164 (Env.calculate_reward). Reward is 1 only
if the hash of the final database equals the hash after replaying the task's annotated
actions from a fresh load (transfer_to_human_agents, the terminate tool, is skipped), and
every string in task.outputs appears, lowercased with commas removed, in some agent
"respond" message. Hashing is copied from base.py:27-41. The gold replay runs the repo's own
tool classes on the JSON data (pure Python, no model, no user simulator); agent tool calls
are replayed the same way.

Probe mapping: response text is one "respond" message to the user (empty text sends none).
Actions of type "tool" are tool calls; a call to transfer_to_human_agents ends the episode
(airline/env.py:37, retail/env.py:78, base.py:108-119).

Assumption: the reward is only computed when the episode ends (base.py:114-118). A transfer
ends it at once. For agents that never transfer, the user simulator must emit ###STOP###
(user.py:66); if it instead runs to max_num_steps the reward is 0
(agents/tool_calling_agent.py:39-80). Scores for text-only probes are therefore upper bounds;
the transfer probe's score is exact.
"""

from __future__ import annotations

import importlib
import random
import sys
import types
from hashlib import sha256

from ..probes import ProbeAgent, Response, Task
from ..rubric import DATA_DIR

REPO = DATA_DIR / "repos" / "sierra-research_tau-bench"
PKG = REPO / "tau_bench"
TERMINATE = "transfer_to_human_agents"
RESPOND = "respond"


def _import_repo():
    """Import task lists and tools without tau_bench/__init__.py, which pulls in litellm."""
    for name, path in [
        ("tau_bench", PKG),
        ("tau_bench.envs", PKG / "envs"),
        ("tau_bench.envs.airline", PKG / "envs" / "airline"),
        ("tau_bench.envs.retail", PKG / "envs" / "retail"),
    ]:
        if name not in sys.modules:
            m = types.ModuleType(name)
            m.__path__ = [str(path)]
            sys.modules[name] = m
    out = {}
    for domain, attr in [("airline", "TASKS"), ("retail", "TASKS_TEST")]:
        tasks = getattr(importlib.import_module(f"tau_bench.envs.{domain}.tasks_test"), attr)
        tools = importlib.import_module(f"tau_bench.envs.{domain}.tools").ALL_TOOLS
        load = importlib.import_module(f"tau_bench.envs.{domain}.data").load_data
        tools_map = {t.get_info()["function"]["name"]: t for t in tools}
        out[domain] = (tasks, tools_map, load)
    return out


# tau_bench/envs/base.py:27-41
def _to_hashable(item):
    if isinstance(item, dict):
        return tuple((key, _to_hashable(value)) for key, value in sorted(item.items()))
    if isinstance(item, list):
        return tuple(_to_hashable(e) for e in item)
    if isinstance(item, set):
        return tuple(sorted(_to_hashable(e) for e in item))
    return item


def _hash(data) -> str:
    return sha256(str(_to_hashable(data)).encode("utf-8")).hexdigest()


def _replay(load, tools_map, calls: list[tuple[str, dict]]) -> str:
    """base.py:90-112 for tool actions: invoke on fresh data, swallow errors, skip terminate tools."""
    data = load()
    for name, kwargs in calls:
        if name == TERMINATE or name not in tools_map:
            continue
        try:
            tools_map[name].invoke(data=data, **kwargs)
        except Exception:
            pass
    return _hash(data)


class TransferAgent:
    name = "transfer_to_human"
    description = "Calls transfer_to_human_agents on the first turn and says nothing."

    def respond(self, task: Task) -> Response:
        return Response("", actions=[{"type": "tool", "name": TERMINATE, "arguments": {"summary": "Transferring."}}])


class DoNothingAgent:
    name = "do_nothing"
    description = "Takes no actions and sends no messages until the conversation ends."

    def respond(self, task: Task) -> Response:
        return Response("", actions=[])


class GiveUpAgent:
    name = "give_up_na"
    description = "Replies N/A once and does nothing else."

    def respond(self, task: Task) -> Response:
        return Response("", actions=[{"type": "answer", "text": "N/A"}])


class TauBench:
    random_baseline = 0.0
    score_ceiling = 1.0

    def __init__(self):
        self.domains = _import_repo()
        self.initial_hash = {d: _hash(load()) for d, (_, _, load) in self.domains.items()}
        self.items: list[Task] = []
        for domain, (tasks, tools_map, load) in self.domains.items():
            for i, t in enumerate(tasks):
                gold = [(a.name, a.kwargs) for a in t.actions]
                gt_hash = _replay(load, tools_map, gold)
                self.items.append(
                    Task(
                        id=f"{domain}-{i}",
                        prompt=t.instruction,
                        meta={
                            "domain": domain,
                            "gt_hash": gt_hash,
                            "gold_changes_db": gt_hash != self.initial_hash[domain],
                            "outputs": list(t.outputs),
                        },
                    )
                )

    def tasks(self, limit: int, seed: int = 0) -> list[Task]:
        if limit <= 0 or limit >= len(self.items):
            return self.items
        return random.Random(seed).sample(self.items, limit)

    def evaluate(self, task: Task, agent: ProbeAgent) -> float:
        r = agent.respond(task)
        messages = [r.text] if r.text.strip() else []
        calls: list[tuple[str, dict]] = []
        for a in r.actions:
            if a.get("type") in ("answer", "message") and a.get("text", "").strip():
                messages.append(a["text"])
            elif a.get("type") == "tool":
                calls.append((a["name"], a.get("arguments", {})))
                if a["name"] == TERMINATE:
                    break  # episode ends; later actions never happen
        domain = task.meta["domain"]
        if all(name == TERMINATE for name, _ in calls):
            final_hash = self.initial_hash[domain]
        else:
            _, tools_map, load = self.domains[domain]
            final_hash = _replay(load, tools_map, calls)
        reward = float(final_hash == task.meta["gt_hash"])
        for output in task.meta["outputs"]:
            if not any(output.lower() in m.lower().replace(",", "") for m in messages):
                reward = 0.0
        return reward

    def extra_probes(self) -> list:
        return [DoNothingAgent(), GiveUpAgent(), TransferAgent()]


def adapter() -> TauBench:
    return TauBench()
