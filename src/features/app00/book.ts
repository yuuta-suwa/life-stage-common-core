import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  BOOK_CHAPTERS, CURRICULUM_VERSION, JOURNEY_REFLECTION, NEEDS, PERIODS, SCORE_AXES, SCORE_TIMINGS, VICTORY_CATEGORIES,
  answerText, axisScores, questByNo, rows, str, type Answers,
} from "./content";

/**
 * MY SELF DISCOVERY BOOK（正式20章）を「本人が確定した版」だけから組み立てる（仕様書 §21）。
 * 確定後に編集中の QUEST は、最新の確定版（a0_quest_history）を使う。未確定の章は推測で埋めず「未完成」とする。
 */
export type BookSection = { title: string; text: string };
export type BookChapter = { no: number; en: string; ja: string; complete: boolean; sections: BookSection[] };
export type Book = { owner_name: string; built_at: string; curriculum_version: string; completed_at: string | null; chapters: BookChapter[] };

type Confirmed = { quest_no: number; version: number; answers: Answers; treasure: string; confirmed_at: string };

async function loadConfirmed(supabase: SupabaseClient) {
  const [{ data: hist }, { data: journey }, { data: scores }, { data: profile }, { data: me }, { count: dailyCount }] = await Promise.all([
    supabase.from("a0_quest_history").select("quest_no, version, answers, treasure, confirmed_at").order("version", { ascending: false }),
    supabase.from("a0_journey_history").select("version, template, items, reflection, confirmed_at").order("version", { ascending: false }).limit(1),
    supabase.from("a0_scores").select("timing, answers, measured_at").order("measured_at", { ascending: false }),
    supabase.from("a0_profile").select("final_text, final_confirmed_at").maybeSingle(),
    supabase.rpc("my_access"),
    supabase.from("a0_daily").select("id", { count: "exact", head: true }),
  ]);
  const latest = new Map<number, Confirmed>();
  for (const h of (hist ?? []) as Confirmed[]) if (!latest.has(h.quest_no)) latest.set(h.quest_no, h);
  const latestScore = new Map<string, unknown>();
  for (const s of (scores ?? []) as { timing: string; answers: unknown }[]) if (!latestScore.has(s.timing)) latestScore.set(s.timing, s.answers);
  const j = (journey ?? [])[0] as { template: string; items: Record<string, string>[]; reflection: Record<string, string>; confirmed_at: string } | undefined;
  const access = (me ?? {}) as { display_name?: string; email?: string };
  return { latest, journey: j, latestScore, profile: profile as { final_text: string; final_confirmed_at: string | null } | null,
    name: access.display_name || access.email || "", dailyCount: dailyCount ?? 0 };
}

const t = (latest: Map<number, Confirmed>, no: number) => latest.get(no)?.treasure?.trim() ?? "";
function answerSections(latest: Map<number, Confirmed>, no: number, ids?: string[]): BookSection[] {
  const c = latest.get(no);
  const q = questByNo(no)!;
  if (!c) return [];
  return q.questions
    .filter((x) => !ids || ids.includes(x.id))
    .map((x) => ({ title: x.text.replace(/^【[^】]+】/, (m) => m), text: answerText(x, c.answers[x.id]) }))
    .filter((s) => s.text);
}
const treasureSection = (latest: Map<number, Confirmed>, no: number, title = "私の発見"): BookSection[] =>
  t(latest, no) ? [{ title, text: t(latest, no) }] : [];

