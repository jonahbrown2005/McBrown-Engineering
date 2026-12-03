export function normalized(values) {
  const sum = values.reduce((a, b) => a + b, 0);
  return sum ? values.map((x) => x / sum) : values.map(() => 1 / values.length);
}
export function screen(material, e, p) {
  const fail = [],
    missing = [],
    check = [];
  if (material.strength == null) missing.push("Verified strength unavailable");
  else if (material.strength + 1e-7 < p.strength)
    fail.push("Strength below minimum");
  if (p.life != null) {
    if (Array.isArray(e?.lifeBand)) {
      const [low, , high] = e.lifeBand;
      if (high < p.life)
        fail.push("Preliminary service-life range below minimum");
      else
        check.push(
          low < p.life
            ? "Service-life range crosses minimum; verify durability"
            : "Minimum service life depends on unverified planning assumptions",
        );
    } else if (material.life == null)
      missing.push(
        "Required service life cannot be verified without durability information",
      );
    else if (material.life < p.life)
      fail.push("Illustrative service life below minimum");
  }
  for (const [label, key, limit] of [
    ["Unit cost", "price", p.cap],
    ["Lead time", "lead", p.weeks],
  ]) {
    if (!e?.[key]) missing.push(label + " unavailable");
    else if (limit != null) {
      const [low, , high] = e[key];
      if (low > limit) fail.push(label + " exceeds limit");
      else if (high > limit) check.push(label + " range crosses limit");
    }
  }
  return {
    status: fail.length
      ? "Rejected"
      : missing.length
        ? "Insufficient data"
        : check.length
          ? "Conditional"
          : "Passes preliminary screening",
    reasons: [...fail, ...missing, ...check],
  };
}
export function evaluate(materials, estimates, p) {
  const eligible = [],
    out = [];
  for (const m of materials.filter(
    (m) => p.category === "All" || m.category === p.category,
  )) {
    const e = estimates[m.id],
      s = screen(m, e, p),
      row = { ...m, ...e, ...s };
    if (s.status === "Rejected" || s.status === "Insufficient data")
      out.push(row);
    else eligible.push(row);
  }
  let w = normalized(p.weights);
  const missingLife = eligible.some((r) => r.life == null) && w[2] > 0;
  let weightNote = "";
  if (missingLife) {
    const total = w[0] + w[1];
    w = total ? [w[0] / total, w[1] / total, 0] : [0.5, 0.5, 0];
    weightNote = total
      ? "Comparable service-life estimates are unavailable. The ranking redistributes that weight in proportion to cost and lead time."
      : "Only service life was weighted and no comparable estimate is available. The ranking gives cost and lead time equal weight.";
  }
  const columns = [
    eligible.map((r) => r.price[1]),
    eligible.map((r) => r.lead[1]),
    eligible.map((r) => r.life),
  ];
  eligible.forEach((r, i) => {
    r.scores = columns.map((col, j) => {
      if (col.some((x) => x == null)) return null;
      const lo = Math.min(...col),
        hi = Math.max(...col);
      return hi === lo
        ? 100
        : 100 * ((j === 2 ? col[i] - lo : hi - col[i]) / (hi - lo));
    });
    // Preserve the exact endpoint when normalized weights have a repeating decimal.
    const bestOnEveryWeightedCriterion = r.scores.every((x, j) => w[j] === 0 || x === 100);
    r.score = bestOnEveryWeightedCriterion ? 100 : r.scores.reduce((s, x, j) => s + (x ?? 0) * w[j], 0);
  });
  eligible.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return { eligible, out, weights: w, weightNote };
}

