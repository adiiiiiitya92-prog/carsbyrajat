/** Single-series daily enquiries bar chart. Server-rendered SVG + CSS hover tooltip + SR table. */
export function LeadsChart({ days }: { days: { date: Date; count: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const niceMax = max <= 4 ? 4 : Math.ceil(max / 4) * 4;
  const W = 720;
  const H = 200;
  const padL = 28;
  const padB = 22;
  const plotW = W - padL;
  const plotH = H - padB;
  const slot = plotW / days.length;
  const barW = Math.max(4, slot - 2); // 2px surface gap between bars
  const ticks = [0, niceMax / 2, niceMax];
  const fmt = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });

  return (
    <figure>
      <div className="relative w-full overflow-hidden">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Enquiries per day, last ${days.length} days`}>
          {ticks.map((t) => {
            const y = plotH - (t / niceMax) * plotH;
            return (
              <g key={t}>
                <line x1={padL} x2={W} y1={y} y2={y} stroke="#eceef3" strokeWidth={1} />
                <text x={padL - 6} y={y + 4} textAnchor="end" fontSize={10} fill="#6b7389">{t}</text>
              </g>
            );
          })}
          {days.map((d, i) => {
            const h = (d.count / niceMax) * plotH;
            const x = padL + i * slot + 1;
            const y = plotH - h;
            const r = Math.min(4, barW / 2, h);
            return (
              <g key={i} className="group">
                {/* hit target larger than the mark */}
                <rect x={padL + i * slot} y={0} width={slot} height={plotH} fill="transparent" />
                {d.count > 0 && (
                  <path
                    d={`M${x},${plotH} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${plotH} Z`}
                    className="fill-brand-400 transition group-hover:fill-brand-600"
                  />
                )}
                <title>{`${fmt(d.date)}: ${d.count} ${d.count === 1 ? "enquiry" : "enquiries"}`}</title>
                {(i === days.length - 1 || (i % 7 === 0 && days.length - 1 - i >= 4)) && (
                  <text x={padL + i * slot + slot / 2} y={H - 6} textAnchor="middle" fontSize={10} fill="#6b7389">{fmt(d.date)}</text>
                )}
              </g>
            );
          })}
          <line x1={padL} x2={W} y1={plotH} y2={plotH} stroke="#d4d8e1" strokeWidth={1} />
        </svg>
      </div>
      <table className="sr-only">
        <caption>Enquiries per day</caption>
        <thead><tr><th>Date</th><th>Enquiries</th></tr></thead>
        <tbody>{days.map((d, i) => <tr key={i}><td>{fmt(d.date)}</td><td>{d.count}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
