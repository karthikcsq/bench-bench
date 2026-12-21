import type { Metadata } from "next";
import { currentLeaderboard } from "@/lib/data";
import { ScoreExplorer, type Panel } from "@/components/score-explorer";
import { Fold } from "@/components/reader-parts";
import { Rating, Shortcuts } from "./rating";
import { AuditedMeasure, Headroom, Novelty, Reliability } from "./measures";
import { Coverage, Selection, Sources } from "./sources";
import { AuditQuality, SelfAudit } from "./audits";

export const metadata: Metadata = {
  title: "Method · Bench-Bench",
  description: "Explore the evidence, calculations and limitations behind each benchmark rating.",
};

export default function MethodPage() {
  const { data } = currentLeaderboard();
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
            <SelfAudit data={data} />
            <Fold title="Changelog" id="self-audit-changelog">
              <ul className="self-audit-log">
                <li>0.11.1: Audit searches leave out the published site. Claude rated 70 and Codex 71.</li>
                <li>0.11.0: Claude rated 72 and Codex 64. Codex found that searches could return published verdicts.</li>
                <li>0.8.0: The extra shortcut penalty now needs evidence of a flaw.</li>
                <li>0.7.0: Claude rated 69 and Codex 70.</li>
                <li>0.6.0: Fixed two shortcuts the self-audit found.</li>
                <li>0.5.0: Codex rated 43.</li>
                <li>First audit, private repository: 17 of 67 checks passed, rated 26.</li>
              </ul>
            </Fold>
          </Fold>
          {/* SELF-AUDIT END */}
        </AuditQuality>
      ),
    },
    { id: "sources", label: "Sources", content: <Sources data={data} /> },
  ];
  return <ScoreExplorer panels={panels} initial="rating" />;
}
