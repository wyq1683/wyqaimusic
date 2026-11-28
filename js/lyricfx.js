/* ============================================================
 * lyricfx.js — 歌词粒子彩蛋 / 流星雨
 *
 * 设计原则（来自 2026 设计调研）：
 *  - 彩蛋是低频的「点睛」，不是全程动效。每行每首歌只触发一次。
 *  - 粒子只在歌词区范围内，覆盖层不接指针事件。
 *  - 触发靠关键词（雪 / 沙 / 雨 / 星 / 火），命中率低才有惊喜感。
 *  - 没命中关键词的歌，一点都不动 —— 「整首都在动等于没动」。
 * ============================================================ */
(function (global) {
  "use strict";

  const FX = {
    snow:  { ttl: 3200, n: 46, color: "255,255,255", shape: "dot",   vy: [0.35, 0.9],  vx: [-0.25, 0.25] },
    sand:  { ttl: 2600, n: 52, color: "226,197,140", shape: "streak", vy: [0.05, 0.35], vx: [0.8, 2.2] },
    rain:  { ttl: 2200, n: 44, color: "176,206,255", shape: "line",  vy: [2.6, 4.4],  vx: [-0.3, -0.1] },
    star:  { ttl: 2400, n: 26, color: "255,240,190", shape: "cross", vy: [-0.12, 0.12], vx: [-0.2, 0.2] },
    ember: { ttl: 2800, n: 34, color: "255,168,92",  shape: "dot",   vy: [-1.1, -0.4], vx: [-0.35, 0.35] },
    meteor:{ ttl: 2000, n: 7,  color: "214,226,255", shape: "meteor", vy: [3.2, 5.0], vx: [2.6, 4.0] },
  };

  // 关键词 → 效果。顺序有意义：先匹配更具体的（雪 > 星）。
  const RULES = [
    { kind: "snow",  re: /雪|霜|冰封|冬夜|白雪|snow/i },
    { kind: "sand",  re: /风沙|沙|尘|荒漠|戈壁|沙漏/i },
    { kind: "rain",  re: /雨|淋湿|下着|暴雨|rain/i },
    { kind: "ember", re: /火|燃|焰|烈|灰烬|burn/i },
    { kind: "star",  re: /星|银河|夜空|星座|star/i },
  ];

  let canvas = null, ctx = null, host = null;
  let raf = 0, parts = [], born = 0, ttl = 0;
  let firedLine = -1, firedSong = "";

  function ensureCanvas(el) {
    if (!el) return null;
    if (canvas && canvas.isConnected && host === el) return canvas;
    if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    canvas = document.createElement("canvas");
    canvas.className = "lyric-fx";
    canvas.setAttribute("aria-hidden", "true");
    el.appendChild(canvas);
    host = el;
    ctx = canvas.getContext("2d");
    return canvas;
  }

  function fit() {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: r.width, h: r.height };
  }

  function rnd(a, b) { return a + Math.random() * (b - a); }

  function seed(kind, box) {
    const cfg = FX[kind];
    if (!cfg || !box) return;
    parts = [];
    for (let i = 0; i < cfg.n; i++) {
      const isMeteor = cfg.shape === "meteor";
      parts.push({
        x: isMeteor ? rnd(-box.w * 0.2, box.w) : rnd(0, box.w),
        y: isMeteor ? rnd(-box.h * 0.5, -10) : rnd(0, box.h),
        vx: rnd(cfg.vx[0], cfg.vx[1]),
        vy: rnd(cfg.vy[0], cfg.vy[1]),
        r: isMeteor ? rnd(1.2, 2.2) : rnd(0.9, 2.4),
        len: rnd(18, 42),
        phase: rnd(0, Math.PI * 2),
        // 每个粒子错开一点出生时间，看起来更像"飘进来"而不是"一起出现"
        delay: isMeteor ? i * 90 : rnd(0, 420),
      });
    }
  }

  function draw(kind, box, t) {
    const cfg = FX[kind];
    if (!ctx || !cfg || !box) return;
    ctx.clearRect(0, 0, box.w, box.h);

    // 整体在最后 25% 时间里淡出，避免"突然消失"
    const life = t / ttl;
    const fade = life > 0.75 ? Math.max(0, (1 - life) / 0.25) : 1;

    for (const p of parts) {
      if (t < p.delay) continue;
      p.x += p.vx;
      p.y += p.vy;

      // 边界回收：飘出画面就回到对侧，长效果不会越飘越空
      if (cfg.shape === "meteor") {
        if (p.y > box.h + 40 || p.x > box.w + 40) { p.y = rnd(-60, -10); p.x = rnd(-box.w * 0.2, box.w * 0.6); }
      } else {
        if (p.y > box.h + 8) { p.y = -6; p.x = rnd(0, box.w); }
        if (p.y < -8) { p.y = box.h + 4; p.x = rnd(0, box.w); }
        if (p.x > box.w + 8) p.x = -6;
        if (p.x < -8) p.x = box.w + 4;
      }

      const a = fade * (0.5 + 0.5 * Math.sin(p.phase + t / 420));

      ctx.globalAlpha = cfg.shape === "meteor" ? fade * 0.9 : a;
      ctx.strokeStyle = "rgba(" + cfg.color + ",1)";
      ctx.fillStyle = "rgba(" + cfg.color + ",1)";

      if (cfg.shape === "dot") {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (cfg.shape === "line") {
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 2.4, p.y - p.vy * 2.4);
        ctx.stroke();
      } else if (cfg.shape === "streak") {
        ctx.lineWidth = Math.max(0.8, p.r * 0.5);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 7, p.y - p.vy * 7);
        ctx.stroke();
      } else if (cfg.shape === "cross") {
        const s = p.r * 2.2;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x + s, p.y);
        ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x, p.y + s);
        ctx.stroke();
      } else if (cfg.shape === "meteor") {
        const g = ctx.createLinearGradient(p.x, p.y, p.x - p.vx * p.len * 0.3, p.y - p.vy * p.len * 0.3);
        g.addColorStop(0, "rgba(" + cfg.color + ",0.95)");
        g.addColorStop(1, "rgba(" + cfg.color + ",0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = p.r;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * p.len * 0.3, p.y - p.vy * p.len * 0.3);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function loop(ts) {
    if (!born) born = ts;
    const t = ts - born;
    if (!canvas || !canvas.isConnected) { stop(); return; }
    draw(currentKind, currentBox, t);
    if (t >= ttl) { stop(); return; }
    raf = requestAnimationFrame(loop);
  }

  let currentKind = "", currentBox = null;

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (ctx && currentBox) ctx.clearRect(0, 0, currentBox.w, currentBox.h);
    parts = [];
    born = 0;
  }

  function play(kind, hostEl) {
    if (!FX[kind]) return;
    const settings = global.App.Core && global.App.Core.getSettings ? global.App.Core.getSettings() : {};
    if (settings.lyricFx === false) return;
    if (global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const target = hostEl || (global.document && global.document.getElementById("npLyricPane"));
    const cv = ensureCanvas(target);
    if (!cv) return;
    const box = fit();
    if (!box || box.w < 40 || box.h < 40) return;

    stop();
    currentKind = kind;
    currentBox = box;
    ttl = FX[kind].ttl;
    seed(kind, box);
    born = 0;
    raf = requestAnimationFrame(loop);
  }

  /* ---------------- 对外接口 ---------------- */

  // 当前行变化时调用：命中关键词才放一次，且同一行同一首歌只放一次
  function onLine(line, index, songId) {
    if (!line) return;
    const sid = String(songId || "");
    if (sid !== firedSong) { firedSong = sid; firedLine = -1; }
    if (index === firedLine) return;
    firedLine = index;

    const text = String(line.text || "").replace(/<[^>]+>/g, "");
    if (!text) return;
    for (const r of RULES) {
      if (r.re.test(text)) { play(r.kind); return; }
    }
  }

  // 切歌 / 离页时清掉残留
  function reset() { stop(); firedSong = ""; firedLine = -1; }

  global.App = global.App || {};
  global.App.LyricFX = { play, onLine, reset };
})(window);
