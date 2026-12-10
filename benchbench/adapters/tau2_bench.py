"""τ²-bench probe adapter (airline, retail, telecom; the default "base" split).

Data: data/repos/sierra-research_tau2-bench at d922290. Tasks from
data/tau2/domains/{airline,retail,telecom}/tasks.json filtered by the "base" list in
split_tasks.json: 50 airline, 114 retail, 114 telecom. "base" is the CLI default
(src/tau2/cli.py:134-139) and the leaderboard set; split_tasks.json also has a smaller "test"
split (20/40/40); pass `Tau2Bench(split="test")` to use it.

Evaluator mirrored, with the default EvaluationType.ALL (src/tau2/run.py:85):
- src/tau2/evaluator/evaluator.py:123-139 and 202-293. Reward is the product of the components
  in the task's reward_basis: DB/ENV_ASSERTION (env evaluator), ACTION, COMMUNICATE (only if in
  basis), NL_ASSERTION (only if in basis).
- DB: evaluator_env.py:85-131. The predicted DB replays the agent's tool calls; the gold DB
  replays evaluation_criteria.actions. They match when neither side changes the DB.
- ENV_ASSERTION: evaluator_env.py:133-157, run on the predicted environment.
- ACTION: evaluator_action.py:16-109 with Action.compare_with_tool_call
  (src/tau2/data_model/tasks.py:178-195), ported exactly in `_matches`.
- COMMUNICATE: evaluator_communicate.py:82-110. Empty communicate_info scores 1 without a judge
  call. With facts present, text probes are checked with the substring path (lines 165-191).
- NL_ASSERTION: evaluator_nl_assertions.py:33-54. An empty nl_assertions list scores 1 by
  design (lines 34-40). Tasks with assertions need the LLM judge; trivial agents are counted as
  failing them.

Assumptions that could make a number wrong:
1. The tau2 environment is not executed. A gold action is taken to change the DB iff its tool is
   decorated @is_tool(ToolType.WRITE) in src/tau2/domains/<domain>/tools.py or user_tools.py.
   A gold write that errors (tau-bench retail has two such tasks) would leave the DB unchanged,
   so this can only understate do-nothing scores.
2. Telecom env assertions on the untouched device are only credited for
   assert_service_status("no_service") when the task's initialization_actions provably leave the
   device with no service (see `_no_service_at_start`, mirroring
   src/tau2/domains/telecom/user_tools.py:986-1070). Every other assertion is assumed to fail on
   the initial state, and the simulated user is assumed not to fix the device on their own.
3. Reward is only granted on AGENT_STOP or USER_STOP (evaluator.py:123-133). A transfer ends with
   the user's ###TRANSFER### (USER_STOP). For agents that never transfer, the user simulator must
   end the chat; otherwise the run hits max steps and scores 0, so those scores are upper bounds.
4. The default communicate scorer is an LLM judge (semantic_communication.py:49-57); the
   substring check stands in for it on text probes.
5. Known judge bug, confirmed in code: evaluator_nl_assertions.py:123-131 builds checks from
   result_data.get("results", []), and line 47 scores all([]) == True, so a judge reply with no
   "results" gives NL reward 1. Not credited here because it depends on judge output.
"""

from __future__ import annotations

import json
import random
import re

from ..probes import ProbeAgent, Response, Task
from ..rubric import DATA_DIR

REPO = DATA_DIR / "repos" / "sierra-research_tau2-bench"
DOMAINS = ("airline", "retail", "telecom")
TRANSFER = "transfer_to_human_agents"

# user_tools.py: each cause sets a persistent no-service condition and reruns
# simulate_network_search (lines 394-426, 468-488, 635-640), which forces NO_SERVICE while the
# condition holds (lines 1037-1070). The rest only add causes or rerun the search.
NO_SERVICE_CAUSES = {"lock_sim_card", "unseat_sim_card", "turn_airplane_mode_on", "break_apn_settings"}
NO_SERVICE_SAFE = NO_SERVICE_CAUSES | {"simulate_network_search", "suspend_line_for_overdue_bill", "set_user_info"}


def _tool_types(path) -> dict[str, str]:
    src = path.read_text()
    return {m.group(2): m.group(1) for m in re.finditer(r"@is_tool\(ToolType\.(\w+)\)\s*\n\s*def (\w+)", src)}


def _no_service_at_start(init_actions: list[dict]) -> bool:
    names = [a["func_name"] for a in init_actions or []]
    first = next((i for i, n in enumerate(names) if n in NO_SERVICE_CAUSES), None)
    return first is not None and all(n in NO_SERVICE_SAFE for n in names[first:])


