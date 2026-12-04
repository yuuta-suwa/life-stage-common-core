import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { CAPABILITIES } from "@/features/app01/stages";
import { lines, list, str } from "@/features/app01/logic";
import { hasApp01Consent, loadLatestConfirmed, mainVisionUrl } from "@/features/app01/data";
import { BookCover } from "@/features/app01/v3";
import { ArtifactSheet, Unset } from "@/features/app01/artifact";
import { PrintButton } from "@/features/app00/print-button";

const fmt = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d).toLocaleDateString("ja-JP", { year: "numeric", month: "long" }) : "");

/** MY FUTURE LIFE STORY｜未来の人生年表（LEVEL09 を中心に、確定した回答だけで構成。創作しない） */
export default async function StoryArtifact() {
  await requirePage({ kind: "app", code: "APP01" }, "/apps/APP01/book/story");
  const supabase = await createClient();
  if (!(await hasApp01Consent(supabase))) redirect("/apps/APP01");
  const latest = await loadLatestConfirmed(supabase);
  const a9 = latest[9]?.answers, a4 = latest[4]?.answers, a1 = latest[1]?.answers;
  if (!a9) {
    return (
      <ArtifactSheet en="MY FUTURE LIFE STORY" ja="未来の人生年表" sources="LEVEL09（未確定）">
        <p><Unset text="LEVEL09「人生の目標と期限を決定する」を確定すると、未来の年表がまとまります。" /></p>
        <Link className="ls-btn primary" href="/apps/APP01/level/9">LEVEL09 へ</Link>
      </ArtifactSheet>
    );
  }
  const now = { label: "今日", title: "最初の一歩", text: str(a9.q7), date: str(a9.q8) };
  const ms = [
    now,
    { label: "短期", title: "直近の短期目標", text: str(a9.q3), date: str(a9.q4_short) },
    { label: "中期", title: "中期目標", text: str(a9.q2), date: str(a9.q4_mid) },
    { label: "長期", title: "長期的に実現したいこと", text: str(a9.q1), date: str(a9.q4_long) },
  ];
  const caps = list(a9.q6).map((v) => CAPABILITIES.find((c) => c.value === v)?.label ?? v);
  const cover = await mainVisionUrl(supabase, latest[3]?.answers);
  return (
    <>
    <BookCover en="MY FUTURE LIFE STORY" ja="これからの人生を、時系列で描く" image={cover} />
    <ArtifactSheet en="MY FUTURE LIFE STORY" ja="未来の人生年表｜これからの人生を、時系列で描く"
      sources={`LEVEL09 第${latest[9].version}版${latest[4] ? `・LEVEL04 第${latest[4].version}版` : ""}${latest[1] ? `・LEVEL01 第${latest[1].version}版` : ""}`} actions={<PrintButton label="PDF で保存" />}>
      {str(a4?.q6) ? <p className="ls-serif" style={{ fontSize: 20, lineHeight: 1.8, margin: "0 0 22px" }}>「{str(a4?.q6)}」<br /><span className="ls-small ls-sub">— LEVEL04 人生の目的</span></p> : null}
      <div className="a1-timeline" style={{ "--n": ms.length } as React.CSSProperties}>
        {ms.map((m) => (
          <div key={m.label} className="a1-milestone">
            <span className="dot" aria-hidden="true" />
            <span className="when">{fmt(m.date) || m.label}</span>
            <div className="box">
              <h3>{m.label}｜{m.title}</h3>
              <p>{m.text || <Unset text="未入力" />}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="a1-grid two" style={{ marginTop: 24 }}>
        <section>
          <p className="ls-eyebrow">PRIORITY DESIRES</p>
          {lines(a1?.q9).length ? <ul>{lines(a1?.q9).map((d) => <li key={d}>{d}</li>)}</ul> : <p><Unset /></p>}
        </section>
        <section>
          <p className="ls-eyebrow">CAPABILITIES & CONDITIONS</p>
          <p style={{ margin: "6px 0" }}>優先して磨く力：{caps.length ? caps.join("・") : <Unset text="未入力" />}</p>
          <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>必要な金額と条件：{str(a9.q5) || <Unset text="未入力" />}</p>
        </section>
      </div>
      <p className="ls-small ls-sub" style={{ marginTop: 16 }}>この年表は、あなたが確定した回答だけで作っています。空欄を推測で埋めることはしません。</p>
    </ArtifactSheet>
    </>
  );
}
