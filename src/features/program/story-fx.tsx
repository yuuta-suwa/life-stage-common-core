"use client";
import { useEffect, useRef } from "react";

/** 背景画像（1091×737）上の座標。光の出どころ・人物・奥の消失点 */
export const ART = { w: 1091, h: 737 } as const;
const GUTTER = { x: 598, y: 548 }; // 本の綴じ目（光の出どころ）
const PERSON = { x: 152, y: 470 }; // 人物の胸のあたり
const VANISH = { x: 598, y: 352 }; // 未来の街の奥

type P = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; gold: boolean };

/**
 * 本から立ち上がる光の粒（Canvas）。画面の実画素（DPR）で描くため、iPad・MacBook でも粒がぼやけない。
 * step 2：綴じ目でまたたく → 3〜4：ページから光が立ち上がる → 5：人物を包む → 6〜7：奥（未来）へ流れていく。
 */
export function StoryFx({ step, stage }: { step: number; stage: React.RefObject<HTMLDivElement | null> }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const stepRef = useRef(step);
  useEffect(() => { stepRef.current = step; }, [step]);
  const active = step >= 2;

  useEffect(() => {
    if (!active) return;
    const c = cv.current;
    const st = stage.current;
    if (!c || !st) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const fit = () => { c.width = Math.round(window.innerWidth * dpr); c.height = Math.round(window.innerHeight * dpr); };
    fit();
    window.addEventListener("resize", fit);
    // 光の粒の見た目（1 度だけ作って使い回す）
    const sprite = (core: string, edge: string) => {
      const s = document.createElement("canvas"); s.width = s.height = 64;
      const g = s.getContext("2d")!; const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.18, core); gr.addColorStop(1, edge);
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return s;
    };
    const goldS = sprite("rgba(255,226,150,0.9)", "rgba(255,210,120,0)");
    const whiteS = sprite("rgba(230,244,255,0.85)", "rgba(200,230,255,0)");
    const ps: P[] = [];
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const r = st.getBoundingClientRect();
      const k = r.width / ART.w; // 背景画像 1px あたりの CSS px
      const at = (p: { x: number; y: number }) => ({ x: r.left + p.x * k, y: r.top + p.y * k });
      const s = stepRef.current;
      const g = at(GUTTER), pe = at(PERSON), va = at(VANISH);
      // 生成量：段階ごとに増やす
      const rate = s <= 2 ? 40 : s <= 4 ? 170 : 120;
      let n = rate * dt + Math.random();
      while (n-- >= 1 && ps.length < 420) {
        const spread = s <= 2 ? 40 : 260;
        const x = g.x + (Math.random() - 0.5) * spread * k;
        ps.push({ x, y: g.y + (Math.random() - 0.3) * 18 * k, vx: (x - g.x) * 0.35 + (Math.random() - 0.5) * 30 * k, vy: -(90 + Math.random() * 160) * k,
          life: 0, max: 1.4 + Math.random() * 1.4, r: (2.2 + Math.random() * 5.5) * k, gold: Math.random() < 0.72 });
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.globalCompositeOperation = "lighter";
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.life += dt;
        if (p.life > p.max) { ps.splice(i, 1); continue; }
        if (s === 5) {
          // 人物のまわりを包む渦
          const dx = pe.x - p.x, dy = pe.y - p.y; const d = Math.hypot(dx, dy) + 1;
          p.vx += (dx / d * 260 + -dy / d * 220) * k * dt; p.vy += (dy / d * 260 + dx / d * 220) * k * dt;
        } else if (s >= 6) {
          // 奥（未来）へ吸い込まれる流れ
          const dx = va.x - p.x, dy = va.y - p.y;
          p.vx += dx * 2.2 * dt; p.vy += dy * 2.2 * dt;
        }
        p.vx *= 1 - 0.9 * dt; p.vy *= 1 - 0.6 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        const t = p.life / p.max;
        const a = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
        const tw = 0.75 + 0.25 * Math.sin(now / 90 + i);
        ctx.globalAlpha = Math.max(0, a * tw);
        const size = p.r * (s >= 6 ? 1 - t * 0.5 : 1);
        ctx.drawImage(p.gold ? goldS : whiteS, p.x - size, p.y - size, size * 2, size * 2);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", fit); };
  }, [active, stage]);

  return <canvas ref={cv} className="ls5-fx" aria-hidden="true" />;
}
