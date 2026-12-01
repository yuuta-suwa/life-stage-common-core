import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { budgetSummary, money, str, yenText } from "@/features/app01/logic";
import { hasApp01Consent, loadLatestConfirmed } from "@/features/app01/data";
import { ArtifactSheet, Unset } from "@/features/app01/artifact";
import { PrintButton } from "@/features/app00/print-button";

const ITEMS = [
  { k: "q1", label: "住居費", per: "月" }, { k: "q2", label: "食費・日用品", per: "月" }, { k: "q3", label: "衣服・美容", per: "月" },
  { k: "q4", label: "交通・自動車", per: "月" }, { k: "q8", label: "その他", per: "月" },
  { k: "q5", label: "旅行・趣味", per: "年" }, { k: "q6", label: "健康・教育", per: "年" }, { k: "q7", label: "家族・大切な人", per: "年" },
];
const COLORS = ["#78b7dc", "#c5a46d", "#91b5a4", "#e7b98a", "#a9bfdf", "#f3d49b", "#6f97c4", "#c9d9a8"];

/** THE COST OF MY DREAM｜幸福の未来家計簿（LEVEL02 の確定版から。未入力は 0 ではなく「未入力」） */
export default async function BudgetArtifact() {
  await requirePage({ kind: "app", code: "APP01" }, "/apps/APP01/book/budget");
  const supabase = await createClient();
  if (!(await hasApp01Consent(supabase))) redirect("/apps/APP01");
  const latest = await loadLatestConfirmed(supabase);
  const c = latest[2];
  if (!c) {
    return (
      <ArtifactSheet en="THE COST OF MY DREAM" ja="幸福の未来家計簿" sources="LEVEL02（未確定）">
        <p><Unset text="LEVEL02 を確定すると、ここに家計簿がまとまります。" /></p>
        <Link className="ls-btn primary" href="/apps/APP01/level/2">LEVEL02 へ</Link>
      </ArtifactSheet>
    );
  }
  const a = c.answers;
  const b = budgetSummary(a);
  // 月あたりに換算した内訳（年額は 12 で割る）。未入力の項目はグラフに含めない
  const parts = ITEMS.map((it, i) => ({ ...it, color: COLORS[i], raw: money(a[it.k]), monthly: money(a[it.k]) === null ? null : it.per === "年" ? Math.round(money(a[it.k])! / 12) : money(a[it.k])! }));
  const total = parts.reduce((s, p) => s + (p.monthly ?? 0), 0);
  let acc = 0;
  const R = 70, C = 2 * Math.PI * R;
  return (
    <ArtifactSheet en="THE COST OF MY DREAM" ja="幸福の未来家計簿｜理想の暮らしに必要なお金" sources={`LEVEL02 第${c.version}版（${new Date(c.confirmed_at).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" })} 確定）`} actions={<PrintButton label="PDF で保存" />}>
      <div className="a1-money">
        <div><small>必要な月収（目安）</small><b className={b.required_monthly === null ? "unset" : undefined}>{yenText(b.required_monthly)}</b></div>
        <div><small>理想の生活費（年額）</small><b className={b.annual_total === null ? "unset" : undefined}>{yenText(b.annual_total)}</b></div>
        <div><small>実現したい資産{b.target_year ? `（${b.target_year}年）` : ""}</small><b className={b.target_assets === null ? "unset" : undefined}>{yenText(b.target_assets)}</b></div>
      </div>
      <h2 className="ls-h2"><b>MONTHLY</b><span>月あたりの内訳（年額は 12 で割って表示）</span></h2>
      <div className="a1-donut">
        <svg viewBox="0 0 200 200" width="200" height="200" role="img" aria-label="月あたりの内訳のグラフ">
          <circle cx="100" cy="100" r={R} fill="none" stroke="#eef2f6" strokeWidth="34" />
          {total > 0 ? parts.filter((p) => p.monthly).map((p) => {
            const len = (p.monthly! / total) * C;
            const el = <circle key={p.k} cx="100" cy="100" r={R} fill="none" stroke={p.color} strokeWidth="34" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} transform="rotate(-90 100 100)" />;
            acc += len;
            return el;
          }) : null}
          <text x="100" y="96" textAnchor="middle" fontSize="12" fill="#526477">月あたり合計</text>
          <text x="100" y="118" textAnchor="middle" fontSize="17" fontWeight="700" fill="#14263d">{total ? `${total.toLocaleString("ja-JP")}円` : "未入力"}</text>
        </svg>
        <table>
          <tbody>
            {parts.map((p) => (
              <tr key={p.k}>
                <td><span className="a1-swatch" style={{ background: p.raw === null ? "#e3e8ee" : p.color }} />{p.label}<span className="ls-small ls-sub">（{p.per}額）</span></td>
                <td>{p.raw === null ? <Unset text="未入力" /> : `${p.raw.toLocaleString("ja-JP")}円`}</td>
                <td className="ls-small ls-sub">{p.monthly === null ? "" : total ? `${Math.round((p.monthly / total) * 100)}%` : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="ls-h2"><b>GAP</b><span>現在との差（任意で入力した場合のみ）</span></h2>
      <div className="a1-money">
        <div><small>現在の月収</small><b className={b.current.income === null ? "unset" : undefined}>{yenText(b.current.income)}</b></div>
        <div><small>月あたりの差（現在 − 必要）</small><b className={b.monthly_gap === null ? "unset" : undefined}>{b.monthly_gap === null ? "未入力" : `${b.monthly_gap.toLocaleString("ja-JP")}円`}</b></div>
        <div><small>資産の差（目標 − 現在）</small><b className={b.assets_gap === null ? "unset" : undefined}>{yenText(b.assets_gap)}</b></div>
      </div>
      {str(a.q8_note) ? <p className="ls-small" style={{ marginTop: 14 }}>その他の内容：{str(a.q8_note)}</p> : null}
      <p className="ls-small ls-sub" style={{ marginTop: 14 }}>{b.assumptions}{b.unentered.length ? "　未入力の項目があるため、合計は暫定値です。" : ""}</p>
    </ArtifactSheet>
  );
}
