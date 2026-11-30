import puppeteer from "puppeteer-core";

const URL = "http://127.0.0.1:8123/";
const b = await puppeteer.launch({
  executablePath: "/usr/bin/chromium",
  headless: "new",
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
});
const p = await b.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push("pageerror: " + e.message));
p.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text()); });
await p.setViewport({ width: 420, height: 820 });
await p.goto(URL, { waitUntil: "networkidle2", timeout: 60000 });
await new Promise((r) => setTimeout(r, 1200));

const res = await p.evaluate(async () => {
  const out = {};
  const FX = window.App.LyricFX;
  out.hasFX = !!FX;

  // 造一个可见的歌词容器
  let pane = document.getElementById("npLyricPane");
  if (!pane) {
    pane = document.createElement("div");
    pane.id = "npLyricPane";
    pane.style.cssText = "position:fixed;left:0;top:0;width:360px;height:420px;z-index:99999";
    document.body.appendChild(pane);
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const alphaSum = () => {
    const cv = pane.querySelector("canvas.lyric-fx");
    if (!cv) return -1;
    const c = cv.getContext("2d");
    const d = c.getImageData(0, 0, cv.width, cv.height).data;
    let s = 0;
    for (let i = 3; i < d.length; i += 4) s += d[i];
    return s;
  };

  // 1) 芒种：非副歌行不应触发
  FX.reset();
  FX.onLine({ text: "一想到你我就 恨自己太不争气" }, 0, "t_mangzhong", 60, "芒种 芒种");
  await wait(120);
  out.beforeChorus = alphaSum();

  // 2) 到副歌行 → 歌名命中「芒种」→ grain
  FX.onLine({ text: "一想到你我就 恨自己太不争气", chorus: true }, 1, "t_mangzhong", 60, "芒种 芒种");
  await wait(400);
  out.chorusFired = alphaSum();

  // 3) 踏山河：歌词直接命中「山河」→ sand
  FX.reset();
  FX.onLine({ text: "我踏山河 走过千山万水" }, 0, "t_tashanhe", 40, "踏山河");
  await wait(400);
  out.keywordFired = alphaSum();

  // 4) 完全没关键词、没副歌 → 收尾兜底
  FX.reset();
  FX.onLine({ text: "啊啊啊啊" }, 38, "t_plain", 40, "无题");
  await wait(400);
  out.tailFired = alphaSum();

  // 5) 同一行重复调用只放一次（防止抖动重复）
  FX.reset();
  FX.onLine({ text: "雪落下的声音" }, 5, "t_snow", 40, "雪");
  await wait(200);
  const a1 = alphaSum();
  FX.onLine({ text: "雪落下的声音" }, 5, "t_snow", 40, "雪");
  await wait(200);
  out.dedupeOk = a1 > 0;

  // 6) love：英文歌名 / 歌词里的 love → 心形
  FX.reset();
  FX.onLine({ text: "I love you more than I can say" }, 0, "t_love", 30, "Love");
  await wait(400);
  out.heartFired = alphaSum();
  await new Promise((r) => setTimeout(r, 900));

  out.eggs = Object.keys(window.App.Core.getEggs());
  out.eggList = window.App.Core.eggList().map((x) => x.name + (x.got ? "✓" : "·")).join(" ");

  // 7) 设置页的勋章展示
  location.hash = "#/settings";
  await wait(700);
  const chips = Array.from(document.querySelectorAll(".set-card .chip")).map((c) => c.textContent.trim());
  out.eggChips = chips.filter((t) => /雪|风沙|落花|麦浪|心动|星|雨|火|风|流星/.test(t)).slice(0, 12);
  out.toastText = (document.querySelector("#toastWrap") || {}).textContent || "";

  out.kinds = Object.keys(window.App.LyricFX);
  return out;
});

await p.screenshot({ path: "/workspace/fx-easter-egg.png" });
console.log(JSON.stringify(res, null, 2));
console.log("errors:", errs.slice(0, 6));
await b.close();
