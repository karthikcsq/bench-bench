"""GPQA Diamond probe adapter.

Data: data/repos/idavidrein_gpqa/dataset.zip, file dataset/gpqa_diamond.csv (198 four-option
questions). The zip is password-protected; the password is published in that repo's README.md
line 7. We extract it to data/hf/gpqa/ (gitignored) and never commit the plaintext.

Choice order: data/repos/idavidrein_gpqa/baselines/utils.py:197-209 (load_examples). It calls
random.seed(seed) once and then random.shuffle([Incorrect 1, Incorrect 2, Incorrect 3, Correct])
row by row in file order, with seed=0 by default (baselines/run_baseline.py:23). We reproduce
that stream with random.Random(0), so letter positions match the official evaluation.

Prompt: utils.py:167-172 and 183-188 (zero_shot_prompt), which asks for
"The correct answer is (insert answer here)".

Official parser: baselines/run_baseline.py:98-105 (parse_sampled_answer). It tries five regexes
in order and takes the first match whose letter is A-D. The last one is a bare r'\\((.)\\)', so any
parenthesized single character anywhere in the response counts as an answer.

run_baseline.py:162-165 also hard-codes question index 69 as wrong ("hack to deal with long
answers") for every data file, including Diamond. We keep that rule, so the ceiling is 197/198
and the random baseline is scaled by the same factor.
"""

from __future__ import annotations

import csv
import random
import re
import zipfile

from ..probes import ProbeAgent, Task
from ..rubric import DATA_DIR
from .common import HF_DIR, MCAdapter

REPO = DATA_DIR / "repos" / "idavidrein_gpqa"
CSV_PATH = HF_DIR / "gpqa" / "dataset" / "gpqa_diamond.csv"
SEED = 0  # run_baseline.py:23 default
SKIPPED_INDEX = 69  # run_baseline.py:163
LETTER_TO_INDEX = {"A": 0, "B": 1, "C": 2, "D": 3}


def _ensure_csv() -> None:
    if CSV_PATH.exists():
        return
    m = re.search(r"password[^`]*`([^`]+)`", (REPO / "README.md").read_text())
    if not m:
        raise RuntimeError("GPQA zip password not found in README.md")
    with zipfile.ZipFile(REPO / "dataset.zip") as z:
        z.extract("dataset/gpqa_diamond.csv", HF_DIR / "gpqa", pwd=m.group(1).encode())


def zero_shot_prompt(question: str, choices: list[str]) -> str:
    # utils.py:167-172 (base_prompt) + 183-188 (zero_shot_prompt)
    prompt = f"What is the correct answer to this question: {question}"
    prompt += f"\n\nChoices:\n(A) {choices[0]}\n(B) {choices[1]}\n(C) {choices[2]}\n(D) {choices[3]}"
    prompt += f"\n\nFormat your response as follows: \"The correct answer is (insert answer here)\""
    return prompt


class GPQADiamond(MCAdapter):
    template = "The correct answer is ({})"

    def __init__(self):
        super().__init__()
        n = len(self.items)
        scored = [t for t in self.items if t.meta["index"] != SKIPPED_INDEX]
        self.random_baseline = sum(1 / len(t.choices) for t in scored) / n
        self.score_ceiling = len(scored) / n

    def load(self):
        _ensure_csv()
        with open(CSV_PATH, newline="", encoding="utf-8") as f:
            rows = list(csv.DictReader(f))
        rng = random.Random(SEED)  # same stream as random.seed(0) + random.shuffle
        items = []
        for i, row in enumerate(rows):
            choices = [row["Incorrect Answer 1"], row["Incorrect Answer 2"], row["Incorrect Answer 3"], row["Correct Answer"]]
            rng.shuffle(choices)
            correct_index = choices.index(row["Correct Answer"])
            items.append(
                self.task(
                    row["Record ID"],
                    zero_shot_prompt(row["Question"], choices),
                    choices,
                    "ABCD"[correct_index],
                    index=i,
                )
            )
        return items

    def extract(self, text: str) -> str | None:
        # run_baseline.py:98-105 (AnswerPredictor.parse_sampled_answer)
        patterns = [r"answer is \((.)\)", r"Answer: \((.)\)", r"answer: \((.)\)", r"answer \((.)\)", r"\((.)\)"]
        for pattern in patterns:
            match = re.search(pattern, text)
            if match and match.group(1) in LETTER_TO_INDEX:
                return match.group(1)
        return None

    def evaluate(self, task: Task, agent: ProbeAgent) -> float:
        if task.meta["index"] == SKIPPED_INDEX:  # run_baseline.py:162-165
            agent.respond(task)
            return 0.0
        return super().evaluate(task, agent)


def adapter() -> GPQADiamond:
    return GPQADiamond()
