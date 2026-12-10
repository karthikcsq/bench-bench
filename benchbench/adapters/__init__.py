"""Per-benchmark adapters connecting items and graders to exploit probes.

Each module exposes a factory returning an object that satisfies probes.Adapter.
Reference it from a benchmark card as `adapter: benchbench.adapters.<module>:adapter`.
"""
