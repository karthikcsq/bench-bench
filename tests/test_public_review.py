"""Check Git's copy, even when the local reviewer has filled in the form."""
import json
import subprocess
import sys


def check_packets(revision):
    for filename in ("sample.json", "round-two.json"):
        raw = subprocess.check_output(["git", "show", f"{revision}:review/people/{filename}"])
        for row in json.loads(raw)["rows"]:
            if any(row.get(key) for key in ("person", "person_note", "reviewer")):
                raise ValueError(f"Private review answers in {filename}. Keep responses in data/review/.")


def test_no_private_answers_in_public_packets():
    check_packets("HEAD")


if __name__ == "__main__":
    check_packets("" if "--staged" in sys.argv else "HEAD")
