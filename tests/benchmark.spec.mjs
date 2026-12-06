import { test, expect } from "@playwright/test";
import { performance } from "node:perf_hooks";
test("measure two paths to the same two prices and RAM values", async ({page}, testInfo) => {
  const samples = { catalog:[], adaptive:[] };
  await page.route("https://fonts.googleapis.com/**", route => route.abort());
  await page.addInitScript(() => {
    window.walkthroughClicks = 0;
    document.addEventListener("click", () => window.walkthroughClicks++, true);
  });
  for (const path of ["catalog","adaptive","adaptive","catalog","catalog","adaptive"]) {
    await page.goto("/?demo=1");
    await expect(page.locator("#homePicks button")).toHaveCount(3);
    const start = performance.now();
    if (path === "catalog") {
      await page.locator(".departmentNav [data-department=laptop]").click();
      for (const [model,price] of [["L14","65,990"],["T14 Gen","69,990"]]) {
        await page.locator("#taskNav button").filter({hasText:model}).first().click();
        await expect(page.locator(".productPrice")).toContainText(price);
        await expect(page.locator("#productHighlights")).toContainText("16 GB");
      }
    } else {
      await page.locator(".searchInput").fill("Compare coding laptops under ₹70,000");
      await page.locator(".searchSubmit").click();
      const table = page.locator("#tech-compare");
      await expect(table.locator("thead th").nth(1)).toContainText("L14");
      await expect(table.locator("thead th").nth(2)).toContainText("T14 Gen");
      await expect(table.getByRole("row").filter({hasText:"Demo price"}).locator("td")).toHaveText(["₹65,990","₹69,990"]);
      await expect(table.getByRole("row").filter({hasText:"Memory"}).locator("td")).toHaveText(["16 GB","16 GB"]);
    }
    const ms = Math.round(performance.now() - start);
    const clicks = await page.evaluate(() => window.walkthroughClicks);
    expect(clicks).toBe(path === "catalog" ? 3 : 1);
    const {transformationMs, components} = await page.locator("#layoutMeasurements").evaluate(el => ({
      transformationMs:Number(el.dataset.transformationMs), components:Number(el.dataset.components)
    }));
    expect(transformationMs).toBeGreaterThanOrEqual(0);
    expect(components).toBeGreaterThan(0);
    samples[path].push({ms,clicks,transformationMs,components});
  }
  console.log("BENCHMARK " + JSON.stringify(samples));
  await testInfo.attach("walkthrough.json",{body:JSON.stringify(samples,null,2),contentType:"application/json"});
});
