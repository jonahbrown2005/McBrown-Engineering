import { Github } from "lucide-react";
import projectMetadata from "../package.json";
import { Suppliers } from "./Suppliers";
import React, { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Layers3, ArrowRight } from "lucide-react";
import { Intro, logo } from "./Intro";
import { Results } from "./Results";
import { catalog, exposures, disclaimer } from "../shared/materials.mjs";
import { units } from "../shared/units.mjs";
import { evaluate, normalized } from "../shared/engine.mjs";
import "./style.css";
const initial = (mode = "metals", example = false) => ({
  mode,
  zip: example ? "29631" : "",
  category: "All",
  exposure: exposures[0],
  strength: example ? (mode === "metals" ? 35000 : 4000) : null,
  weeks: example ? (mode === "metals" ? 5 : 3) : null,
  life: example && mode === "metals" ? 25 : null,
  cap: example && mode === "metals" ? 2.72 * 2.2046226218487757 : null,
  qty: null,
  weights: [34, 34, 34],
  application: "Not specified",
  durabilityNotes: "",
});
async function api(path: string, body: any) {
  const res = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Request unsuccessful");
  return data;
}
function Dashboard() {
  const [p, P] = useState<any>(initial()),
    [metric, M] = useState(false),
    [run, R] = useState<any>(null),
    [state, S] = useState("Awaiting inputs"),
    [pending, B] = useState(false),
    seq = useRef(0);
  const u = units(p.mode, metric),
    metal = p.mode === "metals";
  function reset(next) {
    seq.current++;
    P(next);
    R(null);
    B(false);
    S("Awaiting inputs");
  }
  function change(k, v) {
    if (k === "weights" && run) {
      P({ ...p, weights: v });
      return;
    }
    reset({ ...p, [k]: v });
  }
  async function submit(refresh = false) {
    const id = ++seq.current;
    B(true);
    S("Generating AI estimates…");
    try {
      const d = await api("optimize", { ...p, refresh });
      if (id !== seq.current) return;
      S("Evaluating materials…");

      R(d);
      S(d.est.error ? d.est.status : "Evaluation complete");
    } catch (e) {
      if (id === seq.current) {
        S("Evaluation failed · " + e.message);
        R(null);
      }
    } finally {
      if (id === seq.current) B(false);
    }
  }
  const result = run
    ? { ...run, ...evaluate(catalog[p.mode], run.est.rows, p), project: p }
    : null;
  const field = (k, label, unit, required = false, factor = 1, tip = "") => (
    <label title={tip}>
      {label} <small>{unit}</small>
      <input
        aria-label={label}
        required={required}
        type="number"
        min={k === "qty" ? "0.00000001" : "0"}
        step="any"
        value={p[k] == null ? "" : Number((p[k] * factor).toPrecision(12))}
        onChange={(e) =>
          change(
            k,
            e.target.value === "" ? null : Number(e.target.value) / factor,
          )
        }
      />
    </label>
  );
  const weights = normalized(p.weights),
    names = ["Material cost", "Procurement lead time", "Service life"];
  return (
    <div id="tool">
      <div className="wrap">
        <h2>Optimization dashboard</h2>
        <div className="workspace">
          <form
            className="panel inputs"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <h3>Project inputs</h3>
            <div className="tabs">
              {["metals", "concrete"].map((m) => (
                <button
                  type="button"
                  key={m}
                  aria-pressed={p.mode === m}
                  onClick={() => {
                    M(false);
                    reset({ ...initial(m), zip: p.zip });
                  }}
                >
                  {m === "metals" ? "Steel & Aluminum" : "Concrete"}
                </button>
              ))}
            </div>
            <label>
              Project ZIP code
              <input
                required
                pattern="[0-9]{5}"
                inputMode="numeric"
                maxLength={5}
                placeholder="29631"
                value={p.zip}
                onChange={(e) => change("zip", e.target.value)}
              />
            </label>
            <label>
              Unit system
              <select
                value={metric ? "Metric" : "Imperial"}
                onChange={(e) => M(e.target.value === "Metric")}
              >
                <option>Imperial</option>
                <option>Metric</option>
              </select>
            </label>
            {field(
              "strength",
              metal
                ? "Minimum Required Yield Strength"
                : "Minimum Required Compressive Strength (f'c)",
              u.pressure,
              true,
              u.stress,
              metal
                ? "Compare yield strength for the specified form and temper."
                : "Compare specified 28-day compressive strength.",
            )}
            {field("weeks", "Maximum procurement lead time", "weeks", true)}
            <label>
              Material category
              <select
                value={p.category}
                onChange={(e) => change("category", e.target.value)}
              >
                {[
                  "All",
                  ...new Set(catalog[p.mode].map((x) => x.category)),
                ].map((v: string) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <details open>
              <summary>Optional requirements</summary>
              {!metal && (
                <>
                  <label>
                    Concrete application
                    <select
                      value={p.application}
                      onChange={(e) => change("application", e.target.value)}
                    >
                      {[
                        "Not specified",
                        "Concrete pavement",
                        "Building or other structure",
                      ].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Durability context (optional)
                    <input
                      maxLength={1000}
                      value={p.durabilityNotes}
                      placeholder="Mix, curing, maintenance or comparable project history"
                      onChange={(e) =>
                        change("durabilityNotes", e.target.value)
                      }
                    />
                  </label>
                </>
              )}
              {field(
                "life",
                "Minimum service life",
                "years",
                false,
                1,
                "Illustrative; verify exposure and maintenance.",
              )}
              {field(
                "cap",
                "Maximum unit cost",
                "$/" + u.label,
                false,
                1 / u.amount,
              )}
              {field(
                "qty",
                metal ? "Material weight" : "Concrete volume",
                u.label,
                false,
                u.amount,
              )}
              <label>
                Exposure environment
                <select
                  value={p.exposure}
                  onChange={(e) => change("exposure", e.target.value)}
                >
                  {exposures.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            </details>
            <h4>Optimization preferences</h4>
            <div className="tabs">
              {[
                "Balanced",
                "Lowest Cost",
                "Fastest Procurement",
                "Longest Service Life",
              ].map((v, i) => (
                <button
                  type="button"
                  key={v}
                  onClick={() =>
                    change(
                      "weights",
                      i
                        ? [0, 1, 2].map((j) => (j === i - 1 ? 70 : 15))
                        : [34, 34, 34],
                    )
                  }
                >
                  {v}
                </button>
              ))}
            </div>
            {names.map((v, i) => (
              <label key={v}>
                {v}
                <small>{(weights[i] * 100).toFixed(1)}%</small>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={p.weights[i]}
                  onChange={(e) => {
                    const a = [...p.weights];
                    a[i] = +e.target.value;
                    change(
                      "weights",
                      a.every((x) => x === 0) ? [34, 34, 34] : a,
                    );
                  }}
                />
              </label>
            ))}
            <div className="distribution">
              {weights.map((w, i) => (
                <i
                  key={i}
                  style={{
                    width: 100 * w + "%",
                    background: ["#1775c8", "#75c8f2", "#173f60"][i],
                  }}
                />
              ))}
            </div>
            <button className="primary" disabled={pending}>
              {pending ? "Evaluating…" : "Run Optimization"}{" "}
              <ArrowRight size={16} />
            </button>
            <div className="tabs">
              <button
                type="button"
                onClick={() => {
                  M(false);
                  reset(initial(p.mode, true));
                }}
              >
                Load Example Project
              </button>
              <button
                type="button"
                onClick={() => {
                  M(false);
                  reset(initial(p.mode));
                }}
              >
                Reset Inputs
              </button>
            </div>
          </form>
          <div className="right">
            <div className="resulthead">
              <h3>Results & tradeoffs</h3>
              <small role="status">{state}</small>
            </div>
            {result ? (
              <Results
                key={run.token + JSON.stringify(p.weights)}
                r={result}
                u={u}
                again={() => submit()}
                refresh={() => submit(true)}

                analyze={async () => {
                  return (
                    await api("analysis", {
                      token: run.token,
                      weights: p.weights,
                    })
                  ).text;
                }}
              />
            ) : (
              <div className="empty">
                <Layers3 size={44} />
                <h2>Your comparison starts here.</h2>
                <p>
                  Define Requirements → Evaluate Materials → Review
                  Recommendations
                </p>
              </div>
            )}
            <Suppliers
              key={[p.zip, p.mode, result?.eligible?.[0]?.id].join("-")}
              zip={p.zip}
              mode={p.mode}
              material={result?.eligible?.[0]?.id}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
function App() {
  const sourceUrl = (projectMetadata as { repository?: { url: string } }).repository?.url;
  return (
    <>
      <Intro />
      <Dashboard />
      <footer>
        <div className="wrap">
          {logo}
          {sourceUrl && <a className="footer-source" href={sourceUrl} target="_blank" rel="noopener noreferrer"><Github size={18} aria-hidden="true" />View Source Code on GitHub</a>}
          <p>{disclaimer}</p>
        </div>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);


