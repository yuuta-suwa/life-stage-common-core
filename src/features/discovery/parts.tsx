import Link from "next/link";
import { BASE, QUESTS, questHref } from "./progress";
import type { Ability, Answers, Outline } from "./content";
import { photoOf, photoSrc } from "./photos";

const pad = (n: number) => String(n).padStart(2, "0");

/** 10 工程の一覧（HOME・LEARNING 共通）。状態は完了記録の数だけから決める（工程は順に開く） */
export function QuestSteps({ completed, testId = "dsc-quests", labelledBy }: { completed: number; testId?: string; labelledBy?: string }) {
  return (
    <ol className="x-steps" data-testid={testId} aria-labelledby={labelledBy}>
      {QUESTS.map((q) => {
        const state = q.no <= completed ? "done" : q.no === completed + 1 ? "current" : "locked";
        const body = (
          <>
            <span className="no">{state === "done" ? "✓" : pad(q.no)}</span>
            <span className="nm">{q.ja}<small>{pad(q.no)}｜{q.en}</small></span>
            <span className="st">{state === "done" ? "完了" : state === "current" ? "いまここ" : "未開放"}</span>
          </>
        );
        return (
          <li key={q.no} className={state} data-state={state}>
            {state === "locked" ? body : <Link href={questHref(q.no)} aria-label={`${q.ja}（${state === "done" ? "完了・見返す" : "取り組む"}）`}>{body}</Link>}
          </li>
        );
      })}
    </ol>
  );
}

export type PowerStat = { ability: Ability; screen: string | null; answered: number; total: number };

/** 7 能力ごとの学習状況（教育進捗とは別：その能力の画面の回答数だけを数える。得点・認定ではない） */
export function powerStats(outline: Pick<Outline, "abilities" | "screens">, answers: Answers | null): PowerStat[] {
  return outline.abilities.map((a) => {
    const screens = outline.screens.filter((s) => s.ability === a.no);
    const keys = screens.flatMap((s) => s.keys);
    return { ability: a, screen: screens[0] ? `${BASE}/quest/${screens[0].quest_no}/${screens[0].key}` : null, answered: answers ? keys.filter((k) => answers[k]).length : 0, total: keys.length };
  });
}

/** 7 能力の写真カード。open=false（工程 02 が未開放）のときは入口を出さない */
export function PowerCards({ stats, open, detail = false }: { stats: PowerStat[]; open: boolean; detail?: boolean }) {
  return (
    <ul className={`x-powers${detail ? " detail" : ""}`} data-testid="dsc-powers">
      {stats.map(({ ability: a, screen, answered, total }) => {
        const pct = total ? Math.round((answered / total) * 100) : 0;
        const inner = (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- 固定の装飾写真（本人の記録ではない） */}
            <img src={photoSrc(photoOf(a.no, 1)!.slot)} alt="" aria-hidden="true" loading="lazy" width={1200} height={675} />
            <span className="tx">
              <small>{pad(a.no)}｜{a.code}</small>
              <b>{a.ja}</b>
              {detail && a.formal ? <span className="fm">{a.formal}</span> : null}
              <span className="pg" aria-label={`回答 ${answered} / ${total}`}><span style={{ width: `${pct}%` }} /></span>
              <em>{total ? (answered >= total ? "回答済み" : answered ? `回答 ${answered} / ${total}` : open ? "未回答" : "工程 02 で学びます") : "教材"}</em>
            </span>
          </>
        );
        return <li key={a.no} data-ability={a.no}>{open && screen ? <Link href={screen}>{inner}</Link> : <div>{inner}</div>}</li>;
      })}
    </ul>
  );
}

/** APP01 から引き継いだ本人の願望（原文のまま。入力し直しを求めない） */
export function DesireCard({ desires, purpose }: { desires: string[]; purpose: string }) {
  if (!desires.length && !purpose) {
    return (
      <div className="x-desire empty" data-testid="dsc-desire">
        <p>APP01 で確定した人生願望がまだありません。工程 01 で確かめ、必要なら入力できます。</p>
      </div>
    );
  }
  return (
    <div className="x-desire" data-testid="dsc-desire">
      {purpose ? <p className="pp"><small>人生の目的</small>{purpose}</p> : null}
      {desires.length ? (
        <ul>{desires.slice(0, 6).map((d, i) => <li key={i}>{d}</li>)}</ul>
      ) : null}
      <p className="src">APP01（確定版）から引き継いでいます。</p>
    </div>
  );
}

/**
 * 本の各区画に載せる短い要約（本人の保存済みの回答・APP01 の確定記録だけから作る。推測・AI 文で埋めない）。
 * 回答がない区画は要約なし（工程名だけ）。10 区画は教育工程の進捗で、BOOK の 10 章とは別のもの。
 */
export function bookNotes(outline: Pick<Outline, "abilities" | "screens"> | null, answers: Answers | null, desires: string[]): Record<number, string> {
  const out: Record<number, string> = {};
  const cut = (s: string, n = 18) => (s.length > n ? `${s.slice(0, n)}…` : s);
  if (desires[0]) out[1] = cut(desires[0]);
  if (!outline || !answers) return out;
  const ab = outline.abilities;
  const count = (suffix: string) => ab.filter((a) => answers[`a${a.no}.${suffix}`]).length;
  const n2 = count("lesson"), n3 = count("future"), n4 = count("relation");
  if (n2) out[2] = `7つの力を学ぶ ${n2}/7`;
  if (n3) out[3] = `未来比較 ${n3}/7`;
  if (n4) out[4] = `関係を確認 ${n4}/7`;
  const focus = ab.filter((a) => {
    const need = answers[`a${a.no}.need`]?.value, want = answers[`a${a.no}.want`]?.value;
    return Number(need) >= 4 && Number(want) >= 4;
  }).slice(0, 2).map((a) => a.ja);
  if (focus.length) out[5] = `重点：${focus.join("・")}`;
  else if (count("need")) out[5] = `必要性・意欲 ${count("need")}/7`;
  const grow = ab.filter((a) => Number(answers[`a${a.no}.ideal`]?.value) > Number(answers[`a${a.no}.current`]?.value)).length;
  if (count("current")) out[6] = `伸ばしたい力 ${grow}`;
  const cells = answers["q7.cells"]?.value;
  const filled = cells && typeof cells === "object" ? Object.values(cells as Record<string, unknown>).filter((v) => typeof v === "string" && v.trim()).length : 0;
  if (filled) out[7] = `70マス中 ${filled}`;
  if (answers["q8.compare"]) out[8] = "3つの環境を比較";
  const d = answers["q9.decision"]?.value;
  const label = outline.screens.flatMap((s) => s.opts["q9.decision"] ?? []).find(([k]) => k === d)?.[1];
  if (label) out[9] = cut(label, 14);
  return out;
}
