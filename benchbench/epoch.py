"""Download and read Epoch AI's public benchmark data (CC BY 4.0, https://epoch.ai/benchmarks)."""

from __future__ import annotations

import csv
import io
import json
import urllib.request
import zipfile
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

from .models import EpochSource
from .rubric import DATA_DIR

EPOCH_URL = "https://epoch.ai/data/benchmark_data.zip"
EPOCH_DIR = DATA_DIR / "epoch"
MATRIX_FILE = "epoch_capabilities_index/processed_data_for_eci.csv"


@dataclass
class Score:
    model: str
    value: float
    release: date | None = None
    stderr: float | None = None


@dataclass
class EpochData:
    """Model-by-benchmark scores plus per-benchmark metadata."""

    root: Path
    matrix: dict[str, dict[str, float]] = field(default_factory=dict)  # benchmark -> model -> score
    model_dates: dict[str, date] = field(default_factory=dict)
    meta: dict[str, dict] = field(default_factory=dict)
    name_to_key: dict[str, str] = field(default_factory=dict)  # plain model name -> matrix model key
    model_names: dict[str, str] = field(default_factory=dict)  # version key -> public name

    def scores(self, source: EpochSource) -> list[Score]:
        """Scores for one benchmark, from the matrix or a per-benchmark CSV."""
        if source.benchmark:
            values = self.matrix.get(source.benchmark, {})
            stderrs = self._stderrs_for(source.benchmark)
            return [
                Score(m, v, self.model_dates.get(m), stderrs.get(m)) for m, v in values.items()
            ]
        if source.file and source.column:
            return self._scores_from_file(source)
        return []

    def _stderrs_for(self, benchmark: str) -> dict[str, float]:
        m = self.meta.get(benchmark) or {}
        f = m.get("source_file")
        if not f or not (self.root / f).exists():
            return {}
        out = {}
        for row in _read_csv(self.root / f):
            se = _num(row.get("stderr"))
            if se is not None and row.get("Model version"):
                out[row["Model version"]] = se
        return out

    def _scores_from_file(self, source: EpochSource) -> list[Score]:
        path = self.root / source.file
        if not path.exists():
            return []
        best: dict[str, Score] = {}
        for row in _read_csv(path):
            model = row.get("Model version")
            v = _num(row.get(source.column))
            if not model or v is None:
                continue
            se = _num(row.get(source.stderr_column)) if source.stderr_column else None
            se = se / source.scale if se is not None else None
            v = v / source.scale
            if source.lower_is_better:
                v = 1.0 - v
            if row.get("Name"):
                self.model_names.setdefault(model, row["Name"])
            s = Score(model, v, _date(row.get("Release date")), se)
            if model not in best or s.value > best[model].value:
                best[model] = s
        return list(best.values())


def download(dest: Path = EPOCH_DIR, url: str = EPOCH_URL) -> dict:
    """Fetch the zip if it changed. Returns {"changed": bool, "etag": ...}."""
    dest.mkdir(parents=True, exist_ok=True)
    state_path = dest / "state.json"
    state = json.loads(state_path.read_text()) if state_path.exists() else {}
    req = urllib.request.Request(url, headers={"User-Agent": "benchbench/0.1"})
    if state.get("etag"):
        req.add_header("If-None-Match", state["etag"])
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            body = resp.read()
            etag = resp.headers.get("ETag") or resp.headers.get("Last-Modified")
    except urllib.error.HTTPError as e:
        if e.code == 304:
            return {"changed": False, "etag": state.get("etag")}
        raise
    with zipfile.ZipFile(io.BytesIO(body)) as z:
        for name in z.namelist():
            target = (dest / "raw" / name).resolve()
            if not str(target).startswith(str((dest / "raw").resolve())):
                raise ValueError(f"unsafe path in zip: {name}")
        z.extractall(dest / "raw")
    state = {"etag": etag, "url": url}
    state_path.write_text(json.dumps(state))
    return {"changed": True, "etag": etag}


def load(root: Path = EPOCH_DIR / "raw") -> EpochData:
    if not (root / MATRIX_FILE).exists():
        raise FileNotFoundError(f"Epoch data missing at {root}. Run `benchbench data`.")
    data = EpochData(root=root)
    for row in _read_csv(root / "benchmark_metadata.csv"):
        data.meta[row["benchmark"]] = row
    counts: dict[tuple[str, str], int] = {}
    for row in _read_csv(root / MATRIX_FILE):
        v = _num(row.get("performance"))
        if v is None:
            continue
        model = row["model_version"] or row["model"]
        data.matrix.setdefault(row["benchmark"], {})[model] = v
        d = _date(row.get("date"))
        if d:
            data.model_dates[model] = d
        if row.get("Model"):
            data.model_names[model] = row["Model"]
            counts[(row["Model"], model)] = counts.get((row["Model"], model), 0) + 1
    # For each plain model name, the matrix key with the most benchmark results.
    best: dict[str, tuple[int, str]] = {}
    for (name, key), n in counts.items():
        if name not in best or n > best[name][0]:
            best[name] = (n, key)
    data.name_to_key = {name: key for name, (n, key) in best.items()}
    return data


def _read_csv(path: Path):
    with path.open(newline="", encoding="utf-8") as f:
        yield from csv.DictReader(f)


def _num(s) -> float | None:
    try:
        x = float(s)
    except (TypeError, ValueError):
        return None
    return x if x == x else None  # drop NaN


def _date(s) -> date | None:
    try:
        return date.fromisoformat(str(s)[:10])
    except ValueError:
        return None
