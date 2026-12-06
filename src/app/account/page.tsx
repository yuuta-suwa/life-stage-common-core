import Link from "next/link";
import { signInWithGoogle } from "@/app/auth/actions";
import { programFonts } from "@/features/program/fonts";
import { ProgramHeader } from "@/features/program/header";
import { OpeningGate } from "@/features/program/opening-gate";
import { loadJourney, type AppProgress } from "@/features/program/journey";
import "@/features/program/program.css";
import "@/features/program/home.css";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { messageFor } from "@/lib/errors";

/**
 * 4 つの主アプリ（発注者のホーム画面デザイン案の文言）。label は画面に出す番号（code はアプリ登録のコード）。
 * APP02 の枠は DISCOVERY（2026-12-06 発注者指示：D-116）。旧 APP02「成長戦略」（code APP02）は HOME から外して保管している。
 * 旧 APP02 を HOME に戻すときは、この行を { code: "APP02", label: "APP02", img: "app02", ja: "成長戦略", en: undefined,
 * desc: ["目標達成に向けて、", "能力と戦略を高める"] } に戻し、HIDDEN_FROM_HOME から "APP02" を外す（データ・URL・権限は残してある）。
 */
const MAIN: { code: string; label: string; img: string; ja: string; en?: string; desc: [string, string]; grantedOnly?: boolean }[] = [
  { code: "APP00", label: "APP00", img: "app00", ja: "自己発見", desc: ["自分の本質・価値観・可能性を", "見つける"] },
  { code: "APP01", label: "APP01", img: "app01", ja: "人生設計", desc: ["理想の人生を設計し、", "目的地を明確にする"] },
  { code: "APP02_DISCOVERY", label: "APP02", img: "app02", en: "DISCOVERY", ja: "ディスカバリー", desc: ["望む人生に必要な力と、", "自分の可能性を発見する"], grantedOnly: true },
  { code: "APP03", label: "APP03", img: "app03", ja: "実行・実績・認定", desc: ["計画を実行し、成果を積み上げ", "認定へつなげる"] },
];
/** その他のアプリ（未登録のものは「準備中」として表示のみ） */
const MORE: { code: string; img: string; en: string; ja: string; note?: string }[] = [
  { code: "SELF_VALUE", img: "self-value", en: "SELF VALUE MAXIMIZATION", ja: "自己価値最大化", note: "（恩感力・三の礼）" },
  { code: "LIFE_ACCOUNTING", img: "life-accounting", en: "LIFE ACCOUNTING", ja: "人生経理＋未来家計簿" },
  { code: "PRIORITY_MANAGEMENT", img: "priority", en: "PRIORITY MANAGEMENT", ja: "優先順位管理" },
  { code: "ACHIEVEMENT_20", img: "achievement", en: "ACHIEVEMENT 20thRULE’s", ja: "目標達成20工程" },
];

/** HOME に表示しないアプリ（データ・URL・権限は残す。旧 APP02「成長戦略」：D-116） */
const HIDDEN_FROM_HOME = ["APP02"];
const labelOf = (code: string) => MAIN.find((m) => m.code === code)?.label ?? code;

function statusOf(a: { granted: boolean; base_url?: string | null } | undefined, p: AppProgress) {
  if (!a) return { label: "準備中", tone: "none" };
  if (!a.granted) return { label: "権限なし", tone: "none" };
  if (p.state === "unknown") return { label: a.base_url ? "外部サイト" : "未取得", tone: "none" };
  if (p.state === "done") return { label: "完了", tone: "done" };
  if (p.state === "doing") return { label: `${p.done}/${p.total} ${p.unit}`, tone: "doing" };
  return { label: "未開始", tone: "none" };
}

