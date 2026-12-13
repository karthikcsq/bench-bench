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
  controls?: number;
  raw: number;
  adjusted: number;
  lower: number;
  score: number;
};

export function NoveltyGraphs({ examples }: { examples: GraphExample[] }) {
  const [example, setExample] = useState(0);
  const [index, select] = useState(0);
  const current = examples[example];
  const { name, peer, rows, raw, adjusted, lower, score, slug } = current;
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
      <div className="method-result num" aria-live="polite">
        <div>
          <span>Shared models</span>
          <strong>n = {rows.length}</strong>
        </div>
        <div>
          <span>Adjusted correlation</span>
          <strong>r = {adjusted.toFixed(3)}</strong>
        </div>
        <div>
          <span>95% lower bound</span>
          <strong>L = {lower.toFixed(3)}</strong>
        </div>
        <div>
          <span>Novelty</span>
          <strong>
            100 × (1 − {lower.toFixed(3)}²) ≈ <a href={`/b/${slug}/#novelty`}>{points(score, 1)}</a>
          </strong>
        </div>
        <p>
          {lower === 0
            ? `With ${rows.length} models, the lower bound reaches zero. No comparison supports a deduction for ${name}.`
            : `${peer} gives the largest lower bound. Its square costs ${points(1 - score, 1)} points on ${name}.`}
        </p>
      </div>
      <Fold title="Try the scoring calculator">
        <NoveltyCalculator key={slug} models={rows.length} correlation={adjusted} controls={current.controls} />
      </Fold>
    </div>
  );
}
