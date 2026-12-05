/**
 * APP00・APP01 から引き継ぐ本人の確定記録の整形（純粋ロジック）。原文のまま扱い、AI の解釈は加えない。
 */
import { STAGES } from "@/features/app01/stages";
import { QUESTS as A0_QUESTS } from "@/features/app00/content";
import { answerText, type Profile } from "./content";

const APP01_STAGE_NOS = [1, 4, 5, 6, 9];

/** APP01 の確定済み回答を（設問・回答）の一覧に。sensitive（家計・人間関係の詳細）は除外できる */
export function app01Entries(profile: Profile, { withSensitive = true } = {}) {
  const out: { stage: string; q: string; a: string }[] = [];
  for (const no of APP01_STAGE_NOS) {
    const ans = profile.app01[String(no)];
    const st = STAGES.find((s) => s.no === no);
    if (!ans || !st) continue;
    for (const q of st.questions) {
      for (const inp of q.inputs) {
        if (!withSensitive && inp.sensitive) continue;
        const a = answerText(ans[inp.key]);
        if (a) out.push({ stage: st.title, q: inp.label ? `${q.label}（${inp.label}）` : q.label, a });
      }
    }
  }
  return out;
}

export function app00Entries(profile: Profile) {
  return profile.app00.map((x) => ({ title: A0_QUESTS.find((q) => q.no === x.quest_no)?.ja ?? `QUEST ${x.quest_no}`, treasure: x.treasure }));
}


/**
 * 外部 AI に貼り付けて使う整理依頼文（任意・費用 0 円：有料 AI API は接続しない）。
 * 本人の回答だけを材料にし、願望・経験・能力を付け加えないよう明示する。結果は本人が確認したものだけを保存する。
 */
export function relationPrompt(profile: Profile | null, abilities: { ja: string; code: string }[]) {
  const a1 = profile ? app01Entries(profile, { withSensitive: false }) : [];
  const a0 = profile ? app00Entries(profile) : [];
  return [
    "以下は、私自身が書いた人生願望と心を動かされたことの記録です。",
    "7つの力それぞれについて、私の願望の実現に「直接的な関連」「間接的な関連」「関連は感じない」のどれに近いかを、理由とともに整理してください。",
    "条件：私が書いていない願望・経験・能力を付け加えないこと。必要性が低そうな力を無理に結びつけないこと。判断できないものは「関連未確認」とすること。",
    "",
    "【7つの力】",
    ...abilities.map((a, i) => `${i + 1}. ${a.ja}（${a.code}）`),
    "",
    "【人生願望（APP01）】",
    ...(a1.length ? a1.map((x) => `- ${x.q}：${x.a.replace(/\n/g, " / ")}`) : ["- （記録なし）"]),
    "",
    "【心を動かされたこと（APP00）】",
    ...(a0.length ? a0.map((x) => `- ${x.title}：${x.treasure.replace(/\n/g, " / ")}`) : ["- （記録なし）"]),
  ].join("\n");
}
