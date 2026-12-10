import Link from "next/link";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Flash, PageHeader } from "@/components/ui";
import { CopyButton } from "@/components/copy-button";
import { errorCode } from "@/lib/errors";
import { QUESTS } from "@/features/discovery/progress";

type Row = {
  user_id: string; email: string; display_name: string; granted_at: string; mentors: string[];
  quests: { quest_no: number; cleared_at: string }[]; completed_count: number; cleared_this_week: number; cleared_before_week: number;
  completed_at: string | null; last_activity: string | null; answered: number; hold: number;
  abilities: { no: number; lesson: boolean; future: boolean }[];
  book: { versions: number; confirmed: number; last_generated_at: string | null };
};
type Overview = { week_start: string; timezone: string; users: Row[] };

const ABIL = ["COMMUNICATION", "OPPORTUNITY", "CONNECTION", "EDUCATION", "DEVELOPMENT", "EXECUTION", "LIFE MANAGEMENT"];
const pad = (n: number) => String(n).padStart(2, "0");
const jst = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }) : "—");
/** 日本時間の月曜日（YYYY-MM-DD） */
function mondayJst(d = new Date()) {
  const t = new Date(d.toLocaleString("en-US", { timeZone: "Asia/Tokyo" }));
  t.setDate(t.getDate() - ((t.getDay() + 6) % 7));
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
}
const shift = (ymd: string, days: number) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const isYmd = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const nextOf = (r: Row) => QUESTS.find((q) => !r.quests.some((c) => c.quest_no === q.no)) ?? null;

/**
 * APP02 EXPANSION の詳細進捗とメンター週次報告（Ver.5.3 §14）。
 * 表示するのは工程・能力別の状態と日時・件数だけ。回答本文・願望・BOOK の中身は表示しない（共有同意の仕組みは未実装のため）。
 * 報告文は管理者がプレビューしてコピーし、メンターへ送る（自動送信はしない）。
 */
