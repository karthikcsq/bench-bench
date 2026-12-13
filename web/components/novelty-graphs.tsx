"use client";

import { useState } from "react";
import type { MatchedModel } from "@/lib/novelty";
import { points } from "@/lib/explain";
import { Fold } from "./reader-parts";
import { NoveltyCalculator } from "./method-calculators";
import { ModelPlot } from "./model-plot";

type GraphExample = {
  slug: string;
  name: string;
  peer: string;
  rows: MatchedModel[];
  raw: number;
  adjusted: number;
  score: number;
};

export function NoveltyGraphs({ examples }: { examples: GraphExample[] }) {
  const [example, setExample] = useState(0);
  const [index, select] = useState(0);
  const current = examples[example];
  const { name, peer, rows, raw, adjusted, score, slug } = current;
  return (
    <div className="novelty-graphs">
      <div className="plot-controls">
        {examples.length > 1 ? (
          <div className="switch-group" role="group" aria-label="Example benchmark">
            {examples.map((item, i) => (
              <button
                type="button"
                key={item.slug}
                aria-pressed={i === example}
                onClick={() => {
                  setExample(i);
                  select(0);
                }}
              >
                {item.name}
              </button>
            ))}
          </div>
        ) : (
          <strong>{name}</strong>
        )}
        <select
          className="model-picker"
          aria-label="Highlight a model on both graphs"
          value={index}
          onChange={(e) => select(Number(e.target.value))}
        >
          {rows.map((m, i) => (
            <option key={i} value={i}>
              {m.model}
              {rows.some((x) => x !== m && x.model === m.model) ? ` · ${m.version ?? m.source}` : ""}
            </option>
          ))}
        </select>
      </div>
      <div className="graph-pair">
        {[false, true].map((adjust) => (
          <ModelPlot
            key={String(adjust)}
            kind="novelty"
            name={name}
            peer={peer}
            rows={rows}
            color={adjust ? "var(--pass)" : "var(--link)"}
            linked={{ adjusted: adjust, correlation: adjust ? adjusted : raw, index, select }}
          />
        ))}
      </div>
      <p className="plot-legend">
        Each dot is one model. The second graph shows how far it scored above or below expectations on each test, in{" "}
        <a href="#model-strength">log odds</a>.
      </p>
      <div className="decision-line" aria-live="polite">
        <a href={`/b/${slug}/#novelty`}>
          <strong>Novelty {points(score, 0)}/100</strong>
        </a>
        <span>
          {score === 1
            ? `After adjustment, ${peer} doesn’t reliably predict who beats expectations on ${name}.`
            : `Models that beat expectations on ${peer} tend to beat them on ${name} too.`}
        </span>
      </div>
      <Fold title="Try the scoring calculator">
        <NoveltyCalculator key={slug} models={rows.length} correlation={adjusted} />
      </Fold>
    </div>
  );
}
