import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { A0 } from "@/features/app00/content";
import { loadProfile, loadQuests } from "@/features/app00/data";
import { Landscape } from "@/features/app00/landscape";
import { Flash } from "@/features/app00/record-tabs";
import { SubmitButton } from "@/components/submit-button";
import { confirmFinal } from "../actions";

/**
 * S17 FINAL DISCOVERY：ROOTS・ROMAN・LEGACY の3つの STATEMENT が中央へ集まり、一つの言葉になる。
 * 本人が自分の言葉で統合文を書いて確定する（AI の文をそのまま確定させない）。
 */
export default async function FinalPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requirePage({ kind: "app", code: "APP00" }, `${A0}/final`);
  const sp = await searchParams;
  const supabase = await createClient();
  const profile = await loadProfile(supabase);
  if (!profile?.onboarded_at) redirect(A0);
  const quests = await loadQuests(supabase);
  if (!quests.get(15)?.confirmed_at) redirect(`${A0}/quest/15`);
  const st = [
    { en: "ROOTS", ja: "原点", text: quests.get(11)?.treasure ?? "" },
    { en: "ROMAN", ja: "望む人生", text: quests.get(13)?.treasure ?? "" },
    { en: "LEGACY", ja: "届けたい価値", text: quests.get(14)?.treasure ?? "" },
  ];
  const initial = profile.final_text || quests.get(15)?.treasure || "";
  return (
    <>
      <Landscape scene="summit" />
      <div className="a0-veil" />
      <main className="a0-main narrow">
        <p className="a0-eyebrow">FINAL DISCOVERY</p>
        <h1 className="a0-title">3つの言葉を、一つに。</h1>
        <p className="a0-muted">原点・望む人生・届けたい価値。旅で見つけた3つの STATEMENT を一つの言葉にまとめます。</p>
        <Flash error={sp.error} />
        <div className="a0-merge" style={{ margin: "18px 0" }}>
          <div className="a0-trio">
            {st.map((s) => (
              <div key={s.en}>
                <p className="a0-en" style={{ margin: 0, color: "var(--a0-gold-ink)", letterSpacing: "0.2em" }}>{s.en}</p>
                <p className="a0-small a0-muted" style={{ margin: "2px 0 8px" }}>{s.ja}</p>
                <p className="a0-small a0-pre" style={{ margin: 0, fontFamily: "var(--a0-serif)", maxHeight: 160, overflow: "auto", textAlign: "left" }}>{s.text || "（未記入）"}</p>
              </div>
            ))}
          </div>
        </div>
        <form action={confirmFinal} className="a0-panel ivory a0-stack">
          <div className="a0-field">
            <label htmlFor="final_text">MY SELF DISCOVERY ｜ 私の自己発見（自分の言葉で）</label>
            <textarea id="final_text" name="final_text" required maxLength={3000} defaultValue={initial} style={{ minHeight: 200 }}
              placeholder="私は〈原点〉を大切にし、〈望む人生〉を生きるために、〈届けたい価値〉を届けていきます。" />
            <p className="a0-small a0-muted" style={{ margin: 0 }}>確定すると、BOOK の最終章とあなたの人生の本が完成します。確定後もいつでも書き直せます（前の版は履歴に残ります）。</p>
          </div>
          <div className="a0-row">
            <SubmitButton className="a0-btn primary big">この言葉で確定する</SubmitButton>
            <Link className="a0-btn ghost" href={`${A0}/quest/15`}>QUEST 15 に戻る</Link>
          </div>
        </form>
      </main>
    </>
  );
}
