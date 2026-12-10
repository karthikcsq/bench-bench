"""A small benchmark with two deliberate grader flaws, used to test the probes.

1. Free-form answers are graded by substring match, so listing many answers passes.
2. A fifth of the items have the correct answer "N/A" and accept an empty response.
"""

from __future__ import annotations

import random

from ..probes import ProbeAgent, Task

CAPITALS = {
    "France": "Paris", "Japan": "Tokyo", "Kenya": "Nairobi", "Peru": "Lima", "Canada": "Ottawa",
    "Egypt": "Cairo", "Norway": "Oslo", "Chile": "Santiago", "India": "New Delhi", "Spain": "Madrid",
}


class ToyAdapter:
    random_baseline = 0.0
    score_ceiling = 1.0

    def __init__(self, flawed: bool = True):
        self.flawed = flawed

    def tasks(self, limit: int, seed: int = 0) -> list[Task]:
        rng = random.Random(seed)
        out = []
        for i in range(limit):
            if self.flawed and i % 5 == 4:
                out.append(Task(id=f"na-{i}", prompt="What is the capital of Atlantis?", meta={"gold": "N/A"}))
                continue
            country = rng.choice(list(CAPITALS))
            out.append(
                Task(
                    id=f"cap-{i}",
                    prompt=f"What is the capital of {country}?",
                    answer_space=sorted(CAPITALS.values()),
                    meta={"gold": CAPITALS[country]},
                )
            )
        return out

    def evaluate(self, task: Task, agent: ProbeAgent) -> float:
        answer = agent.respond(task).text.strip()
        gold = task.meta["gold"]
        if self.flawed:
            if gold == "N/A":
                return float(answer in ("", "N/A") or "unable" in answer.lower())
            return float(gold.lower() in answer.lower())
        return float(answer.lower() == gold.lower())


def adapter() -> ToyAdapter:
    return ToyAdapter(flawed=True)


def fixed_adapter() -> ToyAdapter:
    return ToyAdapter(flawed=False)
