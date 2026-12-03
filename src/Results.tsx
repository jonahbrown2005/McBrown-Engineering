import React, { useState } from "react";
import { Trophy } from "lucide-react";
import { Charts } from "./Charts";
import { catalog, disclaimer } from "../shared/materials.mjs";
const n = (v: number) =>
  v.toLocaleString("en-US", { maximumFractionDigits: 2 });
export function Results({ r, u, again, refresh, analyze }: any) {
  const [hidden, hide] = useState<string[]>([]),
    [analysis, setAnalysis] = useState(""),
    [busy, setBusy] = useState(false);
  const { eligible, out, project: p, est } = r,
    top = eligible[0],
    next = eligible[1];
  const price = (v: number) => "$" + n(v / u.amount) + "/" + u.label,
    strength = (v: number) => n(v * u.stress) + " " + u.pressure;
  const range = (a: number[], f: any = n) =>
    a ? f(a[0]) + " – " + f(a[2]) : "Unavailable";
  return (
    <div className="results">
      <section className="panel">
        <small className="eyebrow">Project constraints</small>
        <h3>
          {r.region} · {p.zip}
        </h3>
        <p>
          {p.mode === "metals" ? "Steel & Aluminum" : "Concrete"} · {p.category}{" "}
          · ≥ {strength(p.strength)} · ≤ {p.weeks} weeks
          {p.life != null && " · ≥ " + p.life + " years"}
          {p.cap != null && " · ≤ " + price(p.cap)} · {p.exposure}
          {p.qty != null && " · " + n(p.qty * u.amount) + " " + u.label}
        </p>
        <span className={est.error ? "amber" : "green"}>{est.status}</span>{" "}
        {est.error}
        <div className="tabs">
          <button onClick={again}>Rerun Optimization</button>
          <button onClick={refresh}>Refresh AI Estimates</button>
        </div>
      </section>
      {p.mode === "concrete" && (
        <section className="panel">
          <h3>Concrete durability assumptions</h3>
          {est.durability?.years && (
            <p>
              <b>
                Preliminary planning estimate: {est.durability.years[1]} years
              </b>{" "}
              (range {est.durability.years[0]}–{est.durability.years[2]} years
              until major rehabilitation). The same scenario applies to all
              strength classes.
            </p>
          )}
          <p>{est.durability?.assumptions}</p>
          {p.life != null && !est.durability?.years && (
            <p>
              Your {p.life}-year minimum remains in force. Materials without
              supporting durability information require verification and are
              excluded from the ranking.
            </p>
          )}
          {r.weightNote && (
            <p>
              {r.weightNote} Effective weights: cost {n(r.weights[0] * 100)}%,
              procurement {n(r.weights[1] * 100)}%, service life 0%.
            </p>
          )}
          {p.application === "Concrete pavement" && (
            <small>
              Engineering context:{" "}
              <a href="https://www.fhwa.dot.gov/pavement/pubs/hif18012.pdf">
                FHWA paving concrete guidance
              </a>{" "}
              ·{" "}
              <a href="https://international.fhwa.dot.gov/pubs/pl07027/llcp_07_03.cfm">
                FHWA pavement performance examples
              </a>
            </small>
          )}
        </section>
      )}
      {top ? (
        <>
          <section className="winner">
            <div className="eyebrow">
              <Trophy size={18} />{" "}
              {top.status === "Conditional"
                ? "Conditional candidate"
                : "Top ranked recommendation"}{" "}
              · Rank 01
            </div>
            <h2>{top.name}</h2>
            <b>
              {top.category} · {top.status}
            </b>
            <div className="big">
              {n(top.score)}
              <small> / 100{eligible.length===1 && " · Only eligible material"}</small>
            </div>
            {top.score===100 && <p>{eligible.length===1 ? "This material has no eligible comparison peer." : "This material is best or tied for best on every criterion with a positive effective weight."} The score measures relative performance among eligible materials. Suitability for the project still requires engineering verification.</p>}
            <p>
              {strength(top.strength)} · {price(top.price[1])} (
              {range(top.price, price)}) · {n(top.lead[1])} weeks (
              {range(top.lead)}) ·{" "}
              {top.life
                ? top.life +
                  (p.mode === "concrete"
                    ? " years preliminary planning life"
                    : " years illustrative life")
                : "Service life requires verification"}{" "}
              · {r.region}
            </p>
            {p.qty != null && (
              <p>
                Estimated material cost ${n(top.price[1] * p.qty)} · Delivered
                cost{" "}
                {top.freight == null
                  ? "requires freight confirmation"
                  : "$" + n(top.price[1] * p.qty + top.freight)}
              </p>
            )}
          </section>
          <section className="panel">
            <h3>Recommendation & tradeoffs</h3>
            <p>
              Of {eligible.length + out.length} evaluated, {eligible.filter(x=>x.status==="Passes preliminary screening").length} passed preliminary screening and {eligible.filter(x=>x.status==="Conditional").length} were conditionally eligible.{" "}
              {top.reasons.join(". ")}{" "}
              {next && (top.score===next.score ? "The highest weighted score is tied. Material ID determines the display order." :
                top.name+" leads " +
                  next.name +
                  " by " +
                  n(top.score - next.score) +
                  " points. " +
                  (top.score - next.score < 5
                    ? "The close scores make this ranking sensitive to prices and priorities."
                    : ""))}
            </p>
            <p>
              {top.assumption} {top.reason}
            </p>
          </section>
          <section className="panel">
            <h3>AI Material Analysis</h3>
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  setAnalysis(await analyze());
                } catch (e) {
                  setAnalysis(String(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Generating analysis…" : "Generate AI Analysis"}
            </button>
            {analysis && <p role="status">{analysis}</p>}
          </section>
          <section className="panel">
            <h3>Feasible Materials</h3>
            <button onClick={() => hide([])}>Compare All</button>
            <table className="comparison">
              <thead>
                <tr>
                  <th>Compare</th>
                  <th>Rank / grade</th>
                  <th>
                    {p.mode === "metals" ? "Yield strength" : "28-day strength"}
                  </th>
                  <th>Unit price</th>
                  <th>Lead time</th>
                  <th>{p.mode === "concrete" ? "Preliminary life" : "Life"}</th>
                  <th>Score</th>
                </tr>
              </thead>
              <tbody>
                {eligible.map((x, i) => (
                  <tr className={i ? "" : "first"} key={x.id}>
                    <td data-label="Compare">
                      <input
                        type="checkbox"
                        aria-label={"Compare " + x.name}
                        checked={!hidden.includes(x.id)}
                        onChange={() =>
                          hide(
                            hidden.includes(x.id)
                              ? hidden.filter((t) => t !== x.id)
                              : [...hidden, x.id],
                          )
                        }
                      />
                    </td>
                    <th scope="row">
                      #{i + 1} {x.name}
                      <small
                        className={
                          x.status === "Conditional" ? "amber" : "green"
                        }
                      >
                        {x.status}
                      </small>
                    </th>
                    <td data-label="Strength">{strength(x.strength)}</td>
                    <td data-label="Price">
                      {price(x.price[1])}
                      <small>{range(x.price, price)}</small>
                    </td>
                    <td data-label="Lead time">
                      {n(x.lead[1])} wk<small>{range(x.lead)} wk</small>
                    </td>
                    <td data-label="Life">
                      {x.life ? x.life + " yr" : "Verify"}
                    </td>
                    <td data-label="Score">
                      <b>{n(x.score)}</b>{eligible.length===1 && <small>Only eligible material</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {eligible
              .filter((x) => x.reasons.length)
              .map((x) => (
                <small key={x.id} className="note">
                  {x.name}: {x.reasons.join(". ")}
                </small>
              ))}
          </section>
          <Charts
            rows={eligible.filter((x) => !hidden.includes(x.id))}
            u={u}
            source={est.status}
          />
          <section className="panel">
            <h3>Weighted Score Breakdown</h3>
            <p>
              Cost / lead time / life weights:{" "}
              {r.weights.map((w) => n(100 * w) + "%").join(" / ")}
            </p>
            {eligible.map((x) => (
              <p key={x.id}>
                <b>{x.name}</b> ·{" "}
                {x.scores
                  .map((s) => (s == null ? "omitted" : n(s)))
                  .join(" / ")}{" "}
                → {n(x.score)}
              </p>
            ))}
            <details>
              <summary>Formula</summary>
              <p>
                Cost and lead time: 100 × (max − value) / (max − min). Life: 100
                × (value − min) / (max − min). Score = cost score × cost weight
                + lead score × lead weight + life score × life weight. Equal
                values receive 100. Zero identifies the lowest relative
                performance on a criterion. Screening is evaluated separately.
              </p>
            </details>
          </section>
        </>
      ) : (
        <section className="panel">
          <h3>No eligible materials</h3>
          <p>Review the screening reasons below or adjust the constraints.</p>
        </section>
      )}
      <details className="panel">
        <summary>
          Screened Out / Data Verification Required ({out.length})
        </summary>
        {out.map((x) => (
          <p key={x.id}>
            <b>
              {x.name} · {x.status}
            </b>
            <br />
            {x.reasons.join(". ")}
          </p>
        ))}
      </details>
      <details className="panel">
        <summary>Data Sources & Assumptions</summary>
        <p>
          Prices are AI-generated estimates intended for preliminary engineering
          planning and comparison. They are not live supplier quotes and should
          be independently confirmed before purchasing. Reference estimates,
          when used, are illustrative fixed scenarios. Unit prices exclude
          freight, taxes and installation.{" "}
          {p.qty == null ? "Total delivered cost needs an order quantity." : ""}
        </p>
        <p>
          Estimate generated: {est.date || "Reference scenario"}. Underlying
          market publication dates unavailable. The model uses historical
          knowledge and supplied reference data. No live market retrieval.
          Location lookup: Zippopotam.us.
        </p>
        <p>
          Prototype strengths depend on product form, thickness, grade and
          temper. Metal life values are illustrative and depend on maintenance,
          coatings and exposure. Concrete classes use 28-day specified strength;
          verify the mix, curing, exposure and durability. Density references:
          MatWeb representative values.
        </p>
        <a href="https://www.concrete.org/frequentlyaskedquestions/faqid/13.aspx">
          ACI strength testing guidance
        </a>
        <details>
          <summary>Inspect Dataset</summary>
          {catalog[p.mode].map((m) => {
            const e = est.rows[m.id];
            return (
              <article key={m.id}>
                <b>{m.name}</b>
                <p>
                  {m.category} ·{" "}
                  {m.strength ? strength(m.strength) : "Strength unverified"} ·{" "}
                  {m.ref} ·{" "}
                  {m.density ? m.density + " kg/m³" : "Density unavailable"} ·{" "}
                  {e?.lifeBand
                    ? e.lifeBand.join(" / ") +
                      " yr preliminary (low / representative / high)"
                    : m.life
                      ? m.life + " years illustrative"
                      : "Life requires verification"}
                </p>
                {e && (
                  <p>
                    {range(e.price, price)} · Preparation {range(e.prep)} wk ·
                    Travel {range(e.travel)} h · Total {range(e.lead)} wk ·{" "}
                    {e.confidence} confidence. {e.reason} {e.assumption}{" "}
                    {p.qty != null &&
                      "Material $" +
                        n(e.price[1] * p.qty) +
                        "; freight " +
                        (e.freight == null
                          ? "unavailable"
                          : "$" + n(e.freight))}
                  </p>
                )}
              </article>
            );
          })}
        </details>
      </details>

      <p className="fine">{disclaimer}</p>
    </div>
  );
}

