"use client";
import { PERIODS, VICTORY_CATEGORIES } from "./content";
import { TEMPLATE_PHOTOS } from "./photos";

/**
 * VICTORY JOURNEY の作品（4テンプレート）。背景は実写（階段の建築・現実の道・大樹・雄大な山並み）、
 * その上に本人が記録した経験だけを HTML/SVG の文字で重ねる（文字は写真に焼き込まない）。
 * 経験・年齢・人物・成果を創作しない。経験を件数や難易度で順位づけしない（全て同じ大きさ）。
 */
export type ArtItem = { id: string; title: string; period: string; age_label: string; category: string };
export type Template = "stairway" | "journey" | "roots" | "ascent";

const periodJa = (p: string) => PERIODS.find((x) => x.value === p)?.ja ?? "";
const catJa = (c: string) => VICTORY_CATEGORIES.find((x) => x.value === c)?.ja ?? "";
/** 和文は字数で折り返す（最大3行・省略は … ） */
export function wrap(text: string, per: number, max = 3): string[] {
  const chars = [...text.trim()];
  const out: string[] = [];
  for (let i = 0; i < chars.length && out.length < max; i += per) out.push(chars.slice(i, i + per).join(""));
  if (chars.length > per * max) out[max - 1] = out[max - 1].slice(0, per - 1) + "…";
  return out;
}

function Label({ x, y, item, anchor = "middle", i }: { x: number; y: number; item: ArtItem; anchor?: "start" | "middle" | "end"; i: number }) {
  const lines = wrap(item.title, 13);
  const w = 250;
  const h = 34 + lines.length * 26;
  const bx = anchor === "middle" ? x - w / 2 : anchor === "end" ? x - w : x;
  return (
    <g className="a0-vj-item" style={{ ["--i" as string]: i }}>
      <rect x={bx} y={y} width={w} height={h} rx="14" fill="#fffdf8" fillOpacity="0.94" stroke="#c5b38b" />
      <text x={bx + 14} y={y + 24} fontSize="15" fill="#7a6436" fontFamily="serif" letterSpacing="1">{periodJa(item.period)}{item.age_label ? `・${item.age_label}` : ""}｜{catJa(item.category)}</text>
      {lines.map((l, k) => <text key={k} x={bx + 14} y={y + 50 + k * 26} fontSize="19" fill="#141b23" fontFamily="serif" fontWeight="700">{l}</text>)}
    </g>
  );
}

