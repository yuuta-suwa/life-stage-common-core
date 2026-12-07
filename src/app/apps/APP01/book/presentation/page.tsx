import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { CAPABILITIES } from "@/features/app01/stages";
import { yenText, type buildBlueprint } from "@/features/app01/logic";
import { hasApp01Consent, loadBlueprintState, loadLatestConfirmed, mainVisionUrl } from "@/features/app01/data";
import { ArtifactSheet, Unset } from "@/features/app01/artifact";
import { DECK_PAGES, PRINCIPLES_QUESTIONS, STATEMENT_QUESTIONS, loadBookWorks, loadConfirmedWork, normalizeDeck, type DeckPageId } from "@/features/app01/book-works";
import { DeckView, type Slide } from "@/features/app01/deck-view";

type BP = ReturnType<typeof buildBlueprint>;
const GOAL = { long: "長期", mid: "中期", short: "短期" } as const;
const ym = (d?: string | null) => (d ? new Date(d).toLocaleDateString("ja-JP", { year: "numeric", month: "long" }) : "");

/** MY LIFE PRESENTATION｜人生プレゼンテーション（16:9。確定した回答だけで作り、ページの選択・順序・非表示を本人が決める） */
export default async function PresentationPage() {
  const access = await requirePage({ kind: "app", code: "APP01" }, "/apps/APP01/book/presentation");
  const supabase = await createClient();
  if (!(await hasApp01Consent(supabase))) redirect("/apps/APP01");
  const [{ snapshot }, latest, works, ls, dp] = await Promise.all([
    loadBlueprintState(supabase), loadLatestConfirmed(supabase), loadBookWorks(supabase),
    loadConfirmedWork(supabase, "statement"), loadConfirmedWork(supabase, "principles"),
  ]);
  if (!snapshot) {
    return (
      <ArtifactSheet en="MY LIFE PRESENTATION" ja="人生プレゼンテーション" sources="（人生設計が未完成）">
        <p><Unset text="LEVEL10 で人生設計を完成させると、人生プレゼンテーションを作れます。" /></p>
        <Link className="ls-btn primary" href="/apps/APP01/quest">ロードマップを見る</Link>
      </ArtifactSheet>
    );
  }
  const bp = snapshot.payload as BP;
  const image = await mainVisionUrl(supabase, latest[3]?.answers);
  const caps = (bp.priority_capabilities ?? []).map((v) => CAPABILITIES.find((c) => c.value === v)?.label ?? v);
  const b = bp.budget_summary;
  const name = access.display_name ?? "";
  const S: Record<DeckPageId, Omit<Slide, "id">> = {
    cover: { kind: "cover", eyebrow: "MY LIFE PRESENTATION", title: "私の人生設計", lines: [name ? `${name}` : ""], image },
    purpose: { kind: "quote", eyebrow: "LIFE PURPOSE｜人生の目的", title: bp.life_purpose || "", lines: [] },
    statement: { kind: "list", eyebrow: "MY LIFE STATEMENT｜人生理念", title: "私が大切にする生き方",
      lines: ls ? STATEMENT_QUESTIONS.map((q) => ls.content[q.id]).filter(Boolean) : [], empty: "人生理念を確定すると表示されます" },
    desires: { kind: "list", eyebrow: "MY DESIRES｜心から望む人生", title: "叶えたいこと", lines: bp.priority_desires ?? [] },
    vision: { kind: "image", eyebrow: "MY VISION｜ビジョン", title: "私が見ている未来", lines: [], image, empty: "ビジョンボードのメイン画像を設定すると表示されます" },
    money: { kind: "stats", eyebrow: "THE COST OF MY DREAM｜経済目標", title: "理想の暮らしに必要なもの",
      lines: [`必要な月収（目安）　${yenText(b?.required_monthly ?? null)}`, `実現したい資産　${yenText(b?.target_assets ?? null)}${b?.target_year ? `（${b.target_year}年）` : ""}`] },
    goals: { kind: "timeline", eyebrow: "GOALS & DEADLINES｜目標と期限", title: "いつまでに、何を",
      lines: (bp.goals ?? []).map((g) => `${GOAL[g.type as keyof typeof GOAL] ?? g.type}｜${g.description}${g.deadline ? `（${ym(g.deadline)}）` : ""}`) },
    caps: { kind: "list", eyebrow: "CAPABILITIES｜磨く力", title: "実現のために伸ばす力", lines: caps },
    principles: { kind: "list", eyebrow: "DECISION PRINCIPLES｜判断軸", title: "迷ったときに立ち返る約束",
      lines: dp ? PRINCIPLES_QUESTIONS.map((q) => dp.content[q.id]).filter(Boolean) : [], empty: "判断軸を確定すると表示されます" },
    action: { kind: "quote", eyebrow: "FIRST STEP｜最初の一歩", title: bp.first_action || "", lines: bp.first_action_date ? [`${ym(bp.first_action_date)} 開始`] : [] },
  };
  const setting = normalizeDeck(works.presentation?.content);
  const slides: Slide[] = DECK_PAGES.map((p) => ({ id: p.id, ...S[p.id] }));
  return (
    <ArtifactSheet en="MY LIFE PRESENTATION" ja="人生プレゼンテーション｜あなたの人生を、あなたの言葉で語る 16:9 のスライド"
      sources={`完成した人生設計 第${snapshot.version}版${ls ? `・人生理念 第${ls.version}版` : ""}${dp ? `・判断軸 第${dp.version}版` : ""}`}>
      <DeckView slides={slides} titles={Object.fromEntries(DECK_PAGES.map((p) => [p.id, p.t]))} initial={setting} />
    </ArtifactSheet>
  );
}
