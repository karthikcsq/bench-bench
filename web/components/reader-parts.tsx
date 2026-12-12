import type { ReactNode } from "react";
import { Icon } from "./reader-icon";

export function Fold({ title, children, id, open }: { title: ReactNode; children: ReactNode; id?: string; open?: boolean }) {
  // A reader can toggle this native disclosure before React has loaded.
  // Keep the browser's open state when hydrating the server-rendered markup.
  return (
    <details className="fold" id={id} open={open} suppressHydrationWarning>
      <summary>
        {title}
        <Icon name="down" />
      </summary>
      <div className="fold-content">{children}</div>
    </details>
  );
}

export function Stats({ entries }: { entries: [string, ReactNode][] }) {
  return (
    <dl className="stat-strip">
      {entries.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className="num">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Equation({
  labels,
  values,
  signs = ["×", "≈"],
}: {
  labels: [string, string, string];
  values: [ReactNode, ReactNode, ReactNode];
  signs?: [string, string];
}) {
  return (
    <div className="equation num">
      {values.map((v, i) => (
        <div key={i}>
          <span>{labels[i]}</span>
          <strong>{v}</strong>
          {i < 2 && <b>{signs[i]}</b>}
        </div>
      ))}
    </div>
  );
}

export function Meter({ label, value, color, text }: { label: ReactNode; value: number; color?: string; text?: string }) {
  return (
    <div className="meter">
      <span>{label}</span>
      <span className="score-track" aria-hidden="true">
        <span style={{ width: `${Math.min(1, Math.max(0, value)) * 100}%`, backgroundColor: color }} />
      </span>
      <strong className="num">{text ?? Math.round(value * 100)}</strong>
    </div>
  );
}

export function Example({ children }: { children: ReactNode }) {
  return (
    <div className="example">
      <strong>Example</strong>
      <span>{children}</span>
    </div>
  );
}

export function NextLink({ href, children, external }: { href: string; children: ReactNode; external?: boolean }) {
  return (
    <a className="action-link" href={href}>
      {children}
      <Icon name={external ? "external" : "right"} size={15} />
    </a>
  );
}

export function Linkified({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https?:\/\/[^\s),;]*[^\s),;.:])/g).map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p}>
            {p.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
          </a>
        ) : (
          p
        ),
      )}
    </>
  );
}
