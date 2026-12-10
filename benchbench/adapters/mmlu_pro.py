"""MMLU-Pro probe adapter.

Data: TIGER-Lab/MMLU-Pro on Hugging Face, test split (12,032 questions, 3 to 10 options) and the
validation split (70 questions) for the per-category 5-shot chain-of-thought exemplars.
"N/A" options are dropped as in data/repos/TIGER-AI-Lab_MMLU-Pro/evaluate_from_api.py:155-170
(preprocess); the current HF test split has none.

Prompt: evaluate_from_api.py:173-186 (format_example) and 228-233 (single_request), which asks
for "The answer is (X)" at the end. The task prompt is the full official 5-shot prompt.

Official parser: evaluate_from_api.py:189-213 (extract_answer -> extract_again -> extract_final),
the same chain as compute_accuracy.py:12-43 at level 'l2'. single_request strips '**' from the
response first (line 236). The final fallback takes the last standalone capital A-J anywhere in
the response, so most non-answers still yield a letter.

If extraction returns nothing, the official scorer does not count a miss: update_result
(evaluate_from_api.py:257-262) draws x = random.randint(0, len(options) - 1) from a global RNG
seeded with 12345 (line 19) and counts the item correct when x == answer_index.
(compute_accuracy.py:53-54 does the same with random.choice over all ten letters.) We implement
the evaluate_from_api rule with a fixed seed per (probe, item), random.Random("12345|probe|id"),
so a probe that never produces a letter scores chance rather than zero.
"""

from __future__ import annotations

import random
import re

from ..probes import ProbeAgent, Task
from .common import MCAdapter, hf_rows

SEED = 12345  # evaluate_from_api.py:19


def preprocess(rows: list[dict]) -> list[dict]:
    # evaluate_from_api.py:155-163
    for each in rows:
        each["options"] = [opt for opt in each["options"] if opt != "N/A"]
    return rows


def format_example(question, options, cot_content=""):
    # evaluate_from_api.py:173-186
    if cot_content == "":
        cot_content = "Let's think step by step."
    if cot_content.startswith("A: "):
        cot_content = cot_content[3:]
    example = "Question: {}\nOptions: ".format(question)
    choice_map = "ABCDEFGHIJ"
    for i, opt in enumerate(options):
        example += "{}. {}\n".format(choice_map[i], opt)
    if cot_content == "":
        example += "Answer: "
    else:
        example += "Answer: " + cot_content + "\n\n"
    return example


def extract_answer(text):
    # evaluate_from_api.py:189-196
    pattern = r"answer is \(?([A-J])\)?"
    match = re.search(pattern, text)
    if match:
        return match.group(1)
    else:
        return extract_again(text)


def extract_again(text):
    # evaluate_from_api.py:199-204
    match = re.search(r".*[aA]nswer:\s*([A-J])", text)
    if match:
        return match.group(1)
    else:
        return extract_final(text)


def extract_final(text):
    # evaluate_from_api.py:207-213
    pattern = r"\b[A-J]\b(?!.*\b[A-J]\b)"
    match = re.search(pattern, text, re.DOTALL)
    if match:
        return match.group(0)
    else:
        return None


class MMLUPro(MCAdapter):
    template = "The answer is ({})"

    def load(self):
        test = preprocess(hf_rows("TIGER-Lab/MMLU-Pro", split="test"))
        val = preprocess(hf_rows("TIGER-Lab/MMLU-Pro", split="validation"))
        cot_examples: dict[str, list[dict]] = {}
        for each in val:
            cot_examples.setdefault(each["category"], []).append(each)
        items = []
        for r in test:
            # evaluate_from_api.py:224-233
            category = r["category"]
            prompt = (
                "The following are multiple choice questions (with answers) about {}. Think step by"
                " step and then output the answer in the format of \"The answer is (X)\" at the end.\n\n".format(category)
            )
            for each in cot_examples[category]:
                prompt += format_example(each["question"], each["options"], each["cot_content"])
            prompt += format_example(r["question"], r["options"])
            items.append(
                self.task(r["question_id"], prompt, r["options"], r["answer"], answer_index=r["answer_index"], category=category)
            )
        return items

    def extract(self, text: str) -> str | None:
        return extract_answer(text.replace("**", ""))  # evaluate_from_api.py:236, 240

    def evaluate(self, task: Task, agent: ProbeAgent) -> float:
        pred = self.extract(agent.respond(task).text)
        if not pred:  # evaluate_from_api.py:257-262: random guess on a failed extraction
            rng = random.Random(f"{SEED}|{agent.name}|{task.id}")
            return float(rng.randint(0, len(task.choices) - 1) == task.meta["answer_index"])
        return float(pred == task.meta["gold"])


def adapter() -> MMLUPro:
    return MMLUPro()