const Arrow = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15" /><path d="m13 6 6 6-6 6" /></svg>
);

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const access = await requirePage({ kind: "active" }, "/account");
  const sp = await searchParams;
  const supabase = await createClient();
  const journey = await loadJourney(supabase, access);

  const mainCodes = MAIN.map((m) => m.code);
  const moreCodes = MORE.map((m) => m.code);
  // 登録済みで一覧にないアプリも漏らさず出す
  const extra = access.apps.filter((a) => !mainCodes.includes(a.code) && !moreCodes.includes(a.code) && !HIDDEN_FROM_HOME.includes(a.code));
  const cont = journey.continueWith;
  const name = access.display_name?.trim();
  const flashErr = sp.error ? messageFor(sp.error) : null;

  return (
    <div className={`ls-root lh ${programFonts}`}>
      <OpeningGate dest="/account" googleAction={signInWithGoogle} />
      <div className="lh-sky" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- 装飾の 1 枚絵 */}
        <img src="/v8/sky.webp" alt="" decoding="async" fetchPriority="high" />
      </div>
      <ProgramHeader access={access} overlay />
      <main className="lh-main">
        <header className="lh-title">
          <h1>LIFE STAGE PROGRAM</h1>
          <p>– あなたのための人生創造&amp;人生経営プログラム –</p>
        </header>

        {flashErr ? <p className="ls-notice error" role="alert">{flashErr.ja}</p> : null}

        <p className="lh-welcome">
          <span>{name ? <>ようこそ、<b>{name}</b> さん。</> : "ようこそ。"}</span>
          {cont?.next ? (
            <Link href={cont.next.href} prefetch={false} data-testid="ls-continue-cta">
              続きから：{labelOf(cont.code)}｜{cont.next.label} <span aria-hidden="true">→</span>
            </Link>
          ) : null}
        </p>

        <section aria-label="LIFE STAGE APPS" className="lh-apps">
          {MAIN.map((m) => {
            const a = access.apps.find((x) => x.code === m.code);
            // 管理者認可制のアプリ（DISCOVERY）は、未付与の利用者には名称・説明を出さない（番号と「準備中」だけ）
            const shown = m.grantedOnly && !a?.granted ? { ...m, en: "—", ja: "準備中", desc: ["利用権限が付与されると、", "ここから始められます"] as [string, string] } : m;
            const p = journey.apps[m.code];
            const st = statusOf(a, p);
            // 本人の権限で配信する画像（DISCOVERY の現在の世界）。なければ静的な装飾の絵
            const art = a?.granted && p?.image ? p.image : { src: `/v8/${m.img}.webp`, alt: "" };
            const body = (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- 装飾の絵（静的配信の WebP または本人用の非公開画像） */}
                <span className="lh-art"><img src={art.src} alt={art.alt} loading="lazy" decoding="async" /></span>
                <span className="lh-body">
                  <span className="lh-code">{m.label}</span>
                  <span className="lh-en">{shown.en ?? a?.name_en ?? "—"}</span>
                  <span className="lh-ja">{shown.ja}</span>
                  <span className="lh-desc">{shown.desc[0]}<br />{shown.desc[1]}</span>
                  <span className="lh-foot">
                    <span className={`lh-pill ${st.tone}`}>{st.label}</span>
                    {a?.granted ? <span className="lh-go"><Arrow /></span> : null}
                  </span>
                </span>
              </>
            );
            return a?.granted
              ? <Link key={m.label} href={`/apps/${m.code}`} prefetch={false} className={`lh-card${cont?.code === m.code ? " current" : ""}`} data-testid={`ls-app-${m.code}`}>{body}</Link>
              : <div key={m.label} className="lh-card off" aria-disabled="true">{body}</div>;
          })}
        </section>

        <h2 className="lh-sec"><b>MORE APPS</b><span>その他のアプリ</span></h2>
        <section aria-label="その他のアプリ" className="lh-more">
          {[...MORE, ...extra.map((a) => ({ code: a.code, img: "", en: a.name_en, ja: a.name_ja, note: undefined }))].map((m) => {
            const a = access.apps.find((x) => x.code === m.code);
            const state = !a ? "準備中" : !a.granted ? "権限なし" : null;
            return (
              <div key={m.code} className={`lh-mini${state ? " off" : ""}`} data-testid={`ls-mini-${m.code}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- 装飾の絵（静的配信の WebP） */}
                <span className="lh-mart">{m.img ? <img src={`/v8/${m.img}.webp`} alt="" loading="lazy" decoding="async" /> : null}</span>
                <span className="lh-mbody">
                  <span className="lh-men">{m.en}</span>
                  <span className="lh-mja">{m.ja}{m.note ? <small>{m.note}</small> : null}</span>
                  {a?.granted && a.base_url ? <span className="lh-mext">外部サイトに移動します</span> : null}
                </span>
                {state ? <span className="lh-mstate">{state}</span> : (
                  <Link className="lh-open" href={`/apps/${m.code}`} prefetch={false} aria-label={`${m.en} を開く`}>開く <span aria-hidden="true">→</span></Link>
                )}
              </div>
            );
          })}
        </section>

        <Link href="/account/mypage" className="lh-mypage" data-testid="ls-mypage">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
          <b>MY PAGE</b><span className="lh-sep" aria-hidden="true" /><span>アカウント・設定</span><Arrow />
        </Link>
      </main>
      <div className="lh-floor" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- 装飾の 1 枚絵 */}
        <img src="/v8/floor.webp" alt="" loading="lazy" decoding="async" />
      </div>
    </div>
  );
}
