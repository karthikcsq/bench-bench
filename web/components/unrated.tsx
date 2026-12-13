// Keep each lab's reported configuration separate. These observations never enter ratings.
const reports = [
  {
    label: "Google DeepMind",
    model: "Gemini 4 Neon",
    url: "https://deepmind.google/models/model-cards/gemini-4-neon/",
    rows: [
      ["CursorBench 4.1", "65.4%"],
      ["SWE-sweep · provider harness", "39.0%"],
      ["SWE-sweep · Mini-SWE", "12.8%"],
      ["AutomationBench", "56.3%"],
      ["Agents’ Last Exam v1.1", "75.8%"],
      ["RiemannBench", "84.0%"],
      ["Terminal-Bench-Science 0.1", "70.5%"],
      ["HLE-Diamond", "71.3%"],
      ["MKA · Climb WSR", "56.5%"],
      ["Chartography", "73.5%"],
      ["LVBench", "89.0%"],
      ["GraphWalks · BFS F1, 256k to 1M", "95.2%"],
      ["CWE-Bench v2", "70.7%"],
      ["SEC-bench Pro", "90.5%"],
      ["WebExploitBench v1.2", "51.3%"],
    ],
  },
  {
    label: "OpenAI",
    model: "GPT-6.3 Astra",
    url: "https://openai.com/index/introducing-gpt-6-3-astra/",
    rows: [
      ["Vals Code Migration v1.1", "89.6%"],
      ["Terminal-Bench-Science 0.1", "78.9%"],
      ["Harvey Legal Agent Benchmark-AA v1.1", "17.5%"],
      ["Julius DeepFinance", "64.7%"],
    ],
  },
  {
    label: "Anthropic",
    model: "Claude Fable 5.2",
    url: "https://www.anthropic.com/claude-fable-and-mythos-5-2",
    rows: [
      ["FrontierSWE v2", "69.9%"],
      ["AutomationBench", "51.4%"],
      ["Terminal-Bench-Science 0.1", "74.6%"],
    ],
  },
];

// These links confirm a benchmark exists, not when it first launched.
const vals = "https://www.vals.ai/benchmarks/";
const aa = "https://artificialanalysis.ai/methodology/intelligence-benchmarking#";
const epoch = "https://epoch.ai/benchmarks/";
const candidates: Record<string, [string, string][]> = {
  "Coding and computer use": [
    ["MirrorCode", epoch + "mirrorcode"],
    ["ProgramBench", vals + "programbench"],
    ["SkillsBench", vals + "skillsbench"],
    ["Harness Benchmark", vals + "harness-benchmark"],
    ["ITBench-AA", aa + "itbench-aa"],
    ["WeirdML v3", epoch + "weirdml-v3"],
    ["SWE-bench Multimodal", vals + "swebench-multimodal"],
    ["Vibe Code Bench v1.1.1", vals + "vibe-code-v1-1-1"],
    ["CUA-bench Work", vals + "cua_work"],
    ["SRE Bench", vals + "srebench"],
    ["VoiceCodeBench", vals + "voice-code-bench"],
    ["Code2Video-AA", aa + "code2video-aa"],
  ],
  "Work and personal tasks": [
    ["AA-CalendarBench", aa + "aa-calendarbench"],
    ["AA-Briefcase v1.1", aa + "aa-briefcase"],
    ["EnterpriseOps-Gym-AA", aa + "enterprise-ops-gym-aa"],
    ["GDP.pdf", aa + "gdp-pdf"],
    ["LifeVal", "https://cdn.openai.com/pdf/lifeval.pdf"],
    ["CL-bench Life", epoch + "cl-bench-life"],
    ["SAGE", vals + "sage"],
    ["Financial Coaching Bench", vals + "financial-coaching-bench"],
    ["Public Benefits Bench v1.1", vals + "public-benefits-bench"],
  ],
  "Science and reasoning": [
    ["DTBench", epoch + "dtbench"],
    ["LMCA", epoch + "lmca"],
    ["Surface Evolver Bench", epoch + "surface-evolver-bench"],
    ["FrontierPhysics", aa + "frontierphysics"],
    ["CritPt v2", aa + "critpt-v2"],
    ["Autoform-Hard", vals + "autoform_hard"],
    ["MysteryMechanism", vals + "mysterymechanism"],
    ["Robo-bench", vals + "robo_bench"],
    ["IOI v2", vals + "ioi"],
  ],
  "Law and finance": [
    ["Legal Research Bench v2", vals + "legal_research"],
    ["Access to Justice Benchmark", vals + "a2j"],
    ["Immigration Bench", vals + "immigration"],
    ["Excel Modeling Benchmark v1.1", vals + "emb-v1-1"],
    ["Tax Agent Bench", vals + "tax_agent_bench"],
    ["ClaimBench", vals + "claimbench"],
    ["AA-AnalystAgent", aa + "aa-analyst-agent"],
  ],
  "Health": [
    ["MentalHealthBench", "https://openai.com/index/introducing-mentalhealthbench/"],
    ["MedCode", vals + "medcode"],
    ["MedScribe", vals + "medscribe"],
    ["MLCR-AA", aa + "mlcr-aa"],
    ["VIALS-AA", aa + "vials-aa"],
    ["SAFE-Teen", vals + "mental-health"],
  ],
  "Games": [
    ["RollerCoasterTycoonBench", vals + "rctbench"],
    ["Poker Agent", vals + "poker_agent"],
    ["Time Horizon Index · KSP", vals + "time_horizon_index"],
    ["CUA-bench Game", vals + "cua_bench"],
  ],
};

export function Unrated() {
  return (
    <section id="unrated" className="mt-10 scroll-mt-6">
      <h2 className="font-serif text-[26px]">Not yet rated</h2>
      <p className="mb-4 text-sm text-muted">Candidates from published evaluations. Open a benchmark to inspect its source.</p>
      {Object.entries(candidates).map(([area, entries]) => (
        <details key={area} className="mb-2 rounded-lg bg-[#f7edf8] px-4 py-3" open={area === "Coding and computer use"}>
          <summary className="cursor-pointer font-semibold">{area}</summary>
          <div className="mt-3 grid gap-x-6 text-sm sm:grid-cols-2">
            {entries.map(([name, url]) => (
              <a key={name} className="flex justify-between gap-3 py-2 hover:underline" href={url}>
                {name}
                <span className="shrink-0 text-muted">{url.startsWith(vals) ? "Vals" : url.startsWith(aa) ? "Artificial Analysis" : url.startsWith(epoch) ? "Epoch" : "OpenAI"} ↗</span>
              </a>
            ))}
          </div>
        </details>
      ))}
      <h3 className="mt-6 mb-3 font-semibold">Model results from recent releases</h3>
      {reports.map(({ label, model, url, rows }) => (
        <details key={model} className="mb-2 rounded-lg bg-[#f7edf8] px-4 py-3">
          <summary className="cursor-pointer font-semibold">{model}</summary>
          <table className="my-3 w-full text-sm">
            <thead><tr className="text-left text-muted"><th>Benchmark</th><th className="text-right">Model score</th></tr></thead>
            <tbody>
              {rows.map(([name, value]) => (
                <tr key={name} className="even:bg-white/70">
                  <td className="py-1.5 pr-4">{name}</td>
                  <td className="text-right tabular-nums">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <a className="text-sm underline underline-offset-4" href={url}>{label} report ↗</a>
        </details>
      ))}
    </section>
  );
}
