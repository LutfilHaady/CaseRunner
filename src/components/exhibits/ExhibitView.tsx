import type { BarExhibit, Exhibit, LineExhibit, TableExhibit } from "@/lib/types";

const PALETTE = ["#13a3a0", "#2f4b7c", "#e0a030", "#d1495b", "#7a5195"];

function Table({ ex }: { ex: TableExhibit }) {
  return (
    <table className="w-full border-collapse text-[13px]">
      <thead>
        <tr className="bg-[#1f7a5a] text-white">
          {ex.columns.map((c, i) => (
            <th key={i} className={`px-3 py-2 font-semibold ${i === 0 ? "text-left" : "text-right"}`}>
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ex.rows.map((r, ri) => (
          <tr
            key={ri}
            className={`${ex.highlightRows?.includes(ri) ? "bg-[#cfe9d9] font-semibold" : ri % 2 ? "bg-[#f3faf5]" : "bg-[#e5f4ea]"} border-b border-white`}
          >
            {r.map((cell, ci) => (
              <td key={ci} className={`px-3 py-1.5 ${ci === 0 ? "text-left" : "text-right tabular-nums"}`}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Legend({ series }: { series: { name: string }[] }) {
  if (series.length < 2) return null;
  return (
    <div className="mt-1 flex flex-wrap justify-center gap-4 text-[12px] text-gray-600">
      {series.map((s, i) => (
        <span key={s.name} className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: PALETTE[i % PALETTE.length] }} />
          {s.name}
        </span>
      ))}
    </div>
  );
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

const W = 560;
const H = 240;
const PAD = { l: 42, r: 12, t: 14, b: 30 };

function Axis({ max, unit }: { max: number; unit?: string }) {
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const ih = H - PAD.t - PAD.b;
  return (
    <g>
      {ticks.map((t) => {
        const y = PAD.t + ih - (t / max) * ih;
        return (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y} y2={y} stroke="#e5e7eb" />
            <text x={PAD.l - 6} y={y + 4} textAnchor="end" fontSize="11" fill="#6b7280">
              {Number(t.toFixed(1))}
              {unit === "%" ? "%" : ""}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function Bar({ ex }: { ex: BarExhibit }) {
  const max = niceMax(Math.max(...ex.series.flatMap((s) => s.values)));
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const group = iw / ex.categories.length;
  const bw = Math.min(42, (group * 0.7) / ex.series.length);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Chart">
        <Axis max={max} unit={ex.unit} />
        {ex.categories.map((cat, ci) => {
          const gx = PAD.l + ci * group + (group - bw * ex.series.length) / 2;
          return (
            <g key={cat}>
              {ex.series.map((s, si) => {
                const v = s.values[ci] ?? 0;
                const h = (v / max) * ih;
                const x = gx + si * bw;
                return (
                  <g key={s.name}>
                    <rect x={x + 2} y={PAD.t + ih - h} width={bw - 4} height={h} fill={PALETTE[si % PALETTE.length]} rx="2" />
                    <text x={x + bw / 2} y={PAD.t + ih - h - 4} textAnchor="middle" fontSize="11" fill="#374151">
                      {v}
                    </text>
                  </g>
                );
              })}
              <text x={PAD.l + ci * group + group / 2} y={H - 10} textAnchor="middle" fontSize="12" fill="#374151">
                {cat}
              </text>
            </g>
          );
        })}
      </svg>
      <Legend series={ex.series} />
    </div>
  );
}

function Line({ ex }: { ex: LineExhibit }) {
  const max = niceMax(Math.max(...ex.series.flatMap((s) => s.values), ex.reference?.value ?? 0));
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const step = iw / Math.max(1, ex.categories.length - 1);
  const x = (i: number) => PAD.l + i * step;
  const y = (v: number) => PAD.t + ih - (v / max) * ih;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Chart">
        <Axis max={max} unit={ex.unit} />
        {ex.reference && (
          <g>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(ex.reference.value)} y2={y(ex.reference.value)} stroke="#d1495b" strokeDasharray="5 4" />
            <text x={W - PAD.r} y={y(ex.reference.value) - 5} textAnchor="end" fontSize="11" fill="#d1495b">
              {ex.reference.label} ({ex.reference.value}
              {ex.unit === "%" ? "%" : ""})
            </text>
          </g>
        )}
        {ex.series.map((s, si) => (
          <g key={s.name}>
            <polyline
              fill="none"
              stroke={PALETTE[si % PALETTE.length]}
              strokeWidth="2.2"
              points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
            />
            {s.values.map((v, i) => (
              <g key={i}>
                <circle cx={x(i)} cy={y(v)} r="3.2" fill={PALETTE[si % PALETTE.length]} />
                {ex.series.length === 1 && (
                  <text x={x(i)} y={y(v) - 7} textAnchor="middle" fontSize="10.5" fill="#374151">
                    {v}
                  </text>
                )}
              </g>
            ))}
          </g>
        ))}
        {ex.categories.map((c, i) => (
          <text key={c} x={x(i)} y={H - 10} textAnchor="middle" fontSize="12" fill="#374151">
            {c}
          </text>
        ))}
      </svg>
      <Legend series={ex.series} />
    </div>
  );
}

export function ExhibitBody({ exhibit }: { exhibit: Exhibit }) {
  switch (exhibit.kind) {
    case "table":
      return <Table ex={exhibit} />;
    case "bar":
      return <Bar ex={exhibit} />;
    case "line":
      return <Line ex={exhibit} />;
    case "text":
      return <p className="whitespace-pre-line text-[13px] leading-relaxed">{exhibit.body}</p>;
  }
}

export function ExhibitCard({ exhibit, onExpand }: { exhibit: Exhibit; onExpand?: () => void }) {
  return (
    <div className="overflow-hidden rounded-lg border border-gray-300 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-gray-200 bg-gray-50 px-3 py-2">
        <div className="text-[13px] font-semibold text-cr-ink">{exhibit.title}</div>
        {onExpand && (
          <button onClick={onExpand} className="text-[12px] font-medium text-cr-blue hover:underline" type="button">
            Expand
          </button>
        )}
      </div>
      <div className="p-3">
        <ExhibitBody exhibit={exhibit} />
        {exhibit.note && <p className="mt-2 text-[11.5px] italic text-gray-500">Note: {exhibit.note}</p>}
      </div>
    </div>
  );
}
