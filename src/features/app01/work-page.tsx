import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { hasApp01Consent, loadLatestConfirmed, mainVisionUrl } from "@/features/app01/data";
import { BookCover } from "@/features/app01/v3";
import { ArtifactSheet } from "@/features/app01/artifact";
import { PrintButton } from "@/features/app00/print-button";
import { WORKS, loadBookWorks, loadConfirmedWork } from "@/features/app01/book-works";
import { WorkForm } from "@/features/app01/work-form";

/** MY LIFE STATEMENT / DECISION PRINCIPLES の共通ページ（確定版の表示＋入力） */
export async function WorkPage({ kind }: { kind: "statement" | "principles" }) {
  await requirePage({ kind: "app", code: "APP01" }, `/apps/APP01/book/${kind}`);
  const supabase = await createClient();
  if (!(await hasApp01Consent(supabase))) redirect("/apps/APP01");
  const w = WORKS[kind];
  const [works, confirmed, latest] = await Promise.all([loadBookWorks(supabase), loadConfirmedWork(supabase, kind), loadLatestConfirmed(supabase)]);
  const row = works[kind];
  const cover = await mainVisionUrl(supabase, latest[3]?.answers);
  const purpose = typeof latest[4]?.answers?.q6 === "string" ? (latest[4].answers.q6 as string) : "";
  return (
    <>
      <BookCover en={w.en} ja={w.lead} image={cover} />
      <ArtifactSheet en={w.en} ja={`${w.ja}｜${w.lead}`}
        sources={confirmed ? `本人が確定した第${confirmed.version}版${row?.status === "draft" ? "（編集中の下書きあり）" : ""}` : "まだ確定していません"}
        actions={confirmed ? <PrintButton label="PDF で保存" /> : null}>
        {confirmed ? (
          <div className="a1-creed" data-testid={`a1-${kind}-confirmed`}>
            <p className="ls-eyebrow">{w.en}｜第{confirmed.version}版</p>
            {w.questions.map((q) => confirmed.content[q.id] ? (
              <div key={q.id} className="line"><span>{q.q}</span><p>{confirmed.content[q.id]}</p></div>
            ) : null)}
          </div>
        ) : null}
        {purpose ? <p className="a1-work-ref">参考：あなたの人生の目的（LEVEL04）「{purpose}」</p> : null}
        <div className="ls-no-print">
          <WorkForm kind={kind} questions={w.questions} initial={(row?.content as Record<string, string>) ?? {}} status={row?.status ?? null} />
        </div>
      </ArtifactSheet>
    </>
  );
}
