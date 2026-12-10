/**
 * APP00・APP01 から引き継ぐ本人の確定記録の整形（純粋ロジック）。原文のまま扱い、AI の解釈は加えない。
 * APP01 は全 10 LEVEL の最新の確定版（人生願望・未来家計簿・ビジョンボード・人生の目的・目標と期限など）。
 */
import { STAGES } from "@/features/app01/stages";
import { budgetSummary, inputDisplay, lines, stageItems, visionImages, yenText, BUDGET_ASSUMPTION } from "@/features/app01/logic";
import { desiresFrom, imageDesireId } from "@/features/app01/v2";
import { QUESTS as A0_QUESTS } from "@/features/app00/content";
import { type Profile } from "./content";

type Answers = Record<string, unknown>;
const pad = (n: number) => String(n).padStart(2, "0");
const stageAnswers = (profile: Profile, no: number): Answers | undefined => profile.app01[String(no)] as Answers | undefined;

/** APP01 の確定済み回答を（LEVEL・設問・回答）の一覧に。ビジョンボード（LEVEL03）は visionEntries で扱う。sensitive（家計・人間関係の詳細）は除外できる */
export function app01Entries(profile: Profile, { withSensitive = true, stages = STAGES.map((s) => s.no) } = {}) {
  const out: { no: number; stage: string; q: string; a: string }[] = [];
  for (const st of STAGES) {
    if (st.no === 3 || !stages.includes(st.no)) continue;
    const ans = stageAnswers(profile, st.no);
    if (!ans) continue;
    for (const it of stageItems(st, ans)) {
      if (!withSensitive && it.sensitive) continue;
      out.push({ no: st.no, stage: `LEVEL ${pad(st.no)}｜${st.title}`, q: it.label, a: it.value });
    }
  }
  return out;
}

/** 確定済みの LEVEL（番号）。引き継ぎ状況の表示用 */
export function app01ConfirmedLevels(profile: Profile) {
  return STAGES.filter((s) => stageAnswers(profile, s.no)).map((s) => s.no);
}

export type VisionEntry = { key: string; desire: string; when: string; who: string; feeling: string; caption: string; main: boolean };

/** ビジョンボード画像（LEVEL03）と、画像に紐づく願望・実現時期・場面・気持ち・説明。願望は LEVEL01 の確定版から名前を引く */
export function visionEntries(profile: Profile): VisionEntry[] {
  const l3 = stageAnswers(profile, 3);
  if (!l3) return [];
  const desires = desiresFrom(stageAnswers(profile, 1));
  return visionImages(l3)
    .map((img) => {
      const id = imageDesireId(img, desires);
      const d = id ? desires.find((x) => x.id === id) : undefined;
      return {
        key: img.key, desire: d?.summary ?? img.desire ?? "", when: img.when ?? "", who: img.who ?? "", feeling: img.feeling ?? "",
        caption: img.caption ?? "", main: Boolean(img.main),
      };
    })
    .sort((a, b) => Number(b.main) - Number(a.main));
}

export type Highlights = {
  purpose: string;
  desires: string[];
  goals: { term: "長期" | "中期" | "短期"; goal: string; due: string }[];
  firstAction: string;
  budget: { monthly: string; annual: string; target: string; assumption: string } | null;
};

/** 引き継ぎの要点：人生の目的・優先したい願望・長期／中期／短期目標と期限・最初の行動・未来家計簿の合計 */
export function app01Highlights(profile: Profile): Highlights {
  const l1 = stageAnswers(profile, 1);
  const l2 = stageAnswers(profile, 2);
  const l4 = stageAnswers(profile, 4);
  const l9 = stageAnswers(profile, 9);
  const st = (no: number) => STAGES.find((s) => s.no === no)!;
  const disp = (no: number, a: Answers | undefined, k: string) => (a ? inputDisplay(st(no), k, a) : "");
  const goals = ([["長期", "q1", "q4_long"], ["中期", "q2", "q4_mid"], ["短期", "q3", "q4_short"]] as const)
    .map(([term, g, d]) => ({ term, goal: disp(9, l9, g), due: disp(9, l9, d) }))
    .filter((x) => x.goal || x.due);
  let budget: Highlights["budget"] = null;
  if (l2) {
    const b = budgetSummary(l2);
    budget = {
      monthly: yenText(b.monthly_total),
      annual: yenText(b.annual_total),
      target: b.target_assets === null && b.target_year === null ? "未入力" : `${yenText(b.target_assets)}${b.target_year ? `（${b.target_year}年）` : ""}`,
      assumption: BUDGET_ASSUMPTION,
    };
  }
  return {
    purpose: disp(4, l4, "q6"),
    desires: l1 ? lines(l1.q9) : [],
    goals,
    firstAction: [disp(9, l9, "q7"), disp(9, l9, "q8") && `開始：${disp(9, l9, "q8")}`].filter(Boolean).join("／"),
    budget,
  };
}

