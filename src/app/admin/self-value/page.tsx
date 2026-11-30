import Link from "next/link";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Flash, PageHeader } from "@/components/ui";
import { isYm, rate, shiftYm, todayJst, ymLabel, type MonthStats } from "@/features/self-value/content";
import { errorCode } from "@/lib/errors";

type Row = { user_id: string; email: string; display_name: string; stats: MonthStats };

/** APP03 自己価値最大化：担当範囲の利用者ごとの件数（相手名・恩の内容などの本文は表示しない。仕様 §09） */
export default async function AdminSelfValue({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  await requirePage({ kind: "admin" }, "/admin/self-value");
  const sp = await searchParams;
  const ym = isYm(sp.ym) ? sp.ym : todayJst().slice(0, 7);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_sv_overview", { p_ym: ym });
  const rows = (data ?? []) as Row[];
  const withTarget = rows.filter((r) => r.stats.target);
  const sumTarget = withTarget.reduce((a, r) => a + (r.stats.target ?? 0), 0);
  const sumDoneWithTarget = withTarget.reduce((a, r) => a + r.stats.completed, 0);
  const teamRate = rate(sumDoneWithTarget, sumTarget);
  const noInput = rows.filter((r) => r.stats.recognized === 0 && r.stats.s1 === 0 && r.stats.s2 === 0 && r.stats.s3 === 0).length;

  return (
    <>
      <PageHeader en="SELF VALUE" ja="APP03 自己価値最大化（三の礼）の実施状況" desc="担当範囲の利用者の件数だけを表示します。相手の名前や恩の内容などの本文は表示しません。" />
      <Flash error={error ? errorCode(error) : undefined} />
      <div className="toolbar">
        <Link className="btn small ghost" href={`/admin/self-value?ym=${shiftYm(ym, -1)}`}>◀ 前の月</Link>
        <b>{ymLabel(ym)}</b>
        <Link className="btn small ghost" href={`/admin/self-value?ym=${shiftYm(ym, 1)}`}>次の月 ▶</Link>
      </div>
      <div className="grid kpi">
        <K en="MEMBERS" ja="対象人数" v={rows.length} />
        <K en="COMPLETED" ja="完了件数（合計）" v={rows.reduce((a, r) => a + r.stats.completed, 0)} />
        <K en="TARGET" ja="目標合計（設定済みの方）" v={sumTarget} />
        <K en="RATE" ja="チーム達成率" v={teamRate === null ? "未設定" : `${teamRate}%`} />
        <K en="NO TARGET" ja="目標未設定の人数" v={rows.length - withTarget.length} />
        <K en="NO INPUT" ja="今月の入力なし" v={noInput} />
      </div>
      <p className="small muted">チーム達成率＝目標を設定している方の完了件数の合計 ÷ 目標の合計。件数は行動改善の参考であり、評価には使いません。</p>
      <div className="table-wrap">
        <table>
          <thead><tr><th>利用者</th><th>恩に気づいた</th><th>一の礼</th><th>二の礼</th><th>三の礼（完了）</th><th>目標</th><th>達成率</th><th>月末の未完了</th><th>累計完了</th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const x = r.stats;
              const rr = rate(x.completed, x.target);
              return (
                <tr key={r.user_id}>
                  <td>{r.display_name || r.email}<div className="small muted">{r.email}</div></td>
                  <td>{x.recognized}</td><td>{x.s1}</td><td>{x.s2}</td><td><b>{x.completed}</b></td>
                  <td>{x.target ?? "未設定"}</td><td>{rr === null ? "—" : `${rr}%`}</td><td>{x.open_at_end}</td><td>{x.cumulative}</td>
                </tr>
              );
            })}
            {!rows.length ? <tr><td colSpan={9} className="muted">対象の利用者はいません（APP03 自己価値最大化の権限がある、担当範囲の利用者が対象です）。</td></tr> : null}
          </tbody>
        </table>
      </div>
    </>
  );
}

function K({ en, ja, v }: { en: string; ja: string; v: number | string }) {
  return <div className="card kpi-card"><div className="label"><b>{en}</b>{ja}</div><div className="value">{v}</div></div>;
}
