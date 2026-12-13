"use client";

import { useState, type PointerEvent } from "react";
import { expectedScore } from "@/lib/novelty";
import { corr, percent, points } from "@/lib/explain";
import type { ModelScore } from "@/lib/types";

function ResultRow({ name, score, residual }: { name: string; score: number; residual: number }) {
  const expected = expectedScore(score, residual);
  const delta = score - expected;
  const digits = Math.abs(delta) < 0.001 ? 2 : 1;
  return (
    <tr>
      <th scope="row">{name}</th>
      <td>{points(expected, digits)}%</td>
      <td>{points(score, digits)}%</td>
      <td>
        <strong>{Math.abs(delta) < 0.00005 ? "≈ 0" : (delta > 0 ? "+" : "−") + points(Math.abs(delta), digits)}</strong>
      </td>
    </tr>
  );
}

type LinkedView = { adjusted: boolean; correlation: number; index: number; select: (index: number) => void };

type Plot = {
  name: string;
  rows: ModelScore[];
  color: string;
} & (
  | {
      kind: "headroom";
      slope: number;
      difficulty: number;
      frontier: number;
      low: number;
      high: number;
      showRoom?: boolean;
      projections?: ModelScore[];
    }
  | { kind: "novelty"; peer: string; linked?: LinkedView }
);

function logit(score: number) {
  const p = Math.min(0.99, Math.max(0.01, score));
  return Math.log(p / (1 - p));
}

function extent(values: number[], zero = false) {
  const low = Math.min(...values, zero ? 0 : Infinity);
  const high = Math.max(...values, zero ? 0 : -Infinity);
  const padding = (high - low || 1) * 0.06;
  return [low - padding, high + padding];
}

const fixed = (x: number) => Number(x.toFixed(3));
const tick = (x: number) => x.toFixed(2);

// Round the step, keeping zero on the grid for differences from expected scores.
function ticks(low: number, high: number, raw = false) {
  if (raw) return Array.from({ length: 5 }, (_, i) => low + ((high - low) * i) / 4);
  const interval = (high - low) / 4;
  const unit = 10 ** Math.floor(Math.log10(interval));
  const steps = [1, 2, 2.5, 5, 10];
  const step = unit * steps.reduce((a, b) => (Math.abs(b - interval / unit) < Math.abs(a - interval / unit) ? b : a));
  const first = Math.ceil(low / step);
  return Array.from({ length: Math.floor(high / step) - first + 1 }, (_, i) => (first + i) * step);
}

