"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { corr, percent, points } from "@/lib/explain";
import { comparisonLimit } from "@/lib/novelty";
import { Icon } from "./reader-icon";
import { PenaltyMath, RatingEquation, ShortcutScale } from "./shortcut-math";
import { Fold, Meter, Stats } from "./reader-parts";

function Calculator({ title, children, reset }: { title: string; children: ReactNode; reset: () => void }) {
  return (
    <section className="calculator" aria-label={title}>
      <div className="calc-title">
        <h3>{title}</h3>
        <button type="button" onClick={reset}>
          <Icon name="reset" size={15} />
          Reset
        </button>
      </div>
      {children}
    </section>
  );
}

function Slider({
  name,
  help,
  min,
  max,
  step = 1,
  value,
  display,
  change,
}: {
  name: string;
  help: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  display: string;
  change: (v: number) => void;
}) {
  const id = useId();
  return (
    <label className="calc-control" htmlFor={id}>
      <span>
        {name}
        <small>{help}</small>
      </span>
      <output>{display}</output>
      <input
        type="range"
        id={id}
        aria-label={name}
        aria-valuetext={display}
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ background: `linear-gradient(to right, var(--link) ${(100 * (value - min)) / (max - min)}%, #dfe4ec 0)` }}
        onChange={(e) => change(e.currentTarget.valueAsNumber)}
      />
    </label>
  );
}

function Counter({
  name,
  help,
  value,
  min = 0,
  display,
  children,
  max,
  change,
}: {
  name: string;
  help: string;
  value: number;
  min?: number;
  display?: string;
  children?: ReactNode;
  max: number;
  change: (v: number) => void;
}) {
  return (
    <div className="calc-control">
      <span>
        {name}
        <small>{help}</small>
      </span>
      <output aria-label={name}>{display ?? value}</output>
      <div className="stepper">
        <button
          type="button"
          aria-label={`Decrease ${name.toLowerCase()}`}
          disabled={value <= min}
          onClick={() => change(value - 1)}
        >
          −
        </button>
        <button
          type="button"
          aria-label={`Increase ${name.toLowerCase()}`}
          disabled={value >= max}
          onClick={() => change(value + 1)}
        >
          +
        </button>
        {children}
      </div>
    </div>
  );
}

type ExampleInputs = {
  slug?: string;
  name?: string;
  base: number;
  total: number;
  unknown: number;
  failed: number;
  probe?: number;
};

const demo: ExampleInputs = { base: 0.6, total: 4, unknown: 0, failed: 2 };

export function ShortcutCalculator({
  threshold,
  max,
  examples,
  children,
}: {
  threshold: number;
  max: number;
  examples: ExampleInputs[];
  children: ReactNode;
}) {
  const [original, setOriginal] = useState(demo);
  const [values, setValues] = useState(demo);
  const [editing, setEditing] = useState(false);
  // A link from a report uses that benchmark's current inputs. Never accept scores from the URL.
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("benchmark");
    const example = examples.find((b) => b.slug === slug) ?? demo;
    setOriginal(example);
    setValues(example);
  }, [examples]);

  const { base, failed, total, unknown, probe, name, slug } = values;
  const without = total - failed;
  const share = Math.min(without / total, probe ?? 1);
  const controlsId = useId();
  const adjust = (update: Partial<ExampleInputs>) => {
    const next = { ...values, ...update };
    next.failed = Math.min(next.total, next.failed);
    next.unknown = Math.min(next.total - next.failed, next.unknown);
    setValues(next);
  };
  return (
    <>
      <Calculator
        title={name ? `Example · ${name}` : "Worked example · Shortcut penalty"}
        reset={() => {
          setValues(original);
          setEditing(false);
        }}
      >
        <Slider
          name="Weighted average"
          help="Rating before the penalty"
          value={base * 100}
          step={0.1}
          min={0}
          max={100}
          display={`${points(base)} / 100`}
          change={(v) => adjust({ base: v / 100 })}
        />
        <Counter
          name="Checks without a failure"
          help="Passed or unverified"
          value={without}
          max={total}
          display={`${without} of ${total}`}
          change={(v) => adjust({ failed: total - v })}
        >
          <button
            className="edit-checks"
            type="button"
            aria-controls={controlsId}
            aria-expanded={editing}
            onClick={() => setEditing(!editing)}
          >
            Edit counts <Icon name="down" size={14} />
          </button>
        </Counter>
        <div id={controlsId} hidden={!editing} className="extra-counts">
          <Counter
            name="Applicable checks"
            help="Excludes checks that don’t apply"
            value={total}
            min={1}
            max={max}
            change={(v) => adjust({ total: v })}
          />
          <Counter
            name="Unverified checks"
            help="These add no extra penalty"
            value={unknown}
            max={without}
            change={(v) => adjust({ unknown: v })}
          />
          <p>
            {without - unknown} passed · {unknown} unverified · {failed} failed
          </p>
        </div>
        <div className="calc-result" aria-live="polite" aria-atomic="true">
          {probe != null && probe < 1 && (
            <p>
              A <a href={`/b/${slug}/#probes`}>grader test</a> caps the share at {percent(probe)}.
            </p>
          )}
          <ShortcutScale share={share} threshold={threshold} label={share < without / total ? "Grader limit" : undefined} />
          <RatingEquation base={base} share={share} threshold={threshold} />
        </div>
      </Calculator>
      <div className="folds">
        {children}
        <Fold id="shortcut-formula" title="Why can the rating fall by half?">
          <PenaltyMath base={base} share={share} threshold={threshold} />
          <p>
            If all checks fail, {points(base)} falls to {points(base / 2, 2)} before rounding. With no applicable checks or
            grader tests, the full average stands.
          </p>
          <button
            className="text-link"
            type="button"
            onClick={() => {
              adjust({ failed: total });
              document.getElementById("shortcuts")?.querySelector(".calc-result")?.scrollIntoView({ block: "center" });
            }}
          >
            {total === 1 ? "Try a failed check" : `Try all ${total} checks failing`}
          </button>
        </Fold>
      </div>
    </>
  );
}

