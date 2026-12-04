import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { CAPABILITIES } from "@/features/app01/stages";
import { COPY } from "@/features/app01/copy";
import { isBlueprintStale, stageStates, yenText, type buildBlueprint } from "@/features/app01/logic";
import { hasApp01Consent, loadBlueprintState, loadStageRows, mainVisionUrl } from "@/features/app01/data";
import { BookCover } from "@/features/app01/v3";
import { ArtifactSheet, Unset } from "@/features/app01/artifact";
import { PrintButton } from "@/features/app00/print-button";

type BP = ReturnType<typeof buildBlueprint>;
const GOAL = { long: "長期", mid: "中期", short: "短期" } as const;
const date = (d: string | null) => (d ? new Date(d).toLocaleDateString("ja-JP", { year: "numeric", month: "long", day: "numeric" }) : "");

/** MY LIFE BLUEPRINT｜人生設計書（完成した人生設計＝確定スナップショットのみ。未完成なら作らない） */
export default async function BlueprintArtifact() {
  await requirePage({ kind: "app", code: "APP01" }, "/apps/APP01/book/blueprint");
  const supabase = await createClient();
  if (!(await hasApp01Consent(supabase))) redirect("/apps/APP01");
  const [{ snapshot }, rows] = await Promise.all([loadBlueprintState(supabase), loadStageRows(supabase)]);
  if (!snapshot) {
    return (
      <ArtifactSheet en="MY LIFE BLUEPRINT" ja="人生設計書" sources="（人生設計が未完成）">
        <p><Unset text="LEVEL10 で「人生設計を完成させる」と、人生設計書がまとまります。" /></p>
        <Link className="ls-btn primary" href="/apps/APP01/quest">ロードマップを見る</Link>
      </ArtifactSheet>
    );
  }
  const bp = snapshot.payload as BP;
  const stale = isBlueprintStale(stageStates(rows), true);
  const caps = (bp.priority_capabilities ?? []).map((v) => CAPABILITIES.find((c) => c.value === v)?.label ?? v);
  const b = bp.budget_summary;
  const sections: { id: string; ic: string; t: string; body: React.ReactNode }[] = [
    { id: "purpose", ic: "◎", t: "人生の目的", body: <p className="ls-serif" style={{ fontSize: 18 }}>{bp.life_purpose || <Unset text="未入力" />}</p> },
    { id: "desires", ic: "♡", t: "心から望む人生（優先したい願望）", body: bp.priority_desires?.length ? <ul>{bp.priority_desires.map((d) => <li key={d}>{d}</li>)}</ul> : <p><Unset text="未入力" /></p> },
    { id: "money", ic: "¥", t: "経済目標", body: <p>必要な月収（目安）：{yenText(b?.required_monthly ?? null)}　／　実現したい資産：{yenText(b?.target_assets ?? null)}{b?.target_year ? `（${b.target_year}年）` : ""}</p> },
    { id: "goals", ic: "⚑", t: "目標と期限", body: bp.goals?.length ? <ul>{bp.goals.map((g) => <li key={g.type}><b>{GOAL[g.type as keyof typeof GOAL] ?? g.type}</b>：{g.description}{g.deadline ? `（${date(g.deadline)}）` : ""}</li>)}</ul> : <p><Unset text="未入力" /></p> },
    { id: "gap", ic: "⇄", t: "現在地と距離（優先して解消する差）", body: <p>{bp.gap_analysis?.top_priority || <Unset text="未入力" />}</p> },
    { id: "caps", ic: "✦", t: "優先して磨く力", body: <p>{caps.length ? caps.join("・") : <Unset text="未入力" />}</p> },
    { id: "action", ic: "→", t: "最初の行動", body: <p>{bp.first_action || <Unset text="未入力" />}{bp.first_action_date ? `（${date(bp.first_action_date)} 開始）` : ""}</p> },
  ];
  const cover = await mainVisionUrl(supabase, rows.find((r) => r.stage_no === 3)?.answers as Record<string, unknown> | undefined);
  return (
    <>
    <BookCover en="MY LIFE BLUEPRINT" ja="自分の人生の目的・未来像・計画を統合した、人生設計の完成版" image={cover} />
    <ArtifactSheet en="MY LIFE BLUEPRINT" ja="人生設計書｜自分の人生の目的・未来像・計画を統合した、人生設計の完成版"
      sources={`完成した人生設計 第${snapshot.version}版（${new Date(snapshot.confirmed_at).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" })}）`}
      actions={<><PrintButton label="PDF で保存" /><Link className="ls-btn ghost small" href="/apps/APP01/final">最終メッセージ・APP02 へ</Link></>}>
      {stale ? <p className="ls-notice error">{COPY.blueprintStale}</p> : null}
      <div className="a1-bp" style={{ margin: "calc(-1 * clamp(18px, 3.4vw, 36px))" }}>
        <nav aria-label="目次">{sections.map((s) => <a key={s.id} href={`#bp-${s.id}`}>{s.t}</a>)}</nav>
        <div style={{ padding: "clamp(18px, 3.4vw, 36px)" }}>
          <p className="ls-eyebrow">MY LIFE DESIGN SUMMARY｜私の人生設計（サマリー）</p>
          {sections.map((s) => (
            <section key={s.id} id={`bp-${s.id}`} className="a1-bp-row">
              <span className="ic" aria-hidden="true">{s.ic}</span>
              <div><h3>{s.t}</h3>{s.body}</div>
            </section>
          ))}
        </div>
      </div>
    </ArtifactSheet>
    </>
  );
}
