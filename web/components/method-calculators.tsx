"use client";

import { useId, useState, type ReactNode } from "react";
import { corr, gateFactor, percent, points } from "@/lib/explain";
import { Icon } from "./reader-icon";
import { Equation, Fold, Meter, Stats } from "./reader-parts";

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
  value,
  display,
  change,
}: {
  name: string;
  help: string;
  min: number;
  max: number;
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
  max,
  change,
}: {
  name: string;
  help: string;
  value: number;
  min?: number;
  max: number;
  change: (v: number) => void;
}) {
  return (
    <div className="calc-control">
      <span>
        {name}
        <small>{help}</small>
      </span>
      <output aria-label={name}>{value}</output>
      <div className="flex gap-2">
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
      </div>
    </div>
  );
}

export function ShortcutCalculator({ threshold, max }: { threshold: number; max: number }) {
  const [base, setBase] = useState(60);
  const [total, setTotal] = useState(4);
  const [failed, setFailed] = useState(2);
  const [unknown, setUnknown] = useState(1);
  const rate = failed / total;
  const factor = gateFactor((total - failed) / total, threshold);
  const reset = () => {
    setBase(60);
    setTotal(4);
    setFailed(2);
    setUnknown(1);
  };
  const limit = 1 - threshold;
  return (
    <Calculator title="Shortcut penalty" reset={reset}>
      <Slider
        name="Weighted average"
        help="Before the extra penalty"
        value={base}
        min={0}
        max={100}
        display={`${base} / 100`}
        change={setBase}
      />
      <Counter
        name="Applicable checks"
        help="Leave out checks that don’t fit"
        value={total}
        min={1}
        max={max}
        change={(v) => {
          setTotal(v);
          setFailed(Math.min(failed, v));
          setUnknown(Math.max(0, Math.min(unknown, v - failed)));
        }}
      />
      <Counter
        name="Documented failures"
        help="Evidence shows a flaw"
        value={failed}
        max={total}
        change={(v) => {
          setFailed(v);
          setUnknown(Math.min(unknown, total - v));
        }}
      />
      <Counter
        name="Unverified checks"
        help="Missing evidence adds no penalty"
        value={unknown}
        max={total - failed}
        change={setUnknown}
      />
      <div className="calc-result" aria-live="polite" data-penalty={factor < 1 && base > 0}>
        <div className="failure-heading">
          <strong>{percent(rate)} failed</strong>
          <span>
            {total - failed - unknown} passed · {unknown} unverified
          </span>
        </div>
        <div className="failure-scale" aria-hidden="true">
          <span className="limit" style={{ left: percent(limit) }}>
            <span>Penalty above {percent(limit)}</span>
          </span>
          <span className="failure-dot" style={{ left: percent(rate) }} />
          {[0, 0.2, 0.4, 0.6, 0.8, 1].map((x) => (
            <span key={x} className="tick" style={{ left: percent(x) }}>
              {percent(x)}
            </span>
          ))}
        </div>
        <p>
          {factor === 1
            ? `At or below ${percent(limit)}, there’s no extra penalty.`
            : `At ${percent(rate)}, the rating loses ${points((base * (1 - factor)) / 100)} ${points((base * (1 - factor)) / 100) === "1" ? "point" : "points"}.`}
        </p>
        <Equation
          labels={["Weighted average", "Shortcut factor", "Rating"]}
          values={[
            base,
            Number(factor.toFixed(4)),
            <output key="result" aria-label="Rating">
              {Math.round(base * factor)}
            </output>,
          ]}
        />
      </div>
      <Fold title="Show the calculation">
        <p>
          We hold the weighted average fixed to isolate the penalty. In a real audit, an unverified check also earns zero
          credit toward Grading or Tasks.
        </p>
        <p className="formula">
          Share without a documented failure = 1 − {failed} ÷ {total} = {percent(1 - rate)}
        </p>
        <p className="formula">
          Factor = 0.5 + 0.5 × min(1, {percent(1 - rate)} ÷ {percent(threshold)}) ≈ {Number(factor.toFixed(4))}
        </p>
        <p>“min” takes the smaller value. This example assumes no separate grader test sets a lower limit.</p>
      </Fold>
    </Calculator>
  );
}

export function NoveltyCalculator() {
  const [n, setN] = useState(15);
  const [adjusted, setAdjusted] = useState(45);
  const r = adjusted / 100;
  const eligible = n >= 10;
  const margin = eligible ? 1.645 / Math.sqrt(n - 4) : 0;
  const bound = eligible && r > 0 ? Math.max(0, Math.tanh(Math.atanh(Math.min(0.999999, r)) - margin)) : 0;
  const score = 1 - bound ** 2;
  return (
    <Calculator
      title="How much overlap counts?"
      reset={() => {
        setN(15);
        setAdjusted(45);
      }}
    >
      <Slider
        name="Adjusted correlation"
        help="After accounting for model strength"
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
                ["Lower bound", corr(bound)],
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
                  ? "Zero overlap is still plausible with this many shared models."
                  : "With this many models, some overlap remains even at the lower bound."}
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

export function HeadroomCalculator() {
  const [used, setUsed] = useState(52);
  const [time, setTime] = useState(17);
  const room = 1 - used / 100;
  const months = used >= 90 ? 0 : time;
  const duration = Math.min(1, months / 24);
  return (
    <Calculator
      title="How much room is left?"
      reset={() => {
        setUsed(52);
        setTime(17);
      }}
    >
      <Slider
        name="Expected score"
        help="Share of the range above baseline"
        min={0}
        max={100}
        value={used}
        display={`${used}%`}
        change={setUsed}
      />
      {used < 90 && (
        <Slider
          name="Time to 90%"
          help="If recent progress continues"
          min={1}
          max={36}
          value={time}
          display={`${time} mo`}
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
            : `${time} ${time === 1 ? "month" : "months"} ÷ 24 months gives ${points(duration)} points for time. We cap this at 100.`}
        </p>
      </div>
    </Calculator>
  );
}
