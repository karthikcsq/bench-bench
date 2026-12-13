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

export function Unrated() {
  return (
    <section id="unrated" className="mt-10 scroll-mt-6">
      <h2 className="font-serif text-[26px]">Not yet rated</h2>
      <p className="mb-4 text-sm text-muted">Model results from recent releases. These benchmarks await review.</p>
      {reports.map(({ label, model, url, rows }) => (
        <details key={model} className="mb-2 rounded-lg bg-[#f7edf8] px-4 py-3" open={label === "Anthropic"}>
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
