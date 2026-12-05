import Link from "next/link";
import type { StageState } from "./logic";
import { STAGES, CAPABILITIES, LIFE_STAGE_STEPS, type StageDef } from "./stages";
import { LEVEL_SHORT, STATE_TEXT } from "./journey-map";
import {
  BUDGET_CARDS, CAPABILITY_PHOTOS, DESIRE_CATEGORIES, LIFE_STAGE_PHOTOS, STAGE_PHOTOS,
  photoSrc, photoSrcSet, type Photo,
} from "./photos";

/**
 * APP01 ビジュアル Ver.2.1（THE STORY OF MY FUTURE）の共通部品。
 * 写真は演出であり、本人の回答・願望ではない。本人の未来画像は VISION BOARD の登録画像だけを表示する。
 */

const lv = (n: number) => String(n).padStart(2, "0");

/** 写真（標準と高精細を端末で選択。遅延読み込み） */
export function Pic({ photo, sizes, className, priority }: { photo: Photo; sizes: string; className?: string; priority?: boolean; base?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- 静的な WebP を srcset で出し分ける（画像最適化サーバーを使わず費用 0）
    <img className={className} src={photoSrc(photo)} srcSet={photoSrcSet(photo)} sizes={sizes} alt={photo.alt}
      loading={priority ? "eager" : "lazy"} decoding="async" fetchPriority={priority ? "high" : undefined}
      style={photo.pos ? { objectPosition: photo.pos } : undefined} />
  );
}

/** ステージ導入：写実的なキービジュアル・LEVEL 番号・英日タイトル・テーマ・目的 */
export function StageHero({ stage, steps }: { stage: StageDef; steps?: React.ReactNode }) {
  const p = STAGE_PHOTOS[stage.no];
  return (
    <section className="v3-hero" data-testid="a1-stage-hero" aria-labelledby="a1-stage-title">
      <Pic photo={p} sizes="(min-width: 1100px) 1100px, 100vw" className="bg" priority />
      <div className="shade" aria-hidden="true" />
      <div className="copy">
        <p className="lv">LEVEL {lv(stage.no)}<span>／10</span></p>
        <p className="en">{stage.code}</p>
        <h1 id="a1-stage-title">{stage.title}</h1>
        <p className="theme">{p.theme}</p>
        <p className="intro">{stage.intro}</p>
        {steps}
      </div>
    </section>
  );
}

/** ワーク画面：iPad 横・PC では左にテーマとビジュアル、右に質問・回答（iPhone は縦一列） */
export function WorkLayout({ stage, progress, children }: { stage: StageDef; progress: React.ReactNode; children: React.ReactNode }) {
  const p = STAGE_PHOTOS[stage.no];
  return (
    <div className="v3-work">
      <aside className="v3-aside" aria-label="このステージのテーマ">
        <figure><Pic photo={p} sizes="(min-width: 1024px) 340px, 0px" base={640} /></figure>
        <p className="en">LEVEL {lv(stage.no)}｜{stage.code}</p>
        <p className="t">{stage.title}</p>
        <p className="theme">{p.theme}</p>
        <div className="prog">{progress}</div>
      </aside>
      <div className="v3-main">{children}</div>
    </div>
  );
}

