import Link from "next/link";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { A0, APP00_CONSENT_VERSION } from "@/features/app00/content";
import { loadProfile } from "@/features/app00/data";
import { Landscape } from "@/features/app00/landscape";
import { Flash } from "@/features/app00/record-tabs";
import { SubmitButton } from "@/components/submit-button";
import { signOut } from "@/app/auth/actions";
import { saveSettings } from "../actions";

/** S20 SETTINGS：演出 OFF・音・プライバシー・データの書き出し・アカウント */
export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const access = await requirePage({ kind: "app", code: "APP00" }, `${A0}/settings`);
  const sp = await searchParams;
  const supabase = await createClient();
  const profile = await loadProfile(supabase);
  return (
    <>
      <Landscape scene="awakening" />
      <div className="a0-veil" />
      <main className="a0-main narrow">
        <p className="a0-eyebrow">SETTINGS</p>
        <h1 className="a0-title">設定</h1>
        <Flash ok={sp.ok} error={sp.error} okText="設定を保存しました。" />
        <form action={saveSettings} className="a0-panel a0-stack" style={{ marginTop: 12 }}>
          <p className="a0-eyebrow">MOTION & SOUND ｜ 演出と音</p>
          <label className="a0-row" style={{ gap: 10 }}><input type="checkbox" name="reduce_motion" defaultChecked={profile?.reduce_motion} style={{ width: 22, height: 22 }} /> 演出（アニメーション）を減らす</label>
          <p className="a0-small a0-muted" style={{ margin: 0 }}>端末の「視差効果を減らす」設定が ON の場合は、ここに関係なく演出を止めます。</p>
          <label className="a0-row" style={{ gap: 10 }}><input type="checkbox" name="sound_on" defaultChecked={profile?.sound_on} style={{ width: 22, height: 22 }} /> 演出の音を使えるようにする（初期は OFF・再生はボタンを押したときだけ）</label>
          <SubmitButton className="a0-btn primary">保存する</SubmitButton>
        </form>

        <section className="a0-panel" style={{ marginTop: 14 }}>
          <p className="a0-eyebrow">PRIVACY ｜ プライバシー</p>
          <ul className="a0-small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.9 }}>
            <li>回答・記録は、あなた本人だけが見られます。管理者もあなたの回答本文は見られません。</li>
            <li>担当メンターに見せられるのは、あなたが BOOK の「共有」で選んだ章だけです（いつでも解除できます）。</li>
            <li>AI（ChatGPT）を使うときは、あなたがコピーした文章だけが送られます。アプリから AI へ自動送信はしません。</li>
            <li>APP01 への引き継ぎは、あなたが同意したときだけ行います。</li>
          </ul>
          <p className="a0-small a0-muted" style={{ marginBottom: 0 }}>同意した版：{APP00_CONSENT_VERSION}{profile?.onboarded_at ? `（${new Date(profile.onboarded_at).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" })}）` : ""}</p>
        </section>

        <section className="a0-panel" style={{ marginTop: 14 }}>
          <p className="a0-eyebrow">DATA ｜ データ</p>
          <div className="a0-row">
            <a className="a0-btn small" href={`${A0}/export`} download>APP00 のデータを書き出す（JSON）</a>
            <Link className="a0-btn small ghost" href={`${A0}/book?view=all`}>BOOK を PDF で保存</Link>
            <Link className="a0-btn small ghost" href={`${A0}/opening`}>オープニングをもう一度見る</Link>
          </div>
        </section>

        <section className="a0-panel" style={{ marginTop: 14 }}>
          <p className="a0-eyebrow">ACCOUNT ｜ アカウント</p>
          <p className="a0-small" style={{ marginTop: 0 }}>{access.display_name || access.email}</p>
          <div className="a0-row">
            <Link className="a0-btn small ghost" href="/account/mypage">MY PAGE｜アカウント・設定</Link>
            <form action={signOut}><input type="hidden" name="next" value="/login" /><SubmitButton className="a0-btn small ghost">ログアウト</SubmitButton></form>
          </div>
        </section>
      </main>
    </>
  );
}
