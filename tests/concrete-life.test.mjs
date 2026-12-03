import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { catalog } from "../shared/materials.mjs";
import { evaluate } from "../shared/engine.mjs";
import { reference } from "../server/service.mjs";
import { durability, validDurability } from "../server/durability.mjs";

const project = {
  mode: "concrete",
  category: "All",
  strength: 5000,
  weeks: 8,
  cap: null,
  life: null,
  weights: [30, 10, 60],
};
const materials = catalog.concrete;
const unknown = reference(materials);
const scenario = Object.fromEntries(
  materials.map((m) => [
    m.id,
    { ...unknown[m.id], life: 35, lifeBand: [25, 35, 45] },
  ]),
);

test("weights redistribute immediately and remain comparable across eligible rows", () => {
  const r = evaluate(materials, { ...scenario, c5000: unknown.c5000 }, project);
  assert.ok(Math.abs(r.weights[0] - 0.75) < 1e-12);
  assert.deepEqual(r.weights.slice(1), [0.25, 0]);
  assert.equal(r.eligible.length, 3);
  assert(
    r.eligible.every((m) => Number.isFinite(m.score) && m.scores[2] === null),
  );
  assert.deepEqual(
    evaluate(materials, unknown, { ...project, weights: [0, 0, 100] }).weights,
    [0.5, 0.5, 0],
  );
});
test("shared durability affects scores equally across strength classes", () => {
  const r = evaluate(materials, scenario, project);
  assert.deepEqual(r.weights, [0.3, 0.1, 0.6]);
  assert(r.eligible.every((x) => x.scores[2] === 100 && x.life === 35));
});
test("minimum life is screened before any weight redistribution", () => {
  for (const min of [20, 35, 45]) {
    const r = evaluate(materials, scenario, { ...project, life: min });
    assert(
      r.eligible.length === 3 &&
        r.eligible.every((x) => x.status === "Conditional"),
    );
  }
  assert.equal(
    evaluate(materials, scenario, { ...project, life: 46 }).eligible.length,
    0,
  );
  const r = evaluate(materials, unknown, { ...project, life: 30 });
  assert.equal(r.eligible.length, 0);
  assert.equal(r.out.filter((x) => x.status === "Insufficient data").length, 3);
});
test("invalid durability output and unsupported severe exposure yield no years", async () => {
  for (const years of [[45, 35, 20], [0, 30, 50], [30, 30, 30], null])
    assert.equal(
      validDurability({
        years,
        assumptions: "Standard maintenance and a sound mix.",
      }).years,
      null,
    );
  const result = await durability(
    {
      ...project,
      exposure: "Marine or chloride exposure",
      application: "Concrete pavement",
    },
    "Houston, TX",
    () => assert.fail("no basis"),
    ".cache",
  );
  assert.equal(result.years, null);
});
test("scenario cache respects exposure and project notes and survives a refresh failure", async () => {
  const dir = await mkdtemp(join(tmpdir(), "mcbrown-durability-"));
  try {
    let calls = 0;
    const ask = async ({ payload }) => {
      calls++;
      assert.equal(payload.zip, "60601");
      return {
        years: [25, 35, 45],
        assumptions:
          "Assumes drainage, air entrainment, proper curing and periodic maintenance.",
      };
    };
    const p = {
      ...project,
      zip: "60601",
      application: "Concrete pavement",
      exposure: "Freeze-thaw exposure",
      durabilityNotes: "Air entrained pavement; regular inspections.",
    };
    await durability(p, "Chicago, IL", ask, dir);
    await durability({ ...p, strength: 8000 }, "Chicago, IL", ask, dir);
    assert.equal(calls, 1);
    await durability(
      { ...p, durabilityNotes: "Different maintenance plan" },
      "Chicago, IL",
      ask,
      dir,
    );
    assert.equal(calls, 2);
    assert.deepEqual(
      (
        await durability(
          { ...p, refresh: true },
          "Chicago, IL",
          async () => {
            throw Error();
          },
          dir,
        )
      ).years,
      [25, 35, 45],
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

