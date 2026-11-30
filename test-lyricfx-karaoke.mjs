import puppeteer from "puppeteer-core";

const b = await puppeteer.launch({
  executablePath: "/usr/bin/chromium",
  headless: "new",
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
});
const p = await b.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push("pageerror: " + e.message));
p.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text()); });
await p.setViewport({ width: 420, height: 860 });
await p.goto("http://127.0.0.1:8123/", { waitUntil: "networkidle2", timeout: 60000 });
await new Promise((r) => setTimeout(r, 1000));

const res = await p.evaluate(async () => {
  const out = {};
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const P = window.App.Player, C = window.App.Core;
  C.saveSettings({ lyricMode: "karaoke" });

  // 造一首「芒种」：歌名命中 grain，歌词本身不含关键词
  const song = window.App.DATA.registerExternal({
    id: "testfx", source: "netease", title: "芒种", artist: "音阙诗听 / 赵方婧", duration: 200,
  });
  out.songId = song && song.id;
  P.playList([song.id], 0);
  P.pause();
  await wait(500);
  P.state.lyrics = Array.from({ length: 12 }, (_, i) => ({
    t: i * 3,
    text: "第" + i + "行 无关紧要的句子",
    chorus: i === 5,
  }));
  P.state.lyricIndex = 0;
  await wait(300);

  location.hash = "#/now-playing";
  await wait(1000);
  out.pageMounted = !!document.getElementById("npLyricPane");
  out.hasCanvas = !!(document.getElementById("npLyricPane") || {}).querySelector;
  const pane = document.getElementById("npLyricPane");
  const alphaSum = () => {
    const cv = pane && pane.querySelector("canvas.lyric-fx");
    if (!cv) return -1;
    const c = cv.getContext("2d");
    const d = c.getImageData(0, 0, cv.width, cv.height).data;
    let sum = 0;
    for (let i = 3; i < d.length; i += 4) sum += d[i];
    return sum;
  };
  out.modeNow = C.getSettings().lyricMode;
  out.karaokeNoFx = alphaSum();

  P.state.lyricIndex = 5;   // 推到副歌行，karaoke tick 会读到
  await wait(600);
  out.karaokeChorusFx = alphaSum();
  out.lineCount = pane ? pane.querySelectorAll(".lyric-line").length : -1;
  return out;
});

await p.screenshot({ path: "/workspace/fx-karaoke.png" });
console.log(JSON.stringify(res, null, 2));
console.log("errors:", errs.slice(0, 8));
await b.close();
