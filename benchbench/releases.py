"""Known lineages. Card slugs and Epoch series are ordered oldest to newest.
The first public release dates only govern priority for Novelty.
"""
from dataclasses import dataclass
from datetime import date


@dataclass(frozen=True)
class Series:
    first: str
    source: str
    cards: tuple[str, ...]
    epoch: tuple[str, ...] = ()


ARXIV = "https://arxiv.org/abs/"
EPOCH = "https://epoch.ai/benchmarks"
SERIES = (
    Series("2026-04-16", "https://www.frontierswe.com/blog/v1", ("frontierswe",), ("FrontierSWE",)),
    Series("2026-04-20", "https://zapier.com/blog/introducing-automationbench/", ("automationbench",)),
    Series("2026-06-14", "https://agents-last-exam.org/blogs/job-ready-agents", ("agents-last-exam",)),
    # Public introductions for cards without a release field. Keep these
    # priority dates separate from the release used to measure drift.
    Series("2023-05-04", ARXIV + "2305.03111", ("bird",)),
    Series("2025-12-09", "https://deepmind.google/blog/facts-benchmark-suite-systematically-evaluating-the-factuality-of-large-language-models/", ("facts-leaderboard",)),
    Series("2025-12-16", "https://openai.com/index/frontierscience/", ("frontierscience",)),
    Series("2023-11-21", ARXIV + "2311.12983", ("gaia",)),
    Series("2025-11-03", ARXIV + "2511.01846", ("imo-proofbench",)),
    Series("2025-02-14", ARXIV + "2502.10517", ("kernelbench",)),
    Series("2025-01-30", ARXIV + "2501.18362", ("medxpertqa",)),
    Series("2024-10-09", ARXIV + "2410.07095", ("mle-bench",)),
    Series("2025-04-14", ARXIV + "2504.10356", ("multiloko",)),
    Series("2024-09-19", ARXIV + "2409.12640", ("openai-mrcr",)),
    Series("2025-02-20", ARXIV + "2502.14739", ("supergpqa",)),
    Series("2025-02-17", ARXIV + "2502.12115", ("swe-lancer",)),
    Series("2023-07-25", ARXIV + "2307.13854", ("webarena",)),
    Series("2025-05-19", "https://www.tbench.ai/news/announcement",
           ("terminal-bench", "terminal-bench-4-1"), ("Terminal Bench",)),
    Series("2024-04-11", ARXIV + "2404.07972", ("osworld", "osworld-2"), ("OSWorld", "OSWorld 2.0")),
    Series("2019-11-05", ARXIV + "1911.01547", ("arc-agi-2", "arc-agi-3"), ("ARC-AGI", "ARC-AGI-2")),
    Series("2024-06-17", ARXIV + "2406.12045", ("tau-bench", "tau2-bench")),
    Series("2026-06-08", "https://cognition.com/blog/frontier-code", ("frontiercode",), ("FrontierCode",)),
    Series("2024-11-07", ARXIV + "2411.04872", ("frontiermath",),
           ("FrontierMath-2025-02-28-Private", "FrontierMath-Tiers-1-3-v2-Private")),
    Series("2025-07-11", EPOCH, (), ("FrontierMath-Tier-4-2025-07-01-Private", "FrontierMath-Tier-4-v2-Private")),
    Series("2025-01-16", EPOCH, (), ("WeirdML", "WeirdML v3")),
    Series("2024-03-13", "https://github.com/EQ-bench/EQ-Bench/commit/a908e1b0153f4a32c65e271dca81fa6891b68ce2",
           ("eq-bench-creative-writing",)),
    Series("2023-08-28", ARXIV + "2308.14508", ("longbench-v2",)),
    Series("2023-06-09", ARXIV + "2306.06070", ("mind2web-2",)),
    Series("2024-07-14", ARXIV + "2407.10362", ("labbench2",)),
    Series("2025-06-11", ARXIV + "2506.21558", ("btf-3",), ("BTF-3",)),
    Series("2025-09-24", ARXIV + "2509.25229", ("blueprint-bench-2",), ("Blueprint-Bench 2",)),
    Series("2024-10-30", "https://openai.com/index/introducing-simpleqa/", ("simpleqa-verified",), ("SimpleQA Verified",)),
    Series("2023-10-10", ARXIV + "2310.06770", ("swe-bench-verified",), ("SWE-Bench verified",)),
    Series("2023-11-27", ARXIV + "2311.16502", ("mmmu-pro",)),
    Series("2024-10-24", ARXIV + "2410.19168", ("mmau-pro",)),
    Series("2020-09-07", ARXIV + "2009.03300", ("mmlu-pro",), ("MMLU",)),
    Series("2025-05-12", "https://openai.com/index/healthbench/", ("healthbench-professional",)),
)
BY_CARD = {slug: series for series in SERIES for slug in series.cards}
BY_EPOCH = {name: series for series in SERIES for name in series.epoch}


def priority(slug, fallback):
    return date.fromisoformat(BY_CARD[slug].first) if slug in BY_CARD else fallback


def successors(slugs):
    result = {}
    for series in SERIES:
        present = [slug for slug in series.cards if slug in slugs]
        for slug in present[:-1]:
            result[slug] = present[-1]
    return result
