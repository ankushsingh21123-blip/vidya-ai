import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { chromium, expect } from "@playwright/test";

const files = {
  "/": ["index.html", "text/html"],
  "/questions.mjs": ["questions.mjs", "text/javascript"],
  "/quiz.js": ["quiz.js", "text/javascript"],
  "/style.css": ["style.css", "text/css"],
};
const server = createServer(async (req, res) => {
  if (!Object.hasOwn(files, req.url)) return res.writeHead(404).end();
  const [file, type] = files[req.url];
  const content = await readFile(new URL("../docs/" + file, import.meta.url));
  res.writeHead(200, { "Content-Type": type + "; charset=utf-8" }).end(content);
});
const app = process.argv[2] === "--app";
const target = app ? process.argv[3] : process.argv[2];
if (app) assert.equal(new URL(target).hostname, "127.0.0.1");
if (!target) await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const base = target ? target.replace(/\/+$/, "") + "/" : "http://127.0.0.1:" + server.address().port + "/";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [320, 768, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 840 }, timezoneId: "Asia/Kolkata", serviceWorkers: "block" });
    const errors = [];
    page.setDefaultTimeout(5000);
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => {
      const request = route.request();
      if (request.method() !== "GET" || !request.url().startsWith(base) || new URL(request.url()).pathname.startsWith("/api/")) {
        errors.push("Unexpected API or external request");
        return route.abort();
      }
      return route.continue();
    });
    const blocked = app && width === 320;
    if (blocked) await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", { get() { throw Error("storage disabled"); } });
    });
    const press = async name => {
      await page.getByRole("button", { name, exact: true }).press("Enter");
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "horizontal overflow");
    };
    const response = await page.goto(base + (app ? "quiz" : ""), { timeout: 30000 });
    assert.equal(response.status(), 200);
    if (app) {
      await press("Try the offline sample · Number sense");
      await page.getByLabel("Topic", { exact: true }).fill("Next topic");
    }
    const answers = [width === 768 ? "12" : "18", "₹900", "60 km/h", "49", "21"];
    for (let i = 0; i < answers.length; i++) {
      await press(answers[i]);
      const next = i === 4 ? "See result" : "Next question";
      if (!app) await expect(page.getByRole("button", { name: next })).toBeFocused();
      await press(next);
    }
    const points = width === 768 ? 4 : 5;
    await expect(page.getByRole("heading", { name: "You scored " + points + " / 5" })).toBeVisible();
    if (app) {
      if (blocked) {
        await expect(page.getByText(/Browser storage could not save/)).toBeVisible();
      } else {
        await page.goto(base);
        await expect(page.getByText("Number sense", { exact: true })).toBeVisible();
        await expect(page.getByText("1 day", { exact: true })).toBeVisible();
        await expect(page.getByText(points * 20 + "%", { exact: true })).toBeVisible();
      }
    } else {
      await expect(page.locator("#review li")).toHaveCount(5);
      await press("Practise again");
      await expect(page.locator("#position")).toHaveText("Question 1 of 5");
      await expect(page.locator("#points")).toHaveText("0 correct");
    }
    assert.deepEqual(errors, []);
    console.log(width, app ? "Next.js sample" : "static quiz", "passed");
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
