import Link from "next/link";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Flash } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { STAGES } from "@/features/app01/stages";
import { COPY } from "@/features/app01/copy";
import { isBlueprintStale, lines, resumeStage, stageStates, str, xp } from "@/features/app01/logic";
import { answersByStage, hasApp01Consent, loadBlueprintState, loadLatestConfirmed, loadStageRows } from "@/features/app01/data";
import { Horizon } from "@/features/program/horizon";
import { JourneyMap, LEVEL_SHORT } from "@/features/app01/journey-map";
import { BOOK_ITEMS } from "@/features/app01/book-items";
import { startQuest } from "./actions";


export default async function App01Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const access = await requirePage({ kind: "app", code: "APP01" }, "/apps/APP01");
  const sp = await searchParams;
  const supabase = await createClient();
  const consented = await hasApp01Consent(supabase);

  if (!consented) {
    return (
      <>
        <section className="hero">
          <div className="en">LIFE STAGE APP01｜THE FINAL DISCOVERY</div>
          <h1>{COPY.homeHeading}</h1>
          <p>{COPY.start}</p>
        </section>
        <Flash error={sp.error} />
        <div className="card">
          <h2 className="section-title">BEFORE YOU START<span>｜はじめに</span></h2>
          <ul>
            <li><b>APP01 の目的</b>：あなたの願望・幸福・人生の目的・目標と期限を明確にし、人生設計（MY LIFE BLUEPRINT）として完成させます。</li>
            <li><b>データの利用</b>：回答はあなた本人だけが閲覧・編集できます。管理者も内容は閲覧しません。いつでも出力・削除の請求ができます。</li>
            <li><b>共有は任意</b>：メンター／トレーナー／リーダーへの共有は、あなたが選んだ内容だけを、あなたの操作でのみ行います。レベルクリアに共有は必要ありません。</li>
            <li><b>AI について</b>：現在 AI 精査は導入していません。回答はあなた自身の言葉で確定します。</li>
          </ul>
          <form action={startQuest}>
            <SubmitButton className="btn gold">{COPY.startCta}（同意して開始）</SubmitButton>
          </form>
        </div>
      </>
    );
  }

  const [rows, bp, latest] = await Promise.all([loadStageRows(supabase), loadBlueprintState(supabase), loadLatestConfirmed(supabase)]);
  const states = stageStates(rows);
  const score = xp(rows);
  const resume = resumeStage(states);
  const started = rows.length > 0;
  const stale = isBlueprintStale(states, Boolean(bp.snapshot));
  const done = Object.values(states).filter((x) => x === "confirmed").length;
  const resumeStageDef = STAGES.find((x) => x.no === resume)!;
  const confirmed = answersByStage(latest);
  // これまでの発見：本人が確定した内容だけ（未確定は表示しない）
  const found = [
    { k: "PRIORITY DESIRES｜優先したい願望", v: lines(confirmed[1]?.q9).join("　/　") },
    { k: "LIFE PURPOSE｜人生の目的", v: str(confirmed[4]?.q6) },
    { k: "WHY NOW｜今、挑戦する理由", v: str(confirmed[6]?.q5) },
    { k: "FIRST ACTION｜最初の行動", v: str(confirmed[9]?.q7) },
  ].filter((f) => f.v);

  return (
    <>
      <section className="a1-hero">
        <Horizon />
        <div className="a1-hero-copy">
          <p className="ls-eyebrow">APP01</p>
          <h1 className="a1-title">THE FINAL DISCOVERY</h1>
          <p className="ls-serif">{COPY.homeHeading}　{COPY.start}</p>
        </div>
      </section>
      <Flash error={sp.error} />
      {!access.display_name?.trim() ? (
        <div className="ls-notice">
          表示名が未設定です。メンター等に共有したとき相手に表示される名前を、<Link href="/account#settings">アカウント</Link>で設定してください（任意）。
        </div>
      ) : null}
      {stale ? <div className="ls-notice error">{COPY.blueprintStale}</div> : null}

      <div className="a1-grid two">
        <section className="ls-card" aria-labelledby="a1-now">
          <p className="ls-eyebrow" id="a1-now">MY PROGRESS｜現在の進捗</p>
          <div className="a1-stat" style={{ marginTop: 10 }}>
            <div className="ls-ring" style={{ "--p": done * 10 } as React.CSSProperties} role="img" aria-label={`確定した LEVEL ${done} / 10`}>
              <span>{done * 10}<small>%</small></span>
            </div>
            <div style={{ flex: 1 }}>
              <h3>{done}/10 LEVEL 確定</h3>
              <p className="ls-small ls-sub" style={{ margin: "0 0 6px" }}>XP {score.xp} / {score.max}　バッジ {score.badges.length} / 10</p>
              <div className="a1-bar" aria-hidden="true"><i style={{ width: `${score.xp / 10}%` }} /></div>
            </div>
          </div>
        </section>
        <section className="ls-card" aria-labelledby="a1-next">
          <p className="ls-eyebrow" id="a1-next">NEXT WORK｜次のワーク</p>
          <h3 className="ls-serif" style={{ fontSize: 20, margin: "10px 0 2px" }}>LEVEL {String(resume).padStart(2, "0")}　{resumeStageDef.title}</h3>
          <p className="ls-small ls-sub" style={{ margin: "0 0 12px" }}>{resumeStageDef.intro}</p>
          <Link className="ls-btn primary" href={`/apps/APP01/level/${resume}`} data-testid="a1-resume">{started ? COPY.resumeCta : COPY.startCta} <span aria-hidden="true">→</span></Link>
        </section>
      </div>

      <h2 className="ls-h2"><b>LIFE JOURNEY</b><span>人生設計の旅（10 LEVEL）</span></h2>
      <div className="a1-map" style={{ borderRadius: 22 }}>
        <JourneyMap states={states} current={resume} href={(n) => `/apps/APP01/level/${n}`} />
      </div>
      <p className="ls-small ls-sub" style={{ marginTop: 8 }}>
        現在地は LEVEL {String(resume).padStart(2, "0")}「{LEVEL_SHORT[resume - 1]}」です。<Link href="/apps/APP01/quest">ロードマップを大きく見る</Link>
      </p>

      <div className="a1-grid two">
        <section className="ls-card" aria-labelledby="a1-found">
          <p className="ls-eyebrow" id="a1-found">DISCOVERIES｜これまでの発見</p>
          {found.length ? (
            <ul className="a1-found" style={{ marginTop: 10 }}>
              {found.map((f) => <li key={f.k}><small>{f.k}</small><span className="ls-serif">{f.v}</span></li>)}
            </ul>
          ) : <p className="ls-sub" style={{ marginTop: 10 }}>LEVEL を確定すると、あなたの言葉がここに集まります。</p>}
        </section>
        <section className="ls-card" aria-labelledby="a1-arts">
          <p className="ls-eyebrow" id="a1-arts">MY BOOK｜成果物</p>
          <div className="a1-tiles" style={{ marginTop: 10 }}>
            {BOOK_ITEMS.filter((b) => b.home).map((b) => (
              <Link key={b.key} className="a1-tile" href={b.href}>
                <span className="ic" aria-hidden="true">{b.icon}</span>
                <b>{b.en}</b><span>{b.ja}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
      <p className="ls-small ls-sub" style={{ marginTop: 16 }}>
        確定後もいつでも編集できます。編集するとその LEVEL は下書きに戻り、確定済みの後続 LEVEL は「再確認が必要」になります。ランキングや未達ペナルティはありません。
      </p>
    </>
  );
}
