import { breakdown, points } from "@/lib/explain";

// Track length shows the most this measure could contribute. The fill shows
// what it earned, on the same points scale in every row.
export function Contributions({ rows, base, totalW }: ReturnType<typeof breakdown>) {
  const maxWeight = Math.max(1, ...rows.map((r) => r.weight));
  return (
    <table className="reading-table contributions">
      <thead>
        <tr>
          <th scope="col">Measure</th>
          <th scope="col">Score</th>
          <th scope="col">Weight</th>
          <th scope="col">Points</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <th scope="row">
              <a href={`#${r.key}`}>{r.label}</a>
              {r.imputed && " (median)"}
            </th>
            <td>{r.used != null ? points(r.used) : "–"}</td>
            <td>{r.weight}</td>
            <td>
              <div>
                <span aria-hidden="true">
                  {r.used != null && (
                    <span className="score-track" style={{ width: `${(100 * r.weight) / maxWeight}%` }}>
                      <span style={{ width: `${100 * r.used}%` }} />
                    </span>
                  )}
                </span>
                <strong>{points(r.contribution, 2)}</strong>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th colSpan={2} scope="row">
            Weighted average
          </th>
          <th>{totalW}</th>
          <th>{points(base, 2)}</th>
        </tr>
      </tfoot>
    </table>
  );
}
