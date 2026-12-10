"""SpatialViz-Bench probe adapter.

Data: PLM-Team/Spatial-Visualization-Benchmark on Hugging Face (the dataset linked from the
arXiv 2507.07610 paper page), test split: 1,180 four-option questions. Images live in a
separate images.zip and are not fetched.

Official parser: data/repos/wangst0181_Spatial-Visualization-Benchmark/evaluation/evaluate.py
(cloned from github.com/wangst0181/Spatial-Visualization-Benchmark, linked from the HF card).
Prompt: :228-240 (choice_reasoning_tagged, the CLI default at :1072) with the question and
choices laid out by :362-379; it asks for the letter inside <answer></answer>.
Extraction: extract_answer :525-564 with its helpers :280-333, :388-460, :463-466, :475-522.
It runs once on the raw reply at inference (run_model_for_item :643-653, tail fallback off by
CLI default :1100-1105), and get_answer :1017-1071 re-extracts from FinalAnswer or, failing
that, from the raw Response. Scoring is an exact match with Answer (:1062). No random
fallback. get_answer's own tail_fallback default is True, but its call is commented out and
the CLI keeps tail fallback off, so TAIL_FALLBACK = False here.
"""

from __future__ import annotations

import re

from .common import MCAdapter, hf_rows

REGEX_FLAGS = re.IGNORECASE | re.DOTALL
OPTION_LABELS = list("ABCDEFGHIJKLMNOPQRSTUVWXYZ")
TEMPLATE = (  # evaluate.py:231-236
    "You should first provide a reasoning process, then provide a single option "
    "(A, B, C or D) as the final answer. "
    "The reasoning process and the answer are enclosed within <think></think> and "
    "<answer></answer> tags respectively."
)
TAIL_FALLBACK = False

OPTION_PATTERNS = [  # evaluate.py:289-310
    re.compile(p, REGEX_FLAGS)
    for p in [
        r"<answer>\s*(?P<value>.*?)\s*</answer>",
        r"<answer>\s*option\s+(?P<value>[A-D])(?=answer>)",
        r"</answer>\s*(?P<value>[A-D])\b",
        r"(?:final|correct\s+)?answer\s*(?:is|:)\s*(?:option\s*)?(?P<value>[A-D])\b",
        r"correct\s+path\s*(?:is|:)?\s*(?:option\s*)?(?P<value>[A-D])\b",
        r"correct\s+choice\s*(?:is|:)?\s*(?:option\s*)?(?P<value>[A-D])\b",
        r"option\s+(?P<value>[A-D])\b",
        r"choose\s+(?P<value>[A-D])\b",
        r"\\{1,2}boxed\{(?:\\text\{)?(?P<value>[A-D])",
    ]
]

LEGACY_FINAL_ANSWER_PATTERNS = [  # evaluate.py:313-325
    "<answer>", "Answer:", "Final answer", "final answer", "Final Answer", "the answer is",
    "The answer is", "correct answer", "Correct answer", "Correct Answer", "correct path",
]


def _legacy_extract_option_answer(response):  # evaluate.py:388-416
    if not response:
        return None
    text = response.strip()
    if not text:
        return None
    matches = []
    if len(text) == 1:
        matches = re.findall(r"[A-D]", text)
    else:
        for marker in LEGACY_FINAL_ANSWER_PATTERNS:
            if marker in text:
                matches = re.findall(r"\b([A-D])\b", text.split(marker)[-1].strip().split(".")[0])
                if matches:
                    break
    if not matches:
        return None
    unique = {m for m in matches}
    if len(unique) == 1:
        return unique.pop()
    return None


def _cleanup_answer(value):  # evaluate.py:419-460, option branch
    if value is None:
        return None
    value = value.strip()
    matches = re.findall(r"\b([A-D])\b", value)
    if len(matches) == 1:
        return matches[0]
    return None


def fallback_option_answer(response):  # evaluate.py:463-466
    tail = "\n".join(response.strip().splitlines()[-3:])
    matches = re.findall(r"\b([A-D])\b", tail, re.IGNORECASE)
    return matches[-1].upper() if matches else None


def _find_answers_for_patterns(patterns_list, response):  # evaluate.py:475-522, option branch
    found_answers = set()
    for pattern in patterns_list:
        pattern_specific_answers = set()
        for match in pattern.finditer(response):
            try:
                raw_value = match.group("value")
            except (IndexError, KeyError):
                raw_value = match.group(1) if match.groups() else match.group(0)
            cleaned = _cleanup_answer(raw_value)
            if cleaned:
                pattern_specific_answers.add(cleaned)
        if pattern_specific_answers:
            found_answers.update(pattern_specific_answers)
            break
    return found_answers


def extract_answer(response, allow_tail_fallback=TAIL_FALLBACK):  # evaluate.py:525-564, no extra patterns
    if not response:
        return None
    legacy_answer = _legacy_extract_option_answer(response)
    if legacy_answer:
        return legacy_answer
    std_answers = _find_answers_for_patterns(OPTION_PATTERNS, response)
    if len(std_answers) == 1:
        return std_answers.pop()
    if len(std_answers) > 1:
        return None
    if not allow_tail_fallback:
        return None
    return fallback_option_answer(response)


class SpatialVizBench(MCAdapter):
    template = "<answer>{}</answer>"

    def load(self):
        rows = hf_rows("PLM-Team/Spatial-Visualization-Benchmark", "default", "test")
        out = []
        for r in rows:
            # evaluate.py:362-379 (format_input_text)
            text = TEMPLATE.strip() + "\nQuestion: " + r["Question"].strip()
            text += "\nChoices: " + "\n".join(f"{OPTION_LABELS[i]}. {c}" for i, c in enumerate(r["Choices"]))
            item_id = f"{r['Category']}-{r['Task']}-{r['Level']}-{r['Image_id']}"  # evaluate.py:680-685
            out.append(self.task(item_id, text, list(r["Choices"]), r["Answer"], task=r["Task"]))
        return out

    def extract(self, text: str) -> str | None:
        # run_model_for_item :643-653 stores FinalAnswer or the raw Response; get_answer :1043-1059
        # re-extracts from FinalAnswer, then falls back to Response.
        final_answer = extract_answer(text, TAIL_FALLBACK)
        predicted = None
        if final_answer:
            predicted = extract_answer(str(final_answer).strip(), TAIL_FALLBACK)
        if predicted is None and not final_answer:
            predicted = extract_answer(text.split("<｜end of sentence｜>")[0], TAIL_FALLBACK)
        return None if predicted is None else str(predicted).strip()


def adapter() -> SpatialVizBench:
    return SpatialVizBench()
