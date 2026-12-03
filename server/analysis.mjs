export function analysisFacts(run) {
  const [a, b] = run.eligible,
    { project: p, weights: w } = run;
  const fixed = (v) => Number(v.toFixed(2)),
    unit = p.mode === "metals" ? "$/kg" : "$/yd³";
  const facts = [
    a.name +
      " ranks first at " +
      fixed(a.score) +
      "/100 with status " +
      a.status.toLowerCase() +
      ".",
    "Cost, lead time and service life contribute " +
      a.scores.map((s, i) => fixed((s ?? 0) * w[i])).join(", ") +
      " points respectively under the effective weights of " +
      w.map((v) => fixed(v * 100) + "%").join(", ") +
      ".",
    a.name +
      " has a likely unit cost of " +
      fixed(a.price[1]) +
      " " +
      unit +
      " and a likely order-to-delivery time of " +
      fixed(a.lead[1]) +
      " weeks.",
    "ZIP " +
      p.zip +
      " resolves to " +
      run.region +
      ". " +
      (run.est.status === "Reference data used"
        ? "The fallback scenario has no regional adjustment."
        : "Regional distribution, availability and order size informed these historical planning estimates."),
    "Verify unit pricing across " +
      a.price.map(fixed).join(" / ") +
      " " +
      unit +
      " (low / likely / high) and check procurement timing before purchase.",
    "Check the product specification, exposure, durability and project geometry before final selection.",
  ];
  if (!b) facts.push("Only eligible material: the score compares no alternatives.");
  else if (a.score===100) facts.push("The score of 100 reflects best or tied performance among eligible materials on every weighted criterion. Project suitability requires independent verification.");
  if (run.weightNote) facts.push(run.weightNote);
  if (run.est.durability?.years)
    facts.push(
      "All concrete classes share the preliminary planning range of " +
        run.est.durability.years[0] +
        "–" +
        run.est.durability.years[2] +
        " years, with " +
        a.life +
        " years used for scoring.",
    );
  if (b)
    facts.push(
      b.name +
        (a.score===b.score ? " ties for first at " : " follows at ") +
        fixed(b.score) +
        "/100, with likely cost " +
        fixed(b.price[1]) +
        " " +
        unit +
        " and lead time " +
        fixed(b.lead[1]) +
        " weeks.",
    );
  return facts;
}
export async function explain(run, bridge) {
  const facts = analysisFacts(run);
  const reply = await bridge({
    prompt:
      "Compose the written explanation by selecting the order of verified sentences. Return JSON with order: an array of every zero-based fact index exactly once, starting with 0. Sequence comparisons, project priorities, regional context and limitations for this project.",
    payload: {
      facts,
      project: run.project,
      ranking: run.eligible.map((x) => ({ id: x.id, score: x.score })),
    },
  });
  const order = reply?.order;
  if (
    !Array.isArray(order) ||
    order[0] !== 0 ||
    order.length !== facts.length ||
    new Set(order).size !== facts.length ||
    !order.every((i) => Number.isInteger(i) && i >= 0 && i < facts.length)
  )
    throw Error("Clemson analysis could not be validated. Retry.");
  return order.map((i) => facts[i]).join(" ");
}

