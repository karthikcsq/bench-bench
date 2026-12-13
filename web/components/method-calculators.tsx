"use client";

import { useId, useState, type ReactNode } from "react";
import { corr, percent, points } from "@/lib/explain";
import { comparisonLimit } from "@/lib/novelty";
import { Icon } from "./reader-icon";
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

export function NoveltyCalculator({ models = 15, correlation = 0.45, controls = 0 }: { models?: number; correlation?: number; controls?: number }) {
  const [n, setN] = useState(models);
  const [adjusted, setAdjusted] = useState(correlation * 100);
  const r = adjusted / 100;
  const eligible = n >= 10;
  const { margin, cutoff, lower: bound } = eligible ? comparisonLimit(r, n, controls) : { margin: 0, cutoff: 0, lower: 0 };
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
            estimating the relationship with model strength. {controls ? `We subtract another ${controls} for benchmark editions.` : ""}
          </p>
          <p className="formula">
            Margin = 1.645 ÷ √({n} − 4{controls ? ` − ${controls}` : ""}) ≈ {corr(margin)}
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