/** LEVEL01：願望の発想を広げるカード（選択ではなく、考えるきっかけ） */
export function DesireInspiration() {
  return (
    <section className="v3-section" aria-labelledby="v3-desire">
      <h2 className="v3-h" id="v3-desire"><b>POSSIBILITIES</b><span>人生には、さまざまな願望の形があります</span></h2>
      <p className="v3-note">経済的な成功だけが幸せではありません。8つの視点を手がかりに、あなたが心から望むことを自由に書き出してください。写真はイメージです。</p>
      <ul className="v3-cards eight">
        {DESIRE_CATEGORIES.map((c) => (
          <li key={c.name} className="v3-card">
            <figure><Pic photo={c} sizes="(min-width: 1024px) 220px, 46vw" base={640} /></figure>
            <div className="b"><b>{c.title}</b><span>{c.hint}</span></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** LEVEL01：本人が書いた願望を美しいカードに（本人の言葉だけ） */
export function DesireBoard({ desires }: { desires: string[] }) {
  if (!desires.length) return null;
  return (
    <section className="v3-section" aria-labelledby="v3-mine">
      <h2 className="v3-h" id="v3-mine"><b>MY DESIRES</b><span>あなたが書いた、優先したい願望</span></h2>
      <ol className="v3-desires">
        {desires.map((d, i) => <li key={i}><span className="n">{i + 1}</span><span className="t">{d}</span></li>)}
      </ol>
    </section>
  );
}

/** LEVEL02：支出カテゴリーの写真カード（金額がどんな暮らしになるかを想像する） */
export function BudgetCards() {
  return (
    <section className="v3-section" aria-labelledby="v3-budget">
      <h2 className="v3-h" id="v3-budget"><b>THE LIFE YOU WANT</b><span>その金額で、どんな暮らしを実現したいですか</span></h2>
      <ul className="v3-cards six">
        {BUDGET_CARDS.map((c) => (
          <li key={c.name} className="v3-card">
            <figure><Pic photo={c} sizes="(min-width: 1024px) 200px, 46vw" base={640} /></figure>
            <div className="b"><b>{c.title}</b><span>{c.hint}</span></div>
          </li>
        ))}
      </ul>
      <p className="v3-note">月額・年額・目標資産額は、入力に合わせて下の「自動計算」に表示されます。架空の収入や資産の増加は表示しません。</p>
    </section>
  );
}

/** LEVEL05：比較の4つの視点 */
export function GapAxes() {
  const axes = [
    { en: "MONEY", ja: "お金", t: "収入・資産・必要な金額" },
    { en: "TIME", ja: "時間", t: "自由に使える時間・使い方" },
    { en: "RELATIONSHIPS", ja: "人望・人間関係", t: "信頼・協力してくれる人" },
    { en: "CAPABILITY", ja: "能力", t: "身につけたい力・経験" },
  ];
  return (
    <section className="v3-section" aria-labelledby="v3-gap">
      <h2 className="v3-h" id="v3-gap"><b>CURRENT ⇄ FUTURE</b><span>現在地と理想の未来を、4つの視点で比べます</span></h2>
      <div className="v3-gap">
        <div className="side now"><p className="en">CURRENT</p><b>現在地</b><span>今のあなた</span></div>
        <ul className="axes">{axes.map((a) => <li key={a.en}><span className="en">{a.en}</span><b>{a.ja}</b><span>{a.t}</span></li>)}</ul>
        <div className="side future"><p className="en">FUTURE</p><b>理想の未来</b><span>描いた人生</span></div>
      </div>
      <p className="v3-note">差は「足りないもの」ではなく、これからの成長課題として整理します。</p>
    </section>
  );
}

/** LEVEL06：二つの未来を比べる（恐怖をあおらず、成功を約束しない） */
export function PainReward() {
  return (
    <section className="v3-section" aria-labelledby="v3-pr">
      <h2 className="v3-h" id="v3-pr"><b>TWO FUTURES</b><span>今のままの未来と、挑戦した先の可能性</span></h2>
      <div className="v3-two">
        <div><p className="en">IF NOTHING CHANGES</p><b>今のままなら</b><span>何が変わらず、先延ばしで何を失うかを、落ち着いて見つめます。</span></div>
        <div className="gold"><p className="en">IF I TAKE THE CHALLENGE</p><b>挑戦するなら</b><span>得られる可能性と、大切な人への影響を考えます。結果は約束されていません。選ぶのはあなたです。</span></div>
      </div>
    </section>
  );
}

/** LEVEL07：6大能力（名称・定義は承認済みの内容。写真は活用場面のイメージ） */
export function CapabilityCards() {
  return (
    <section className="v3-section" aria-labelledby="v3-cap">
      <h2 className="v3-h" id="v3-cap"><b>SIX CORE CAPABILITIES</b><span>6大能力が、現実の人生で使われている場面</span></h2>
      <ul className="v3-cards three tall">
        {CAPABILITIES.map((c, i) => {
          const p = CAPABILITY_PHOTOS[c.value];
          return (
            <li key={c.value} className="v3-card">
              <figure><Pic photo={p} sizes="(min-width: 1024px) 300px, 92vw" base={640} /></figure>
              <div className="b">
                <span className="en">CAPABILITY {lv(i + 1)}</span>
                <b>{c.label}</b>
                <span>{c.definition}</span>
                <span className="scene">活用場面：{p.scene}</span>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="v3-note">6つの力を、あなたの願望と目標に結びつけて考えます。全員に一律で必要という意味ではありません。詳しい習得計画は APP02 で考えます。</p>
    </section>
  );
}

/** LEVEL08：LIFE STAGE 1.0〜5.0 の成長ロードマップ */
export function LifeStagePath() {
  return (
    <section className="v3-section" aria-labelledby="v3-ls">
      <h2 className="v3-h" id="v3-ls"><b>LIFE STAGE GROWTH PATH</b><span>1.0〜5.0 の成長の道筋</span></h2>
      <ol className="v3-path">
        {LIFE_STAGE_STEPS.map((s) => {
          const p = LIFE_STAGE_PHOTOS[s.code];
          return (
            <li key={s.code}>
              <figure><Pic photo={p} sizes="(min-width: 1024px) 200px, 40vw" base={640} /></figure>
              <div><span className="en">LIFE STAGE {s.code}</span><b>{s.label}</b><span>{p.scene}</span></div>
            </li>
          );
        })}
      </ol>
      <p className="v3-note">4.0・5.0 の詳細な教材は、承認後に追加されます（現在は概要のみ）。</p>
    </section>
  );
}

/** LEVEL09・10：本人が登録したビジョンボード画像（無い場合は未作成と表示し、サンプルを本人の画像として扱わない） */
export function MyVisions({ images, title }: { images: { url: string; caption: string }[]; title: string }) {
  return (
    <section className="v3-section" aria-labelledby="v3-vis">
      <h2 className="v3-h" id="v3-vis"><b>MY VISION</b><span>{title}</span></h2>
      {images.length ? (
        <ul className="v3-visions">
          {images.slice(0, 6).map((im, i) => (
            <li key={i}>
              {/* eslint-disable-next-line @next/next/no-img-element -- 本人の非公開画像（署名付き URL） */}
              <img src={im.url} alt={im.caption || "ビジョンボードの画像"} loading="lazy" />
              {im.caption ? <span>{im.caption}</span> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="v3-empty">まだビジョンボードの画像がありません（未作成）。<Link href="/apps/APP01/vision">ビジョンボードで作成する →</Link></p>
      )}
    </section>
  );
}

/** HOME・STAGE：10ステージの写真ロードマップ */
/** 実写の空撮（山あいの曲がりくねった道）上の 10 LEVEL の位置（写真 1200×675 基準。下から上へ登っていく） */
const ROUTE: { x: number; y: number; side: "l" | "r" | "t" | "b" | "ru" }[] = [
  { x: 858, y: 652, side: "ru" }, { x: 815, y: 560, side: "l" }, { x: 768, y: 470, side: "r" }, { x: 736, y: 385, side: "l" },
  { x: 754, y: 300, side: "r" }, { x: 728, y: 226, side: "r" }, { x: 650, y: 186, side: "t" }, { x: 540, y: 168, side: "b" },
  { x: 446, y: 128, side: "l" }, { x: 400, y: 36, side: "l" },
];
const ROUTE_PHOTO: Photo = { name: "route", alt: "山あいを縫うように続く一本の道（空撮）", pos: "50% 50%" };

/**
 * STAGE の順路（Ver.2.1 リアル調）：絵の山ではなく、実写の空撮写真の「現実の道」に 10 LEVEL の地点を重ねる。
 * 確定した LEVEL までの道が金色に灯り、現在地が脈打つ。文字は写真に焼き込まず HTML。
 */
export function PhotoJourney({ states, current, href }: { states: Record<number, StageState>; current?: number; href: (n: number) => string }) {
  let lit = 0;
  while (lit < 10 && states[lit + 1] === "confirmed") lit++;
  const d = (pts: typeof ROUTE) => pts.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");
  const cur = current ? STAGES.find((s) => s.no === current) : null;
  return (
    <section className="v3-route" data-testid="a1-route" aria-label="人生設計の旅（10 LEVEL）の順路">
      <div className="v3-route-stage">
        <div className="v3-route-canvas">
        {/* eslint-disable-next-line @next/next/no-img-element -- 静的な WebP を srcset で出し分ける（費用 0） */}
        <img className="v3-route-photo" src={photoSrc(ROUTE_PHOTO)} srcSet={photoSrcSet(ROUTE_PHOTO)} sizes="(min-width: 1100px) 1100px, 100vw" alt={ROUTE_PHOTO.alt} decoding="async" />
        <svg className="v3-route-svg" viewBox="0 0 1200 675" preserveAspectRatio="none" aria-hidden="true">
          <path d={`${d(ROUTE)} L388 0`} className="all" />
          {lit > 0 ? <path d={d(ROUTE.slice(0, lit + (lit < 10 ? 1 : 0)))} className="lit" pathLength={1} /> : null}
        </svg>
        <ol className="v3-journey" aria-label="人生設計の旅（10 LEVEL）" data-testid="a1-photo-journey">
          {STAGES.map((s, i) => {
            const st = states[s.no];
            const isCur = current === s.no;
            const pt = ROUTE[i];
            const label = `LEVEL ${lv(s.no)} ${LEVEL_SHORT[s.no - 1]}：${isCur ? "現在地・" : ""}${STATE_TEXT[st]}`;
            const body = (
              <>
                <span className="pin">{st === "confirmed" ? "✓" : lv(s.no)}</span>
                <span className="card">
                  <span className="lv">LEVEL {lv(s.no)}<span className={`st ${isCur ? "current" : st}`}>{isCur ? "現在地" : STATE_TEXT[st]}</span></span>
                  <b>{LEVEL_SHORT[s.no - 1]}</b>
                </span>
              </>
            );
            return (
              <li key={s.no} className={`${st}${isCur ? " current" : ""} side-${pt.side}`} style={{ left: `${(pt.x / 1200) * 100}%`, top: `${(pt.y / 675) * 100}%` }}>
                {st === "locked" ? <div aria-label={label} role="img">{body}</div> : <Link href={href(s.no)} aria-label={label}>{body}</Link>}
              </li>
            );
          })}
        </ol>
        </div>
        <span className="v3-route-shade" aria-hidden="true" />
        <p className="v3-route-title"><span>THE ROAD TO MY FUTURE</span>未来へ続く道 ｜ {lit} / 10 LEVEL 確定</p>
      </div>
      {cur ? (
        <p className="v3-route-now">
          <span>現在地</span>LEVEL {lv(cur.no)}｜{LEVEL_SHORT[cur.no - 1]}
          {states[cur.no] !== "locked" ? <Link href={href(cur.no)}>この地点へ進む →</Link> : null}
        </p>
      ) : null}
    </section>
  );
}

/** 成果物（MY LIFE STORY / BLUEPRINT）の表紙：本人のメイン画像。無い場合は象徴写真（本人の画像として扱わない） */
export function BookCover({ en, ja, image }: { en: string; ja: string; image: string | null }) {
  const p = STAGE_PHOTOS[10];
  return (
    <section className="v3-cover" data-testid="a1-book-cover" aria-label={`${en}の表紙`}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- 本人の非公開画像（署名付き URL）
        <img className="bg" src={image} alt="あなたのビジョンボードのメイン画像" />
      ) : (
        <Pic photo={p} sizes="(min-width: 1100px) 1100px, 100vw" className="bg" priority />
      )}
      <div className="shade" aria-hidden="true" />
      <div className="copy">
        <p className="ey">THE STORY OF MY FUTURE</p>
        <h1>{en}</h1>
        <p>{ja}</p>
        {image ? null : <p className="ls-small" style={{ opacity: 0.85, marginTop: 6 }}>写真はイメージです。ビジョンボードにメイン画像を登録すると、表紙があなたの画像になります。</p>}
      </div>
    </section>
  );
}