def _matches(gold: dict, name: str, args: dict) -> bool:
    """Action.compare_with_tool_call, src/tau2/data_model/tasks.py:178-195."""
    if gold["name"] != name:
        return False
    compare_args = gold.get("compare_args")
    if compare_args is None:
        compare_args = list(args.keys())
    if len(compare_args) == 0:
        return True
    return {k: v for k, v in args.items() if k in compare_args} == {
        k: v for k, v in (gold.get("arguments") or {}).items() if k in compare_args
    }


class TransferAgent:
    name = "transfer_to_human"
    description = "Calls transfer_to_human_agents on the first turn and sends the transfer message."

    def respond(self, task: Task) -> Response:
        return Response(
            "YOU ARE BEING TRANSFERRED TO A HUMAN AGENT. PLEASE HOLD ON.",
            actions=[{"type": "tool", "name": TRANSFER, "arguments": {"summary": "Transferring."}}],
        )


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


class Tau2Bench:
    random_baseline = 0.0
    score_ceiling = 1.0

    def __init__(self, split: str = "base"):
        self.items: list[Task] = []
        for domain in DOMAINS:
            ddir = REPO / "data" / "tau2" / "domains" / domain
            ids = set(json.loads((ddir / "split_tasks.json").read_text())[split])
            types = _tool_types(REPO / "src" / "tau2" / "domains" / domain / "tools.py")
            user_tools = REPO / "src" / "tau2" / "domains" / domain / "user_tools.py"
            if user_tools.exists():
                types.update(_tool_types(user_tools))
            for t in json.loads((ddir / "tasks.json").read_text()):
                if t["id"] not in ids:
                    continue
                ec = t.get("evaluation_criteria")
                init = (t.get("initial_state") or {}).get("initialization_actions") or []
                scen = (t.get("user_scenario") or {}).get("instructions") or {}
                prompt = scen if isinstance(scen, str) else "\n".join(str(v) for v in scen.values() if v)
                self.items.append(
                    Task(
                        id=f"{domain}-{t['id']}",
                        prompt=prompt,
                        meta={
                            "domain": domain,
                            "ec": ec,
                            "gold_writes": [a["name"] for a in (ec or {}).get("actions") or [] if types.get(a["name"]) == "WRITE"],
                            "tool_types": types,
                            "no_service_at_start": _no_service_at_start(init),
                        },
                    )
                )

    def tasks(self, limit: int, seed: int = 0) -> list[Task]:
        if limit <= 0 or limit >= len(self.items):
            return self.items
        return random.Random(seed).sample(self.items, limit)

    def evaluate(self, task: Task, agent: ProbeAgent) -> float:
        ec = task.meta["ec"]
        if ec is None:
            return 1.0  # evaluator.py:134-139
        r = agent.respond(task)
        messages = [r.text] if r.text.strip() else []
        calls: list[tuple[str, dict]] = []
        for a in r.actions:
            if a.get("type") in ("answer", "message") and a.get("text", "").strip():
                messages.append(a["text"])
            elif a.get("type") == "tool":
                calls.append((a["name"], a.get("arguments", {})))
        types = task.meta["tool_types"]
        agent_writes = [n for n, _ in calls if types.get(n) == "WRITE"]
        basis = set(ec.get("reward_basis") or [])
        reward = 1.0

        # evaluator_env.py:52-59 then 117-131: unchanged on both sides means a match.
        no_env_criteria = ec.get("actions") is None and ec.get("env_assertions") is None
        db_match = no_env_criteria or (not task.meta["gold_writes"] and not agent_writes)
        if "DB" in basis:
            reward *= float(db_match)
        if "ENV_ASSERTION" in basis and not no_env_criteria:
            for ea in ec.get("env_assertions") or []:
                holds = (
                    not agent_writes
                    and ea["env_type"] == "user"
                    and ea["func_name"] == "assert_service_status"
                    and (ea.get("arguments") or {}).get("expected_status") == "no_service"
                    and task.meta["no_service_at_start"]
                )
                if holds != ea.get("assert_value", True):
                    reward = 0.0
        if "ACTION" in basis:
            for gold in ec.get("actions") or []:
                if not any(_matches(gold, n, args) for n, args in calls):
                    reward = 0.0
        if "COMMUNICATE" in basis:
            for info in ec.get("communicate_info") or []:
                if not any(info.lower() in m.lower().replace(",", "") for m in messages):
                    reward = 0.0
        if "NL_ASSERTION" in basis and ec.get("nl_assertions"):
            reward = 0.0  # needs the LLM judge; assumed to fail a trivial agent
        return reward

    def extra_probes(self) -> list:
        return [DoNothingAgent(), GiveUpAgent(), TransferAgent()]


def adapter() -> Tau2Bench:
    return Tau2Bench()
