import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Flash, PageHeader, SectionTitle, formatDateTime } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ShareMessage } from "@/components/share-message";
import { REI, STAGE_LABEL, STATUS_LABEL, SV_BASE, commitmentMessage, formatJpDate, kindLabel, todayJst, type SvLog, type SvStage } from "@/features/self-value/content";
import { LogFields, StageFields, loadGoalSuggestions } from "@/features/self-value/form";
import { addPractice, clearStage, deleteLog, deletePractice, recordStage, setStatus, updateLog } from "../../actions";

const HISTORY_LABEL: Record<string, string> = {
  create: "登録", update: "修正", status: "状態の変更", delete: "削除",
  stage1: "一の礼を記録", stage2: "二の礼を記録", stage3: "三の礼を記録",
  clear_stage1: "一の礼を取り消し", clear_stage2: "二の礼を取り消し", clear_stage3: "三の礼を取り消し",
};

/** ログ詳細：恩の内容・三段階・コミット送付・日々の実践・保留／中止・履歴（仕様 §05・§06） */
export default async function SvLogDetail({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string; edit?: string; open?: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const access = await requirePage({ kind: "app", code: "SELF_VALUE" }, `${SV_BASE}/logs/${id}`);
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: log }, { data: stages }, { data: practices }, { data: history }] = await Promise.all([
    supabase.from("sv_logs").select("*").eq("id", id).maybeSingle(),
    supabase.from("sv_stages").select("stage, practiced_on, content, channel, applied, growth, achieved_goal, result, achieved_on").eq("log_id", id).order("stage"),
    supabase.from("sv_practices").select("id, practiced_on, note").eq("log_id", id).order("practiced_on", { ascending: false }).limit(100),
    supabase.from("sv_log_history").select("id, action, changed_at").eq("log_id", id).order("changed_at", { ascending: false }).limit(50),
  ]);
  if (!log) notFound();
  const l = log as SvLog;
  const st = (stages ?? []) as SvStage[];
  const byStage = (n: number) => st.find((s) => s.stage === n);
  const goals = sp.edit ? await loadGoalSuggestions(supabase) : [];
  const editable = l.status !== "cancelled";
  const sender = access.display_name || "";

  return (
    <>
      <PageHeader en="GRATITUDE LOG" ja={`${l.counterpart}さんからの恩`}>
        <Link className="btn small ghost" href={`${SV_BASE}/logs`}>一覧へ戻る</Link>
      </PageHeader>
      <Flash ok={sp.ok} error={sp.error} />

      <div className="sv-progress" aria-label={`進み具合：${STAGE_LABEL[l.stage]}`}>
        <span className="done">恩に気づく</span>
        {REI.map((r) => <span key={r.stage} className={l.stage >= r.stage ? "done" : ""}>{r.name}<small>{r.title}</small></span>)}
      </div>
      <p>
        <span className="badge" data-testid="sv-status">{STATUS_LABEL[l.status]}</span>{" "}
        {l.completed_on ? <b className="ok-text">{formatJpDate(l.completed_on)}に三の礼まで完了しました</b> : <span className="small muted">{STAGE_LABEL[l.stage]}</span>}
        {l.status_reason && (l.status === "on_hold" || l.status === "cancelled") ? <span className="small muted">（理由：{l.status_reason}）</span> : null}
      </p>

      {sp.edit ? (
        <form action={updateLog} className="card">
          <input type="hidden" name="id" value={l.id} />
          <LogFields log={l} goals={goals} />
          <div className="row"><SubmitButton className="btn gold">修正を保存</SubmitButton><Link className="btn ghost" href={`${SV_BASE}/logs/${l.id}`}>やめる</Link></div>
        </form>
      ) : (
        <div className="card">
          <dl className="sv-dl">
            <dt>恩の内容</dt><dd className="pre">{l.content}</dd>
            <dt>種類</dt><dd>{kindLabel(l.kind)}</dd>
            {l.amount ? <><dt>どれだけ</dt><dd>{l.amount}</dd></> : null}
            <dt>気づいた日</dt><dd>{l.recognized_on}{l.received_on ? `（いただいた日：${l.received_on}）` : ""}</dd>
            {l.related_goal ? <><dt>関連する目標</dt><dd>{l.related_goal}</dd></> : null}
            {l.next_meet_on ? <><dt>次に会う予定</dt><dd>{l.next_meet_on}</dd></> : null}
            {l.memo ? <><dt>メモ</dt><dd className="pre">{l.memo}</dd></> : null}
          </dl>
          <Link className="btn small ghost" href={`${SV_BASE}/logs/${l.id}?edit=1`}>内容を修正する</Link>
        </div>
      )}

      <SectionTitle en="THREE COURTESIES" ja="三の礼の記録" />
      {REI.map((r) => {
        const s = byStage(r.stage);
        const prev = r.stage === 1 ? true : Boolean(byStage(r.stage - 1));
        const later = Boolean(byStage(r.stage + 1));
        const minDate = r.stage === 1 ? l.recognized_on : byStage(r.stage - 1)?.practiced_on;
        return (
          <section key={r.stage} id={`rei${r.stage}`} className={`card sv-rei${s ? " done" : ""}`} data-testid={`rei${r.stage}`}>
            <h3><span className="badge">{r.en}</span> {r.name}｜{r.title} {s ? <span className="ok-text small">✓ {s.practiced_on}</span> : null}</h3>
            <p className="small muted">{r.desc}　例：{r.example}</p>
            {s ? (
              <>
                <dl className="sv-dl">
                  {s.channel ? <><dt>伝え方</dt><dd>{s.channel}</dd></> : null}
                  {s.applied ? <><dt>学びの実践</dt><dd className="pre">{s.applied}</dd></> : null}
                  {s.growth ? <><dt>成長</dt><dd className="pre">{s.growth}</dd></> : null}
                  {s.achieved_goal ? <><dt>達成した目標</dt><dd>{s.achieved_goal}</dd></> : null}
                  {s.result ? <><dt>成果</dt><dd className="pre">{s.result}</dd></> : null}
                  {s.achieved_on ? <><dt>達成日</dt><dd>{s.achieved_on}</dd></> : null}
                  <dt>伝えた内容</dt><dd className="pre">{s.content}</dd>
                </dl>
                {editable ? (
                  <details className="inline-details" open={sp.open === String(r.stage)}>
                    <summary className="small">この記録を修正する</summary>
                    <form action={recordStage}>
                      <input type="hidden" name="id" value={l.id} /><input type="hidden" name="stage" value={r.stage} />
                      <StageFields stage={r.stage} value={s} minDate={minDate} />
                      <div className="row">
                        <SubmitButton className="btn small">修正を保存</SubmitButton>
                      </div>
                    </form>
                    {!later ? (
                      <form action={clearStage}>
                        <input type="hidden" name="id" value={l.id} /><input type="hidden" name="stage" value={r.stage} />
                        <SubmitButton className="btn small ghost" confirm={`${r.name}の記録を取り消しますか？（履歴は残ります）`}>この記録を取り消す</SubmitButton>
                      </form>
                    ) : null}
                  </details>
                ) : null}
              </>
            ) : !editable ? (
              <p className="small muted">中止中のため記録できません。</p>
            ) : prev ? (
              <details className="inline-details" open={sp.open === String(r.stage) || l.stage + 1 === r.stage}>
                <summary><b>{r.name}を記録する</b></summary>
                <form action={recordStage}>
                  <input type="hidden" name="id" value={l.id} /><input type="hidden" name="stage" value={r.stage} />
                  <StageFields stage={r.stage} minDate={minDate} />
                  <SubmitButton className="btn gold">{r.name}を記録</SubmitButton>
                </form>
              </details>
            ) : (
              <p className="small muted">{REI[r.stage - 2].name}を記録すると入力できます。</p>
            )}
          </section>
        );
      })}

      <SectionTitle en="COMMIT & SEND" ja="コミットを相手に送る" />
      <div className="card" data-testid="sv-commit">
        {l.commitment ? (
          <p>実践すること：<b>{l.commitment}</b>{l.commit_due ? <span className="small muted">（{formatJpDate(l.commit_due)}まで）</span> : null}</p>
        ) : (
          <p className="small muted">まだコミットが入っていません。<Link href={`${SV_BASE}/logs/${l.id}?edit=1`}>内容を修正する</Link>から「学びをどう実践するか」を入れると、文章に入ります。</p>
        )}
        <ShareMessage initial={commitmentMessage(l, sender)} subject="先日のお礼とご報告" />
      </div>

      <SectionTitle en="DAILY PRACTICE" ja="日々の実践記録" />
      <div className="card" id="practice">
        {editable ? (
          <form action={addPractice} className="sv-practice-form">
            <input type="hidden" name="id" value={l.id} />
            <div className="row">
              <div className="field"><label htmlFor="p_date">日付</label><input id="p_date" name="practiced_on" type="date" max={todayJst()} defaultValue={todayJst()} required /></div>
              <div className="field" style={{ flex: 3 }}><label htmlFor="p_note">今日実践したこと</label><input id="p_note" name="note" maxLength={1000} required placeholder="例：教わった段取りで朝の準備をした" /></div>
            </div>
            <SubmitButton className="btn small">記録する</SubmitButton>
          </form>
        ) : null}
        {practices?.length ? (
          <ul className="plain-list sv-practices">
            {practices.map((p) => (
              <li key={p.id}>
                <span className="small muted">{p.practiced_on}</span> {p.note}
                <form action={deletePractice} className="inline-form">
                  <input type="hidden" name="id" value={l.id} /><input type="hidden" name="practice_id" value={p.id} />
                  <SubmitButton className="btn small ghost" confirm="この実践記録を削除しますか？">削除</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        ) : <p className="small muted">まだ記録がありません。小さな実践の積み重ねが、二の礼（成長報告）の材料になります。</p>}
        {practices?.length ? <p className="small">これまでの実践：<b>{practices.length}回</b></p> : null}
      </div>

      <SectionTitle en="STATUS" ja="保留・中止" />
      <div className="card">
        {l.status === "completed" ? <p className="small muted">完了したログは保留・中止にできません（誤入力の場合は三の礼の記録を取り消してください）。</p> : (
          <form action={setStatus}>
            <input type="hidden" name="id" value={l.id} />
            <div className="row">
              <div className="field"><label htmlFor="status">状態</label>
                <select id="status" name="status" defaultValue={l.status === "active" ? "on_hold" : "active"}>
                  {l.status !== "active" ? <option value="active">進行中に戻す</option> : null}
                  {l.status !== "on_hold" ? <option value="on_hold">保留にする</option> : null}
                  {l.status !== "cancelled" ? <option value="cancelled">中止する（完了に数えません）</option> : null}
                </select></div>
              <div className="field" style={{ flex: 2 }}><label htmlFor="reason">理由（保留・中止のときは必須）</label><input id="reason" name="reason" maxLength={500} /></div>
            </div>
            <SubmitButton className="btn small ghost">状態を変更</SubmitButton>
          </form>
        )}
        <form action={deleteLog} style={{ marginTop: 12 }}>
          <input type="hidden" name="id" value={l.id} />
          <SubmitButton className="btn small ghost danger" confirm="この恩感ログを削除しますか？集計からも外れます。">このログを削除</SubmitButton>
        </form>
      </div>

      <details className="card" style={{ marginTop: 16 }}>
        <summary><b>変更履歴</b> <span className="small muted">（修正前後の内容を保存しています）</span></summary>
        <ul className="plain-list small">
          {(history ?? []).map((h) => <li key={h.id}>{formatDateTime(h.changed_at)}　{HISTORY_LABEL[h.action] ?? h.action}</li>)}
        </ul>
      </details>
    </>
  );
}
