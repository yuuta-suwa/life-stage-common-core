import Link from "next/link";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Flash, PageHeader, SectionTitle, formatDateTime } from "@/components/ui";
import { ReviewPromptPanel } from "@/components/review-prompt-panel";
import { REFLECTION_QUESTIONS, SV_BASE, analysisPrompt, isYm, shiftYm, todayJst, ymLabel, type MonthStats, type SvLog } from "@/features/self-value/content";
import { saveReflection } from "../actions";

/** 月間振り返り（設問1〜4・下書き／提出・履歴）と ChatGPT 分析（コピペ。有料 AI は使わない。仕様 §08・§11） */
export default async function SvReflection({ searchParams }: { searchParams: Promise<{ ym?: string; ok?: string; error?: string }> }) {
  await requirePage({ kind: "app", code: "SELF_VALUE" }, `${SV_BASE}/reflection`);
  const sp = await searchParams;
  const ym = isYm(sp.ym) ? sp.ym : todayJst().slice(0, 7);
  const start = `${ym}-01`;
  const end = `${shiftYm(ym, 1)}-01`;
  const supabase = await createClient();
  const [{ data: dash }, { data: refl }, { data: hist }, { data: logs }] = await Promise.all([
    supabase.rpc("sv_dashboard", { p_ym: ym }),
    supabase.from("sv_reflections").select("answers, ai_memo, status, submitted_at, updated_at").eq("ym", ym).maybeSingle(),
    supabase.from("sv_reflections").select("ym, status, updated_at").order("ym", { ascending: false }).limit(24),
    // 対象月に動きがあったログ＋未完了のログ
    supabase.from("sv_logs").select("counterpart, kind, content, recognized_on, stage, status, next_meet_on, commitment, related_goal, completed_on")
      .lt("recognized_on", end).or(`status.in.(active,on_hold),completed_on.gte.${start}`).order("recognized_on", { ascending: false }).limit(30),
  ]);
  const stats = (dash as { month: MonthStats } | null)?.month;
  const answers = ((refl?.answers ?? {}) as Record<string, string>);
  const rows = (logs ?? []) as Pick<SvLog, "counterpart" | "kind" | "content" | "recognized_on" | "stage" | "status" | "next_meet_on" | "commitment" | "related_goal">[];
  const promptWith = stats ? analysisPrompt({ ym, stats, logs: rows, answers, includeNames: true }) : "";
  const promptWithout = stats ? analysisPrompt({ ym, stats, logs: rows, answers, includeNames: false }) : "";

  return (
    <>
      <PageHeader en="MONTHLY REFLECTION" ja="月間振り返り・AI分析" desc="毎月の振り返りで、恩の見落としに気づき、感謝を成長と成果につなげます。" />
      <Flash ok={sp.ok} error={sp.error} />
      <div className="toolbar">
        <Link className="btn small ghost" href={`${SV_BASE}/reflection?ym=${shiftYm(ym, -1)}`}>◀ 前の月</Link>
        <b>{ymLabel(ym)}</b>
        <Link className="btn small ghost" href={`${SV_BASE}/reflection?ym=${shiftYm(ym, 1)}`}>次の月 ▶</Link>
        <span className="badge">{refl?.status === "submitted" ? "提出済み" : refl ? "下書き" : "未入力"}</span>
      </div>
      {stats ? <p className="small muted">今月：完了 {stats.completed}件（目標 {stats.target ?? "未設定"}）／恩に気づいた {stats.recognized}件／一の礼 {stats.s1}・二の礼 {stats.s2}・三の礼 {stats.s3}／月末時点の未完了 {stats.open_at_end}件</p> : null}

      <form action={saveReflection} className="card">
        <input type="hidden" name="ym" value={ym} />
        {REFLECTION_QUESTIONS.map((q, i) => (
          <div key={q.key} className="field">
            <label htmlFor={q.key}>設問{i + 1}　{q.text}</label>
            <textarea id={q.key} name={q.key} rows={3} maxLength={4000} defaultValue={answers[q.key] ?? ""} />
          </div>
        ))}
        <div className="field">
          <label htmlFor="ai_memo">ChatGPT の分析で役立ったこと（任意）<small>下の「ChatGPT で分析」の結果から、残しておきたい部分を貼り付けます</small></label>
          <textarea id="ai_memo" name="ai_memo" rows={4} maxLength={6000} defaultValue={refl?.ai_memo ?? ""} />
        </div>
        <div className="row">
          <button type="submit" className="btn ghost" name="intent" value="draft">下書き保存</button>
          <button type="submit" className="btn gold" name="intent" value="submit">提出する</button>
        </div>
        <p className="small muted">提出後も修正して再提出できます。保存のたびに履歴が残ります。</p>
      </form>

      <SectionTitle en="AI ANALYSIS" ja="ChatGPT で分析（コピペ）" />
      <ReviewPromptPanel prompt={promptWithout} />
      <details className="card small">
        <summary>相手の名前も含めた相談文を使う</summary>
        <p className="muted">名前を含めると具体的な提案を受けやすくなりますが、相手の個人情報を ChatGPT に渡すことになります。必要なときだけ使ってください。</p>
        <ReviewPromptPanel prompt={promptWith} />
      </details>

      <SectionTitle en="HISTORY" ja="これまでの振り返り" />
      <ul className="plain-list card">
        {(hist ?? []).length ? (hist ?? []).map((h) => (
          <li key={h.ym}><Link href={`${SV_BASE}/reflection?ym=${h.ym}`}>{ymLabel(h.ym)}</Link> <span className="badge">{h.status === "submitted" ? "提出済み" : "下書き"}</span> <span className="small muted">{formatDateTime(h.updated_at)}</span></li>
        )) : <li className="small muted">まだ振り返りはありません。</li>}
      </ul>
    </>
  );
}
