import { chromium } from "@playwright/test";
const base = "http://127.0.0.1:3300";
const role = process.argv[2];
const paths = process.argv.slice(3);
const browser = await chromium.launch();
const ctx = await browser.newContext({ locale: "fr-FR" });
if (role !== "aucun")
  await ctx.addCookies([
    { name: "e2e-groups", value: encodeURIComponent(role), url: base },
  ]);
const page = await ctx.newPage();
const errs = [];
page.on("console", (m) => {
  if (m.type() === "error") errs.push(m.text());
});
page.on("pageerror", (e) => errs.push("PAGEERROR " + e.message));
for (const p of paths) {
  await page.goto(base + p);
  await page.waitForTimeout(2500);
  console.log(`\n===== ${p} (${role}) url=${page.url()}`);
  console.log(
    await page
      .locator("main")
      .ariaSnapshot()
      .catch(() => "NO MAIN: " + ""),
  );
}
console.log("\nERRORS:", JSON.stringify(errs));
await browser.close();