export function app00Entries(profile: Profile) {
  return profile.app00.map((x) => ({ title: A0_QUESTS.find((q) => q.no === x.quest_no)?.ja ?? `QUEST ${x.quest_no}`, treasure: x.treasure }));
}

/** 外部 AI に渡す範囲（必要最小限）：LEVEL01 人生願望・LEVEL04 人生の目的・LEVEL09 目標と期限のうち sensitive でない回答、APP00 の宝物。氏名・家計・人間関係の詳細・画像は含めない */
export const PROMPT_LEVELS = [1, 4, 9];

/**
 * 外部 AI に貼り付けて使う整理依頼文（任意・費用 0 円：有料 AI API は接続しない）。
 * 本人の回答だけを材料にし、願望・経験・能力を付け加えないよう明示する。結果は本人が確認したものだけを保存する。
 */
export function relationPrompt(profile: Profile | null, abilities: { ja: string; code: string }[]) {
  const a1 = profile ? app01Entries(profile, { withSensitive: false, stages: PROMPT_LEVELS }) : [];
  const a0 = profile ? app00Entries(profile) : [];
  return [
    "以下は、私自身が書いた人生願望・人生の目的・目標と、心を動かされたことの記録です。",
    "7つの力それぞれについて、私の願望の実現に「直接的な関連」「間接的な関連」「関連は感じない」のどれに近いかを、理由とともに整理してください。",
    "条件：私が書いていない願望・経験・能力を付け加えないこと。必要性が低そうな力を無理に結びつけないこと。判断できないものは「関連未確認」とすること。",
    "",
    "【7つの力】",
    ...abilities.map((a, i) => `${i + 1}. ${a.ja}（${a.code}）`),
    "",
    "【人生願望・人生の目的・目標（APP01）】",
    ...(a1.length ? a1.map((x) => `- ${x.q}：${x.a.replace(/\n/g, " / ")}`) : ["- （記録なし）"]),
    "",
    "【心を動かされたこと（APP00）】",
    ...(a0.length ? a0.map((x) => `- ${x.title}：${x.treasure.replace(/\n/g, " / ")}`) : ["- （記録なし）"]),
  ].join("\n");
}

export type LegacyEntry = { label: string; text: string; ability?: number };

/**
 * 旧 APP02（成長戦略）で本人が書いた記録（原文のまま）。DISCOVERY の回答としては扱わず、参考として表示する。
 * 能力の対応は migration 20261206000400 の対応表（セールス力→a1、集客力→a2 … 経営力→a7）。
 */
export function app02LegacyEntries(profile: Profile | null, abilities: { no: number; ja: string }[] = []): LegacyEntry[] {
  const l = profile?.app02;
  if (!l) return [];
  const out: LegacyEntry[] = [];
  if (l.vision_why) out.push({ label: "その人生を実現したい理由", text: l.vision_why });
  for (let no = 1; no <= 7; no++) {
    const t = l.relations?.[`a${no}`];
    if (t) out.push({ label: `${abilities.find((a) => a.no === no)?.ja ?? `能力 ${no}`}と願望の関係`, text: t, ability: no });
  }
  if (l.relation_summary) out.push({ label: "力が願望の実現にどうつながるか（まとめ）", text: l.relation_summary });
  if (l.sales_own_words) out.push({ label: "伝える力（旧：セールス力）が人生に役立つ理由", text: l.sales_own_words });
  return out;
}

/** 依頼文：本人の願望（APP01 LEVEL01 の要約）とこの画面の問いだけ。氏名・家計・人間関係の詳細は含めない */
export function guidePrompt(step: string, purpose: string, desires: string[], questions: string[]) {
  return [
    `私は自分の人生の計画を考えています。いま「${step}」という段階にいます（${purpose}）。`,
    "私の答えを代わりに書くのではなく、私が自分で考えを深められるよう、問いかけと整理の手伝いをしてください。",
    "条件：私が書いていない願望・経験を付け加えないこと。結論を押し付けないこと。最後に私自身の言葉でまとめるよう促すこと。",
    "",
    "【私の人生願望】",
    ...(desires.length ? desires.map((d) => `- ${d}`) : ["- （まだ言葉にできていません）"]),
    "",
    "【いま考えている問い】",
    ...(questions.length ? questions.map((q, i) => `${i + 1}. ${q}`) : ["1. この画面で学んだことは、私の人生願望とどうつながりますか"]),
  ].join("\n");
}
