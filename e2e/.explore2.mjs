import { chromium } from "@playwright/test";
const base = "http://127.0.0.1:3300";
const browser = await chromium.launch();
const mk = async (role) => {
  const c = await browser.newContext({ locale: "fr-FR" });
  await c.addCookies([
    { name: "e2e-groups", value: encodeURIComponent(role), url: base },
  ]);
  return c.newPage();
};
const errs = [];
let page = await mk("portail");
page.on("console", (m) => {
  if (m.type() === "error") errs.push(m.text());
});
await page.goto(base + "/");
await page.waitForTimeout(1500);
console.log("== portail nav+banner");
console.log(await page.locator("aside, header").first().ariaSnapshot());
console.log(
  await page
    .getByRole("navigation", { name: "Navigation principale" })
    .ariaSnapshot(),
);
await page.locator("header details summary").click();
await page.waitForTimeout(300);
console.log(await page.locator("details").ariaSnapshot());
page = await mk("portail,superadmin");
page.on("console", (m) => {
  if (m.type() === "error") errs.push(m.text());
});
await fetch("http://127.0.0.1:4010/__mock/scenario", {
  method: "POST",
  body: JSON.stringify({ clusterConnected: false }),
});
await page.goto(base + "/");
await page.waitForTimeout(1500);
console.log("== gate superadmin");
console.log(await page.locator("main").ariaSnapshot());
await fetch("http://127.0.0.1:4010/__mock/reset", { method: "POST" });
await page.goto(base + "/configuration");
await page.waitForTimeout(1500);
await page.getByRole("button", { name: "Connecter un cluster" }).click();
await page.waitForTimeout(800);
console.log("== registration dialog");
console.log(
  await page
    .getByRole("dialog")
    .ariaSnapshot()
    .catch((e) => "no dialog " + e.message),
);
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
await page.getByRole("button", { name: "lab-1" }).click();
await page.waitForTimeout(1500);
console.log("== after lab-1 click url=" + page.url());
console.log(await page.locator("main").ariaSnapshot());
console.log("ERRORS", JSON.stringify(errs));
await browser.close();
