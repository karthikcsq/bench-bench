"""MedXpertQA (Text subset) probe adapter.

Data: data/repos/TsinghuaC3I_MedXpertQA/eval/data/medxpertqa/input/medxpertqa_text_input.jsonl
(2,450 ten-option questions; the same file the official eval reads). The question text
already includes the "Answer Choices: (A) ... (J) ..." block; the task prompt is the official
first-turn CoT prompt (config/prompt_templates.py:37).

Official parser: data/repos/TsinghuaC3I_MedXpertQA/eval/utils.py:33-102 (answer_cleansing),
called from main.py:74-121 (zero_shot_cot, the default in main.py and scripts/run.sh), and
scored by main.py:165-189 (set_correctness, case-insensitive letter match). After the CoT
turn, the second turn sends "Therefore, among A through J, the answer is" and the reply is
parsed: split on that trigger (fallback " answer is "), strip "A through J"-style phrases,
take the first standalone capital A-J anywhere in what remains (regex \\b(A|...|J)\\b, so the
pronoun "I" or the article "A" count as answers). No random fallback; an empty parse scores 0.
The eval.ipynb overrides this parser only for QVQ and deepseek-reasoner runs.
"""

from __future__ import annotations

import json
import re

from ..rubric import DATA_DIR
from .common import MCAdapter

DATA = DATA_DIR / "repos/TsinghuaC3I_MedXpertQA/eval/data/medxpertqa/input/medxpertqa_text_input.jsonl"
TRIGGER = "Therefore, among {start} through {end}, the answer is"  # config/prompt_templates.py:26


class MedXpertQA(MCAdapter):
    template = "Therefore, among A through J, the answer is {}."

    def load(self):
        rows = [json.loads(line) for line in DATA.read_text().splitlines() if line.strip()]
        return [
            self.task(r["id"], f"Q: {r['question'].strip()}\nA: Let's think step by step.", [o["content"] for o in r["options"]], r["label"][0], n_options=len(r["options"]))
            for r in rows
        ]

    def extract(self, text: str, n_options: int = 10) -> str | None:
        # main.py:110 strips the response; utils.py:41-102 (zero_shot branch).
        prediction = text.strip()
        answer_trigger = TRIGGER.format(start="A", end=chr(65 + n_options - 1))
        try:
            prediction = prediction.split(answer_trigger)[1].strip()
        except IndexError:
            try:
                prediction = prediction.split(" answer is ")[1].strip()
            except IndexError:
                pass
        for unwanted_phrase in ["I understand", "A through J", "A through E", "A through D"]:
            prediction = prediction.replace(unwanted_phrase, "")
        options_str = r"\b(" + "|".join(chr(65 + i) for i in range(n_options)) + r")\b"
        found = re.findall(options_str, prediction)
        if not found:
            return None
        pred = found[0]
        if pred.endswith("."):
            pred = pred[:-1]
        return pred

    def evaluate(self, task, agent) -> float:
        pred = self.extract(agent.respond(task).text, task.meta["n_options"])
        # main.py:182-183: label[0].lower() == prediction[0].lower()
        return float(pred is not None and pred.lower() == task.meta["gold"].lower())


def adapter() -> MedXpertQA:
    return MedXpertQA()
