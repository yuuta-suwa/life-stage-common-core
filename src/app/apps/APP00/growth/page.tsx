import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { A0, SCORE_AXES, SCORE_TIMINGS, axisScores } from "@/features/app00/content";
import { loadProfile, loadQuests, progressOf } from "@/features/app00/data";
import { Landscape } from "@/features/app00/landscape";
import { Flash } from "@/features/app00/record-tabs";
import { SubmitButton } from "@/components/submit-button";
import { saveScore } from "../actions";

/**
 * S15 GROWTH：3つの成長指標（自己理解・自己信頼・主体性）各5項目×1〜5。各軸 (合計−5)÷20×100。
 * 未測定は 0 点ではなく「未測定」。下がっても否定的な色や演出は使わない（自己認識の変化として扱う）。順位づけ・修了判定には使わない。
 */
export default async function GrowthPage({ searchParams }: { searchParams: Promise<{ measure?: string; ok?: string; error?: string; first?: string }> }) {
  await requirePage({ kind: "app", code: "APP00" }, `${A0}/growth`);
  const sp = await searchParams;
  const supabase = await createClient();
  const profile = await loadProfile(supabase);
  const [{ data }, quests] = await Promise.all([
    supabase.from("a0_scores").select("timing, answers, measured_at").order("measured_at", { ascending: false }),
    loadQuests(supabase),
  ]);
  const latest = new Map<string, { answers: unknown; measured_at: string }>();
  for (const s of (data ?? []) as { timing: string; answers: unknown; measured_at: string }[]) if (!latest.has(s.timing)) latest.set(s.timing, s);
  const scores = Object.fromEntries(SCORE_TIMINGS.map((t) => [t.value, axisScores(latest.get(t.value)?.answers)]));
  const measuring = SCORE_TIMINGS.find((t) => t.value === sp.measure);
  const done = progressOf(quests).done;
  if (!profile?.onboarded_at && !measuring) redirect(A0);

  return (
    <>
      <Landscape scene="summit" />
      <div className="a0-veil" />
      <main className="a0-main narrow">
        <p className="a0-eyebrow">GROWTH</p>
        <h1 className="a0-title">成長の軌跡</h1>
        <p className="a0-muted">数字はあなた自身の振り返りのためのものです。他の人との比較や、修了の判定には使いません。</p>
        <Flash ok={sp.ok} error={sp.error} okText="測定を保存しました。" />

        {measuring ? (
          <form action={saveScore} className="a0-panel ivory a0-stack" style={{ marginTop: 12 }}>
            <input type="hidden" name="timing" value={measuring.value} />
            <p className="a0-eyebrow">MEASURE ｜ {measuring.ja}</p>
            <p className="a0-small a0-muted" style={{ margin: 0 }}>今の自分に、どのくらい当てはまりますか？（1 まったく当てはまらない 〜 5 とても当てはまる）</p>
            {SCORE_AXES.map((ax, a) => (
              <fieldset key={ax.key} style={{ border: "1px solid #e4d7b9", borderRadius: 16, padding: 14, margin: 0 }}>
                <legend className="a0-en" style={{ color: "var(--a0-gold-ink)", padding: "0 6px" }}>{ax.en}｜{ax.ja}</legend>
                {ax.items.map((it, i) => {
                  const idx = a * 5 + i;
                  return (
                    <div key={idx} style={{ padding: "8px 0" }}>
                      <p style={{ margin: "0 0 6px" }}>{idx + 1}. {it}</p>
                      <div className="a0-row" role="radiogroup" aria-label={it} style={{ gap: 6 }}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <label key={n} className="a0-chip" style={{ minWidth: 48, minHeight: 44, justifyContent: "center", cursor: "pointer" }}>
                            <input type="radio" name={`s${idx}`} value={n} required style={{ width: 18, height: 18 }} /> {n}
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </fieldset>
            ))}
            <div className="a0-row">
              <SubmitButton className="a0-btn primary">測定を保存する</SubmitButton>
              <Link className="a0-btn ghost" href={sp.first ? `${A0}?welcome=1` : `${A0}/growth`}>{sp.first ? "あとで測る" : "やめる"}</Link>
            </div>
          </form>
        ) : null}

        <section className="a0-panel" style={{ marginTop: 16 }} data-testid="a0-growth">
          <p className="a0-eyebrow">3 SCORE</p>
          <div className="a0-bars">
            {SCORE_AXES.map((ax) => (
              <div key={ax.key}>
                <p style={{ margin: "6px 0" }}><b className="a0-en" style={{ fontSize: 14 }}>{ax.en}</b> <span className="a0-muted a0-small">{ax.ja}</span></p>
                {SCORE_TIMINGS.map((t, ti) => {
                  const v = scores[t.value][ax.key];
                  return (
                    <div key={t.value} className="a0-bar-row" style={{ marginBottom: 6 }}>
                      <span className="a0-small">{t.ja}</span>
                      {v === null ? <span className="a0-small a0-muted">未測定</span> : (
                        <div className="a0-bar" role="img" aria-label={`${t.ja} ${ax.ja} ${v}`}><i className={`t${ti}`} style={{ width: `${Math.max(v, 2)}%` }} /><span style={{ position: "relative", paddingLeft: 10, lineHeight: "26px", fontWeight: 700 }}>{v}</span></div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="a0-row" style={{ marginTop: 14 }}>
            <Link className="a0-btn small" href={`${A0}/growth?measure=start`}>開始時を{latest.has("start") ? "測り直す" : "測る"}</Link>
            {done ? <Link className="a0-btn small primary" href={`${A0}/growth?measure=end`}>終了時を{latest.has("end") ? "測り直す" : "測る"}</Link> : <span className="a0-small a0-muted">終了時の測定は、15 QUEST を終えたあとに行えます。</span>}
            <Link className="a0-btn small ghost" href={`${A0}/growth?measure=app01_end`}>APP01 終了時を測る</Link>
          </div>
        </section>
      </main>
    </>
  );
}
