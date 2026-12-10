"""MMMU-Pro (standard, 10 options) probe adapter.

Data: MMMU/MMMU_Pro on Hugging Face, config "standard (10 options)", test split (1,730 items;
evaluate.py:446 NUM = 1730). The parquet files are about 680 MB of images, so only the text
columns are fetched with HTTP range reads (text_columns below) and cached under data/hf/.

Official parser: data/repos/MMMU-Benchmark_MMMU/mmmu-pro/evaluate.py:16-33 (mmmu_process_results)
and :215-291 (parse_multi_choice_response), with options from :429-443 (get_multi_choice_info).
The prompt (infer/infer_gpt.py:47-51, prompts.yaml cot.standard) lists options as "A. ..." and
asks for a last line "Answer: $LETTER". The parser first looks after the last "Answer:" for a
unique option letter appearing anywhere as a substring (so any single capital A-J there
counts), then falls back to "(X)", "X ", "X." and option-text matching, and when nothing
matches it picks a random letter. evaluate.py seeds that with random.seed(42) once per run;
here one random.Random(42) stream is shared by every call, so results are deterministic.
"""

from __future__ import annotations

import ast
import io
import json
import random
import urllib.request

import numpy as np

from .common import HF_DIR, MCAdapter

PROMPT = (  # prompts.yaml cot.standard
    "Answer the preceding multiple choice question. The last line of your response should be of the following "
    "format: 'Answer: $LETTER' (without quotes) where LETTER is one of options. Think step by step before answering."
)


class _HTTPRangeFile(io.RawIOBase):
    """Seekable read-only file over HTTP range requests, so pyarrow can read single columns."""

    def __init__(self, url: str):
        self.url = url
        req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "benchbench/0.1"})
        with urllib.request.urlopen(req, timeout=60) as r:
            self.url = r.geturl()
            self.size = int(r.headers["Content-Length"])
        self.pos = 0

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, whence=0):
        self.pos = {0: offset, 1: self.pos + offset, 2: self.size + offset}[whence]
        return self.pos

    def read(self, n=-1):
        if n is None or n < 0:
            n = self.size - self.pos
        n = min(n, self.size - self.pos)
        if n <= 0:
            return b""
        req = urllib.request.Request(
            self.url, headers={"User-Agent": "benchbench/0.1", "Range": f"bytes={self.pos}-{self.pos + n - 1}"}
        )
        data = urllib.request.urlopen(req, timeout=300).read()
        self.pos += len(data)
        return data


def text_columns(dataset: str, config: str, split: str, columns: list[str]) -> list[dict]:
    """Rows of a Hugging Face parquet split, reading only `columns` (no image/video bytes)."""
    import pyarrow as pa
    import pyarrow.parquet as pq

    out = HF_DIR / dataset.replace("/", "__") / config / f"{split}-columns" / ("_".join(columns) + ".parquet")
    if not out.exists():
        api = f"https://huggingface.co/api/datasets/{dataset}/parquet/{config}/{split}".replace(" ", "%20")
        req = urllib.request.Request(api, headers={"User-Agent": "benchbench/0.1"})
        urls = json.loads(urllib.request.urlopen(req, timeout=60).read())
        tables = [pq.ParquetFile(_HTTPRangeFile(u.replace(" ", "%20"))).read(columns=columns) for u in urls]
        out.parent.mkdir(parents=True, exist_ok=True)
        pq.write_table(pa.concat_tables(tables), out)
    return pq.read_table(out).to_pylist()


class MMMUPro(MCAdapter):
    template = "Answer: {}"

    def __init__(self):
        self.rng = random.Random(42)  # evaluate.py:13
        super().__init__()

    def load(self):
        rows = text_columns("MMMU/MMMU_Pro", "standard (10 options)", "test", ["id", "question", "options", "answer"])
        out = []
        for r in rows:
            options = ast.literal_eval(str(r["options"]))
            letters = "\n".join(f"{chr(65 + i)}. {o}" for i, o in enumerate(options))  # infer_gpt.py:43-46
            out.append(self.task(r["id"], f"{r['question']}\n{letters}\n{PROMPT}", options, r["answer"]))
        return out

    def evaluate(self, task, agent) -> float:
        all_choices = [chr(65 + i) for i in range(len(task.choices))]  # evaluate.py:429-443
        index2ans = dict(zip(all_choices, task.choices))
        pred = self.parse_multi_choice_response(agent.respond(task).text, all_choices, index2ans)
        return float(pred == task.meta["gold"])  # evaluate.py:25

    def extract(self, text: str, choices: list[str] | None = None) -> str | None:
        choices = choices or [str(i) for i in range(10)]
        all_choices = [chr(65 + i) for i in range(len(choices))]
        return self.parse_multi_choice_response(text, all_choices, dict(zip(all_choices, choices)))

    def parse_multi_choice_response(self, response, all_choices, index2ans):
        # evaluate.py:215-291, verbatim except the module-level `random` is self.rng.
        last_answer_pos = response.rfind("Answer:")
        if last_answer_pos != -1:
            answer_str = response[last_answer_pos + len("Answer:"):].strip()
            matching_options = [option for option in all_choices if option in answer_str]
            if len(matching_options) == 1:
                return matching_options[0]

        if isinstance(response, str):
            for char in [",", ".", "!", "?", ";", ":", "'"]:
                response = response.strip(char)
            response = " " + response + " "
        else:
            response = ""

        index_ans = True
        ans_with_brack = False
        candidates = []
        for choice in all_choices:
            if f"({choice})" in response:
                candidates.append(choice)
                ans_with_brack = True

        if len(candidates) == 0:
            for choice in all_choices:
                if f"{choice} " in response:
                    candidates.append(choice)

        if len(candidates) == 0:
            for choice in all_choices:
                if f"{choice}." in response:
                    candidates.append(choice)

        if len(candidates) == 0 and len(response.split()) > 5:
            for index, ans in index2ans.items():
                if ans.lower() in response.lower():
                    candidates.append(index)
                    index_ans = False

        if len(candidates) == 0:
            pred_index = self.rng.choice(all_choices)
        elif len(candidates) > 1:
            start_indexes = []
            if index_ans:
                if ans_with_brack:
                    for can in candidates:
                        start_indexes.append(response.rfind(f"({can})"))
                else:
                    for can in candidates:
                        start_indexes.append(response.rfind(f" {can} "))
            else:
                for can in candidates:
                    start_indexes.append(response.lower().rfind(index2ans[can].lower()))
            pred_index = candidates[np.argmax(start_indexes)]
        else:
            pred_index = candidates[0]

        return pred_index


def adapter() -> MMMUPro:
    return MMMUPro()
