import { durability, applications } from "./durability.mjs";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { join } from "node:path";
import { catalog, exposures } from "../shared/materials.mjs";
const bundled = join(
  process.env.USERPROFILE || ".",
  ".cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe",
);
export function bridge(job) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.env.RCD_PYTHON || (existsSync(bundled) ? bundled : "python"),
      ["server/bridge.py"],
      { windowsHide: true, env: { ...process.env, PYTHONIOENCODING: "utf-8" } },
    );
    let out = "";
    const timer = setTimeout(
      () => child.kill(),
      job.action === "suppliers" ? 300000 : 145000,
    );
    child.on("error", () => {
      clearTimeout(timer);
      reject(Error("Python client could not start. Check RCD_PYTHON."));
    });
    child.stdout.on("data", (d) => (out += d));
    child.stderr.resume();
    child.stdin.on("error", () => {});
    child.on("close", () => {
      clearTimeout(timer);
      try {
        const v = JSON.parse(out);
        if (v.error) throw Error(v.error);
        resolve(v.data);
      } catch (e) {
        reject(
          Error(out ? e.message : "Python client unavailable or timed out."),
        );
      }
    });
    child.stdin.end(JSON.stringify(job));
  });
}
const numeric = (x) => typeof x === "number" && Number.isFinite(x) && x >= 0;
export function validate(p) {
  if (
    p.mode === "concrete" &&
    ((p.application !== undefined && !applications.includes(p.application)) ||
      (p.durabilityNotes !== undefined &&
        (typeof p.durabilityNotes !== "string" ||
          p.durabilityNotes.length > 1000)))
  )
    throw Error("Invalid concrete durability context.");
  if (
    !catalog[p.mode] ||
    !Object.hasOwn(catalog, p.mode) ||
    !/^\d{5}$/.test(p.zip) ||
    typeof p.zip !== "string"
  )
    throw Error("Choose a valid material mode and five-digit ZIP.");
  if (
    !exposures.includes(p.exposure) ||
    !["All", ...catalog[p.mode].map((m) => m.category)].includes(p.category)
  )
    throw Error("Invalid project category or exposure.");
  if (
    ![p.strength, p.weeks].every(numeric) ||
    ![p.life, p.cap, p.qty].every((x) => x === null || numeric(x)) ||
    p.qty === 0 ||
    !Array.isArray(p.weights) ||
    p.weights.length !== 3 ||
    !p.weights.every((x) => numeric(x) && x <= 100)
  )
    throw Error("Check project quantities, constraints and weights.");
}
const band = (a) =>
  Array.isArray(a) &&
  a.length === 3 &&
  a.every((x, i) => numeric(x) && (!i || x >= a[i - 1]));
export function validateRows(raw, materials, unit) {
  if (!raw || Object.keys(raw).length !== materials.length)
    throw Error("Estimate list incomplete.");
  const rows = {};
  for (const m of materials) {
    const r = raw[m.id];
    if (
      !r ||
      r.unit !== unit ||
      ![r.price, r.prep, r.travel].every(band) ||
      r.price[0] <= 0 ||
      !(r.freight === null || numeric(r.freight)) ||
      !["low", "moderate", "high"].includes(r.confidence) ||
      !["assumption", "reason"].every(
        (k) =>
          typeof r[k] === "string" &&
          r[k].length > 0 &&
          r[k].length < 900 &&
          !/https?:|www\.|supplier quote|real-time data/i.test(r[k]),
      )
    )
      throw Error("Invalid estimate fields for " + m.name);
    rows[m.id] = {
      price: r.price,
      prep: r.prep,
      travel: r.travel,
      lead: r.prep.map((v, i) => v + r.travel[i] / 168),
      freight: r.freight,
      confidence: r.confidence,
      reason: r.reason,
      assumption: r.assumption,
    };
  }
  return rows;
}
export function reference(materials) {
  return Object.fromEntries(
    materials
      .filter((m) => m.cost != null)
      .map((m) => [
        m.id,
        {
          price: Array(3).fill(m.cost),
          lead: Array(3).fill(m.lead),
          prep: null,
          travel: null,
          freight: null,
          confidence: "low",
          assumption:
            "Illustrative baseline; no regional adjustment or freight.",
          reason: "Fixed planning scenario; uncertainty is unquantified.",
        },
      ]),
  );
}
const prompt =
  "Estimate each exact material ID. Return JSON keyed by ID, each with unit (exact requested canonical unit), price [low,likely,high] material only, prep [low,likely,high] weeks of procurement/scheduling before dispatch, travel [low,likely,high] hours after dispatch, freight (total USD for entire order, null if no quantity or unknown), confidence (low or moderate), reason and assumption (brief). Use supplied prototype data and historical knowledge only. No citations, supplier names, quotes or claims of current prices. Consider region, grade, product form, quantity, logistics and availability. For ready-mix distinguish scheduling from travel. Do not supply engineering properties.";
const pending = new Map();
async function commercial(p, region, ask, dir) {
  const materials = catalog[p.mode].filter((m) => m.strength !== null);
  const ctx = {
    version: 2,
    mode: p.mode,
    zip: p.zip,
    region,
    quantity: p.qty,
    unit: p.mode === "metals" ? "USD/kg" : "USD/yd3",
    exposure: p.exposure,
    materials: materials.map(({ id, name, cost }) => ({
      id,
      name,
      referenceUnitPrice: cost,
    })),
  };
  const hash = createHash("sha256").update(JSON.stringify(ctx)).digest("hex"),
    file = join(dir, hash + ".json");
  let cached;
  try {
    cached = JSON.parse(await readFile(file, "utf8"));
  } catch {}
  if (cached && !p.refresh)
    return { ...cached, status: "Cached Clemson estimates" };
  if (pending.has(file)) return pending.get(file);
  const job = (async () => {
    try {
      const rows = validateRows(
        await ask({ prompt, payload: ctx }),
        materials,
        ctx.unit,
      );
      const result = {
        rows,
        date: new Date().toISOString(),
        status: "New Clemson estimates",
      };
      await mkdir(dir, { recursive: true });
      const tmp = file + randomUUID();
      await writeFile(tmp, JSON.stringify(result));
      await rename(tmp, file);
      return result;
    } catch (e) {
      return {
        ...(cached || { rows: reference(materials), date: null }),
        status: cached ? "Cached Clemson estimates" : "Reference data used",
        error: e.message,
      };
    }
  })();
  pending.set(file, job);
  try {
    return await job;
  } finally {
    pending.delete(file);
  }
}

export async function estimates(p, region, ask = bridge, dir = ".cache") {
  if (p.mode !== "concrete") return commercial(p, region, ask, dir);
  const [prices, life] = await Promise.all([
    commercial(p, region, ask, dir),
    durability(p, region, ask, dir),
  ]);
  const rows = Object.fromEntries(
    Object.entries(prices.rows).map(([id, r]) => [
      id,
      { ...r, lifeBand: life.years, life: life.years?.[1] ?? null },
    ]),
  );
  return { ...prices, rows, durability: life };
}
