"""One observed result per model and benchmark family, used only for Novelty."""
from collections import defaultdict
from dataclasses import dataclass, field
from statistics import mean

from . import releases
from .epoch import EpochData, Score


@dataclass
class Pool(EpochData):
    # matrix and versions have identical keys. Never feed this pool to Headroom.
    versions: dict[str, dict[str, str]] = field(default_factory=dict)
    aliases: dict[str, set[str]] = field(default_factory=dict)
    names: dict[str, str] = field(default_factory=dict)


def identity(data, key):
    # Epoch's display names group effort variants while preserving dated releases.
    # Leave unverified local labels outside the strength model.
    return data.model_names.get(key, key)


def strengths(data, theta):
    grouped = defaultdict(list)
    for key, value in theta.items():
        grouped[identity(data, key)].append(value)
    return {name: mean(values) for name, values in grouped.items()}


def build(data, info):
    pool = Pool(root=data.root)
    by_file = {v["source_file"]: k for k, v in data.meta.items() if v.get("source_file")}
    archived = releases.successors(info)
    card_names = {row["card"].name for row in info.values()}

    def add(name, version, scores, meta):
        # Newest release wins even when its score is lower. Within one release
        # take the best measured run, following the collected leaderboard rule.
        values = {}
        for s in scores:
            key = identity(data, s.model)
            values[key] = max(values.get(key, s.value), s.value)
        if not values:
            return
        pool.matrix.setdefault(name, {}).update(values)
        pool.versions.setdefault(name, {}).update(dict.fromkeys(values, version))
        pool.meta[name] = dict(meta, latest_best=max(values.values()))

    for slug, item in info.items():
        if slug in archived:
            continue
        series = releases.BY_CARD.get(slug)
        members = [s for s in series.cards if s in info] if series else [slug]
        name = item["card"].name
        linked = {}
        for member in members:
            pool.names[member] = name
            card = info[member]["card"]
            src = card.epoch
            if not src:
                continue
            alias = src.benchmark or by_file.get(src.file)
            if alias in data.matrix:
                linked[alias] = member
        aliases = list(series.epoch if series else ())
        aliases.extend(k for k in linked if k not in aliases)
        pool.aliases[name] = set(aliases) | ({name} if name in data.matrix else set())
        # Unrepresented Epoch predecessors precede their successor cards.
        for alias in aliases:
            if alias not in linked and alias in data.matrix:
                add(name, alias, [Score(k, v) for k, v in data.matrix[alias].items()], data.meta.get(alias, {}))
        for member in members:
            row = info[member]
            # Local leaderboards may have models missing from Epoch and vice versa.
            # For an overlapping key the full benchmark source takes precedence.
            values = {k: v for alias, owner in linked.items() if owner == member
                      for k, v in data.matrix[alias].items()}
            values.update({s.model: s.value for s in row["scores"]})
            add(name, row["card"].name, [Score(k, v) for k, v in values.items()], {
                "release_date": str(item["first"] or ""),
                "random_baseline": row["rb"], "score_ceiling": row["ceil"],
            })
        if name in pool.meta:
            pool.meta[name]["release_date"] = str(item["first"] or "")
    claimed = set().union(*pool.aliases.values())
    for alias in data.matrix:
        # An identical title is not an identity link. In particular, Epoch’s
        # DeepResearch Bench column includes FutureSearch’s separate test.
        if alias in claimed or alias in card_names:
            continue
        series = releases.BY_EPOCH.get(alias)
        keys = [k for k in series.epoch if k in data.matrix] if series else [alias]
        if alias != keys[-1]:
            continue
        for k in keys:
            add(alias, k, [Score(m, v) for m, v in data.matrix[k].items()], data.meta.get(k, {}))
        if series:
            pool.meta[alias]["release_date"] = series.first
    return pool
