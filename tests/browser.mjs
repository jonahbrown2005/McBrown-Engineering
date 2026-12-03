import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const path =
  process.env.CHROME_PATH ||
  [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ].find(existsSync);
const browser = await chromium.launch({ executablePath: path, headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 900 },
  });
  page.setDefaultTimeout(175000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:" + (process.env.PORT || 8765));
  for (const a of await page.locator("nav a").all()) {
    const id = await a.getAttribute("href");
    assert.equal(await page.locator(id).count(), 1);
  }
  assert(
    await page.locator("#demo video, #demo iframe").isVisible(),
  );
  await page.getByRole("link", { name: "Launch Optimization Tool" }).click();
  const btn = (n) => page.getByRole("button", { name: n, exact: true });
  await btn("Load Example Project").click();
  await page.getByLabel("Unit system").selectOption("Metric");
  assert(
    Math.abs(
      +(await page.getByLabel("Minimum Required Yield Strength").inputValue()) -
        241.3165,
    ) < 0.001,
  );
  await btn("Run Optimization").click();
  await page.locator(".winner").waitFor();
  console.log("Metal example:", await page.locator(".winner h2").innerText());
  await btn("Lowest Cost").click();
  await btn("Generate AI Analysis").click();
  await page.waitForFunction(
    () =>
      document
        .querySelector(".results p[role=status]")
        ?.textContent?.includes("ranks first"),
    null,
    { timeout: 175000 },
  );
  console.log(
    "Validated live analysis:",
    await page.locator(".results p[role=status]").innerText(),
  );
  await btn("Price").click();
  assert(await page.locator(".recharts-wrapper").count());
  await btn("Lead time").click();
  await btn("Cost vs. life").click();
  await btn("Compare All").click();
  await btn("Concrete").click();
  assert(await page.getByText("Your comparison starts here.").isVisible());
  await btn("Load Example Project").click();
  await page.getByLabel("Project ZIP code").fill("10001");
  await page.getByLabel("Concrete volume").fill("20");
  await btn("Run Optimization").click();
  await page.locator(".winner").waitFor();
  assert.match(await page.locator(".winner").innerText(), /New York/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(350);
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  );
  await btn("Reset Inputs").click();
  await page.getByLabel("Project ZIP code").fill("abc");
  assert.equal(
    await page
      .getByLabel("Project ZIP code")
      .evaluate((e) => e.checkValidity()),
    false,
  );
  assert.deepEqual(errors, []);
  console.log("Desktop and mobile browser checks passed.");
} finally {
  await browser.close();
}