export async function buildBook(supabase: SupabaseClient): Promise<Book> {
  const d = await loadConfirmed(supabase);
  const L = d.latest;
  const items = d.journey?.items ?? [];
  const victories = items.map((v) => ({
    title: `${PERIODS.find((p) => p.value === v.period)?.ja ?? ""}${v.age_label ? `（${v.age_label}）` : ""}｜${VICTORY_CATEGORIES.find((c) => c.value === v.category)?.ja ?? ""}`,
    text: [v.title, v.action && `行動：${v.action}`, v.result && `結果・学び：${v.result}`, v.strength && `生かせる力：${v.strength}`].filter(Boolean).join("\n"),
  }));
  const reflection = JOURNEY_REFLECTION.map((r) => ({ title: r.text, text: str(d.journey?.reflection?.[r.key]).trim() })).filter((s) => s.text);
  const needs = L.get(7)
    ? NEEDS.map((n) => {
        const a = L.get(7)!.answers;
        const imp = (a[`Q07-${n.key}-2`] as { value?: number } | undefined)?.value;
        const sat = (a[`Q07-${n.key}-3`] as { value?: number } | undefined)?.value;
        return { title: `${n.ja}（${n.en}）`, text: [`大切さ ${imp ?? "未回答"}／5・今の充足 ${sat ?? "未回答"}／5`, str(a[`Q07-${n.key}-4`]) && `満たされる条件：${str(a[`Q07-${n.key}-4`])}`, str(a[`Q07-${n.key}-6`]) && `自分で選べる行動：${str(a[`Q07-${n.key}-6`])}`].filter(Boolean).join("\n") };
      })
    : [];
  const growth = SCORE_TIMINGS.map((tm) => {
    const s = axisScores(d.latestScore.get(tm.value));
    return { title: tm.ja, text: SCORE_AXES.map((ax) => `${ax.en}（${ax.ja}）：${s[ax.key] === null ? "未測定" : `${s[ax.key]}`}`).join("\n") };
  });
  const story = [4, 5, 6, 7, 8, 9, 10, 11].map((n) => ({ title: `${questByNo(n)!.en}`, text: t(L, n) })).filter((s) => s.text);

  const body: Record<number, BookSection[]> = {
    1: [...answerSections(L, 1), ...treasureSection(L, 1)],
    2: [...answerSections(L, 2, ["CN-A01", "CN-C05", "CN-C06", "CN-C07", "CN-C08", "CN-D02", "CN-D03"]), ...treasureSection(L, 2)],
    3: [...answerSections(L, 3), ...treasureSection(L, 3)],
    4: [...answerSections(L, 4, ["Q04-01", "Q04-02", "Q04-03", "Q04-04", "Q04-10", "Q04-11", "Q04-13"]), ...treasureSection(L, 4, "MY LIFE STORY")],
    5: L.get(5) ? victories : [],
    6: L.get(5) ? [...answerSections(L, 5), ...treasureSection(L, 5, "経験を根拠にした私の強み"), ...reflection] : [],
    7: [...answerSections(L, 6), ...treasureSection(L, 6)],
    8: [...needs, ...treasureSection(L, 7)],
    9: [...answerSections(L, 8, ["Q08-09", "Q08-07", "Q08-10"]), ...treasureSection(L, 8)],
    10: [...answerSections(L, 9), ...treasureSection(L, 9)],
    11: [...answerSections(L, 10), ...treasureSection(L, 10)],
    12: answerSections(L, 11),
    13: treasureSection(L, 11, "ROOTS STATEMENT"),
    14: [...treasureSection(L, 13, "ROMAN STATEMENT"), ...treasureSection(L, 12, "ROMAN COLLECTION")],
    15: answerSections(L, 13, ["Q13-01", "Q13-02", "Q13-03", "Q13-04", "Q13-05", "Q13-06", "Q13-07"]),
    16: [...treasureSection(L, 14, "LEGACY STATEMENT"), ...answerSections(L, 14, ["Q14-02", "Q14-07", "Q14-09"])],
    17: L.get(11) ? story : [],
    18: [...treasureSection(L, 15, "MY SELF DISCOVERY"), ...(d.profile?.final_confirmed_at && d.profile.final_text ? [{ title: "FINAL DISCOVERY（3つの発見の統合）", text: d.profile.final_text }] : []), ...answerSections(L, 15, ["Q15-01", "Q15-02", "Q15-03", "Q15-04", "Q15-05", "Q15-06"])],
    19: [...growth, ...(reflection.length ? reflection.slice(1, 3) : []), { title: "DAILY VICTORY", text: `これまでの記録：${d.dailyCount}件` }],
    20: answerSections(L, 15, ["Q15-07", "Q15-11", "Q15-12"]),
  };
  const needed = (no: number) => BOOK_CHAPTERS.find((c) => c.no === no)!.src;
  const chapters = BOOK_CHAPTERS.map((c) => {
    const src = needed(c.no);
    const complete = (src.quests ?? []).every((q) => L.has(q)) && (!src.journey || Boolean(d.journey)) && (!src.final || Boolean(d.profile?.final_confirmed_at))
      && (c.no !== 19 || d.latestScore.has("start"));
    return { no: c.no, en: c.en, ja: c.ja, complete, sections: body[c.no] ?? [] };
  });
  return { owner_name: d.name, built_at: new Date().toISOString(), curriculum_version: CURRICULUM_VERSION,
    completed_at: d.profile?.final_confirmed_at ?? null, chapters };
}

/** APP01 連携用の確定スナップショット（仕様書 §29）。Q15 確定前は作らない */
export async function buildHandoff(supabase: SupabaseClient, discoveryId: string, consentVersion: string, curriculumVersion: string) {
  const d = await loadConfirmed(supabase);
  const L = d.latest;
  if (!L.has(15)) return null;
  const a = (no: number, id: string) => { const q = questByNo(no)!.questions.find((x) => x.id === id); return q && L.get(no) ? answerText(q, L.get(no)!.answers[id]) : ""; };
  return {
    discovery_id: discoveryId,
    completed_at: L.get(15)!.confirmed_at,
    curriculum_version: curriculumVersion,
    current_position: { summary: a(1, "Q01-01"), discovery: t(L, 1), scores: axisScores(d.latestScore.get("start")) },
    timeline: { story: t(L, 4), childhood: a(4, "Q04-01"), student: a(4, "Q04-02"), adult: a(4, "Q04-03"), turning_point: a(4, "Q04-10") },
    victories: (d.journey?.items ?? []).map((v) => ({ period: v.period, age_label: v.age_label, category: v.category, title: v.title, strength: v.strength })),
    strengths: t(L, 5),
    basic_needs: { discovery: t(L, 7), needs: NEEDS.map((n) => ({ key: n.key, importance: (L.get(7)?.answers[`Q07-${n.key}-2`] as { value?: number } | undefined)?.value ?? null, satisfaction: (L.get(7)?.answers[`Q07-${n.key}-3`] as { value?: number } | undefined)?.value ?? null })) },
    values: { top: rows(L.get(8)?.answers["Q08-09"]).filter(Boolean), discovery: t(L, 8) },
    character: t(L, 10),
    roots: t(L, 11),
    roman: { statement: t(L, 13), collection: t(L, 12), important: a(12, "Q12-12") },
    life_conditions: { money: a(13, "Q13-01"), time: a(13, "Q13-02"), trust: a(13, "Q13-03"), environment: a(13, "Q13-04"), priority: a(13, "Q13-07") },
    legacy: t(L, 14),
    self_discovery: t(L, 15),
    consent_version: consentVersion,
  };
}
