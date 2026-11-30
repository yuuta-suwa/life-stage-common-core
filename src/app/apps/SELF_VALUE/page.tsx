import Link from "next/link";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Flash, SectionTitle } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { MODULES, SV_BASE, isYm, rate, remaining, shiftYm, todayJst, ymLabel, type MonthStats } from "@/features/self-value/content";
import { setGoal } from "./actions";

type Dash = { month: MonthStats; series: { ym: string; completed: number; target: number | null }[] };

/** HOME（ダッシュボード）：対象年月の完了件数・目標・達成率・残り、段階別件数、年間・累計、月別グラフ（仕様 §04） */
export default async function SelfValueHome({ searchParams }: { searchParams: Promise<{ ym?: string; ok?: string; error?: string }> }) {
  await requirePage({ kind: "app", code: "SELF_VALUE" }, SV_BASE);
  const sp = await searchParams;
  const current = todayJst().slice(0, 7);
  const ym = isYm(sp.ym) ? sp.ym : current;
  const supabase = await createClient();
  const [{ data, error }, { data: upcoming }] = await Promise.all([
    supabase.rpc("sv_dashboard", { p_ym: ym }),
    supabase.from("sv_logs").select("id, counterpart, stage, next_meet_on, commit_due")
      .in("status", ["active", "on_hold"]).not("next_meet_on", "is", null).gte("next_meet_on", todayJst())
      .order("next_meet_on").limit(5),
  ]);
  const d = data as Dash | null;
  const m = d?.month;
  const r = m ? rate(m.completed, m.target) : null;
  const rest = m ? remaining(m.completed, m.target) : null;
  const yearRate = m ? rate(m.year_completed, m.year_target) : null;
  const max = Math.max(1, ...(d?.series ?? []).map((s) => Math.max(s.completed, s.target ?? 0)));

  return (
    <>
      <section className="hero sv-hero">
        <div className="en">LIFE STAGE APP03｜SELF VALUE MAXIMIZATION</div>
        <h1>自己価値最大化</h1>
        <p>恩に気づく力が<b>恩感力</b>。恩を価値に変える行動が<b>三の礼</b>。その積み重ねが自己価値の最大化。</p>
      </section>
      <Flash ok={sp.ok} error={sp.error ?? (error ? "UNKNOWN" : undefined)} />

      <div className="toolbar sv-month">
        <Link className="btn small ghost" href={`${SV_BASE}?ym=${shiftYm(ym, -1)}`} aria-label="前の月">◀</Link>
        <form method="get" className="inline-form">
          <label className="sr-only" htmlFor="ym">対象年月</label>
          <input id="ym" name="ym" type="month" defaultValue={ym} />
          <button className="btn small" type="submit">表示</button>
        </form>
        <Link className="btn small ghost" href={`${SV_BASE}?ym=${shiftYm(ym, 1)}`} aria-label="次の月">▶</Link>
        {ym !== current ? <Link className="btn small ghost" href={SV_BASE}>今月</Link> : null}
      </div>

      {m ? (
        <>
          <div className="card sv-top" data-testid="sv-top">
            <div className="small muted">{ymLabel(ym)}の三の礼 完了件数</div>
            <div className="sv-big"><b data-testid="sv-completed">{m.completed}</b><span> / {m.target ?? "未設定"} 件</span></div>
            <div className="sv-meter" aria-hidden="true"><i style={{ width: `${Math.min(100, r ?? 0)}%` }} /></div>
            <div className="row small">
              <span>達成率：<b data-testid="sv-rate">{r === null ? "未設定" : `${r}%`}</b></span>
              <span>目標まで：<b>{rest === null ? "—" : `残り${rest}件`}</b></span>
            </div>
            <form action={setGoal} className="inline-form sv-goal">
              <input type="hidden" name="ym" value={ym} />
              <input type="hidden" name="back" value={`${SV_BASE}?ym=${ym}`} />
              <label htmlFor="target" className="small">{ymLabel(ym)}の目標件数</label>
              <input id="target" name="target" type="number" min={0} max={1000} inputMode="numeric" defaultValue={m.target ?? ""} placeholder="未設定" style={{ width: 90 }} />
              <SubmitButton className="btn small">目標を保存</SubmitButton>
            </form>
          </div>

          <div className="grid kpi sv-kpi">
            <Kpi en="RECOGNIZED" ja="恩に気づいた" v={m.recognized} />
            <Kpi en="FIRST" ja="一の礼（感謝）" v={m.s1} />
            <Kpi en="SECOND" ja="二の礼（成長報告）" v={m.s2} />
            <Kpi en="THIRD" ja="三の礼（達成報告）" v={m.s3} gold />
            <Kpi en="OPEN" ja="月末時点の未完了" v={m.open_at_end} />
            <Kpi en="TOTAL" ja="累計の完了" v={m.cumulative} />
          </div>
          <p className="small muted">完了＝同じ恩について一の礼・二の礼・三の礼をすべて実践したもの。完了日は三の礼の報告日で、その月に1件だけ数えます。一の礼〜三の礼の件数は、それぞれ実践した日の月で数えます。</p>

          <SectionTitle en="YEAR" ja={`${ym.slice(0, 4)}年の実績`} />
          <div className="card">
            <div className="row small">
              <span>年間の完了：<b>{m.year_completed}件</b></span>
              <span>年間目標（各月の合計）：<b>{m.year_target ?? "未設定"}</b></span>
              <span>年間達成率：<b>{yearRate === null ? "未設定" : `${yearRate}%`}</b></span>
            </div>
            <div className="sv-chart" role="img" aria-label={`${ym.slice(0, 4)}年の月別完了件数`}>
              {(d?.series ?? []).map((s) => (
                <Link key={s.ym} href={`${SV_BASE}?ym=${s.ym}`} className={`sv-bar${s.ym === ym ? " current" : ""}`} title={`${ymLabel(s.ym)}：完了${s.completed}件／目標${s.target ?? "未設定"}`}>
                  <span className="sv-bar-area">
                    {s.target ? <i className="sv-target" style={{ bottom: `${(s.target / max) * 100}%` }} /> : null}
                    <b style={{ height: `${(s.completed / max) * 100}%` }} />
                  </span>
                  <small>{s.completed}</small>
                  <small className="muted">{Number(s.ym.slice(5))}月</small>
                </Link>
              ))}
            </div>
            <p className="small muted">棒＝完了件数、金色の線＝目標。月をタップするとその月に切り替わります。</p>
          </div>
        </>
      ) : null}

      <SectionTitle en="NEXT" ja="次に会う予定（二の礼・三の礼のチャンス）" />
      {upcoming?.length ? (
        <ul className="plain-list card">
          {upcoming.map((u) => (
            <li key={u.id}><Link href={`${SV_BASE}/logs/${u.id}`}>{u.next_meet_on}　{u.counterpart}さん</Link> <span className="small muted">（{["恩認識済み", "一の礼済み", "二の礼済み"][u.stage] ?? ""}）</span></li>
          ))}
        </ul>
      ) : <p className="small muted">予定はまだありません。恩感ログの「次に会う予定日」を入れると、ここに表示されます。</p>}

      <div className="row" style={{ marginTop: 16 }}>
        <Link className="btn gold" href={`${SV_BASE}/logs/new`}>＋ 恩に気づいたら記録する</Link>
        <Link className="btn ghost" href={`${SV_BASE}/logs`}>恩感ログ一覧</Link>
        <Link className="btn ghost" href={`${SV_BASE}/learn`}>三の礼を学ぶ</Link>
      </div>

      <SectionTitle en="MODULES" ja="自己価値最大化のプログラム" />
      <div className="grid sv-modules">
        {MODULES.map((x) => (
          <div key={x.key} className={`card ${x.status === "live" ? "" : "muted"}`}>
            <b className="small">{x.en}</b><div>{x.ja}</div>
            <span className="badge">{x.status === "live" ? "利用中" : "準備中"}</span>
          </div>
        ))}
      </div>
    </>
  );
}

function Kpi({ en, ja, v, gold }: { en: string; ja: string; v: number; gold?: boolean }) {
  return (
    <div className={`card kpi-card${gold ? " gold" : ""}`}>
      <div className="label"><b>{en}</b>{ja}</div>
      <div className="value">{v}</div>
    </div>
  );
}
