import { Fragment } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cookies } from "next/headers";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { getStage, CAPABILITIES, LIFE_STAGE_STEPS } from "@/features/app01/stages";
import { COPY } from "@/features/app01/copy";
import { consistencyReport, lines, stageItems, stageStates, str, visionImages, xp } from "@/features/app01/logic";
import { answersByStage, hasApp01Consent, loadLatestConfirmed, loadStageRows, signedVisionUrls } from "@/features/app01/data";
import { StageForm } from "@/features/app01/stage-form";
import { VIEW_COOKIE } from "@/features/app01/view-pref";
import { SharePanel } from "@/features/app01/share-panel";
import { SideQuest } from "@/features/app01/side-quest";
import { ClearFx } from "@/features/app01/clear-fx";
import { STAGE_DEPENDENTS, STAGE_IMPACT, isCompleted } from "@/features/app01/v2";

export default async function LevelPage({ params, searchParams }: {
  params: Promise<{ n: string }>; searchParams: Promise<{ cleared?: string; view?: string }>;
}) {
  const { n } = await params;
  const no = Number(n);
  const stage = Number.isInteger(no) ? getStage(no) : undefined;
  if (!stage) notFound();
  const access = await requirePage({ kind: "app", code: "APP01" }, `/apps/APP01/level/${no}`);
  const supabase = await createClient();
  if (!(await hasApp01Consent(supabase))) redirect("/apps/APP01");
  const sp = await searchParams;

  const [rows, latest] = await Promise.all([loadStageRows(supabase), loadLatestConfirmed(supabase)]);
  const states = stageStates(rows);
  const state = states[no];
  const row = rows.find((r) => r.stage_no === no);
  const confirmed = answersByStage(latest);
  const completed = isCompleted(rows);
  // 現行の工程（導入→入力→確定→共有〔任意〕→クリア）を表示。7工程（HOOK〜NEXT STORY）は教育内容の承認後に置き換える
  const phase = sp.cleared === "1" ? 4 : state === "confirmed" ? 2 : 1;
  const header = (
    <section className="a1-level-hero">
      <p className="ls-eyebrow">LEVEL {String(no).padStart(2, "0")}｜{stage.code}</p>
      <h1>{stage.title}</h1>
      <p>{stage.intro}</p>
      <div className="a1-steps" aria-label="LEVEL の工程">
        {["導入", "入力", "確定", "共有（任意）", "クリア"].map((t, i) => (
          <span key={t} className={i < phase ? "done" : i === phase ? "on" : undefined} aria-current={i === phase ? "step" : undefined}>{i < phase ? "✓ " : ""}{t}</span>
        ))}
      </div>
    </section>
  );

  if (state === "locked") {
    return (
      <>
        {header}
        <div className="notice info">
          {no === 10 ? "LEVEL01〜09 の最新の内容をすべて確定すると、LEVEL10 に挑戦できます。" : `LEVEL ${String(no - 1).padStart(2, "0")} を確定すると開放されます。`}
        </div>
        <Link className="btn ghost" href="/apps/APP01">{COPY.back}</Link>
      </>
    );
  }

  // STAGE CLEAR（確定直後）
  if (sp.cleared === "1" && row?.status === "confirmed" && latest[no]) {
    const score = xp(rows);
    const { data: targets } = await supabase.rpc("my_share_targets");
    const items = stageItems(stage, latest[no].answers);
    return (
      <>
        <ClearFx stage={no} message={stage.clear} />
        <section className="hero clear-hero">
          <div className="en">STAGE CLEAR</div>
          <h1>{stage.clear}</h1>
          <p>{COPY.clear}</p>
          <p className="small muted">XP {score.xp} / {score.max}　バッジ {score.badges.length} / 10（再確定では XP は増えません）</p>
        </section>
        <div className="row" style={{ justifyContent: "center", marginBottom: 16 }}>
          <Link className="btn ghost" href="/apps/APP01">{COPY.back}</Link>
          {no < 10 ? <Link className="btn gold" href={`/apps/APP01/level/${no + 1}`}>{COPY.next}</Link>
            : <Link className="btn gold" href="/apps/APP01/discovery" data-testid="a1-to-discovery">MY LIFE DISCOVERY へ →</Link>}
          <Link className="btn ghost" href={`/apps/APP01/level/${no}`}>{COPY.editCta}</Link>
        </div>
        <SharePanel stageNo={no} items={items} targets={(targets ?? []) as { mentor_id: string; display_name: string; relation: string }[]}
          displayName={access.display_name ?? ""} defaultNextAction={no < 10 ? `LEVEL ${String(no + 1).padStart(2, "0")} に進む` : str(confirmed[9]?.q7)} />
      </>
    );
  }

  // 閲覧（確定版の内容を読むだけ。編集は別ボタン）
  if (sp.view === "1" && latest[no]) {
    const items = stageItems(stage, latest[no].answers);
    return (
      <>
        {header}
        <div className="v2-mode"><b>閲覧中</b><span className="ls-small ls-sub">第{latest[no].version}版（{new Date(latest[no].confirmed_at).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" })} 確定）</span></div>
        <div className="card">
          {items.length ? <dl className="kv">{items.map((i) => <Fragment key={i.key}><dt>{i.label}</dt><dd style={{ whiteSpace: "pre-wrap" }}>{i.value}</dd></Fragment>)}</dl>
            : <p className="muted">表示できる内容がありません。</p>}
        </div>
        <div className="v2-actions">
          <Link className="ls-btn primary" href={no === 3 ? "/apps/APP01/vision" : `/apps/APP01/level/${no}`} data-testid="a1-edit">{no === 3 ? "ビジョンボードを編集する" : "このステージを編集する"}</Link>
          <Link className="ls-btn ghost" href="/apps/APP01/quest">STAGE 一覧へ戻る</Link>
        </div>
      </>
    );
  }

  const answers = row?.answers ?? {};
  const imageUrls = no === 3 ? await signedVisionUrls(supabase, visionImages(answers).map((i) => i.key)) : {};
  const desires = lines((rows.find((r) => r.stage_no === 1)?.answers ?? {}).q9);

  return (
    <>
      {header}
      {completed ? (
        <div className="v2-mode" data-testid="a1-managed">
          <b>MY LIFE MANAGEMENT｜人生設計管理モード</b>
          <span className="ls-small">このステージだけを個別に更新できます。{STAGE_IMPACT[no] ?? "他のステージを確認し直す必要はありません。"}</span>
        </div>
      ) : null}
      {state === "recheck" ? <div className="notice warn">{COPY.recheckNotice}（関連するステージが更新されたため、確認候補になっています。内容を確認し、問題なければそのまま{completed ? "「変更を保存する」" : "確定"}を押してください）</div> : null}
      {state === "confirmed" && !completed ? <div className="notice ok">確定済みです（第{row?.version}版）。編集すると下書きに戻ります。{STAGE_DEPENDENTS[no] ? `関連する LEVEL ${STAGE_DEPENDENTS[no].map((x) => String(x).padStart(2, "0")).join("・")} が確認候補になります。` : ""}</div> : null}
      {state === "draft" && row?.first_confirmed_at ? <div className="notice info">編集中です。確定済みの内容（第{row.version}版）は保存するまで人生設計に反映されません。</div> : null}
      {no === 3 ? <div className="v2-mode"><b>VISION BOARD</b><span className="ls-small">願望ごとに ChatGPT 用の画像生成プロンプトを作り、画像を登録できます。</span><Link className="ls-btn primary" href="/apps/APP01/vision">ビジョンボードを開く →</Link></div> : null}
      <details className="card" style={{ marginTop: 14 }}><summary>AI 精査・確定対象</summary><p className="small">{stage.aiTarget}</p></details>

      {no === 7 ? (
        <div className="card">
          <h3 className="section-title">6 CORE CAPABILITIES<span>｜6大能力</span></h3>
          <dl className="kv">{CAPABILITIES.map((c) => <Fragment key={c.value}><dt>{c.label}</dt><dd>{c.definition}</dd></Fragment>)}</dl>
          <p className="small muted">6つの力を、あなたの目標に結びつけて考えます。全員に一律で必要という意味ではありません。</p>
        </div>
      ) : null}
      {no === 8 ? (
        <div className="card">
          <h3 className="section-title">LIFE STAGE<span>｜1.0〜5.0</span></h3>
          <dl className="kv">{LIFE_STAGE_STEPS.map((s) => <Fragment key={s.code}><dt>LIFE STAGE {s.code}</dt><dd>{s.label}</dd></Fragment>)}</dl>
          <p className="small muted">4.0・5.0 の詳細教材は別途確定します。</p>
        </div>
      ) : null}
      {no === 9 ? <SideQuest /> : null}

      <StageForm stage={stage} initial={answers} state={state} userId={access.user_id!} imageUrls={imageUrls} desires={desires}
        report={no === 10 ? consistencyReport(confirmed) : undefined} listView={(await cookies()).get(VIEW_COOKIE)?.value === "list"}
        managed={completed && Boolean(row?.first_confirmed_at)} />

      <div className="row" style={{ marginTop: 16 }}>
        <Link className="btn ghost" href={completed ? "/apps/APP01/quest" : "/apps/APP01"}>{completed ? "STAGE 一覧へ戻る" : COPY.back}</Link>
        {no > 1 ? <Link className="btn ghost" href={`/apps/APP01/level/${no - 1}`}>← LEVEL {String(no - 1).padStart(2, "0")}</Link> : null}
      </div>
    </>
  );
}
