import { chromium } from "playwright";
import assert from "node:assert/strict";

const site = process.env.RELAY_URL || "http://localhost:5173";
const browser = await chromium.launch({
  ...(process.env.BROWSER_CHANNEL
    ? { channel: process.env.BROWSER_CHANNEL }
    : {}),
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(25000);
  await p.goto(site);
  await p.waitForSelector(".shipment");
  await p.waitForSelector(".scene canvas");
  const name = await p.locator(".shipment .person b").first().innerText();
  const awb = await p.locator(".shipment .person small").first().innerText();
  await p.getByLabel("Next page").click();
  await p.getByLabel("Previous page").click();
  const search = p.getByLabel("Search shipments");
  await search.fill(awb);
  await p.waitForSelector(".shipment");
  assert.equal(await p.locator(".shipment").count(), 1);
  await p.locator(".shipment").first().click();
  await p.locator(".identity").waitFor();
  assert.equal(await p.locator(".identity h2").innerText(), name);
  await search.fill("");
  await p.getByRole("button", { name: "Filters", exact: true }).click();
  await p.getByLabel("Reason", { exact: true }).selectOption("ADDRESS_ISSUE");
  await p.waitForSelector(".shipment");
  assert.ok(
    (await p.locator(".issue").allTextContents()).every(
      (x) => x === "Address issue",
    ),
  );
  await p.locator(".identity").waitFor();
  await p.locator(".identity").click();
  await p
    .getByRole("dialog")
    .getByText("Address issue", { exact: true })
    .waitFor();
  await p.keyboard.press("Escape");
  await p.getByText("Clear", { exact: true }).click();
  await p.locator(".qtabs").getByText("Rescued", { exact: true }).click();
  await p.waitForSelector(".shipment");
  assert.ok(
    (await p.locator(".shipment .status").allTextContents()).every(
      (x) => x === "Rescued",
    ),
  );
  await p.getByText("Analytics", { exact: true }).click();
  await p.getByText("Cost per rescue").waitFor();
  const cost = p.getByLabel("Adjust cost per message");
  await cost.focus();
  await p.keyboard.press("Home");
  assert.equal(await p.locator(".priceField input").inputValue(), "0.00");
  await p.locator(".legend button").first().click();
  await p.getByText("Settings", { exact: true }).click();
  await p.getByText("Save preferences").waitFor();
  await p.getByLabel("Preview language").selectOption("ta");
  await p.getByRole("button", { name: "Brief" }).click();
  await p.getByRole("button", { name: "Friendly" }).click();
  await p.getByText("New simulation", { exact: true }).click();
  await p.getByText("In-app voice reminder", { exact: true }).click();
  assert.ok(
    await p
      .getByRole("checkbox", { name: "In-app voice reminder" })
      .isChecked(),
  );
  await p.keyboard.press("Escape");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.setViewportSize({ width: 375, height: 812 });
  for (const page of ["Overview", "Conversations", "Analytics", "Settings"]) {
    await p.getByRole("navigation").getByText(page, { exact: true }).click();
    await p.waitForTimeout(350);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await p.getByRole("navigation").getByText("Conversations").click();
  await p.locator(".shipment").first().click();
  await p.locator(".identity").waitFor();
  await p.getByRole("button", { name: "Back to queue" }).click();
  await p.locator(".shipment").first().waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Desktop and mobile navigation, filters, matching shipment details, analytics, controls, reduced motion and keyboard checks passed.",
  );
} finally {
  await browser.close();
}
