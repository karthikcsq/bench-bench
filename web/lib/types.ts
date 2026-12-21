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

export type ModelScore = {
  model: string;
  source: string;
  version?: string;
  released?: string;
  stderr?: number;
  score: number;
  strength: number | null;
  previous?: number;
  outside?: boolean;
  target_release?: string;
  peer_release?: string;
  peer?: number;
  residual?: number;
  peer_residual?: number;
};

export type Finding = {
  id: string;
  axis: string;
  status: "pass" | "fail" | "na" | "unverifiable";
  text: string;
  source: string;
  evidence: string[];
  note: string;
  documented_only?: boolean;
  flaw_shown?: boolean | null;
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
  superseded_by?: string;
  first_source?: string;
  slug: string;
  name: string;
  description?: string;
  description_source?: string;
  released?: string | null;
  audited_at?: string | null;
  audit_model?: string | null;
  decisions?: { topic: string; text: string; context?: "novelty" | "review" }[];
  improvements?: Improvement[];
  vetting?: { sources?: string[]; made_by?: string; standing?: string; reason?: string; nearest_earlier?: string; difference?: string } | null;
  data?: { sources: string[]; source_urls?: string[]; as_of?: string; n_scores: number; n_items?: number | null; methods: Record<string, string | null> };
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

export type ChecklistItem = { id: string; axis: string; source: string; text: string; applies_to: string[]; scored?: boolean; fix?: string };

/** A check the benchmark does not fully pass, with the change that would pass it and the Rating points gained. */
export type Improvement = {
  id: string;
  axis: string;
  status: "fail" | "unverifiable" | "documented_only";
  shortcut: boolean;
  scored: boolean;
  gain: number | null;
  fix: string;
  note: string | null;
};

export type SelfAuditRun = {
  model: string;
  repo_commit: string | null;
  version: string | null;
  audited_at: string;
  passed: number;
  decided: number;
  composite: number | null;
  composite_ci: [number, number] | null;
};

export type Leaderboard = {
  generated_at: string;
  axes: Axis[];
  benchmarks: Benchmark[];
  // Bench-Bench's own audit: a full report kept out of the rated set, plus every self-audit's Rating.
  self_audit?: { report: Benchmark; audits: SelfAuditRun[] } | null;
  sample_scores?: Record<string, ModelScore[]>;
  medians?: Record<string, number>;
  gate_threshold?: number;
  shortcut_checks?: string[];
  weight_stability?: { variant: string; spearman: number; top10_kept: number }[];
  support_check?: { benchmarks: number; checked: number; unsupported: number } | null;
  instrument?: {
    people?: { sampled: number; reviewed: number; agreement: number | null };
    baselines?: Record<string, number | null>;
    precision?: { by_checks: { share: number; checks: number; median_width: number }[]; min_detectable_difference: number; neighbour_pairs?: number; neighbours_separated?: number; pairs_separated: number };
    auditors?: { benchmarks: number; mean_gap: number; max_gap: number; spearman: number };
    clustered?: Record<string, { share: number; ci: [number, number]; n: number; groups: number }>;
    bias?: { paper_words_spearman: number; paper_benchmarks: number; anthropic_benchmarks: number; anthropic_gap: number | null; anthropic_gap_p: number | null };
    material?: { threshold: number; median_unshown: number; flagged: { slug: string; unshown: number }[] };
    human?: { verdicts: number; decided: number; benchmarks: number; comparable?: number; auditor_error_rate?: number | null; agreement: { share: number; ci: [number, number] }; model_pass_human_fail: number; model_fail_human_pass: number };
    human_review?: { reviewed: number; auditor_error: number; human_error: number; benchmark_changed: number; wording: number } | null;
    second_shortcut?: { benchmarks: number; checks: number; agree: number; settled: number; sided_with: Record<string, number> } | null;
    cheap_mode?: { model: string; benchmarks: number; same_status: number; mean_gap: number; max_gap: number; spearman: number } | null;
    contamination?: { models: string[]; canary_recalled: number; verdicts_claimed: number; verdicts_correct: number; verdicts_asked: number };
    prompt_variant?: { benchmarks: number; same_status: number; mean_gap: number; mean_spread: number } | null;
    cost?: { model: string; benchmarks_recorded: number; recorded_usd: number; mean_per_benchmark_usd: number | null; full_run_usd: number | null };
    cohorts?: { cutoff: string; before_n: number; after_n: number; before_mean: number | null; after_mean: number | null };
    sample_size?: { rows: { benchmarks: number; median_range_width: number }[] };
    fail_check?: { benchmarks: number; checked: number; unsupported: number; rate: number | null } | null;
    replay?: { benchmarks: number; same_status?: number; mean_rating_gap?: number | null; rows: { slug: string; same_status: number; rating_gap?: number }[] } | null;
    trivial_validation?: Record<string, { accepted: number; of: number }>;
    exploits?: { patterns: Record<string, { benchmarks: number; slugs: string[] }>; unsupported_passes: number; sampled_passes: number };
    heldout?: {
      benchmarks: number; planted: number; caught: number; control_checks: number; control_false_alarms: number; disputed_keys_excluded?: number;
      by_round?: Record<string, { benchmarks: number; planted: number; caught: number; control_checks: number; control_false_alarms: number }>;
    } | null;
    heldout_keys?: { entries: number; reviewer: string; correct: number; ambiguous: number; wrong: number } | null;
    heldout_items?: {
      tasks: number; models: string[]; accuracy: Record<string, number>; all_right: number; all_wrong: string[]; split: string[];
      accuracy_by_round?: Record<string, Record<string, number | null>>;
    } | null;
    auditor_power?: Record<string, { tasks: number; detectable_gap: number | null }>;
    na_check?: { benchmarks: number; checked: number; unsupported: number; rate: number | null } | null;
    completion?: { audit_sessions: number; sessions_ok: number; attempts_recorded: number; attempts_ok: number; partial_mean_decided: number | null; partial_min_decided: number | null } | null;
  } | null;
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
