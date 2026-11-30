import { randomUUID } from "node:crypto";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Flash, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { CHANNELS, REI, SV_BASE, todayJst } from "@/features/self-value/content";
import { LogFields, loadGoalSuggestions } from "@/features/self-value/form";
import { createLog } from "../../actions";

/** 新規登録：相手・恩の内容・種類・認識日（必須）。一の礼も同時に記録できる（仕様 §05） */
export default async function NewSvLog({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requirePage({ kind: "app", code: "SELF_VALUE" }, `${SV_BASE}/logs/new`);
  const sp = await searchParams;
  const goals = await loadGoalSuggestions(await createClient());
  const today = todayJst();
  return (
    <>
      <PageHeader en="NEW GRATITUDE" ja="恩に気づいたら記録する" desc="自分が頼んでいなくても受けている恩に気づくことが、恩感力の第一歩です。" />
      <Flash error={sp.error} />
      <form action={createLog} className="card">
        {/* 同じ送信を再試行しても二重登録しないためのキー */}
        <input type="hidden" name="client_key" value={randomUUID()} />
        <LogFields goals={goals} />
        <details className="card sv-rei-inline">
          <summary><b>{REI[0].name}（{REI[0].title}）をもう伝えた場合は、ここで一緒に記録できます</b></summary>
          <label className="check"><input type="checkbox" name="with_rei1" /> 一の礼も記録する</label>
          <p className="small muted">例：{REI[0].example}</p>
          <div className="row">
            <div className="field"><label htmlFor="practiced_on">感謝を伝えた日</label><input id="practiced_on" name="practiced_on" type="date" max={today} defaultValue={today} /></div>
            <div className="field"><label htmlFor="channel">伝え方（任意）</label>
              <select id="channel" name="channel" defaultValue=""><option value="">選択しない</option>{CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
          </div>
          <div className="field"><label htmlFor="rei_content">伝えた感謝の言葉</label><textarea id="rei_content" name="rei_content" rows={2} maxLength={2000} /></div>
        </details>
        <SubmitButton className="btn gold">保存する</SubmitButton>
      </form>
    </>
  );
}
