import type { SupabaseClient } from "@supabase/supabase-js";
import { CHANNELS, KINDS, todayJst, type SvLog } from "./content";

/**
 * APP01 連携（仕様 §15）：本人の確定済み人生設計（life_blueprint）の目標を「関連する目標」の候補にする。
 * APP01 の権限がない・未確定の場合は候補なし（自由入力のみ）。三の礼の件数を APP02 の能力点に変換しない。
 */
export async function loadGoalSuggestions(supabase: SupabaseClient): Promise<string[]> {
  const { data } = await supabase.from("app_snapshots").select("payload")
    .eq("app_code", "APP01").eq("snapshot_type", "life_blueprint").is("superseded_at", null).maybeSingle();
  const p = (data?.payload ?? {}) as { goals?: { description?: string }[]; first_action?: string; life_purpose?: string };
  const list = [...(p.goals ?? []).map((g) => g.description ?? ""), p.first_action ?? ""].map((s) => s.trim()).filter(Boolean);
  return [...new Set(list)].slice(0, 10).map((s) => s.slice(0, 300));
}

/** 恩感ログの入力欄（新規・修正で共通） */
export function LogFields({ log, goals }: { log?: Partial<SvLog>; goals: string[] }) {
  const today = todayJst();
  return (
    <>
      <div className="row">
        <div className="field"><label htmlFor="counterpart">相手の名前 <em className="req">必須</em></label>
          <input id="counterpart" name="counterpart" required maxLength={80} defaultValue={log?.counterpart ?? ""} placeholder="例：山田太郎" /></div>
        <div className="field"><label htmlFor="recognized_on">恩に気づいた日 <em className="req">必須</em></label>
          <input id="recognized_on" name="recognized_on" type="date" required max={today} defaultValue={log?.recognized_on ?? today} /></div>
      </div>
      <fieldset className="field">
        <legend>恩の種類 <em className="req">必須</em></legend>
        <div className="chips">
          {KINDS.map((k) => (
            <label key={k.value} className="check"><input type="radio" name="kind" value={k.value} defaultChecked={(log?.kind ?? "direct") === k.value} /> {k.label}</label>
          ))}
        </div>
      </fieldset>
      <div className="field"><label htmlFor="content">何をいただいたか（恩の内容） <em className="req">必須</em>
        <small>「頼んでいない」「勝手にやってくれただけ」と見過ごしていた時間・労力・配慮・善意も記録しましょう</small></label>
        <textarea id="content" name="content" required rows={3} maxLength={2000} defaultValue={log?.content ?? ""} placeholder="例：仕事の進め方について、2時間かけて相談に乗っていただいた" /></div>
      <div className="row">
        <div className="field"><label htmlFor="amount">どれだけいただいたか（任意）<small>時間・回数・金額など</small></label>
          <input id="amount" name="amount" maxLength={200} defaultValue={log?.amount ?? ""} placeholder="例：2時間" /></div>
        <div className="field"><label htmlFor="received_on">恩をいただいた日（任意）<small>気づいた日と違う場合</small></label>
          <input id="received_on" name="received_on" type="date" max={today} defaultValue={log?.received_on ?? ""} /></div>
      </div>
      <div className="row">
        <div className="field"><label htmlFor="related_goal">関連する目標（任意）{goals.length ? <small>APP01 の目標から選べます</small> : null}</label>
          <input id="related_goal" name="related_goal" list="sv-goals" maxLength={300} defaultValue={log?.related_goal ?? ""} />
          <datalist id="sv-goals">{goals.map((g) => <option key={g} value={g} />)}</datalist></div>
        <div className="field"><label htmlFor="next_meet_on">次に会う予定日（任意）</label>
          <input id="next_meet_on" name="next_meet_on" type="date" defaultValue={log?.next_meet_on ?? ""} /></div>
      </div>
      <div className="card sv-commit-box">
        <b>COMMIT｜学びをどう実践するか（任意）</b>
        <p className="small muted">いただいた学びを、いつまでに・どう実践するかを決めます。詳細画面から LINE・メールで相手に送る文章を作れます。</p>
        <div className="field"><label htmlFor="commitment">実践すること</label>
          <textarea id="commitment" name="commitment" rows={2} maxLength={1000} defaultValue={log?.commitment ?? ""} placeholder="例：教わった朝の段取りを毎日続け、1か月後に結果を報告する" /></div>
        <div className="field"><label htmlFor="commit_due">いつまでに</label>
          <input id="commit_due" name="commit_due" type="date" defaultValue={log?.commit_due ?? ""} /></div>
      </div>
      <div className="field"><label htmlFor="memo">メモ（任意）</label><textarea id="memo" name="memo" rows={2} maxLength={2000} defaultValue={log?.memo ?? ""} /></div>
    </>
  );
}

