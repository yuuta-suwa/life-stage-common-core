/**
 * LIFE STAGE Program の背景素材（自作・手続き生成）。写真・外部素材は使わない（権利確認不要・費用0円）。
 * 出力：public/visuals/*.webp（空・山並み・雲海を別レイヤーにし、画面側で重ねて演出する）
 *   node scripts/visuals/scene.mjs   （Playwright の Chromium で SVG を描画 → PNG → WebP は build.py）
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const OUT = path.resolve("scripts/visuals/out");
fs.mkdirSync(OUT, { recursive: true });

// 決定的な乱数（毎回同じ絵になる）
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const W = 2400, H = 1350; // 16:9

/** 稜線（中点変位法） */
function ridge(r, y0, amp, rough, n = 9) {
  let pts = [[0, y0 + (r() - 0.5) * amp], [W, y0 + (r() - 0.5) * amp]];
  let a = amp;
  for (let k = 0; k < n; k++) {
    const next = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      next.push(pts[i], [(x1 + x2) / 2, (y1 + y2) / 2 + (r() - 0.5) * a]);
    }
    next.push(pts[pts.length - 1]);
    pts = next;
    a *= rough;
  }
  return pts;
}
const ridgePath = (pts) => `M0 ${H} L${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L")} L${W} ${H} Z`;

