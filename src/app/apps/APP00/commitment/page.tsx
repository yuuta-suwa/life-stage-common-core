import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { A0 } from "@/features/app00/content";
import { loadProfile } from "@/features/app00/data";
import { Landscape } from "@/features/app00/landscape";
import { Flash, RecordTabs } from "@/features/app00/record-tabs";
import { SubmitButton } from "@/components/submit-button";
import { deleteCommitment, saveCommitment } from "../actions";

type C = { id: string; promise: string; reason: string; due_on: string | null; condition: string; result: string | null; learning: string; improvement: string };
const RESULT: Record<string, string> = { done: "実施できた", partial: "一部できた", not_done: "まだできていない" };

/** S13 SELF COMMITMENT / DISCIPLINE：学ぶ→選ぶ→実践→振り返る→改善（未実施を罰しない） */
export default async function CommitmentPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requirePage({ kind: "app", code: "APP00" }, `${A0}/commitment`);
  const sp = await searchParams;
  const supabase = await createClient();
  const profile = await loadProfile(supabase);
  if (!profile?.onboarded_at) redirect(A0);
  const { data } = await supabase.from("a0_commitments").select("id, promise, reason, due_on, condition, result, learning, improvement").order("created_at", { ascending: false });
  const list = (data ?? []) as C[];
  return (
    <>
      <Landscape scene="awakening" />
      <div className="a0-veil" />
      <main className="a0-main narrow">
        <RecordTabs active="commitment" />
        <p className="a0-eyebrow">SELF COMMITMENT</p>
        <h1 className="a0-title">自分との約束</h1>
        <p className="a0-muted">学ぶ → 選ぶ → 実践 → 振り返る → 改善。できなかったことも、次の選択のための大切な学びです。</p>
        <Flash ok={sp.ok} error={sp.error} okText={sp.ok === "deleted" ? "約束を削除しました。" : "保存しました。"} />
        <form action={saveCommitment} className="a0-panel ivory a0-stack" style={{ marginTop: 12 }}>
          <input type="hidden" name="client_key" value={randomUUID()} />
          <div className="a0-field"><label htmlFor="c-p">約束（必須）</label><input id="c-p" name="promise" type="text" maxLength={500} required placeholder="例：毎朝10分、本を読む" /></div>
          <div className="a0-field"><label htmlFor="c-r">その理由</label><textarea id="c-r" name="reason" maxLength={1000} style={{ minHeight: 80 }} /></div>
          <div className="a0-grid2">
            <div className="a0-field"><label htmlFor="c-d">期限</label><input id="c-d" name="due_on" type="date" /></div>
            <div className="a0-field"><label htmlFor="c-c">達成の条件</label><input id="c-c" name="condition" type="text" maxLength={500} placeholder="例：2週間のうち10日" /></div>
          </div>
          <SubmitButton className="a0-btn primary">約束する</SubmitButton>
        </form>
        {list.map((c) => (
          <form key={c.id} action={saveCommitment} className="a0-panel a0-stack" style={{ marginTop: 14 }}>
            <input type="hidden" name="id" value={c.id} />
            <div className="a0-row" style={{ justifyContent: "space-between" }}>
              <b style={{ fontFamily: "var(--a0-serif)", fontSize: 18 }}>{c.promise}</b>
              {c.result ? <span className="a0-chip gold">{RESULT[c.result]}</span> : <span className="a0-chip">実践中</span>}
            </div>
            <input type="hidden" name="promise" value={c.promise} />
            <p className="a0-small a0-muted" style={{ margin: 0 }}>{c.due_on ? `期限 ${c.due_on}` : "期限なし"}{c.condition ? `｜条件：${c.condition}` : ""}{c.reason ? `｜理由：${c.reason}` : ""}</p>
            <input type="hidden" name="reason" value={c.reason} /><input type="hidden" name="due_on" value={c.due_on ?? ""} /><input type="hidden" name="condition" value={c.condition} />
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="a0-label">実施の結果</legend>
              <div className="a0-row">
                {Object.entries(RESULT).map(([v, l]) => <label key={v} className="a0-row" style={{ gap: 6 }}><input type="radio" name="result" value={v} defaultChecked={c.result === v} style={{ width: 20, height: 20 }} /> {l}</label>)}
              </div>
            </fieldset>
            <div className="a0-grid2">
              <div className="a0-field"><label htmlFor={`l-${c.id}`}>学び</label><textarea id={`l-${c.id}`} name="learning" defaultValue={c.learning} maxLength={1000} style={{ minHeight: 80 }} /></div>
              <div className="a0-field"><label htmlFor={`i-${c.id}`}>改善・次の選択</label><textarea id={`i-${c.id}`} name="improvement" defaultValue={c.improvement} maxLength={1000} style={{ minHeight: 80 }} /></div>
            </div>
            <div className="a0-row">
              <SubmitButton className="a0-btn">振り返りを保存</SubmitButton>
              <button formAction={deleteCommitment} className="a0-btn small ghost">削除</button>
            </div>
          </form>
        ))}
      </main>
    </>
  );
}
