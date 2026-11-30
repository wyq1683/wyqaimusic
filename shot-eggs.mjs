import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/chromium", headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width: 420, height: 900 });
await p.goto("http://127.0.0.1:8123/#/settings", { waitUntil: "networkidle2", timeout: 60000 });
await new Promise((r) => setTimeout(r, 1200));
// 制造几个已解锁，看看样式
await p.evaluate(() => {
  window.App.Core.saveSettings({ eggs: { snow: Date.now(), heart: Date.now(), meteor: Date.now() } });
  location.hash = "#/home";
});
await new Promise((r) => setTimeout(r, 500));
await p.evaluate(() => { location.hash = "#/settings"; });
await new Promise((r) => setTimeout(r, 900));
await p.evaluate(() => {
  const el = Array.from(document.querySelectorAll(".set-name")).find((n) => n.textContent.includes("彩蛋勋章"));
  if (el) el.scrollIntoView({ block: "center", behavior: "instant" });
});
await new Promise((r) => setTimeout(r, 500));
const sec = await p.evaluateHandle(() => {
  const el = Array.from(document.querySelectorAll(".set-name")).find((n) => n.textContent.includes("彩蛋勋章"));
  return el ? el.closest(".set-section") : null;
});
const box = await sec.asElement().boundingBox();
console.log("box", box);
await p.screenshot({ path: "/workspace/fx-eggs-settings.png" });
console.log(await p.evaluate(() => document.body.innerText.split("\n").filter((l) => l.includes("彩蛋")).join(" | ")));
await b.close();
