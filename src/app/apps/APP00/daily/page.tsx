import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { A0, DAILY_QUESTIONS } from "@/features/app00/content";
import { loadProfile, todayJst } from "@/features/app00/data";
import { Landscape } from "@/features/app00/landscape";
import { Flash, RecordTabs } from "@/features/app00/record-tabs";
import { SubmitButton } from "@/components/submit-button";
import { addDaily, deleteDaily } from "../actions";

/** S12 DAILY VICTORY：毎日の選択・達成・学び・成長・明日の約束（日付ごとに複数・連続記録の罰なし） */
export default async function DailyPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requirePage({ kind: "app", code: "APP00" }, `${A0}/daily`);
  const sp = await searchParams;
  const supabase = await createClient();
  const profile = await loadProfile(supabase);
  if (!profile?.onboarded_at) redirect(A0);
  const today = todayJst();
  const { data } = await supabase.from("a0_daily").select("id, on_date, answers, created_at").order("on_date", { ascending: false }).order("created_at", { ascending: false }).limit(60);
  const list = (data ?? []) as { id: string; on_date: string; answers: Record<string, string> }[];
  const days = new Set(list.map((d) => d.on_date));
  return (
    <>
      <Landscape scene="awakening" />
      <div className="a0-veil" />
      <main className="a0-main narrow">
        <RecordTabs active="daily" />
        <p className="a0-eyebrow">DAILY VICTORY</p>
        <h1 className="a0-title">今日の小さな勝利</h1>
        <p className="a0-muted">できなかった日があっても大丈夫。思い出したときに、何度でも記録できます。これまで記録した日：<b>{days.size}日</b></p>
        <Flash ok={sp.ok} error={sp.error} okText={sp.ok === "deleted" ? "記録を削除しました。" : "今日の勝利を記録しました。"} />
        <form action={addDaily} className="a0-panel ivory a0-stack" style={{ marginTop: 12 }}>
          <input type="hidden" name="client_key" value={randomUUID()} />
          <div className="a0-field"><label htmlFor="on_date">日付</label><input id="on_date" name="on_date" type="date" defaultValue={today} max={today} required /></div>
          {DAILY_QUESTIONS.map((q) => (
            <div key={q.key} className="a0-field"><label htmlFor={`d-${q.key}`}><span className="a0-chip gold">{q.label}</span> {q.text}</label><textarea id={`d-${q.key}`} name={q.key} maxLength={2000} style={{ minHeight: 90 }} /></div>
          ))}
          <SubmitButton className="a0-btn primary">今日の勝利を記録する</SubmitButton>
        </form>
        <section className="a0-panel" style={{ marginTop: 16 }}>
          <p className="a0-eyebrow">ARCHIVE</p>
          {list.length ? list.map((d) => (
            <article key={d.id} style={{ padding: "12px 0", borderBottom: "1px dashed #e4d7b9" }}>
              <div className="a0-row" style={{ justifyContent: "space-between" }}>
                <b className="a0-en">{d.on_date}</b>
                <form action={deleteDaily}><input type="hidden" name="id" value={d.id} /><SubmitButton className="a0-btn small ghost" confirm="この記録を削除しますか？">削除</SubmitButton></form>
              </div>
              <dl style={{ margin: 0 }}>
                {DAILY_QUESTIONS.map((q) => d.answers[q.key]?.trim() ? <div key={q.key}><dt className="a0-small a0-muted">{q.label}</dt><dd className="a0-pre" style={{ margin: "0 0 6px" }}>{d.answers[q.key]}</dd></div> : null)}
              </dl>
            </article>
          )) : <p className="a0-muted">まだ記録がありません。</p>}
        </section>
      </main>
    </>
  );
}
