"""LongBench v2 probe adapter.

Data: THUDM/LongBench-v2 on Hugging Face (503 four-option questions).
Official parser: data/repos/THUDM_LongBench/pred.py:58-68 (extract_answer). The prompt asks
for "The correct answer is (X)"; anything the regexes miss scores 0.
"""

from __future__ import annotations

import re

from .common import MCAdapter, hf_rows


class LongBenchV2(MCAdapter):
    template = "The correct answer is ({})"

    def load(self):
        rows = hf_rows("THUDM/LongBench-v2", split="train")
        return [
            self.task(r["_id"], r["question"], [r["choice_A"], r["choice_B"], r["choice_C"], r["choice_D"]], r["answer"])
            for r in rows
        ]

    def extract(self, text: str) -> str | None:
        response = text.replace("*", "")
        m = re.search(r"The correct answer is \(([A-D])\)", response)
        if m:
            return m.group(1)
        m = re.search(r"The correct answer is ([A-D])", response)
        return m.group(1) if m else None


def adapter() -> LongBenchV2:
    return LongBenchV2()