/** 段階（一の礼〜三の礼）の入力欄 */
export function StageFields({ stage, value, minDate }: { stage: 1 | 2 | 3; value?: Partial<{ practiced_on: string; content: string; channel: string; applied: string; growth: string; achieved_goal: string; result: string; achieved_on: string | null }>; minDate?: string }) {
  const today = todayJst();
  const contentLabel = stage === 1 ? "伝えた感謝の言葉" : stage === 2 ? "相手に伝えた内容（成長の報告）" : "相手に報告した内容";
  return (
    <>
      <div className="row">
        <div className="field"><label htmlFor={`practiced_on${stage}`}>{stage === 3 ? "報告した日（＝完了日）" : "実践した日"} <em className="req">必須</em></label>
          <input id={`practiced_on${stage}`} name="practiced_on" type="date" required min={minDate} max={today} defaultValue={value?.practiced_on ?? today} /></div>
        {stage === 1 ? (
          <div className="field"><label htmlFor="channel1">伝え方（任意）</label>
            <select id="channel1" name="channel" defaultValue={value?.channel ?? ""}>
              <option value="">選択しない</option>
              {CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select></div>
        ) : null}
        {stage === 3 ? (
          <div className="field"><label htmlFor="achieved_on3">目標を達成した日（任意）<small>報告日と違う場合</small></label>
            <input id="achieved_on3" name="achieved_on" type="date" max={today} defaultValue={value?.achieved_on ?? ""} /></div>
        ) : null}
      </div>
      {stage === 2 ? (
        <>
          <div className="field"><label htmlFor="applied2">いただいた学びをどう実践したか</label><textarea id="applied2" name="applied" rows={2} maxLength={2000} defaultValue={value?.applied ?? ""} /></div>
          <div className="field"><label htmlFor="growth2">どのように成長したか</label><textarea id="growth2" name="growth" rows={2} maxLength={2000} defaultValue={value?.growth ?? ""} /></div>
        </>
      ) : null}
      {stage === 3 ? (
        <>
          <div className="field"><label htmlFor="achieved_goal3">達成した目標</label><input id="achieved_goal3" name="achieved_goal" maxLength={500} defaultValue={value?.achieved_goal ?? ""} /></div>
          <div className="field"><label htmlFor="result3">具体的な成果 <em className="req">必須</em></label><textarea id="result3" name="result" required rows={2} maxLength={2000} defaultValue={value?.result ?? ""} /></div>
        </>
      ) : null}
      <div className="field"><label htmlFor={`rei_content${stage}`}>{contentLabel} <em className="req">必須</em></label>
        <textarea id={`rei_content${stage}`} name="rei_content" required rows={2} maxLength={2000} defaultValue={value?.content ?? ""} /></div>
      {stage === 2 ? (
        <div className="field"><label htmlFor="stage_next_meet_on">次に会う予定日（任意・更新）</label><input id="stage_next_meet_on" name="stage_next_meet_on" type="date" /></div>
      ) : null}
    </>
  );
}