export function NoveltyCalculator({ models = 15, correlation = 0.45 }: { models?: number; correlation?: number }) {
  const [n, setN] = useState(models);
  const [adjusted, setAdjusted] = useState(correlation * 100);
  const r = adjusted / 100;
  const eligible = n >= 10;
  const { margin, cutoff, lower } = eligible ? comparisonLimit(r, n) : { margin: 0, cutoff: 0, lower: 0 };
  const bound = Math.max(0, lower);
  const score = 1 - bound ** 2;
  return (
    <Calculator
      title="How much overlap counts?"
      reset={() => {
        setN(models);
        setAdjusted(correlation * 100);
      }}
    >
      <Slider
        name="Correlation between gaps"
        help="How closely the two sets of results move together"
        min={-100}
        max={100}
        value={adjusted}
        display={r.toFixed(2)}
        change={setAdjusted}
      />
      <Slider
        name="Shared models"
        help="At least ten for a comparison"
        min={0}
        max={200}
        value={n}
        display={String(n)}
        change={setN}
      />
      <div className="calc-result" aria-live="polite">
        {eligible ? (
          <>
            <Stats
              entries={[
                ["Threshold", corr(cutoff)],
                ["Points lost", points(1 - score, 2)],
                [
                  "Novelty",
                  <output key="score" aria-label="Novelty">
                    {points(score, 0)}
                  </output>,
                ],
              ]}
            />
            <p>
              {r <= 0
                ? "Only positive overlap can cost points."
                : !bound
                  ? "The match could be due to chance. A deduction starts above the threshold."
                  : "The match clears the threshold. We deduct only the overlap that remains after allowing for chance."}
            </p>
          </>
        ) : (
          <>
            <strong>Too few shared models</strong>
            <p>
              This pair drops out. We need {10 - n} more shared {n === 9 ? "model" : "models"} to estimate overlap. We can
              still compare other pairs or look at <a href="#design-comparison">task design</a>.
            </p>
          </>
        )}
      </div>
      {eligible && (
        <Fold title="Show the calculation">
          <p>
            Fisher’s transformation lets us put an error margin around a correlation. Subtracting four accounts for
            estimating the relationship with model strength.
          </p>
          <p className="formula">
            Margin = 1.645 ÷ √({n} − 4) ≈ {corr(margin)}
          </p>
          <p className="formula">
            Threshold = tanh({corr(margin)}) ≈ {corr(cutoff)}
          </p>
          <p className="formula">
            Lower bound = max(0, tanh(atanh({r === 1 ? "0.999999" : r.toFixed(2)}) − {corr(margin)})) ≈ {corr(bound)}
          </p>
          <p className="formula">
            Novelty = 100 × (1 − {corr(bound)}²) ≈ {points(score, 2)}
          </p>
          <p>
            The bound is one-sided at 95% for one pair. Comparing many pairs increases the chance of a spurious match. We use
            the largest bound, and use 0.999999 in place of a perfect positive correlation.
          </p>
        </Fold>
      )}
    </Calculator>
  );
}

export function HeadroomCalculator({ expected = 52, forecast = 17 }: { expected?: number; forecast?: number }) {
  const [used, setUsed] = useState(expected);
  const [time, setTime] = useState(forecast);
  const room = 1 - used / 100;
  const months = used >= 90 ? 0 : time;
  const duration = Math.min(1, months / 24);
  return (
    <Calculator
      title="How much room is left?"
      reset={() => {
        setUsed(expected);
        setTime(forecast);
      }}
    >
      <Slider
        name="Expected score"
        help="Share of the range above baseline"
        min={0}
        max={100}
        value={used}
        step={0.1}
        display={percent(used / 100)}
        change={setUsed}
      />
      {used < 90 && (
        <Slider
          name="Time to 90%"
          help="If recent progress continues"
          min={1}
          max={Math.max(36, Math.ceil(forecast))}
          step={0.1}
          value={time}
          display={`${Number(time.toFixed(1))} mo`}
          change={setTime}
        />
      )}
      <div className="calc-result" aria-live="polite">
        <Meter label="Room above leaders" value={room} text={points(room)} />
        <Meter label="Time remaining" value={duration} text={points(duration)} />
        <p className="formula">
          Headroom = ({points(room)} + {points(duration)}) ÷ 2 ≈{" "}
          <output aria-label="Headroom">{points((room + duration) / 2, 0)}</output>
        </p>
        <p>
          {used >= 90
            ? "The leaders have already reached 90%. The time component gets zero."
            : `${Number(time.toFixed(1))} ${time === 1 ? "month" : "months"} ÷ 24 months gives ${points(duration)} points for time. We cap this at 100.`}
        </p>
      </div>
    </Calculator>
  );
}