/** 空：青空→地平線の暖色、高い雲（巻雲）と左右の積雲 */
function skySvg() {
  const r = rng(7);
  let wisps = "";
  for (let i = 0; i < 22; i++) {
    const cx = r() * W, cy = 90 + r() * 380, rx = 200 + r() * 460, ry = 14 + r() * 34;
    wisps += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#cirrus)" opacity="${0.3 + r() * 0.45}"/>`;
  }
  let cum = "";
  const groups = [[230, 560, 95], [2170, 520, 110], [640, 660, 50], [1800, 680, 55]];
  for (const [gx, gy, size] of groups) {
    for (let i = 0; i < 26; i++) {
      const cx = gx + (r() - 0.5) * size * 5, cy = gy + (r() - 0.25) * size * 1.1, rr = size * (0.3 + r() * 0.7);
      cum += `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="url(#puff)" opacity="${0.6 + r() * 0.35}"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3d8bd0"/>
      <stop offset="0.25" stop-color="#68ade3"/>
      <stop offset="0.45" stop-color="#a6d0ef"/>
      <stop offset="0.56" stop-color="#d7e8f1"/>
      <stop offset="0.63" stop-color="#fbe8c8"/>
      <stop offset="0.7" stop-color="#ffd99f"/>
      <stop offset="0.8" stop-color="#ffe6bd"/>
      <stop offset="1" stop-color="#fff4df"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.66" r="0.6">
      <stop offset="0" stop-color="#fff8e4" stop-opacity="1"/>
      <stop offset="0.16" stop-color="#ffe2a6" stop-opacity="0.85"/>
      <stop offset="0.32" stop-color="#ffeccc" stop-opacity="0.35"/>
      <stop offset="0.5" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="cirrus" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.9"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="puff" cx="0.42" cy="0.35" r="0.62">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="0.5" stop-color="#f7fafd" stop-opacity="0.95"/>
      <stop offset="0.85" stop-color="#cfdeec" stop-opacity="0.6"/>
      <stop offset="1" stop-color="#c3d5e8" stop-opacity="0"/>
    </radialGradient>
    <filter id="wisp" x="-20%" y="-50%" width="140%" height="200%">
      <feTurbulence type="fractalNoise" baseFrequency="0.004 0.03" numOctaves="4" seed="3"/>
      <feDisplacementMap in="SourceGraphic" scale="130" xChannelSelector="R" yChannelSelector="G"/>
      <feGaussianBlur stdDeviation="5"/>
    </filter>
    <filter id="cloud" x="-30%" y="-30%" width="160%" height="160%">
      <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="5" seed="11"/>
      <feDisplacementMap in="SourceGraphic" scale="60" xChannelSelector="R" yChannelSelector="B"/>
      <feGaussianBlur stdDeviation="1.2"/>
    </filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <g filter="url(#wisp)">${wisps}</g>
  <g filter="url(#cloud)">${cum}</g>
</svg>`;
}

/** 山並み：峰のある稜線。遠い山ほど淡く青い（空気遠近）、太陽側（中央）の稜線を明るく */
function alpine(r, y0, amp, rough, peaks) {
  const pts = ridge(r, y0, amp, rough, 10);
  return pts.map(([x, y]) => {
    let d = 0;
    for (const [px, h, wl, wr] of peaks) {
      const w = x < px ? wl : wr;
      const t = Math.max(0, 1 - Math.abs(x - px) / w);
      d += h * Math.pow(t, 1.6);
    }
    // 中央（太陽の方向）は低い谷にする
    const valley = Math.exp(-Math.pow((x - W / 2) / 260, 2)) * 70;
    return [x, y - d + valley];
  });
}
function mountainsSvg() {
  const r = rng(33);
  const layers = [
    { y: 850, amp: 190, rough: 0.66, peaks: [[300, 230, 260, 340], [760, 150, 200, 260], [1720, 170, 240, 200], [2120, 250, 300, 260]], top: "#c3d5ec", bot: "#edf2f8", op: 0.8 },
    { y: 895, amp: 170, rough: 0.66, peaks: [[120, 170, 200, 300], [560, 230, 280, 220], [1900, 210, 220, 300], [2330, 160, 200, 200]], top: "#a2bbdd", bot: "#dbe6f2", op: 0.92 },
    { y: 945, amp: 150, rough: 0.68, peaks: [[380, 150, 260, 200], [2050, 140, 220, 280]], top: "#7f9cc6", bot: "#cbdaeb", op: 1 },
  ];
  let defs = "", g = "";
  layers.forEach((l, i) => {
    const p = alpine(r, l.y, l.amp, l.rough, l.peaks);
    defs += `<linearGradient id="m${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0.5" stop-color="${l.top}"/><stop offset="0.74" stop-color="${l.bot}"/></linearGradient>`;
    g += `<path d="${ridgePath(p)}" fill="url(#m${i})" opacity="${l.op}"/>`;
    g += `<path d="${ridgePath(p)}" fill="url(#rim)" opacity="${0.6 - i * 0.14}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    ${defs}
    <radialGradient id="rim" cx="0.5" cy="0.66" r="0.4">
      <stop offset="0" stop-color="#fff0cc" stop-opacity="1"/>
      <stop offset="1" stop-color="#fff0cc" stop-opacity="0"/>
    </radialGradient>
    <filter id="soft"><feGaussianBlur stdDeviation="2.5"/></filter>
    <filter id="rock" x="-5%" y="-10%" width="110%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.045 0.06" numOctaves="3" seed="8"/>
      <feDisplacementMap in="SourceGraphic" scale="12" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="0.6" stop-color="#fdf6ea" stop-opacity="0.85"/>
    </linearGradient>
  </defs>
  <g filter="url(#rock)">${g}</g>
  <rect y="${H * 0.62}" width="${W}" height="${H * 0.38}" fill="url(#haze)"/>
</svg>`;
}

/** 雲海：遠くは小さく、手前ほど大きいかたまり。中央（太陽側）だけ金色に照らす */
function cloudSeaSvg() {
  const r = rng(99);
  const pts = [];
  for (let i = 0; i < 900; i++) {
    const t = Math.pow(r(), 0.8);
    const y = 905 + t * 470;
    const rad = 16 + (y - 880) * 0.32 * (0.55 + r() * 0.9);
    pts.push([r() * (W + 300) - 150, y, rad]);
  }
  pts.sort((a, b) => a[1] - b[1]);
  const c = pts.map(([x, y, rr]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr.toFixed(1)}" fill="url(#white)"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="white" cx="0.5" cy="0.3" r="0.65">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="0.45" stop-color="#f6f9fc"/>
      <stop offset="0.8" stop-color="#d3e0ee"/>
      <stop offset="1" stop-color="#c2d4e7" stop-opacity="0"/>
    </radialGradient>
    <filter id="cloud" x="-10%" y="-40%" width="120%" height="180%">
      <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="5" seed="5"/>
      <feDisplacementMap in="SourceGraphic" scale="70" xChannelSelector="R" yChannelSelector="G"/>
      <feGaussianBlur stdDeviation="1.2"/>
    </filter>
    <filter id="warmtint" x="-10%" y="-40%" width="120%" height="180%">
      <feFlood flood-color="#ffd89a"/>
      <feComposite in2="SourceAlpha" operator="in"/>
    </filter>
    <radialGradient id="sunlight" cx="0.5" cy="0.66" r="0.5">
      <stop offset="0" stop-color="#fff" stop-opacity="0.75"/>
      <stop offset="0.6" stop-color="#fff" stop-opacity="0.15"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <mask id="warmmask"><rect width="${W}" height="${H}" fill="url(#sunlight)"/></mask>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.7" stop-color="#fffaf2" stop-opacity="0"/>
      <stop offset="1" stop-color="#fffaf2" stop-opacity="0.55"/>
    </linearGradient>
  </defs>
  <g id="sea" filter="url(#cloud)">${c}</g>
  <g mask="url(#warmmask)" style="mix-blend-mode:multiply"><use href="#sea" filter="url(#warmtint)"/></g>
  <rect width="${W}" height="${H}" fill="url(#fade)"/>
</svg>`;
}

const layers = { sky: skySvg(), mountains: mountainsSvg(), clouds: cloudSeaSvg() };
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
for (const [name, svg] of Object.entries(layers)) {
  fs.writeFileSync(path.join(OUT, `${name}.svg`), svg);
  await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent">${svg}</body></html>`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, `${name}.png`), omitBackground: true, clip: { x: 0, y: 0, width: W, height: H } });
  console.log("rendered", name);
}
await browser.close();
