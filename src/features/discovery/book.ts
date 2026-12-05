/**
 * PERSONAL DISCOVERY BOOK の章立て（純粋ロジック・単体テスト対象）。
 * 章名は教材パック（原典 10-4）から。中身はサーバーが生成したスナップショット（本人の回答・APP00/APP01 の確定記録）だけで組み立てる。
 * AI の生成文や推測で埋めない。未回答は「未回答」、保留は「保留」と表示する。
 */
import { answerText, mapRows, motivationRows, optionLabel, parseCells, type Ability, type BookSnapshot, type Chapter, type Outline } from "./content";
import { app00Entries, app01Entries } from "./profile";

export type BookItem = { label: string; value: string; state: "answered" | "hold" | "empty" };
export type BookSection = { title?: string; items: BookItem[] };
export type BookChart = "motivation" | "map" | "cells";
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
  const stage = (title: string) => a1.filter((x) => x.stage === title).map((x) => ({ label: x.q, value: x.a, state: "answered" as const }));
  const stageTitles = Array.from(new Set(a1.map((x) => x.stage)));
  const keys = (ks: string[]) => ks.map(L.item);
  const range = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`);

  const body: Record<number, { sections: BookSection[]; charts?: BookChart[] }> = {
    1: { sections: [{ items: app00Entries(snap.profile).map((x) => ({ label: x.title, value: x.treasure, state: "answered" })) }] },
    2: { sections: [{ title: stageTitles[0], items: stageTitles[0] ? stage(stageTitles[0]) : [] }, { items: keys(["q1.note"]) }] },
    3: { sections: stageTitles.slice(1, 3).map((t) => ({ title: t, items: stage(t) })) },
    4: { sections: [...stageTitles.slice(3).map((t) => ({ title: t, items: stage(t) })), { items: keys(["q4.requirements", "q4.ai_text", "q4.confirm", "q4.confirm_note"]) }] },
    5: { sections: [{ title: "私の願望と7つの力の関係", items: perAbility(ab, L, "relation") }, { title: "7つの力の振り返り", items: keys(range("q2.r", 3)) }] },
    6: { sections: [{ title: "能力によって広がる未来", items: perAbility(ab, L, "change") }, { items: keys(["q9.r4", "q9.r5"]) }] },
    7: { sections: [{ title: "身につけたい理由", items: perAbility(ab, L, "why") }, { items: keys(range("q5.r", 5)) }], charts: ["motivation"] },
    8: { sections: [{ title: "現在の自分をそう評価した理由", items: perAbility(ab, L, "current_why") }, { title: "能力を活用した経験", items: perAbility(ab, L, "experience") }], charts: ["map"] },
    9: { sections: [{ items: keys(["q7.start_year", ...range("q7.m", 10)]) }], charts: ["cells"] },
    10: { sections: [{ title: "最終振り返り", items: keys(["q9.r1", "q9.r2", "q9.r3", "q9.r6"]) }, { title: "成長環境", items: keys(range("q8.r", 5)) }, { title: "意思決定", items: keys(["q9.decision", "q9.reason"]) }] },
  };
  return outline.chapters.map((c: Chapter) => ({
    no: c.no,
    en: c.en,
    ja: c.ja,
    sections: (body[c.no]?.sections ?? []).map((s) => ({ ...s, items: s.items.filter((i) => i.state !== "empty" || i.label) })),
    charts: body[c.no]?.charts ?? [],
  }));
}

export const bookMotivation = (abilities: Ability[], snap: BookSnapshot) => motivationRows(abilities, snap.answers);
export const bookMap = (abilities: Ability[], snap: BookSnapshot) => mapRows(abilities, snap.answers);
export const bookCells = (snap: BookSnapshot) => parseCells(snap.answers["q7.cells"]?.value);
export const bookStartYear = (snap: BookSnapshot) => {
  const v = snap.answers["q7.start_year"]?.value;
  return typeof v === "number" ? v : null;
};
export { answerText };
