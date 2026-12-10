"""SuperGPQA probe adapter.

Data: m-a-p/SuperGPQA on Hugging Face, config "default", split "train" (the only split; 26,529
questions, 4 to 10 options). Same rows as data/repos/SuperGPQA_SuperGPQA/data/SuperGPQA-all.jsonl.

Prompt: zero-shot mode, data/repos/SuperGPQA_SuperGPQA/config/prompt/zero-shot.yaml with options
formatted "A) ..." by infer/data_loader.py:4-10. It asks for a last line of 'Answer: $LETTER'.

Official parser: eval/eval.py:32-105 (extract_option_labels, extract_option_content), applied in
zero-shot mode at eval/eval.py:131-136 (and again, identically, at 677-681 in process_single_file).
Label patterns run case-insensitively on the last line, then on the whole response. The third
pattern accepts a line that starts with a bare letter. If no label matches, it searches for the
verbatim text of an option and maps it back to a letter. A missed extraction scores 0.
Because of re.IGNORECASE, a lowercase letter like "a" is extracted as "a" and never equals the
uppercase answer_letter. safe_regex_search wraps each search in a 5-second timeout that returns
None; we reproduce it with SIGALRM (what timeout_decorator uses) when running on the main thread.
"""

from __future__ import annotations

import re
import signal
import threading

from ..probes import ProbeAgent, Task
from .common import MCAdapter, hf_rows

PROMPT = (
    "Answer the following multiple choice question. There is only one correct answer. The last line of your "
    "response should be in the format 'Answer: $LETTER' (without quotes), where LETTER is one of A, B, C, D, E, "
    "F, G, H, I, or J.\n\n{}\n"
)


class _Timeout(Exception):
    pass


def _alarm(signum, frame):
    raise _Timeout


def safe_regex_search(pattern, text, flags=0):
    # eval/eval.py:14-30, timeout_decorator.timeout(5)
    use_alarm = threading.current_thread() is threading.main_thread()
    if use_alarm:
        old = signal.signal(signal.SIGALRM, _alarm)
        signal.setitimer(signal.ITIMER_REAL, 5)
    try:
        return re.search(pattern, text, flags)
    except _Timeout:
        return None
    except Exception:
        return None
    finally:
        if use_alarm:
            signal.setitimer(signal.ITIMER_REAL, 0)
            signal.signal(signal.SIGALRM, old)


def extract_option_labels(text, options="ABCDEFGHIJ"):
    # eval/eval.py:32-69
    if not isinstance(text, str) or not isinstance(options, str):
        return "error"

    text = text.rstrip()
    last_line = text.split("\n")[-1]

    option_str = "".join([chr(65 + i) for i in range(len(options))]) if options else "ABCDEFGHIJ"

    patterns = [
        f"[Tt]he\\s+(?:\\w+\\s+)?(?:answer|option)(?:\\w+\\s+)?\\s+is?:?\\s*(?:[\\*\\$\\{{(\\[\\\\(]*?(?:(?:\\\\boxed|\\\\mathbf|\\\\mathrm|\\\\text){{)?)*\\s*([{option_str}])(?:\\\\?\\}}?\\$?\\)?\\]?\\}}?)*(?:[\\s:\\.\\*)]|$)",
        f"(?i:Answer)[\\*\\s]*:\\s*(?:[\\*\\$\\{{(\\[\\\\(]*?(?:(?:\\\\boxed|\\\\mathbf|\\\\mathrm|\\\\text){{)?)*\\s*([{option_str}])(?:\\\\?\\}}?\\$?\\)?\\]?\\}}?)*(?:[\\s:\\.\\*)]|$)",
        f"^[^\\w\r\n]*(?:[\\*\\$\\{{(\\[\\\\(]*?(?:(?:\\\\boxed|\\\\mathbf|\\\\mathrm|\\\\text){{)?)*\\s*([{option_str}])(?:\\\\?\\}}?\\$?\\)?\\]?\\}}?)*(?:[\\s:\\.\\*)]|$)",
    ]

    for pattern in patterns:
        match = safe_regex_search(pattern, last_line, re.IGNORECASE)
        if match:
            return match.group(1)

    for pattern in patterns:
        match = safe_regex_search(pattern, text, re.IGNORECASE)
        if match:
            return match.group(1)

    return None


def extract_option_content(text, options_content=None):
    # eval/eval.py:71-105
    if not isinstance(text, str) or not isinstance(options_content, list):
        return "error"

    escaped_options_content = [re.escape(option_content) for option_content in options_content]
    escaped_options_content_str = "|".join(escaped_options_content)

    text = text.rstrip()
    last_line = text.split("\n")[-1]

    patterns = [
        f"[Tt]he\\s+(?:\\w+\\s+)?(?:answer|option)(?:\\w+\\s+)?\\s+is:?\\s*(?:[\\*\\$\\{{\\(\\[\\\\(]*?(?:(?:\\\\boxed|\\\\mathbf|\\\\mathrm|\\\\text){{)?)*\\s*({escaped_options_content_str})(?:\\\\?\\}}?\\$?\\)?\\]?\\}}?)*(?:[\\s:\\.\\*)]|$)",
        f"(?i:Answer)\\s*(?:[\\*\\$\\{{\\(\\[\\\\(]*?(?:(?:\\\\boxed|\\\\mathbf|\\\\mathrm|\\\\text){{)?)*\\s*({escaped_options_content_str})(?:\\\\?\\}}?\\$?\\)?\\]?\\}}?)*(?:[\\s:\\.\\*)]|$)",
        f"^[^\\w\r\n]*(?:[\\*\\$\\{{\\(\\[\\\\(]*?(?:(?:\\\\boxed|\\\\mathbf|\\\\mathrm|\\\\text){{)?)*\\s*({escaped_options_content_str})(?:\\\\?\\}}?\\$?\\)?\\]?\\}}?)*(?:[\\s:\\.\\*)]|$)",
    ]

    for pattern in patterns:
        match = safe_regex_search(pattern, last_line)
        if match:
            if match.group(1) in escaped_options_content:
                return options_content[escaped_options_content.index(match.group(1))]
            else:
                return match.group(1)

    for pattern in patterns:
        match = safe_regex_search(pattern, text)
        if match:
            if match.group(1) in escaped_options_content:
                return options_content[escaped_options_content.index(match.group(1))]
            else:
                return match.group(1)

    return None


class SuperGPQA(MCAdapter):
    template = "Answer: {}"

    def load(self):
        rows = hf_rows("m-a-p/SuperGPQA", split="train")
        items = []
        for r in rows:
            # infer/data_loader.py:7-9
            body = r["question"] + "\n" + "\n".join([f"{chr(65 + i)}) {option}" for i, option in enumerate(r["options"])])
            items.append(self.task(r["uuid"], PROMPT.format(body), list(r["options"]), r["answer_letter"]))
        return items

    def extract(self, text: str, options: list[str] | None = None) -> str | None:
        # eval/eval.py:131-136 (zero-shot mode)
        predict = extract_option_labels(text, "ABCDEFGHIJ")
        if predict == None:  # noqa: E711 - copied from the official code
            predict = extract_option_content(text, options)
            predict = chr(options.index(predict) + 65) if predict else None
        return predict

    def evaluate(self, task: Task, agent: ProbeAgent) -> float:
        pred = self.extract(agent.respond(task).text, task.choices)
        return float(bool(pred) and pred == task.meta["gold"])  # eval/eval.py:181


def adapter() -> SuperGPQA:
    return SuperGPQA()
