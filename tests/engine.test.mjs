import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { catalog } from "../shared/materials.mjs";
import { normalized, evaluate } from "../shared/engine.mjs";
import { units } from "../shared/units.mjs";
import {
  reference,
  validate,
  validateRows,
  estimates,
} from "../server/service.mjs";
import { explain } from "../server/analysis.mjs";
const p = {
  mode: "metals",
  zip: "29631",
  strength: 35000,
  weeks: 5,
  cap: 6,
  life: 25,
  qty: null,
  weights: [34, 33, 33],
  category: "All",
  exposure: "Not specified",
};
const base = reference(catalog.metals);
test("original prototype eligibility and scores", () => {
  const r = evaluate(catalog.metals, base, p);
  assert.deepEqual(
    r.eligible.map((x) => x.id),
    ["a36", "a572", "t6"],
  );
  assert.deepEqual(
    r.eligible.map((x) => +x.score.toFixed(1)),
    [67, 64.8, 49.5],
  );
  assert.equal(
    r.out.find((x) => x.id === "generic").status,
    "Insufficient data",
  );
});
test("uncertain, wholly rejected ranges and category filter", () => {
  for (const key of ["price", "lead"]) {
    const e = { ...base, a36: { ...base.a36, [key]: [1, 3, 7] } };
    const r = evaluate(catalog.metals, e, { ...p, category: "Carbon Steel" });
    assert.equal(r.eligible.find((x) => x.id === "a36").status, "Conditional");
    e.a36[key] = [7, 8, 9];
    assert.equal(
      evaluate(catalog.metals, e, p).out.find((x) => x.id === "a36").status,
      "Rejected",
    );
    assert(!r.eligible.some((x) => x.category === "Aluminum"));
  }
});
test("concrete strength, missing life and renormalization", () => {
  const c = catalog.concrete,
    e = reference(c),
    project = { ...p, cap: null, life: null, strength: 4000 };
  assert.match(evaluate(c,e,project).weightNote,/redistributes/);
  const r = evaluate(c, e, project);
  assert.equal(r.out.length, 1);
  assert.equal(r.eligible.length, 4);
  assert.equal(r.weights[2], 0);
  assert.equal(evaluate(c, e, { ...project, life: 30 }).eligible.length, 0);
});
test("equal values, zero weights, deterministic ties", () => {
  assert.deepEqual(normalized([0, 0, 0]), [1 / 3, 1 / 3, 1 / 3]);
  const ms = [
    { ...catalog.metals[0], id: "z" },
    { ...catalog.metals[0], id: "a" },
  ];
  const r = evaluate(
    ms,
    { a: base.a36, z: base.a36 },
    { ...p, weights: [0, 1, 0] },
  );
  assert.deepEqual(
    r.eligible.map((x) => [x.id, x.score]),
    [
      ["a", 100],
      ["z", 100],
    ],
  );
});
test("physical units and ZIP validation", () => {
  assert(Math.abs(35000 * units("metals", true).stress - 241.3165) < 0.001);
  assert(Math.abs(6 / units("metals", false).amount - 2.72155) < 0.0001);
  assert.equal(units("concrete", true).amount, 0.764554857984);
  validate(p);
  assert.throws(() => validate({ ...p, zip: "1234" }));
  assert.throws(() => validate({ ...p, qty: -1 }));
});
const raw = (materials, unit) =>
  Object.fromEntries(
    materials.map((m) => [
      m.id,
      {
        unit,
        price: [1, 2, 3],
        prep: [1, 2, 3],
        travel: [1, 2, 3],
        freight: null,
        confidence: "low",
        assumption: "Standard order",
        reason: "Historical knowledge",
      },
    ]),
  );
test("invalid AI fields rejected", () => {
  const m = [catalog.metals[0]];
  for (const bad of [
    { price: [4, 2, 3] },
    { unit: "USD/lb" },
    { prep: [-1, 0, 1] },
    { reason: "https://invalid" },
    { travel: null },
  ]) {
    const v = raw(m, "USD/kg");
    Object.assign(v.a36, bad);
    assert.throws(() => validateRows(v, m, "USD/kg"));
  }
  assert.throws(() => validateRows({}, m, "USD/kg"));
});
test("cache reuse, refresh failure, distinct region and fallback", async () => {
  const dir = await mkdtemp(join(tmpdir(), "mcbrown-test-"));
  try {
    let calls = 0;
    const ask = async ({ payload }) => {
      calls++;
      assert.equal(payload.zip, p.zip);
      return raw(payload.materials, payload.unit);
    };
    const fail = async () => {
      throw Error("Clemson API returned HTTP 429");
    };
    await estimates(p, "Clemson, SC", ask, dir);
    await estimates({ ...p, weights: [0, 0, 1] }, "Clemson, SC", ask, dir);
    assert.equal(calls, 1);
    assert.match(
      (await estimates({ ...p, refresh: true }, "Clemson, SC", fail, dir))
        .status,
      /Cached/,
    );
    const fallback = await estimates(
      { ...p, zip: "10001" },
      "New York City, NY",
      fail,
      dir,
    );
    assert.equal(fallback.status, "Reference data used");
    assert.match(fallback.error, /429/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("AI cannot rewrite verified analysis or rankings", async () => {
  const run = {
    ...evaluate(catalog.metals, base, p),
    project: p,
    est: { status: "Reference data used" },
    region: "Clemson, SC",
  };
  await assert.rejects(explain(run, async () => ({ order: [9] })));
  assert.match(
    await explain(run, async ({ payload }) => ({
      order: payload.facts.map((_, i) => i),
    })),
    /^ASTM A36 ranks first/,
  );
});