export default async function AdminExpansion({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  await requirePage({ kind: "admin" }, "/admin/expansion");
  const sp = await searchParams;
  const week = isYmd(sp.week) ? sp.week! : mondayJst();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_discovery_overview", { p_week_start: week });
  const ov = (data ?? { users: [] }) as Overview;
  const rows = ov.users ?? [];
  const end = shift(week, 6);

  const report = [
    `【APP02 EXPANSION 週次報告】${week} 〜 ${end}（日本時間）`,
    `対象 ${rows.length} 名／今週工程を完了した方 ${rows.filter((r) => r.cleared_this_week > 0).length} 名／修了 ${rows.filter((r) => r.completed_at).length} 名`,
    "",
    ...rows.map((r) => {
      const nx = nextOf(r);
      const stale = !r.last_activity || Date.parse(`${end}T23:59:59+09:00`) - Date.parse(r.last_activity) > 14 * 86400000;
      return [
        `■ ${r.display_name || r.email}（担当：${r.mentors.length ? r.mentors.join("・") : "未設定"}）`,
        `  進捗 ${r.completed_count}/10（${r.completed_count * 10}%）  今週 +${r.cleared_this_week}（先週末時点 ${r.cleared_before_week}/10）`,
        `  現在：${r.completed_at ? "修了済み" : nx ? `工程${pad(nx.no)} ${nx.ja}` : "修了の確認待ち"}  保留 ${r.hold} 件  BOOK ${r.book.confirmed ? "確認済み" : r.book.versions ? "生成済み・未確認" : "未生成"}`,
        `  最終更新：${jst(r.last_activity)}${stale ? "（2週間以上更新なし：声かけ候補）" : ""}`,
      ].join("\n");
    }),
    "",
    "※ 回答の本文・願望などの私的な内容は含めていません。支援内容は本人の意思を尊重して決めてください。",
  ].join("\n");

  return (
    <>
      <PageHeader en="EXPANSION" ja="APP02 詳細進捗・メンター週次報告" desc="担当範囲の利用者の、工程・能力別の状態と日時だけを表示します。回答の本文・願望・BOOK の内容は表示しません。" />
      <Flash error={error ? errorCode(error) : undefined} />
      <div className="toolbar">
        <Link className="btn small ghost" href={`/admin/expansion?week=${shift(week, -7)}`}>◀ 前の週</Link>
        <b>{week} 〜 {end}（日本時間）</b>
        <Link className="btn small ghost" href={`/admin/expansion?week=${shift(week, 7)}`}>次の週 ▶</Link>
      </div>
      <div className="grid kpi">
        <K en="MEMBERS" ja="対象人数" v={rows.length} />
        <K en="THIS WEEK" ja="今週工程を完了した人数" v={rows.filter((r) => r.cleared_this_week > 0).length} />
        <K en="COMPLETE" ja="修了" v={rows.filter((r) => r.completed_at).length} />
        <K en="AVERAGE" ja="平均進捗" v={rows.length ? `${Math.round((rows.reduce((a, r) => a + r.completed_count, 0) / rows.length) * 10)}%` : "—"} />
      </div>
      <p className="small muted">前週比は工程の完了日時から算出しています。教育進捗%・能力別の確認・保留件数は別の指標で、能力の点数ではありません。</p>

      <div className="table-wrap" data-testid="exp-table">
        <table>
          <thead>
            <tr><th>利用者</th><th>担当</th><th>進捗</th><th>今週</th><th>10工程</th><th>7能力（教材／未来比較）</th><th>保留</th><th>BOOK</th><th>最終更新</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const nx = nextOf(r);
              return (
                <tr key={r.user_id} data-user={r.user_id}>
                  <td>{r.display_name || r.email}<div className="small muted">{r.email}</div><div className="small muted">許可 {jst(r.granted_at)}</div></td>
                  <td>{r.mentors.length ? r.mentors.join("・") : <span className="muted">未設定</span>}</td>
                  <td><b>{r.completed_count}/10</b><div className="small muted">{r.completed_at ? `修了 ${jst(r.completed_at)}` : nx ? `次：${pad(nx.no)} ${nx.ja}` : "修了の確認待ち"}</div></td>
                  <td>+{r.cleared_this_week}</td>
                  <td>
                    <span className="exp-q" aria-label="10工程の状態">
                      {QUESTS.map((q) => {
                        const c = r.quests.find((x) => x.quest_no === q.no);
                        const st = c ? "done" : nx?.no === q.no ? "now" : "todo";
                        return <i key={q.no} data-st={st} title={`${pad(q.no)} ${q.ja}：${c ? `完了 ${jst(c.cleared_at)}` : st === "now" ? "進行中" : "未開始"}`}>{c ? "✓" : pad(q.no)}</i>;
                      })}
                    </span>
                  </td>
                  <td>
                    <span className="exp-q" aria-label="7能力の確認状況">
                      {r.abilities.map((a) => (
                        <i key={a.no} data-st={a.lesson && a.future ? "done" : a.lesson || a.future ? "now" : "todo"}
                          title={`${ABIL[a.no - 1]}：教材 ${a.lesson ? "確認済み" : "未確認"}／未来比較 ${a.future ? "確認済み" : "未確認"}`}>A{a.no}</i>
                      ))}
                    </span>
                  </td>
                  <td>{r.hold}</td>
                  <td>{r.book.confirmed ? "確認済み" : r.book.versions ? `生成 ${r.book.versions} 版・未確認` : "未生成"}</td>
                  <td>{jst(r.last_activity)}</td>
                </tr>
              );
            })}
            {!rows.length ? <tr><td colSpan={9} className="muted">対象の利用者はいません（APP02 の利用権限がある、担当範囲の利用者が対象です）。</td></tr> : null}
          </tbody>
        </table>
      </div>
      <p className="small muted">記号：✓＝完了、番号（金枠）＝進行中、番号（灰）＝未開始。7能力は 教材と未来比較の両方を確認＝緑、片方＝金、未確認＝灰。APP00・APP01・APP03 の進捗との統合表示は未接続です。</p>

      <section className="card" data-testid="exp-report">
        <h2>WEEKLY REPORT｜メンターへの週次報告（プレビュー）</h2>
        <p className="small muted">内容を確認してからコピーし、メンターへ送ってください。自動送信はしません。</p>
        <pre className="exp-report">{report}</pre>
        <CopyButton text={report} label="報告文をコピー" />
      </section>
    </>
  );
}

function K({ en, ja, v }: { en: string; ja: string; v: number | string }) {
  return <div className="card kpi-card"><div className="label"><b>{en}</b>{ja}</div><div className="value">{v}</div></div>;
}
