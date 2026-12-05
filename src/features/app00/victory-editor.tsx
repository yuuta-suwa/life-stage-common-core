"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { confirmJourney, deleteVictory, reorderVictories, saveJourney, saveVictory, setFlag } from "@/app/apps/APP00/actions";
import { messageFor } from "@/lib/errors";
import { A0, JOURNEY_REFLECTION, PERIODS, TEMPLATES, VICTORY_CATEGORIES } from "./content";
import { JourneyArt, downloadPng, type Template } from "./journey-art";
import { A0Pic } from "./cine";
import { TEMPLATE_PHOTOS } from "./photos";

type V = { id: string; category: string; period: string; age_label: string; title: string; action: string; result: string; strength: string; included: boolean };
const EMPTY = { category: "achievement", period: "childhood", age_label: "", title: "", action: "", result: "", strength: "" };

/** S10 VICTORY JOURNEY：記録 → 分類 → 強み → 編集 → テンプレート → 描画 → 全画面 → 振り返り → 本人確認 */
export function VictoryEditor({ initial, template: t0, reflection: r0, version, played, name, fromQuest }: {
  initial: V[]; template: Template; reflection: Record<string, string>; version: number; played: boolean; name: string; fromQuest: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState<V[]>(initial);
  const [form, setForm] = useState<typeof EMPTY & { id?: string }>(EMPTY);
  const [template, setTemplate] = useState<Template>(t0);
  const [reflection, setReflection] = useState<Record<string, string>>(r0);
  const [playing, setPlaying] = useState(false);
  const [showFinal, setShowFinal] = useState(played || version > 0);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  const keyRef = useRef<string>(crypto.randomUUID());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [prevInitial, setPrevInitial] = useState(initial);
  if (prevInitial !== initial) { setPrevInitial(initial); setItems(initial); }
  const included = items.filter((i) => i.included);

  const submit = () => start(async () => {
    if (!form.title.trim()) { setMsg({ error: "REQUIRED_MISSING" }); return; }
    const r = await saveVictory(form.id ?? null, form.id ? null : keyRef.current, { ...form, title: form.title.trim() });
    if (!r.ok) { setMsg({ error: r.code }); return; }
    keyRef.current = crypto.randomUUID();
    setForm({ ...EMPTY, period: form.period });
    setMsg({ ok: form.id ? "経験を更新しました" : "経験を記録しました" });
    router.refresh();
  });
  const toggle = (v: V) => start(async () => {
    const r = await saveVictory(v.id, null, { ...v, included: !v.included });
    if (r.ok) setItems(items.map((x) => (x.id === v.id ? { ...x, included: !x.included } : x)));
  });
  const move = (i: number, d: -1 | 1) => start(async () => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const n = [...items];
    [n[i], n[j]] = [n[j], n[i]];
    setItems(n);
    await reorderVictories(n.map((x) => x.id));
  });
  const sortByPeriod = () => start(async () => {
    const order = PERIODS.map((p) => p.value as string);
    const n = [...items].sort((a, b) => order.indexOf(a.period) - order.indexOf(b.period) || (parseInt(a.age_label) || 0) - (parseInt(b.age_label) || 0));
    setItems(n);
    await reorderVictories(n.map((x) => x.id));
  });
  const remove = (v: V) => start(async () => {
    if (!confirm(`「${v.title}」を削除しますか？（作品に載せたくないだけなら「非掲載」を使えます）`)) return;
    const r = await deleteVictory(v.id);
    if (r.ok) setItems(items.filter((x) => x.id !== v.id));
  });
  const play = () => {
    if (!included.length) { setMsg({ error: "VICTORY_REQUIRED" }); return; }
    setShowFinal(false);
    setPlaying(false);
    requestAnimationFrame(() => setPlaying(true));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.querySelector(".a0-still");
    const cam = reduce ? 0 : Math.min(10, Math.max(6, 3 + included.length * 0.7)) * 1000;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { setShowFinal(true); void setFlag("vj_played"); }, cam);
    void saveJourney(template, null);
  };
  const saveReflection = (k: string, v: string) => {
    const n = { ...reflection, [k]: v.slice(0, 4000) };
    setReflection(n);
    void saveJourney(null, n);
  };
  const confirmArt = () => start(async () => {
    await saveJourney(template, reflection);
    const r = await confirmJourney();
    setMsg(r.ok ? { ok: `作品を確定しました（第${r.version}版）` } : { error: r.code });
    if (r.ok) router.refresh();
  });

  const err = msg?.error ? messageFor(msg.error) : null;
  return (
    <div className="a0-stack">
      <section className="a0-panel ivory">
        <p className="a0-eyebrow">RECALL ｜ RECORD</p>
        <h2 className="a0-title" style={{ fontSize: 24 }}>{form.id ? "経験を修正する" : "経験を記録する"}</h2>
        <p className="a0-small a0-muted">大きな成功でなくて大丈夫。続けてきたこと、乗り越えたこと、誰かの役に立ったことを、時期と一緒に。</p>
        <div className="a0-grid2">
          <div className="a0-field"><label htmlFor="v-cat">分類</label>
            <select id="v-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{VICTORY_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.ja}（{c.en}）</option>)}</select></div>
          <div className="a0-field"><label htmlFor="v-per">時期</label>
            <select id="v-per" value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })}>{PERIODS.map((p) => <option key={p.value} value={p.value}>{p.ja}</option>)}</select></div>
          <div className="a0-field"><label htmlFor="v-age">年齢・年（任意）</label><input id="v-age" type="text" maxLength={40} placeholder="例：17歳／2015年" value={form.age_label} onChange={(e) => setForm({ ...form, age_label: e.target.value })} /></div>
        </div>
        <div className="a0-field" style={{ marginTop: 12 }}><label htmlFor="v-title">どんな経験？（必須）</label><input id="v-title" type="text" maxLength={200} placeholder="例：部活の大会で最後まで走り切った" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
        <div className="a0-grid2" style={{ marginTop: 12 }}>
          <div className="a0-field"><label htmlFor="v-act">どんな選択や行動をした？</label><textarea id="v-act" style={{ minHeight: 100 }} maxLength={2000} value={form.action} onChange={(e) => setForm({ ...form, action: e.target.value })} /></div>
          <div className="a0-field"><label htmlFor="v-res">どんな結果や学びがあった？</label><textarea id="v-res" style={{ minHeight: 100 }} maxLength={2000} value={form.result} onChange={(e) => setForm({ ...form, result: e.target.value })} /></div>
        </div>
        <div className="a0-field" style={{ marginTop: 12 }}><label htmlFor="v-str">今後に生かせる力</label><input id="v-str" type="text" maxLength={500} placeholder="例：やり抜く力" value={form.strength} onChange={(e) => setForm({ ...form, strength: e.target.value })} /></div>
        <div className="a0-row" style={{ marginTop: 14 }}>
          <button type="button" className="a0-btn primary" onClick={submit} disabled={pending}>{form.id ? "修正を保存" : "記録する"}</button>
          {form.id ? <button type="button" className="a0-btn ghost" onClick={() => setForm(EMPTY)}>やめる</button> : null}
        </div>
        {msg?.ok ? <p className="a0-notice ok" role="status" style={{ marginTop: 10 }}>{msg.ok}</p> : null}
        {err ? <p className="a0-notice error" role="alert" style={{ marginTop: 10 }}>{err.ja}</p> : null}
      </section>

      <section className="a0-panel">
        <div className="a0-row" style={{ justifyContent: "space-between" }}>
          <div><p className="a0-eyebrow">LIFE VICTORY ARCHIVE</p><h2 className="a0-title" style={{ fontSize: 22 }}>記録した経験（{items.length}件）</h2></div>
          {items.length > 1 ? <button type="button" className="a0-btn small" onClick={sortByPeriod} disabled={pending}>時期の順に並べる</button> : null}
        </div>
        {items.length ? (
          <ol style={{ listStyle: "none", padding: 0, margin: 0 }} data-testid="a0-victories">
            {items.map((v, i) => (
              <li key={v.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "12px 0", borderBottom: "1px dashed #e4d7b9", opacity: v.included ? 1 : 0.55 }}>
                <span className="a0-chip gold" style={{ flexShrink: 0 }}>{PERIODS.find((p) => p.value === v.period)?.ja}{v.age_label ? `・${v.age_label}` : ""}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b>{v.title}</b> <span className="a0-small a0-muted">{VICTORY_CATEGORIES.find((c) => c.value === v.category)?.ja}{v.included ? "" : "（非掲載）"}</span>
                  {v.strength ? <div className="a0-small">生かせる力：{v.strength}</div> : null}
                </div>
                <div className="a0-row" style={{ gap: 4 }}>
                  <button type="button" className="a0-btn small ghost" aria-label="上へ" onClick={() => move(i, -1)} disabled={i === 0 || pending}>↑</button>
                  <button type="button" className="a0-btn small ghost" aria-label="下へ" onClick={() => move(i, 1)} disabled={i === items.length - 1 || pending}>↓</button>
                  <button type="button" className="a0-btn small ghost" onClick={() => setForm({ id: v.id, category: v.category, period: v.period, age_label: v.age_label, title: v.title, action: v.action, result: v.result, strength: v.strength })}>修正</button>
                  <button type="button" className="a0-btn small ghost" onClick={() => toggle(v)}>{v.included ? "非掲載" : "掲載"}</button>
                  <button type="button" className="a0-btn small ghost" onClick={() => remove(v)}>削除</button>
                </div>
              </li>
            ))}
          </ol>
        ) : <p className="a0-muted">まだ記録がありません。上の欄から、思い出した経験を1つ記録してみましょう。</p>}
      </section>

      <section className="a0-panel">
        <p className="a0-eyebrow">VISUALIZE ｜ テンプレート</p>
        <div className="a0-opts a0-tpl" role="radiogroup" aria-label="作品のテンプレート">
          {TEMPLATES.map((tp) => (
            <button key={tp.value} type="button" role="radio" aria-checked={template === tp.value} onClick={() => { setTemplate(tp.value); void saveJourney(tp.value, null); }}>
              <A0Pic photo={TEMPLATE_PHOTOS[tp.value]} sizes="(min-width: 900px) 220px, 45vw" />
              <span><b>{tp.en}</b>｜{tp.ja}<small>{TEMPLATE_PHOTOS[tp.value].mood}</small></span>
            </button>
          ))}
        </div>
        <div className="a0-row" style={{ marginTop: 12 }}>
          <button type="button" className="a0-btn primary big" onClick={play} data-testid="a0-vj-play">{version || played ? "作品をもう一度見る" : "私の VICTORY JOURNEY をつくる"}</button>
          {included.length ? <button type="button" className="a0-btn" onClick={() => void downloadPng("a0-vj-svg", "victory-journey.png")}>画像（PNG）で保存</button> : null}
        </div>
      </section>

      {included.length ? (
        <section data-testid="a0-vj-art">
          <JourneyArt template={template} items={included} name={name} playing={playing} />
        </section>
      ) : null}

      {showFinal && included.length ? (
        <section className="a0-panel ivory a0-vj-final">
          <p className="a0-eyebrow">REFLECT</p>
          <h2 className="a0-title" style={{ fontSize: "clamp(22px, 3.4vw, 30px)" }}>これまでの自分に、どんな言葉をかけてあげたいですか？</h2>
          {JOURNEY_REFLECTION.map((r) => (
            <div key={r.key} className="a0-field" style={{ marginTop: 14 }}>
              <label htmlFor={`r-${r.key}`}><span className="a0-en a0-small" style={{ color: "var(--a0-gold-ink)" }}>{r.en}</span><br />{r.text}</label>
              <textarea id={`r-${r.key}`} style={{ minHeight: 110 }} defaultValue={reflection[r.key] ?? ""} onBlur={(e) => saveReflection(r.key, e.target.value)} />
            </div>
          ))}
          <p className="a0-small a0-muted">画像をつくらなくても、この振り返りだけで QUEST 05 を進められます。</p>
          <div className="a0-row" style={{ marginTop: 12 }}>
            <button type="button" className="a0-btn primary" onClick={confirmArt} disabled={pending} data-testid="a0-vj-confirm">この作品と振り返りを確定する</button>
            {fromQuest ? <Link className="a0-btn" href={`${A0}/quest/5`}>QUEST 05 に戻る</Link> : null}
          </div>
          {version ? <p className="a0-small a0-muted">確定済み：第{version}版（作り直しても以前の版は残ります）</p> : null}
        </section>
      ) : null}
    </div>
  );
}