export function JourneyArt({ template, items, name, playing, svgId = "a0-vj-svg" }: { template: Template; items: ArtItem[]; name: string; playing: boolean; svgId?: string }) {
  const n = Math.max(items.length, 1);
  const cam = Math.min(10, Math.max(6, 3 + n * 0.7));
  const style = { ["--a0-cam" as string]: `${cam}s`, ["--a0-step" as string]: `${Math.round(((cam - 2) / n) * 1000)}ms` };
  const W = 1200;
  let H = 800;
  let body: React.ReactNode = null;

  if (template === "stairway") {
    const stepW = Math.min(150, 900 / n);
    const stepH = 64;
    H = Math.max(700, 260 + n * stepH + 160);
    body = (
      <>
        {items.map((it, i) => {
          const x = 120 + i * stepW;
          const y = H - 120 - (i + 1) * stepH;
          return <rect key={`s${it.id}`} className="a0-vj-item" style={{ ["--i" as string]: i }} x={x} y={y} width={W - 120 - x} height={stepH} fill="#ffffff" fillOpacity={0.16 + (i % 2) * 0.06} stroke="#e9dcb9" strokeOpacity="0.8" />;
        })}
        {items.map((it, i) => {
          const x = 120 + i * stepW;
          const y = H - 120 - (i + 1) * stepH;
          return <Label key={it.id} x={Math.min(x + 10, W - 270)} y={y - 34 - wrap(it.title, 13).length * 26} item={it} anchor="start" i={i} />;
        })}
        <path className="a0-vj-path" d={items.map((_, i) => `${i ? "L" : "M"}${120 + i * stepW + 20} ${H - 120 - (i + 1) * stepH}`).join(" ")} stroke="#fff6dc" strokeWidth="4" fill="none" />
      </>
    );
  } else if (template === "journey") {
    H = Math.max(760, 220 + Math.ceil(n / 2) * 220);
    const pts = items.map((_, i) => ({ x: 200 + ((i % 2 ? 1 : 0) * 800) + (i % 4 === 2 ? 60 : 0), y: H - 140 - i * ((H - 300) / n) }));
    const d = pts.map((p, i) => (i ? `S ${(p.x + pts[i - 1].x) / 2} ${p.y + 80}, ${p.x} ${p.y}` : `M600 ${H - 40} Q ${p.x} ${p.y + 120}, ${p.x} ${p.y}`)).join(" ");
    body = (
      <>
        <path className="a0-vj-path" d={d} stroke="#e7d4a2" strokeWidth="38" fill="none" strokeLinecap="round" opacity="0.8" />
        <path d={d} stroke="#fffaf0" strokeWidth="4" strokeDasharray="10 16" fill="none" />
        {items.map((it, i) => (
          <g key={it.id}>
            <circle className="a0-vj-item" style={{ ["--i" as string]: i }} cx={pts[i].x} cy={pts[i].y} r="12" fill="#fff6dc" stroke="#b99a52" strokeWidth="3" />
            <Label x={pts[i].x + (i % 2 ? -26 : 26)} y={pts[i].y - 30} item={it} anchor={i % 2 ? "end" : "start"} i={i} />
          </g>
        ))}
      </>
    );
  } else if (template === "roots") {
    H = Math.max(820, 520 + Math.ceil(n / 3) * 150);
    const baseY = 380;
    body = (
      <>
        <rect x="490" y="146" width="220" height="50" rx="25" fill="#fffdf8" fillOpacity="0.94" stroke="#c5b38b" />
        <text x="600" y="180" textAnchor="middle" fontSize="24" fill="#141b23" fontFamily="serif" fontWeight="700">現在の自分</text>
        {items.map((it, i) => {
          const col = i % 3;
          const row = Math.floor(i / 3);
          const x = 220 + col * 380;
          const y = baseY + 120 + row * 150;
          return (
            <g key={it.id}>
              <path className="a0-vj-path" d={`M600 ${baseY} C 600 ${baseY + 60}, ${x} ${y - 80}, ${x} ${y}`} stroke="#f3e6c4" strokeWidth="4" fill="none" opacity="0.9" />
              <Label x={x} y={y} item={it} i={i} />
            </g>
          );
        })}
      </>
    );
  } else {
    H = Math.max(820, 300 + n * 90);
    const pts = items.map((_, i) => ({ x: 300 + (i % 2 ? 520 : 0) + (i * 37) % 120, y: H - 120 - (i + 1) * ((H - 260) / (n + 1)) }));
    body = (
      <>
        <path className="a0-vj-path" d={[`M600 ${H - 40}`, ...pts.map((p) => `L${p.x} ${p.y}`), "L600 110"].join(" ")} stroke="#fff6dc" strokeWidth="5" strokeDasharray="12 10" fill="none" />
        {items.map((it, i) => (
          <g key={it.id}>
            <circle className="a0-vj-item" style={{ ["--i" as string]: i }} cx={pts[i].x} cy={pts[i].y} r="11" fill="#fff6dc" stroke="#b99a52" strokeWidth="3" />
            <Label x={pts[i].x + (i % 2 ? -24 : 24)} y={pts[i].y - 28} item={it} anchor={i % 2 ? "end" : "start"} i={i} />
          </g>
        ))}
        <rect x="550" y="46" width="100" height="36" rx="18" fill="#fffdf8" fillOpacity="0.94" stroke="#c5b38b" />
        <text x="600" y="71" textAnchor="middle" fontSize="20" fill="#141b23" fontFamily="serif" fontWeight="700">NOW</text>
      </>
    );
  }

  return (
    <div className={`a0-vj${playing ? " playing" : ""}`} style={style}>
      <svg id={svgId} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${name ? `${name}さんの` : ""}VICTORY JOURNEY（${items.length}件の経験）`} xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id={`${svgId}-shade`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0d1b33" stopOpacity="0.55" />
            <stop offset="0.35" stopColor="#0d1b33" stopOpacity="0.18" />
            <stop offset="1" stopColor="#0d1b33" stopOpacity="0.5" />
          </linearGradient>
        </defs>
        <rect width={W} height={H} fill="#0d1b33" />
        <image className="a0-vj-photo" href={`/app00/photo/${TEMPLATE_PHOTOS[template].name}@2.webp`} x="0" y="0" width={W} height={H} preserveAspectRatio="xMidYMid slice" data-testid="a0-vj-photo" />
        <rect width={W} height={H} fill={`url(#${svgId}-shade)`} />
        <g className="a0-vj-camera">{body}</g>
        <text x="40" y="52" fontSize="22" fill="#e9dcb9" fontFamily="serif" letterSpacing="5">VICTORY JOURNEY</text>
        {name ? <text x="40" y="84" fontSize="17" fill="#ffffff" fontFamily="serif">{name}</text> : null}
      </svg>
    </div>
  );
}

/** 作品を高解像度 PNG として保存（端末の中で変換。外部に送らない） */
export async function downloadPng(svgId: string, filename: string) {
  const svg = document.getElementById(svgId) as SVGSVGElement | null;
  if (!svg) return;
  // 背景写真は同じサイトの静的ファイル。PNG 化のため data URL に埋め込む（外部送信なし）
  const clone = svg.cloneNode(true) as SVGSVGElement;
  for (const im of Array.from(clone.querySelectorAll("image"))) {
    const href = im.getAttribute("href");
    if (!href || href.startsWith("data:")) continue;
    try {
      const blob = await (await fetch(href)).blob();
      const data = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("read")); r.readAsDataURL(blob); });
      im.setAttribute("href", data);
    } catch { im.remove(); }
  }
  const xml = new XMLSerializer().serializeToString(clone);
  const vb = svg.viewBox.baseVal;
  const img = new Image();
  const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }));
  await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error("image")); img.src = url; });
  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = vb.width * scale;
  canvas.height = vb.height * scale;
  const g = canvas.getContext("2d")!;
  g.scale(scale, scale);
  g.drawImage(img, 0, 0, vb.width, vb.height);
  URL.revokeObjectURL(url);
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = filename;
  a.click();
}
