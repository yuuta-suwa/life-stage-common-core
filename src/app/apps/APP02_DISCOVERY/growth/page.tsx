import Link from "next/link";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { loadAnswers, loadOutline, loadProgress } from "@/features/discovery/data";
import { BASE } from "@/features/discovery/progress";
import { focusCandidates, mapRows, motivationRows, parseCells } from "@/features/discovery/content";
import { AbilityMap, MotivationChart } from "@/features/discovery/views";

export const metadata = { title: "APP02 EXPANSION｜GROWTH" };

const screenOf = (outline: { screens: { key: string; quest_no: number; keys: string[] }[] }, item: string) => {
  const s = outline.screens.find((x) => x.keys.includes(item));
  return s ? `${BASE}/quest/${s.quest_no}/${s.key}` : null;
};

/**
 * GROWTH｜本人の回答から作る成長の見取り図（欲求診断・現在と理想・10 年ロードマップ）。
 * 教育進捗とは別の表示。点数・順位・能力の認定にしない。未回答は「未回答」のまま（推測で埋めない）。
 */
export default async function DiscoveryGrowth() {
  await requirePage({ kind: "app", code: "APP02_DISCOVERY" }, `${BASE}/growth`);
  const supabase = await createClient();
  const [{ progress }, outline, answers] = await Promise.all([loadProgress(supabase), loadOutline(supabase), loadAnswers(supabase)]);
  const head = (
    <header className="x-hero small">
      <p className="ey">GROWTH｜成長</p>
      <h1>私の成長の見取り図</h1>
      <p className="lead">あなたの回答だけから描きます。点数や能力の認定ではなく、これからを考えるための記録です。</p>
    </header>
  );
  if (!outline || !answers || !progress) {
    return <>{head}<div className="dsc-panel" role="alert" data-testid="dsc-growth-error"><p>記録を読み込めませんでした。時間をおいて再読み込みしてください。回答は失われていません。</p></div></>;
  }
  const mot = motivationRows(outline.abilities, answers);
  const map = mapRows(outline.abilities, answers);
  const cells = parseCells(answers["q7.cells"]?.value);
  const filled = Object.values(cells).filter((v) => v.trim()).length;
  const focus = focusCandidates(outline.abilities, answers);
  const hasMot = mot.some((r) => r.need !== null || r.want !== null || r.needHold || r.wantHold);
  const hasMap = map.some((r) => r.current !== null || r.ideal !== null);
  const empty = (q: string) => <p className="x-empty">工程 {q} で回答すると、ここに表示されます。</p>;
  const link = (item: string, label: string) => {
    const h = screenOf(outline, item);
    return h ? <Link className="ls-btn ghost" href={h}>{label}</Link> : null;
  };
  return (
    <>
      {head}
      <section className="dsc-panel" data-testid="dsc-growth-motivation">
        <h2 className="dsc-h">MY MOTIVATION REPORT<span>｜必要性と習得意欲</span></h2>
        {hasMot ? <MotivationChart rows={mot} /> : empty("05")}
        {link("a1.need", "回答を見直す")}
      </section>
      <section className="dsc-panel" data-testid="dsc-growth-map">
        <h2 className="dsc-h">MY POTENTIAL<span>｜現在の自分と理想の自分</span></h2>
        {hasMap ? <AbilityMap rows={map} /> : empty("06")}
        {focus.length && hasMap ? <p className="x-note">重点候補：{focus.map((n) => outline.abilities.find((a) => a.no === n)?.ja).filter(Boolean).join("・")}（参考）</p> : null}
      </section>
      <section className="dsc-panel" data-testid="dsc-growth-roadmap">
        <h2 className="dsc-h">MY LIFE ROADMAP<span>｜7 つの力 × 10 年</span></h2>
        <div className="x-roadmeter" aria-label={`70 マス中 ${filled} マス記入`}>
          <b>{filled}</b><span>/ 70 マス記入</span>
          <span className="bar"><span style={{ width: `${(filled / 70) * 100}%` }} /></span>
        </div>
        {filled ? null : empty("07")}
        {link("q7.cells", "ロードマップを開く")}
      </section>
    </>
  );
}
