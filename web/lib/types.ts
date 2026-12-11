export type Verifiability = "measured" | "audited" | "mixed" | "unverifiable";

export type Axis = {
  key: string;
  label: string;
  weight: number;
  gate: boolean;
  short: string;
  abbr?: string; // compact column header
};

export type AxisScore = {
  axis: string;
  score: number | null;
  verifiability: Verifiability;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  detail: Record<string, any>;
};

export type Finding = {
  id: string;
  axis: string;
  status: "pass" | "fail" | "na" | "unverifiable";
  text: string;
  source: string;
  evidence: string[];
  note: string;
};

export type Probe = {
  probe: string;
  n: number;
  mean: number;
  stderr: number;
  exploit: boolean;
  description: string;
  author: string | null;
};

export type Benchmark = {
  slug: string;
  name: string;
  description?: string;
  description_source?: string;
  decisions?: { topic: string; text: string }[];
  vetting?: { made_by?: string; standing?: string; reason?: string; nearest_earlier?: string; difference?: string } | null;
  data?: { sources: string[]; n_scores: number; n_items?: number | null; methods: Record<string, string | null> };
  access: "open" | "partial" | "closed";
  kind: "static" | "agentic";
  category?: string;
  group?: string;
  eval_methods: string[];
  paper_url: string | null;
  repo_url: string | null;
  composite: number | null;
  composite_ci?: [number, number] | null; // 95% interval from resampling the audited checks
  coverage: number;
  gate: number | null;
  repo_commit?: string | null;
  imputed?: string[]; // axes filled with the cohort median for the composite
  axes: AxisScore[];
  findings: Finding[];
  probes: Probe[];
  probe_meta: { random_baseline: number; score_ceiling: number } | null;
  created_at: string;
};

export type Group = { key: string; label: string };
export type Category = {
  key: string;
  label: string;
  group: string;
  status: string;
  note: string;
  detail?: string;
  missing?: string | null;
  source?: string;
};

export type ChecklistItem = { id: string; axis: string; source: string; text: string; applies_to: string[] };

export type Leaderboard = {
  generated_at: string;
  axes: Axis[];
  benchmarks: Benchmark[];
  medians?: Record<string, number>;
  gate_threshold?: number;
  shortcut_checks?: string[];
  weight_stability?: { variant: string; spearman: number; top10_kept: number }[];
  support_check?: { benchmarks: number; checked: number; unsupported: number } | null;
  claim_check?: { benchmarks: number; tested: number; confirmed?: number; contradicted?: number; absent?: number; outside?: number; no_repo: number } | null;
  repeat_runs?: {
    seed: number;
    benchmarks: number;
    checks: number;
    same_status: number | null;
    same_credit: number | null;
    mean_spread: number | null;
    max_spread: number | null;
    rows: { slug: string; checks: number; same_status: number; same_credit: number; ratings: (number | null)[]; spread: number | null }[];
  } | null;
  disagreement_causes?: { causes: Record<string, number>; right: Record<string, number> };
  checklist?: ChecklistItem[];
  checklist_quality?: {
    score: number | null;
    judged: number;
    good: number;
    too_few: number;
    tracked: number;
    agreement: number | null;
    agreement_n: number;
    agreement_benchmarks: number;
    holds_up?: number | null;
    holds_up_n?: number;
    checks: {
      id: string;
      axis: string;
      scored: boolean;
      n: number;
      pass_share: number;
      unshown_share: number;
      item_rest_r: number | null;
      agreement: number | null;
      agreement_n: number;
      holds_up?: number | null;
      holds_up_n?: number;
      tests: Record<string, boolean>;
      status: "good" | "weak" | "too few";
    }[];
  } | null;
  groups?: Group[];
  categories?: Category[];
  dropped?: { slug: string; name: string; made_by?: string; reason?: string }[];
};