/** Plot the observations used by the scorer. The dropdown also works for overlapping dots. */
export function ModelPlot(props: Plot) {
  const [localIndex, setLocalIndex] = useState(0);
  const [localAdjusted, setAdjusted] = useState(true);
  const linked = props.kind === "novelty" ? props.linked : undefined;
  const index = linked?.index ?? localIndex;
  const adjusted = linked?.adjusted ?? localAdjusted;
  const setIndex = linked?.select ?? setLocalIndex;
  const curve = props.kind === "headroom";
  const [showEstimates, setShowEstimates] = useState(false);
  const estimates = curve ? props.projections : undefined;
  const rows = showEstimates && estimates ? [...props.rows, ...estimates] : props.rows;
  if (!rows.length) return null;
  const pts = rows.map((row) =>
    curve
      ? { x: row.strength!, y: row.score }
      : adjusted
        ? { x: row.peer_residual!, y: row.residual! }
        : { x: logit(row.peer!), y: logit(row.score) },
  );
  const measured = pts.slice(0, props.rows.length).map((p) => p.x);
  const minStrength = Math.min(...measured);
  const maxStrength = Math.max(...measured);
  const [left, right] = extent([...pts.map((p) => p.x), ...(curve ? [props.frontier] : [])], !curve && adjusted);
  const [bottom, top] = curve
    ? [0, Math.max(1, props.high, ...pts.map((p) => p.y))]
    : extent(
        pts.map((p) => p.y),
        adjusted,
      );
  const x = (v: number) => fixed((100 * (v - left)) / (right - left));
  const y = (v: number) => fixed((100 * (top - v)) / (top - bottom));
  const fitted = (v: number) =>
    curve ? props.low + (props.high - props.low) / (1 + Math.exp(-props.slope * (v - props.difficulty))) : 0;
  const selected = rows[index] ? index : 0;
  const row = rows[selected];
  const point = pts[selected];
  const seen = new Set<string>();
  const duplicate = new Set<string>();
  for (const r of rows) {
    if (seen.has(r.model)) duplicate.add(r.model);
    seen.add(r.model);
  }

  function pick(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    let best = Infinity;
    let nearest = 0;
    pts.forEach((p, i) => {
      const distance = Math.hypot(
        (x(p.x) * box.width) / 100 - (event.clientX - box.left),
        (y(p.y) * box.height) / 100 - (event.clientY - box.top),
      );
      if (distance < best) {
        best = distance;
        nearest = i;
      }
    });
    if (best < (event.pointerType === "mouse" ? 10 : 20)) setIndex(nearest);
  }

  const lookupLabel = curve ? "Inspect a Headroom result" : "Inspect a shared model";
  const tickLabel = (v: number) => (curve || adjusted ? tick(v) : percent(1 / (1 + Math.exp(-v))));
  const xpos = x(point.x);
  const ypos = y(point.y);
  const frame = (
    <div className="plot-frame">
      {curve && props.showRoom && (
        <div
          className="room-overlay"
          style={{ top: `${y(props.high)}%`, height: `${y(fitted(props.frontier)) - y(props.high)}%` }}
        >
          <span>{percent((props.high - fitted(props.frontier)) / (props.high - props.low))} room left</span>
        </div>
      )}
      <span className="plot-vertical" title={props.name}>
        {props.name}
      </span>
      {ticks(bottom, top, !curve && !adjusted).map((v) => (
        <div key={v} className="grid-row" style={{ top: `${y(v)}%` }}>
          <span>{curve ? percent(v) : tickLabel(v)}</span>
        </div>
      ))}
      {ticks(left, right, !curve && !adjusted).map((v) => (
        <div key={v} className="grid-col" style={{ left: `${x(v)}%` }}>
          <span>{tickLabel(v)}</span>
        </div>
      ))}
      {!curve && adjusted && (
        <>
          <div className="origin-x" style={{ left: `${x(0)}%` }} />
          <div className="origin-y" style={{ top: `${y(0)}%` }} />
        </>
      )}
      {curve && (
        <>
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute h-full w-full">
            {[
              [left, minStrength],
              [minStrength, maxStrength],
              [maxStrength, right],
            ].map(([start, end], part) => (
              <polyline
                key={part}
                data-fit={part === 1 ? "observed" : "extrapolated"}
                points={Array.from({ length: 101 }, (_, i) => {
                  const v = start + ((end - start) * i) / 100;
                  return `${x(v)},${y(fitted(v))}`;
                }).join(" ")}
                fill="none"
                stroke={props.color}
                strokeWidth="2"
                strokeDasharray={part === 1 ? undefined : "5 4"}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          <div className="origin-x" style={{ left: `${x(props.frontier)}%`, borderStyle: "dashed" }} />
          <button
            type="button"
            className="frontier-target"
            aria-label={`Expected score ${percent(fitted(props.frontier))} at strength ${props.frontier.toFixed(2)}, the median of the five strongest model versions`}
            style={{ left: `${x(props.frontier)}%`, top: `${y(fitted(props.frontier))}%` }}
            onClick={(e) => e.currentTarget.focus({ preventScroll: true })}
            onKeyDown={(e) => {
              if (e.key === "Escape") e.currentTarget.dataset.dismissed = "true";
            }}
            onFocus={(e) => delete e.currentTarget.dataset.dismissed}
            onPointerEnter={(e) => delete e.currentTarget.dataset.dismissed}
          >
            <span className="frontier-mark" />
            <span
              className="frontier-tip"
              aria-hidden="true"
              data-side={x(props.frontier) > 55 ? "left" : "right"}
              data-below={y(fitted(props.frontier)) < 45}
            >
              <strong>{percent(fitted(props.frontier))} expected score</strong>
              Strength {props.frontier.toFixed(2)} · Median of the five strongest model versions
            </span>
          </button>
        </>
      )}
      <svg
        aria-hidden
        className="absolute h-full w-full cursor-crosshair overflow-visible"
        onPointerDown={pick}
        onPointerMove={(e) => {
          if (e.pointerType === "mouse") pick(e);
        }}
      >
        {pts.map((p, i) => (
          <circle
            key={i}
            cx={`${x(p.x)}%`}
            cy={`${y(p.y)}%`}
            r="3.5"
            fill={rows[i].previous != null ? "white" : props.color}
            fillOpacity={curve ? 0.86 : 0.95}
            stroke={rows[i].previous != null ? props.color : "white"}
            strokeWidth={rows[i].previous != null ? 1.6 : .75}
          />
        ))}
        <circle cx={`${xpos}%`} cy={`${ypos}%`} r="7" fill="white" stroke={props.color} strokeWidth="1.3" />
        <circle cx={`${xpos}%`} cy={`${ypos}%`} r="4.6" fill={props.color} />
      </svg>
      {!linked && !(curve && props.showRoom) && (
        <span
          className="plot-tip"
          style={{
            left: `${xpos}%`,
            top: `${ypos}%`,
            transform: `translate(-${xpos}%, ${ypos < 15 ? "12px" : "calc(-100% - 12px)"})`,
          }}
        >
          {row.model}
        </span>
      )}
      <span className="plot-horizontal">{curve ? "Model strength" : props.peer}</span>
    </div>
  );
  if (linked)
    return (
      <figure className="plot num">
        <figcaption>
          <strong>{adjusted ? "After adjusting for strength" : "Raw scores"}</strong>
          <span>
            Correlation <b>{linked.correlation.toFixed(2)}</b>
          </span>
        </figcaption>
        {frame}
      </figure>
    );
  return (
    <figure className="plot num">
      <figcaption className="plot-controls">
        {curve ? (
          <div className="plot-key">
            <span>
              <b style={{ background: props.color }} />
              Model score
            </span>
            <span>
              <i style={{ background: props.color }} />
              Fitted score
            </span>
            <span>
              <i style={{ borderTop: `2px dashed ${props.color}` }} />
              Extrapolation
            </span>
            <span>
              <em />
              Leading models
            </span>
            {!!estimates?.length && (
              <label className="inline-flex cursor-pointer items-center gap-1">
                <input type="checkbox" checked={showEstimates} onChange={(e) => {
                  setShowEstimates(e.target.checked);
                  setIndex(e.target.checked ? props.rows.length : 0);
                }} />
                ○ Project older models
              </label>
            )}
          </div>
        ) : (
          <div className="switch-group" aria-label="Score adjustment" role="group">
            {[false, true].map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={value === adjusted}
                onClick={() => setAdjusted(value)}
              >
                {value ? "Adjusted for strength" : "Raw scores"}
              </button>
            ))}
          </div>
        )}
        <select
          className="model-picker"
          aria-label={lookupLabel}
          value={selected}
          onChange={(e) => setIndex(Number(e.target.value))}
        >
          {rows.map((r, i) => (
            <option key={i} value={i}>
              {r.model}{r.previous != null && " · projected"}
              {duplicate.has(r.model) ? ` · ${r.version ?? r.source}` : ""}
            </option>
          ))}
        </select>
      </figcaption>
      {frame}
      {!curve && adjusted ? (
        <div className="model-example">
          <table
            className="reading-table"
            aria-live="polite"
            aria-label={`Actual and expected scores for ${row.model}`}
          >
            <thead>
              <tr>
                <th scope="col">Benchmark</th>
                <th scope="col">Expected</th>
                <th scope="col">Actual</th>
                <th scope="col">Gap (pts)</th>
              </tr>
            </thead>
            <tbody>
              <ResultRow name={row.target_release ?? props.name} score={row.score} residual={row.residual!} />
              <ResultRow name={row.peer_release ?? props.peer} score={row.peer!} residual={row.peer_residual!} />
            </tbody>
          </table>
        </div>
      ) : (
        <div className="plot-readout" aria-live="polite">
          {curve ? (
            <>
              <span>
                {row.previous != null ? "Projected" : "Observed"} <strong>{percent(row.score)}</strong>
              </span>
              {row.previous != null && <span>{row.source} <strong>{percent(row.previous)}</strong></span>}
              <span>
                Fitted <strong>{percent(fitted(point.x))}</strong>
              </span>
              <span>
                Strength <strong>{corr(point.x)}</strong>
              </span>
            </>
          ) : (
            <>
              <span>
                {row.target_release ?? props.name} <strong>{percent(row.score)}</strong>
              </span>
              <span>
                {row.peer_release ?? props.peer} <strong>{percent(row.peer!)}</strong>
              </span>
            </>
          )}
        </div>
      )}
      {showEstimates && !!estimates?.length && (
        <p className="plot-legend">Hollow dots are estimates. {estimates.every((r) => r.outside) && "All fall outside the shared score range. "}
          Only observed scores determine the curve and rating.</p>
      )}
      {!curve && (
        <p className="plot-legend">
          {adjusted ? (
            <>
              Upper right means the model beat both estimates. Chart axes use{" "}
              <a href="/method/#model-strength">log odds</a>.
            </>
          ) : (
            <>Each dot shows one model on both tests.</>
          )}
        </p>
      )}
    </figure>
  );
}
