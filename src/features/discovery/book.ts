/**
 * PERSONAL DISCOVERY BOOK の章立て（純粋ロジック・単体テスト対象）。
 * 章名は教材パック（原典 10-4）から。中身はサーバーが生成したスナップショット（本人の回答・APP00/APP01 の確定記録）だけで組み立てる。
 * AI の生成文や推測で埋めない。未回答は「未回答」、保留は「保留」と表示する。
 */
import { answerText, mapRows, motivationRows, optionLabel, parseCells, type Ability, type BookSnapshot, type Chapter, type Outline } from "./content";
import { app00Entries, app01Entries, app02LegacyEntries, visionEntries } from "./profile";

export type BookItem = { label: string; value: string; state: "answered" | "hold" | "empty" };
export type BookSection = { title?: string; items: BookItem[] };
export type BookChart = "motivation" | "map" | "cells" | "vision";
export type BookChapter = { no: number; en: string; ja: string; sections: BookSection[]; charts: BookChart[] };

type Labels = { label: (k: string) => string; item: (k: string) => BookItem };

function labeler(outline: Pick<Outline, "screens">, snap: BookSnapshot): Labels {
  const labels: Record<string, string> = {};
  const opts: Record<string, [string, string][]> = {};
  for (const s of outline.screens) {
    Object.assign(labels, s.labels);
    Object.assign(opts, s.opts);
  }
  const label = (k: string) => labels[k] ?? k;
  const item = (k: string): BookItem => {
    const a = snap.answers[k];
    const kind = opts[k] ? "choice" : typeof a?.value === "boolean" ? "ack" : typeof a?.value === "number" ? "year" : "text";
    return { label: label(k), value: optionLabel({ kind, options: opts[k] }, a), state: a ? a.status : "empty" };
  };
  return { label, item };
}

const perAbility = (abilities: Ability[], L: Labels, suffix: string) =>
  abilities.map((a) => ({ ...L.item(`a${a.no}.${suffix}`), label: a.ja }));

export function bookChapters(outline: Pick<Outline, "screens" | "abilities" | "chapters">, snap: BookSnapshot): BookChapter[] {
  const L = labeler(outline, snap);
  const ab = outline.abilities;
  const a1 = app01Entries(snap.profile);
  // APP01 の LEVEL（確定版）を章に割り当てる：願望→2、目的・痛みと報酬→3、家計簿・ギャップ→4、6 大能力→5、成長の道筋・目標と期限→9、最終統合→10
  const level = (no: number): BookSection[] => {
    const items = a1.filter((x) => x.no === no);
    return items.length ? [{ title: items[0].stage, items: items.map((x) => ({ label: x.q, value: x.a, state: "answered" as const })) }] : [];
  };
  const keys = (ks: string[]) => ks.map(L.item);
  const range = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`);
  // 旧 APP02（成長戦略）で本人が書いた記録（参考。DISCOVERY の回答とは分けて表示）
  const legacy = app02LegacyEntries(snap.profile, ab);
  const legacySec: BookSection[] = legacy.length
    ? [{ title: "以前の APP02 で書いた記録（参考・原文のまま）", items: legacy.map((x) => ({ label: x.label, value: x.text, state: "answered" as const })) }]
    : [];

  const body: Record<number, { sections: BookSection[]; charts?: BookChart[] }> = {
    1: { sections: [{ items: app00Entries(snap.profile).map((x) => ({ label: x.title, value: x.treasure, state: "answered" })) }] },
    2: { sections: [...level(1), { items: keys(["q1.note"]) }], charts: ["vision"] },
    3: { sections: [...level(4), ...level(6)] },
    4: { sections: [...level(2), ...level(5), { title: "願望実現に必要な条件と外部 AI による整理", items: keys(["q4.requirements", "q4.ai_text", "q4.confirm", "q4.confirm_note"]) }] },
    5: { sections: [{ title: "私の願望と7つの力の関係", items: perAbility(ab, L, "relation") }, { title: "7つの力の振り返り", items: keys(range("q2.r", 3)) }, ...level(7), ...legacySec] },
    6: { sections: [{ title: "能力によって広がる未来", items: perAbility(ab, L, "change") }, { items: keys(["q9.r4", "q9.r5"]) }] },
    7: { sections: [{ title: "身につけたい理由", items: perAbility(ab, L, "why") }, { items: keys(range("q5.r", 5)) }], charts: ["motivation"] },
    8: { sections: [{ title: "現在の自分をそう評価した理由", items: perAbility(ab, L, "current_why") }, { title: "能力を活用した経験", items: perAbility(ab, L, "experience") }], charts: ["map"] },
    9: { sections: [...level(9), ...level(8), { title: "10 年間の成長目標", items: keys(["q7.start_year", ...range("q7.m", 10)]) }], charts: ["cells"] },
    10: { sections: [{ title: "最終振り返り", items: keys(["q9.r1", "q9.r2", "q9.r3", "q9.r6"]) }, { title: "成長環境", items: keys(range("q8.r", 5)) }, { title: "意思決定", items: keys(["q9.decision", "q9.reason"]) }, ...level(10)] },
  };
  return outline.chapters.map((c: Chapter) => ({
    no: c.no,
    en: c.en,
    ja: c.ja,
    sections: (body[c.no]?.sections ?? []).map((s) => ({ ...s, items: s.items.filter((i) => i.state !== "empty" || i.label) })),
    charts: body[c.no]?.charts ?? [],
  }));
}

export const bookVision = (snap: BookSnapshot) => visionEntries(snap.profile);
export const bookMotivation = (abilities: Ability[], snap: BookSnapshot) => motivationRows(abilities, snap.answers);
export const bookMap = (abilities: Ability[], snap: BookSnapshot) => mapRows(abilities, snap.answers);
export const bookCells = (snap: BookSnapshot) => parseCells(snap.answers["q7.cells"]?.value);
export const bookStartYear = (snap: BookSnapshot) => {
  const v = snap.answers["q7.start_year"]?.value;
  return typeof v === "number" ? v : null;
};
export { answerText };
