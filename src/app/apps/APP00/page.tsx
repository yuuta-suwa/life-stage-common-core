import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { A0, QUESTS, SECTIONS, questByNo } from "@/features/app00/content";
import { loadProfile, loadQuests, progressOf, questState, STATE_LABEL, todayJst } from "@/features/app00/data";
import { Landscape } from "@/features/app00/landscape";
import { A0Pic, CineHero } from "@/features/app00/cine";
import { CHAPTER_PHOTOS, QUEST_PHOTOS } from "@/features/app00/photos";
import { IconBook, IconRecord, IconStar } from "@/features/app00/icons";

/** S02 HOME｜旅の拠点（いちばん大きく「次の QUEST へ進む」） */
export default async function App00Home({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const access = await requirePage({ kind: "app", code: "APP00" }, A0);
  const sp = await searchParams;
  const supabase = await createClient();
  const profile = await loadProfile(supabase);
  if (!profile?.onboarded_at) redirect(profile?.opening_seen_at ? `${A0}/onboarding` : `${A0}/opening`);
  const today = todayJst();
  const [quests, { count: todayCount }] = await Promise.all([
    loadQuests(supabase),
    supabase.from("a0_daily").select("id", { count: "exact", head: true }).eq("on_date", today),
  ]);
  const p = progressOf(quests);
  const nextQ = p.next ? questByNo(p.next)! : null;
  const nextState = p.next ? questState(quests, p.next) : null;
  const recent = [...quests.values()].filter((q) => q.confirmed_at && q.treasure.trim()).sort((a, b) => b.quest_no - a.quest_no).slice(0, 3);
  const name = access.display_name || "";

  return (
    <>
      <Landscape scene={p.scene} />
      <main className="a0-main">
        <CineHero photo={nextQ ? QUEST_PHOTOS[nextQ.no] : CHAPTER_PHOTOS.discovery} tall testId="a0-home-hero"
          eyebrow="APP00｜SELF DISCOVERY"
          title={<h1 className="a0-cine-title">THE DISCOVERY OF MY LIFE</h1>}
          sub={<p>自分という、まだ知らない可能性に出会う旅。{name ? `― ${name} さんの物語` : ""}</p>}>
          <div className="a0-home-status">
            <span>{p.done ? <b>ALL CHAPTERS COMPLETE</b> : <>{CHAPTER_PHOTOS[p.section.id].label}｜<b>{p.section.en}</b>｜{p.section.ja}</>}</span>
            <span><b data-testid="a0-progress">{p.completed.length} / 15 DISCOVERIES</b>｜QUEST 進捗</span>
          </div>
        </CineHero>
        {sp.welcome ? <p className="a0-notice ok" style={{ marginTop: 12 }}>旅がはじまりました。まずは QUEST 01 から。自分のペースで進めてください。</p> : null}

        <section className="a0-panel a0-next" style={{ marginTop: 18 }}>
          {nextQ ? (
            <div className="a0-next-grid">
              <figure><A0Pic photo={QUEST_PHOTOS[nextQ.no]} sizes="(min-width: 900px) 360px, 92vw" /></figure>
              <div>
                <p className="a0-eyebrow">NEXT QUEST {String(nextQ.no).padStart(2, "0")}</p>
                <h2 className="a0-title-en" style={{ fontSize: "clamp(24px, 3.6vw, 38px)" }}>{nextQ.en}</h2>
                <p className="a0-muted" style={{ margin: "4px 0 10px" }}>{nextQ.ja}{nextState && nextState !== "not_started" ? ` ｜ ${STATE_LABEL[nextState]}` : ""}</p>
                <p className="a0-lead" style={{ margin: "0 0 18px" }}>{nextQ.hook}</p>
                <Link className="a0-btn primary big" href={`${A0}/quest/${nextQ.no}`} data-testid="a0-next">次の QUEST へ進む</Link>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: "center" }}>
              <p className="a0-eyebrow">FINAL DISCOVERY</p>
              <h2 className="a0-title">旅の発見を、一冊の本に。</h2>
              <div className="a0-row" style={{ justifyContent: "center" }}>
                <Link className="a0-btn primary big" href={profile.final_confirmed_at ? `${A0}/book` : `${A0}/final`}>{profile.final_confirmed_at ? "私の人生の本を開く" : "3つの発見を統合する"}</Link>
                {profile.final_confirmed_at ? <Link className="a0-btn" href={`${A0}/next`}>次の旅へ</Link> : null}
              </div>
            </div>
          )}
          <div className="a0-row" style={{ justifyContent: "center", marginTop: 22, gap: 6 }} aria-label="15 QUEST の進み具合">
            {QUESTS.map((q) => {
              const st = questState(quests, q.no);
              return (
                <Link key={q.no} href={st === "locked" ? `${A0}/map` : `${A0}/quest/${q.no}`} title={`QUEST ${q.no} ${q.en}：${STATE_LABEL[st]}`}
                  className={`a0-chip ${st === "completed" ? "gold" : st === "locked" ? "" : "navy"}`} style={{ minWidth: 40, justifyContent: "center" }}>
                  {st === "completed" ? "✦" : ""}{q.no}
                </Link>
              );
            })}
          </div>
          <p className="a0-small a0-muted" style={{ margin: "8px 0 0" }}>✦ 確定済み ｜ 紺 進行中・未開始 ｜ 白 まだ開いていません</p>
        </section>

        <section style={{ marginTop: 22 }} aria-labelledby="a0-chapters">
          <h2 className="a0-sec-h" id="a0-chapters"><b>5 CHAPTERS</b><span>人生という映画の、5つの章</span></h2>
          <ol className="a0-chapters" data-testid="a0-chapters">
            {SECTIONS.map((s) => {
              const c = CHAPTER_PHOTOS[s.id];
              const done = s.quests.filter((n) => questState(quests, n) === "completed").length;
              const open = s.quests.some((n) => questState(quests, n) !== "locked");
              return (
                <li key={s.id} className={`${open ? "" : "locked"}${s.id === p.section.id && !p.done ? " current" : ""}`}>
                  <Link href={`${A0}/map#q-${s.quests[0]}`} aria-label={`${c.label} ${s.en}：${done} / ${s.quests.length} QUEST 確定`}>
                    <A0Pic photo={c} sizes="(min-width: 900px) 190px, 46vw" />
                    <span className="shade" aria-hidden="true" />
                    <span className="lb">{c.label}</span>
                    <b>{s.en}</b>
                    <small>{s.ja}</small>
                    <span className="pg">{done} / {s.quests.length}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>

        <div className="a0-grid2" style={{ marginTop: 16 }}>
          <section className="a0-panel">
            <p className="a0-eyebrow"><span style={{ verticalAlign: "middle", display: "inline-block", width: 20 }}><IconRecord /></span> DAILY VICTORY</p>
            <h3 className="a0-title" style={{ fontSize: 22 }}>今日の小さな勝利</h3>
            <p className="a0-muted a0-small">今日の記録：{todayCount ?? 0} 件。選んだこと・できたこと・学び・成長・明日の約束を残します。</p>
            <div className="a0-row"><Link className="a0-btn" href={`${A0}/daily`}>今日を記録する</Link><Link className="a0-link a0-small" href={`${A0}/commitment`}>自分との約束</Link><Link className="a0-link a0-small" href={`${A0}/practice`}>30 DAYS</Link></div>
          </section>
          <section className="a0-panel">
            <p className="a0-eyebrow"><span style={{ verticalAlign: "middle", display: "inline-block", width: 20 }}><IconBook /></span> MY BOOK</p>
            <h3 className="a0-title" style={{ fontSize: 22 }}>MY SELF DISCOVERY BOOK</h3>
            <p className="a0-muted a0-small">確定した発見が、20章の本になっていきます。</p>
            <Link className="a0-btn" href={`${A0}/book`}>本を開く</Link>
          </section>
        </div>

        <section className="a0-panel" style={{ marginTop: 16 }}>
          <p className="a0-eyebrow"><span style={{ verticalAlign: "middle", display: "inline-block", width: 20 }}><IconStar /></span> MY DISCOVERIES</p>
          <h3 className="a0-title" style={{ fontSize: 22 }}>自分の発見</h3>
          {recent.length ? (
            <div className="a0-cards">
              {recent.map((r) => (
                <Link key={r.quest_no} href={`${A0}/quest/${r.quest_no}?view=treasure`} className="a0-card adopted" style={{ textDecoration: "none" }}>
                  <span className="a0-en a0-small" style={{ color: "var(--a0-gold-ink)" }}>QUEST {String(r.quest_no).padStart(2, "0")} ｜ {questByNo(r.quest_no)!.artifact}</span>
                  <span className="a0-pre" style={{ fontFamily: "var(--a0-serif)" }}>{r.treasure.length > 120 ? `${r.treasure.slice(0, 120)}…` : r.treasure}</span>
                </Link>
              ))}
            </div>
          ) : <p className="a0-muted">QUEST を確定すると、あなたの発見がここに集まります。</p>}
        </section>

        <p className="a0-small a0-muted" style={{ marginTop: 18 }}>
          {SECTIONS.map((s) => `${s.en}`).join(" → ")} ｜ <Link className="a0-link" href={`${A0}/opening?replay=1`}>オープニングを見る</Link> ｜ <Link className="a0-link" href={`${A0}/settings`}>設定・プライバシー</Link>
        </p>
      </main>
    </>
  );
}
