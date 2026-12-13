// Shared by the report and the corresponding Method panel.
export const definitions: Record<string, string> = {
  shortcuts: "Shortcut checks look for ways to earn credit without solving the task.",
  novelty: "Novelty measures how much a test tells us beyond existing benchmarks.",
  construct_validity: "Claim measures how well the tasks test the skill the authors say they measure.",
  usefulness: "Adoption measures how widely people use the benchmark to evaluate models.",
  discriminative_power: "Headroom measures how much room leading models have to improve.",
  reporting: "Reproducibility measures whether others have enough information to repeat the evaluation.",
  reliability: "Reliability measures whether score differences would hold up on another run.",
  contamination: "Leak protection measures how well the benchmark keeps answers out of training data.",
  outcome_validity: "Grading measures how well the grader accepts correct answers and rejects mistakes.",
  task_validity: "Task checks look for broken problems and answers a model can see before solving them.",
};
