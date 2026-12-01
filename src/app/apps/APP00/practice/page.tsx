import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { A0, PRACTICE_PHASES } from "@/features/app00/content";
import { loadProfile, todayJst } from "@/features/app00/data";
import { Landscape } from "@/features/app00/landscape";
import { Flash, RecordTabs } from "@/features/app00/record-tabs";
import { SubmitButton } from "@/components/submit-button";
import { savePractice } from "../actions";

/** S14 30 DAYS PRACTICE：1〜7日 経験と行動／8〜14日 価値観と選択／15〜21日 望む人生への行動／22〜30日 約束と改善（期限の強制なし） */
export default async function PracticePage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requirePage({ kind: "app", code: "APP00" }, `${A0}/practice`);
  const sp = await searchParams;
  const supabase = await createClient();
  const profile = await loadProfile(supabase);
  if (!profile?.onboarded_at) redirect(A0);
  const { data } = await supabase.from("a0_practice").select("day_no, practiced_on, note");
  const byDay = new Map(((data ?? []) as { day_no: number; practiced_on: string | null; note: string }[]).map((d) => [d.day_no, d]));
  const today = todayJst();
  return (
    <>
      <Landscape scene="awakening" />
      <div className="a0-veil" />
      <main className="a0-main narrow">
        <RecordTabs active="practice" />
        <p className="a0-eyebrow">30 DAYS PRACTICE</p>
        <h1 className="a0-title">30日間の実践</h1>
        <p className="a0-muted">日数は期限ではありません。進めたい日に、1日ずつ記録します（APP01 でも続けられます）。記録した日：<b>{byDay.size} / 30</b></p>
        <Flash ok={sp.ok} error={sp.error} okText={`DAY ${sp.ok} を保存しました。`} />
        {PRACTICE_PHASES.map((ph) => (
          <section key={ph.from} className="a0-panel" style={{ marginTop: 14 }}>
            <p className="a0-eyebrow">DAY {ph.from}–{ph.to}</p>
            <h2 className="a0-title" style={{ fontSize: 22 }}>{ph.ja}</h2>
            {Array.from({ length: ph.to - ph.from + 1 }, (_, i) => ph.from + i).map((day) => {
              const d = byDay.get(day);
              return (
                <details key={day} id={`day-${day}`} open={Number(sp.ok) === day} style={{ borderBottom: "1px dashed #e4d7b9", padding: "8px 0" }}>
                  <summary style={{ cursor: "pointer", minHeight: 40, display: "flex", alignItems: "center", gap: 10 }}>
                    <span className={`a0-chip ${d ? "gold" : ""}`}>{d ? "✦" : ""} DAY {day}</span>
                    <span className="a0-small a0-muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{d ? d.note : "未記録"}</span>
                  </summary>
                  <form action={savePractice} className="a0-stack" style={{ marginTop: 8 }}>
                    <input type="hidden" name="day" value={day} />
                    <div className="a0-field"><label htmlFor={`pd-${day}`}>実践した日</label><input id={`pd-${day}`} type="date" name="practiced_on" max={today} defaultValue={d?.practiced_on ?? today} /></div>
                    <div className="a0-field"><label htmlFor={`pn-${day}`}>実践したこと・気づき（{ph.ja}）</label><textarea id={`pn-${day}`} name="note" maxLength={1000} defaultValue={d?.note ?? ""} style={{ minHeight: 90 }} /></div>
                    <SubmitButton className="a0-btn small">DAY {day} を保存</SubmitButton>
                  </form>
                </details>
              );
            })}
          </section>
        ))}
      </main>
    </>
  );
}
