import Link from "next/link";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/components/ui";

type Payload = {
  completed_at?: string; curriculum_version?: string;
  current_position?: { summary?: string; discovery?: string };
  timeline?: { story?: string };
  victories?: { period: string; age_label: string; title: string; strength: string }[];
  strengths?: string; basic_needs?: { discovery?: string }; values?: { top?: string[]; discovery?: string };
  character?: string; roots?: string; roman?: { statement?: string }; legacy?: string; self_discovery?: string;
};

/**
 * APP00 SELF DISCOVERY から引き継いだ内容の参照（読み取り専用）。
 * APP01 の回答には自動で書き込まない（必要なところは本人が自分で書き写す）。
 */
export default async function App00ReferencePage() {
  await requirePage({ kind: "app", code: "APP01" }, "/apps/APP01/app00");
  const supabase = await createClient();
  const { data } = await supabase.from("transfer_inbox").select("id, payload, received_at").eq("target_app", "APP01").order("received_at", { ascending: false });
  const latest = ((data ?? []) as { id: string; payload: Payload & { discovery_id?: string }; received_at: string }[]).find((r) => r.payload?.discovery_id);
  const p = latest?.payload;
  const items: [string, string | undefined][] = p ? [
    ["現在地", p.current_position?.discovery || p.current_position?.summary],
    ["人生年表", p.timeline?.story],
    ["強み", p.strengths],
    ["基本的欲求", p.basic_needs?.discovery],
    ["価値観", [p.values?.top?.join("・"), p.values?.discovery].filter(Boolean).join("\n")],
    ["人間性", p.character],
    ["ROOTS STATEMENT", p.roots],
    ["ROMAN STATEMENT", p.roman?.statement],
    ["LEGACY STATEMENT", p.legacy],
    ["私の自己発見", p.self_discovery],
  ] : [];
  return (
    <>
      <div className="page-head">
        <div className="en">FROM APP00 SELF DISCOVERY</div>
        <h1>APP00 からの参照</h1>
        <p>APP00 で確定した内容です（読み取り専用）。APP01 の回答を自動で書き換えることはありません。</p>
      </div>
      {!p ? (
        <p className="muted">APP00 から引き継がれた内容はまだありません。APP00 の「NEXT JOURNEY」で引き継ぐと、ここに表示されます。</p>
      ) : (
        <div className="card">
          <div className="small muted">受け取り：{formatDateTime(latest!.received_at)}／版：{p.curriculum_version}</div>
          <dl className="answers">
            {items.filter(([, v]) => v).map(([k, v]) => (<div key={k}><dt>{k}</dt><dd style={{ whiteSpace: "pre-wrap" }}>{v}</dd></div>))}
          </dl>
          {(p.victories ?? []).length ? (
            <>
              <p><b>勝利の記録</b></p>
              <ul className="small">{p.victories!.map((v, i) => <li key={i}>{v.age_label || v.period}｜{v.title}{v.strength ? `（${v.strength}）` : ""}</li>)}</ul>
            </>
          ) : null}
        </div>
      )}
      <p><Link href="/apps/APP01">APP01 HOME へ</Link></p>
    </>
  );
}
