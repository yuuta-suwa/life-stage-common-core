import Link from "next/link";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Flash } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { STAGES } from "@/features/app01/stages";
import { COPY } from "@/features/app01/copy";
import { isBlueprintStale, lines, resumeStage, stageStates, str, xp } from "@/features/app01/logic";
import { answersByStage, hasApp01Consent, loadBlueprintState, loadLatestConfirmed, loadStageRows } from "@/features/app01/data";
import { LEVEL_SHORT } from "@/features/app01/journey-map";
import { Pic, PhotoJourney } from "@/features/app01/v3";
import { HOME_PHOTO } from "@/features/app01/photos";
import { BOOK_ITEMS } from "@/features/app01/book-items";
import { startQuest } from "./actions";
import { signedVisionUrls } from "@/features/app01/data";
import { visionImages, isOwnVisionKey } from "@/features/app01/logic";
import { desiresFrom, imageDesireId, isCompleted } from "@/features/app01/v2";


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
  if (isCompleted(rows)) {
    return <CompletedHome userId={access.user_id!} hasApp02={access.apps.some((a) => a.code === "APP02" && a.granted)}
      xpValue={score.xp} recheck={Object.values(states).filter((x) => x === "recheck").length} stale={stale}
      confirmed={answersByStage(latest)} supabase={supabase} />;
  }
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
      <section className="v3-home-hero" data-testid="a1-home-hero">
        <Pic photo={HOME_PHOTO} sizes="(min-width: 1100px) 1100px, 100vw" className="bg" priority />
        <div className="shade" aria-hidden="true" />
        <div className="copy">
          <p className="ey">APP01｜THE STORY OF MY FUTURE</p>
          <h1>THE FINAL DISCOVERY</h1>
          <p className="tag">YOUR LIFE. YOUR QUEST.</p>
          <p className="sub">まだ見ぬ、自分の最高の人生へ。　{COPY.start}</p>
        </div>
      </section>
      <Flash error={sp.error} />
      {!access.display_name?.trim() ? (
        <div className="ls-notice">
          表示名が未設定です。メンター等に共有したとき相手に表示される名前を、<Link href="/account/mypage">アカウント</Link>で設定してください（任意）。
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
      <PhotoJourney states={states} current={resume} href={(n) => `/apps/APP01/level/${n}`} />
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

/** 10ステージ修了後の HOME（Ver.2.0 §16）：人生設計の成果を中心に、ビジョンボード・成果物・ステージ管理・APP02 への導線 */
async function CompletedHome(props: {
  userId: string; hasApp02: boolean; xpValue: number; recheck: number; stale: boolean;
  confirmed: Record<number, Record<string, unknown>>; supabase: Awaited<ReturnType<typeof createClient>>;
}) {
  const { confirmed, supabase } = props;
  const desires = desiresFrom(confirmed[1]);
  const imgs = visionImages(confirmed[3] ?? {}).filter((i) => isOwnVisionKey(i.key, props.userId));
  // 願望ごとのメイン画像を優先し、最大 5 枚
  const picked = [...imgs].sort((a, b) => Number(Boolean(b.main)) - Number(Boolean(a.main))).slice(0, 5);
  const urls = await signedVisionUrls(supabase, picked.map((i) => i.key));
  const started = props.hasApp02 ? Boolean((await supabase.from("app02_workspace").select("user_id").limit(1)).data?.length) : false;
  const purpose = str(confirmed[4]?.q6);
  return (
    <>
      <section className="v2-home-hero" data-testid="a1-home-completed">
        <p className="v2-eyebrow">APP01</p>
        <h1 className="v2-title">THE FINAL DISCOVERY</h1>
        <p className="ls-serif" style={{ margin: 0, color: "#24405f" }}>YOUR LIFE. YOUR QUEST.</p>
        <div className="v2-home-stats">
          <span className="v2-pill gold">10 / 10 STAGE CLEAR</span>
          <span className="v2-pill gold">{props.xpValue} XP</span>
          {props.recheck ? <Link className="v2-pill warn" href="/apps/APP01/quest">関連項目の確認候補 {props.recheck} 件</Link> : null}
        </div>
        {purpose ? <p className="ls-serif" style={{ margin: "14px 0 0", fontSize: 17, color: "var(--ls-navy)" }}>人生の目的：{purpose}</p> : null}
        {picked.length ? (
          <div className="v2-board" aria-label="MY VISION BOARD">
            {picked.map((img, i) => {
              const d = desires.find((x) => x.id === imageDesireId(img, desires));
              return (
                <figure key={img.key} className={i === 0 ? "main" : undefined}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={urls[img.key] ?? ""} alt={img.caption || d?.name || "ビジョン画像"} />
                  {img.caption || d ? <figcaption>{img.caption || d?.name}</figcaption> : null}
                </figure>
              );
            })}
          </div>
        ) : <div className="v2-board-empty">まだビジョンボードの画像がありません。願望を選んで、未来の画像を作りましょう。</div>}
        <div className="v2-actions">
          <Link className="ls-btn primary" href="/apps/APP01/vision?mode=future" data-testid="a1-see-future">私の未来を見る</Link>
          <Link className="ls-btn ghost" href="/apps/APP01/vision">ビジョンボードを更新</Link>
        </div>
      </section>
      {props.stale ? <div className="ls-notice error" style={{ marginTop: 14 }}>{COPY.blueprintStale}</div> : null}

      <section className="v2-section">
        <h2 className="v2-h2"><b>MY LIFE</b><span>人生設計の成果</span></h2>
        <div className="v2-outcomes">
          <div className="v2-outcome">
            <p className="v2-eyebrow">MY LIFE STORY</p><h3>私が実現したい人生</h3>
            <p>願望・人生の目的・未来の暮らしをひとつの物語として読み返せます。</p>
            <div className="v2-actions"><Link className="ls-btn ghost" href="/apps/APP01/book/story">閲覧する</Link></div>
          </div>
          <div className="v2-outcome">
            <p className="v2-eyebrow">MY LIFE BLUEPRINT</p><h3>私の人生設計書</h3>
            <p>人生の目的・目標と期限・最初の行動をまとめた設計書です。</p>
            <div className="v2-actions">
              <Link className="ls-btn ghost" href="/apps/APP01/book/blueprint">閲覧する</Link>
              <Link className="ls-btn ghost" href="/apps/APP01/shares">保存・共有</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="v2-section">
        <h2 className="v2-h2"><b>STAGE MANAGEMENT</b><span>更新したいステージだけを個別に編集</span></h2>
        <div className="v2-mode">
          <span>10 ステージの修了履歴はそのまま、必要な項目だけを更新できます。他のステージをすべて確認し直す必要はありません。</span>
          <Link className="ls-btn primary" href="/apps/APP01/quest" data-testid="a1-stage-management">STAGE 一覧を開く →</Link>
        </div>
      </section>

      <section className="v2-next" aria-labelledby="a1-home-next">
        <p className="v2-eyebrow">NEXT STAGE</p>
        <h2 id="a1-home-next">APP02｜SELF-REALIZATION ENGINE</h2>
        <p>人生ビジョンを実現するための成長戦略を描く。</p>
        <div className="v2-actions">
          {props.hasApp02
            ? <Link className="ls-btn gold" href="/apps/APP02">{started ? "APP02を続ける" : "APP02を始める"} →</Link>
            : <span className="v2-pill warn">APP02 の利用権限がまだ付与されていません</span>}
          <Link className="ls-btn ghost" href="/apps/APP01/final">最終メッセージ・引き継ぎ</Link>
        </div>
      </section>
    </>
  );
}
