import type { Benchmark, Leaderboard } from "./types";

export type CheckStat = {
  id: string;
  axis: string;
  text: string;
  pass: Benchmark[];
  fail: Benchmark[];
  unshown: Benchmark[];
  na: number;
  n: number; // benchmarks the check applies to
  share: number; // passing share of n
};

/** Pass, fail and not-shown counts for every checklist item across all audited benchmarks. */
export function checkStats(data: Leaderboard): CheckStat[] {
  return (data.checklist ?? []).map((c) => {
    const s: CheckStat = { id: c.id, axis: c.axis, text: c.text, pass: [], fail: [], unshown: [], na: 0, n: 0, share: 0 };
    for (const b of data.benchmarks) {
      const f = b.findings?.find((x) => x.id === c.id);
      if (!f) continue;
      if (f.status === "pass") s.pass.push(b);
      else if (f.status === "fail") s.fail.push(b);
      else if (f.status === "unverifiable") s.unshown.push(b);
      else s.na += 1;
    }
    s.n = s.pass.length + s.fail.length + s.unshown.length;
    s.share = s.n ? s.pass.length / s.n : 0;
    return s;
  });
}

/** Benchmarks with at least one shortcut check failed where the shortcut was shown to work. */
export function withShortcut(data: Leaderboard): Benchmark[] {
  return data.benchmarks.filter(
    (b) => (b.axes.find((a) => a.axis === "outcome_validity")?.detail?.shortcuts?.failed ?? []).length > 0,
  );
}
