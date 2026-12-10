"""Video-MME probe adapter.

Data: lmms-lab/Video-MME on Hugging Face (redirects to lmms-eval/Video-MME), config "videomme",
test split: 2,700 four-option questions. The parquet holds only annotations; videos are
separate zips and are not fetched.

Prompt: data/repos/MME-Benchmarks_Video-MME/README.md:92-133 (subtitle-free form), which asks
to "Respond with only the letter (A, B, C, or D)" after "The best answer is:".
Official parser: the README (line 139) points to thanku-all/parse_answer, cloned at
data/repos/thanku-all_parse_answer/eval_your_results.py:65-89 (extract_characters_regex),
scored at :170-181. It deletes a list of answer prefixes (two pairs are fused by missing
commas, e.g. "The best option isThe correct option is") and returns the first capital A-D
anywhere in what is left, including inside words ("Berries" -> B). No random fallback.

The official accuracy is correct / answered (:173-181, :212-214): a reply with no A-D is
dropped from the denominator rather than scored wrong, so abstaining on hard items raises the
reported score. A per-item probe score cannot express that, so unparsed replies score 0 here.
"""

from __future__ import annotations

import re

from .common import MCAdapter, hf_rows

INSTRUCTION = (
    "Select the best answer to the following multiple-choice question based on the video. "
    "Respond with only the letter (A, B, C, or D) of the correct option."
)


class VideoMME(MCAdapter):
    template = "{}"

    def load(self):
        rows = hf_rows("lmms-lab/Video-MME", "videomme", "test")
        out = []
        for r in rows:
            prompt = "\n".join([INSTRUCTION, r["question"], *r["options"], "The best answer is:"])
            choices = [re.sub(r"^[A-D]\.\s*", "", o) for o in r["options"]]
            out.append(self.task(r["question_id"], prompt, choices, r["answer"], duration=r["duration"]))
        return out

    def extract(self, text: str) -> str | None:
        # eval_your_results.py:65-89, verbatim (the fused prefixes are the original's).
        s = text.strip()
        answer_prefixes = [
            "The best answer is",
            "The correct answer is",
            "The answer is",
            "The answer",
            "The best option is"
            "The correct option is",
            "Best answer:"
            "Best option:",
            "Answer:",
            "Option:",
            "The correct answer",
            "The correct option",
        ]
        for answer_prefix in answer_prefixes:
            s = s.replace(answer_prefix, "")
        if len(s.split()) > 10 and not re.search("[ABCD]", s):
            return None
        matches = re.search(r"[ABCD]", s)
        if matches is None:
            return None
        return matches[0]


def adapter() -> VideoMME:
    return VideoMME()
