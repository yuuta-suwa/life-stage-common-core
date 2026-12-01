import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { messageFor } from "@/lib/errors";
import { A0, type SceneId } from "@/features/app00/content";
import { loadProfile } from "@/features/app00/data";
import { Landscape } from "@/features/app00/landscape";
import { SubmitButton } from "@/components/submit-button";
import { startJourney } from "../actions";

const SLIDES: { scene: SceneId; en: string; ja: string; body: string }[] = [
  { scene: "awakening", en: "KNOW YOURSELF", ja: "自分を知る。", body: "これまで歩んできた道、大切にしてきたこと、心が動いた瞬間。答えは、すでにあなたの中にあります。" },
  { scene: "roots", en: "BELIEVE IN YOURSELF", ja: "自分の可能性を信じる。", body: "乗り越えてきた経験、支えてくれた人たち。あなたの人生には、あなた自身が見つける価値があります。" },
  { scene: "roman", en: "LOOK FORWARD", ja: "これからの人生を、\nもっと楽しみにする。", body: "15の QUEST を旅し終えたとき、あなただけの一冊「MY SELF DISCOVERY BOOK」が完成します。" },
];

/** S01 ONBOARDING：旅の案内3画面 → プライバシー・保存・共有・AI 利用の同意（必要な同意は省略しない） */
export default async function Onboarding({ searchParams }: { searchParams: Promise<{ step?: string; error?: string }> }) {
  await requirePage({ kind: "app", code: "APP00" }, `${A0}/onboarding`);
  const sp = await searchParams;
  const profile = await loadProfile(await createClient());
  if (profile?.onboarded_at) redirect(A0);
  const n = sp.step === "privacy" ? 4 : Math.min(3, Math.max(1, Number(sp.step) || 1));
  if (n <= 3) {
    const s = SLIDES[n - 1];
    return (
      <>
        <Landscape scene={s.scene} />
        <div className="a0-veil" />
        <main className="a0-main narrow a0-fs" style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", justifyContent: "flex-end", paddingBottom: 48 }}>
          <div className="a0-panel" key={n} style={{ textAlign: "center" }}>
            <p className="a0-eyebrow">ONBOARDING ｜ {n} / 3</p>
            <p className="a0-en a0-muted a0-small" style={{ margin: 0 }}>{s.en}</p>
            <h1 className="a0-title a0-pre">{s.ja}</h1>
            <hr className="a0-goldline" />
            <p className="a0-lead">{s.body}</p>
            <div className="a0-dots" style={{ margin: "18px 0" }}>{[1, 2, 3].map((i) => <i key={i} className={i === n ? "on" : ""} />)}</div>
            <div className="a0-row" style={{ justifyContent: "center" }}>
              {n > 1 ? <Link className="a0-btn ghost" href={`${A0}/onboarding?step=${n - 1}`}>戻る</Link> : null}
              <Link className="a0-btn primary big" href={`${A0}/onboarding?step=${n < 3 ? n + 1 : "privacy"}`}>{n < 3 ? "次へ" : "旅の約束を確認する"}</Link>
            </div>
          </div>
        </main>
      </>
    );
  }
  const err = sp.error ? messageFor(sp.error) : null;
  return (
    <>
      <Landscape scene="awakening" />
      <div className="a0-veil" />
      <main className="a0-main narrow a0-fs">
        <div className="a0-panel ivory">
          <p className="a0-eyebrow">BEFORE WE BEGIN</p>
          <h1 className="a0-title">旅の約束</h1>
          <ul className="a0-stack" style={{ paddingLeft: 20 }}>
            <li><b>あなたの記録は、あなただけのもの。</b> 回答・発見・BOOK は本人だけが見られます。管理者も本文は見られません。</li>
            <li><b>自動で保存されます。</b> iPhone・iPad・PC で同じ Google アカウントなら、どこからでも続きから再開できます。</li>
            <li><b>共有は、あなたが選んだときだけ。</b> 担当メンターへの共有は、章を選んで行い、いつでも解除できます。</li>
            <li><b>AI は、あなたの答えを決めません。</b> AI に相談したいときは、アプリが作る相談文をあなたがコピーして ChatGPT などに貼ります。他の人の名前や個人的な情報を入れるかは、送る前に確認してください。AI を使わずに進めることもできます。</li>
            <li><b>あなたのペースで。</b> 期限はありません。途中で休んでも、記録が途切れても、罰はありません。</li>
            <li><b>APP01 への引き継ぎは、あなたの同意があるときだけ。</b> APP00 を終えても、APP01 の利用権限が自動で付くことはありません。</li>
          </ul>
          {err ? <p className="a0-notice error" role="alert">{err.ja}</p> : null}
          <form action={startJourney} className="a0-stack" style={{ marginTop: 18 }}>
            <label className="a0-row" style={{ alignItems: "flex-start", gap: 10 }}>
              <input type="checkbox" name="consent" style={{ width: 22, height: 22, marginTop: 3 }} />
              <span>上の内容を確認し、APP00 の利用と記録の保存に同意します。</span>
            </label>
            <label className="a0-row" style={{ alignItems: "flex-start", gap: 10 }}>
              <input type="checkbox" name="measure" defaultChecked style={{ width: 22, height: 22, marginTop: 3 }} />
              <span>旅の前に「3つの成長指標」を測っておく（15問・約3分。あとからでも測れます）</span>
            </label>
            <div className="a0-row">
              <Link className="a0-btn ghost" href={`${A0}/onboarding?step=3`}>戻る</Link>
              <SubmitButton className="a0-btn primary big">旅をはじめる</SubmitButton>
            </div>
          </form>
        </div>
      </main>
    </>
  );
}
