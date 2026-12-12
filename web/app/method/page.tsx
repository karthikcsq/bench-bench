import type { Metadata } from "next";
import { loadLeaderboard } from "@/lib/data";
import { ScoreExplorer, type Panel } from "@/components/score-explorer";
import { Fold } from "@/components/reader-parts";
import { Rating, Shortcuts } from "./rating";
import { AuditedMeasure, Headroom, Novelty, Reliability } from "./measures";
import { Coverage, Selection, Sources } from "./sources";
import { AuditQuality } from "./audits";

export const metadata: Metadata = {
  title: "Method · Bench-Bench",
  description: "Explore the evidence, calculations and limitations behind each benchmark rating.",
};

export default function MethodPage() {
  const { data } = loadLeaderboard();
  const panels: Panel[] = [
    { id: "rating", label: "Rating", content: <Rating data={data} /> },
    { id: "shortcuts", label: "Shortcuts", content: <Shortcuts data={data} /> },
    ...data.axes.map((axis) => ({
      id: axis.key,
      label: axis.label,
      content:
        axis.key === "novelty" ? (
          <Novelty data={data} />
        ) : axis.key === "discriminative_power" ? (
          <Headroom data={data} />
        ) : axis.key === "reliability" ? (
          <Reliability data={data} />
        ) : (
          <AuditedMeasure data={data} axis={axis} />
        ),
    })),
    { id: "coverage-score", label: "Coverage", divider: true, content: <Coverage data={data} /> },
    { id: "selection", label: "Selection", content: <Selection data={data} /> },
    {
      id: "audit-quality",
      label: "Audit quality",
      content: (
        <AuditQuality data={data}>
          {/* SELF-AUDIT START */}
          <Fold title="How did Bench-Bench score itself?" id="self-audit">
            <p>
              Each benchmark counted as one task and the auditor acted as the grader. We removed the previous self-audit
              results before each run. These scores describe earlier versions using their original rules.
            </p>
            <table className="reading-table">
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Auditor</th>
                  <th>Checks passed</th>
                  <th>Rating</th>
                  <th>Range</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>0.7.0</td>
                  <td>Claude</td>
                  <td>56 of 67</td>
                  <td>69</td>
                  <td>37–82</td>
                </tr>
                <tr>
                  <td>0.7.0</td>
                  <td>Codex</td>
                  <td>51 of 66</td>
                  <td>70</td>
                  <td>60–80</td>
                </tr>
              </tbody>
            </table>
            <p>
              The first audit of the private repository passed 17 of 67 checks and scored 26. Codex gave version 0.5.0 a 43.
              Two shortcut fixes followed in 0.6.0. Version 0.7.0 applied an extra penalty when the grader was unavailable.
            </p>
            <p>
              Version 0.8.0 reserves the extra penalty for evidence of a flaw. A remaining risk is that descriptions of
              unverified practices can earn half credit. The earlier audits also flagged limited outside use and public
              verdicts that may enter training data.
            </p>
          </Fold>
          {/* SELF-AUDIT END */}
        </AuditQuality>
      ),
    },
    { id: "sources", label: "Sources", content: <Sources data={data} /> },
  ];
  return <ScoreExplorer panels={panels} initial="rating" method />;
}
