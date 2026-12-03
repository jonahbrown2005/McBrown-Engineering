import React, { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ScatterChart,
  Scatter,
  CartesianGrid,
  Legend,
} from "recharts";
export function Charts({ rows, u, source }: any) {
  const [tab, set] = useState("Score");
  const data = rows.map((r) => ({
    name: r.name,
    score: +r.score.toFixed(2),
    life: r.life,
    low: +(r.price[0] / u.amount).toFixed(2),
    likely: +(r.price[1] / u.amount).toFixed(2),
    high: +(r.price[2] / u.amount).toFixed(2),
    early: +r.lead[0].toFixed(2),
    expected: +r.lead[1].toFixed(2),
    late: +r.lead[2].toFixed(2),
  }));
  const series =
    tab === "Price"
      ? ["low", "likely", "high"]
      : tab === "Lead time"
        ? ["early", "expected", "late"]
        : ["score"];
  const suffix =
    tab === "Price"
      ? " $/" + u.label
      : tab === "Lead time"
        ? " weeks"
        : " points";
  return (
    <section className="panel">
      <h3>Comparison charts</h3>
      <div className="tabs">
        {["Score", "Price", "Lead time", "Cost vs. life"].map((v) => (
          <button aria-pressed={tab === v} key={v} onClick={() => set(v)}>
            {v}
          </button>
        ))}
      </div>
      <small>{source}</small>
      {!data.length ? (
        <p>Select a material to compare.</p>
      ) : tab === "Cost vs. life" && !data.some((r) => r.life != null) ? (
        <p>Service life requires verification for these materials.</p>
      ) : (
        <ResponsiveContainer
          width="100%"
          height={Math.max(235, rows.length * 50)}
        >
          {tab === "Cost vs. life" ? (
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                type="number"
                dataKey="likely"
                name="Unit price"
                unit={" $/" + u.label}
              />
              <YAxis
                type="number"
                dataKey="life"
                name="Preliminary service life"
                unit=" yr"
              />
              <Tooltip
                content={({ payload }) =>
                  payload?.length ? (
                    <div className="tip">
                      {payload[0].payload.name} · ${payload[0].payload.likely}/
                      {u.label} · {payload[0].payload.life} yr (planning estimate)
                    </div>
                  ) : null
                }
              />
              <Scatter
                data={data.filter((r) => r.life != null)}
                fill="#1775c8"
              />
            </ScatterChart>
          ) : (
            <BarChart
              layout="vertical"
              data={data}
              margin={{ right: 22, left: 3 }}
            >
              <CartesianGrid horizontal={false} stroke="#dee7ed" />
              <XAxis
                type="number"
                domain={tab === "Score" ? [0, 100] : [0, "auto"]}
                fontSize={11}
              />
              <YAxis dataKey="name" type="category" width={100} fontSize={10} />
              <Tooltip formatter={(v) => String(v) + suffix} />
              <Legend />
              {series.map((k, i) => (
                <Bar
                  key={k}
                  dataKey={k}
                  name={k + suffix}
                  fill={["#1775c8", "#71b5da", "#173f60"][i]}
                >
                  {tab === "Score" &&
                    data.map((r, i) => (
                      <Cell key={r.name} fill={i ? "#75b8df" : "#173f60"} />
                    ))}
                </Bar>
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      )}
    </section>
  );
}

