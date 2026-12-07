"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { messageFor } from "@/lib/errors";
import type { WorkQuestion } from "@/features/app01/book-works";
import { confirmBookWork, saveBookWork } from "@/app/apps/APP01/book/actions";

type Kind = "statement" | "principles";

/** 5 つの問いに答える入力欄（自動保存・記入例・本人確定） */
export function WorkForm({ kind, questions, initial, status }: { kind: Kind; questions: WorkQuestion[]; initial: Record<string, string>; status: "draft" | "confirmed" | null }) {
  const router = useRouter();
  const [vals, setVals] = useState<Record<string, string>>(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [st, setSt] = useState(status);
  const [msg, setMsg] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(vals);
  useEffect(() => { latest.current = vals; }, [vals]);

  async function flush() {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    setState("saving");
    const r = await saveBookWork(kind, latest.current);
    if (r.ok) { setState("saved"); if (r.status) setSt(r.status as "draft" | "confirmed"); } else { setState("error"); setMsg(messageFor(r.code).ja); }
    return r.ok;
  }
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function change(id: string, v: string) {
    setVals((p) => { const n = { ...p, [id]: v }; latest.current = n; return n; });
    setState("idle");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 1200);
  }
  const done = questions.filter((q) => (vals[q.id] ?? "").trim()).length;

  return (
    <div className="a1-work" data-testid={`a1-work-${kind}`}>
      <div className="a1-work-progress" aria-label={`${questions.length} 問中 ${done} 問に回答`}>
        {questions.map((q, i) => <span key={q.id} className={(vals[q.id] ?? "").trim() ? "on" : ""}>{i + 1}</span>)}
        <em>{done} / {questions.length}</em>
      </div>
      {questions.map((q, i) => (
        <section key={q.id} className="a1-work-q">
          <p className="no">QUESTION {String(i + 1).padStart(2, "0")}</p>
          <label htmlFor={`w-${q.id}`} className="q">{q.q}</label>
          <p className="hint">{q.hint}</p>
          <textarea id={`w-${q.id}`} rows={3} maxLength={1000} value={vals[q.id] ?? ""} placeholder="ここに、あなたの言葉で書いてください"
            onChange={(e) => change(q.id, e.target.value)} onBlur={() => { if (timer.current) void flush(); }} />
          <button type="button" className="ex-toggle" aria-expanded={open === q.id} onClick={() => setOpen(open === q.id ? null : q.id)}>
            {open === q.id ? "記入例を閉じる" : "記入例を見る"}
          </button>
          {open === q.id ? <p className="ex"><b>記入例</b>{q.example}<br /><span>※ 例です。あなた自身の言葉で書くことで、本当の判断軸になります。</span></p> : null}
        </section>
      ))}
      <div className="a1-work-foot">
        <span className="ls-small ls-sub" role="status">
          {state === "saving" ? "保存中…" : state === "saved" ? "自動保存しました" : state === "error" ? msg : st === "confirmed" ? "確定済み（編集すると下書きに戻ります）" : "入力は自動で保存されます"}
        </span>
        <button type="button" className="ls-btn primary" disabled={pending || done < questions.length || st === "confirmed"}
          onClick={() => start(async () => {
            if (!(await flush())) return;
            const r = await confirmBookWork(kind);
            if (r.ok) { setSt("confirmed"); setMsg(null); router.refresh(); } else { setState("error"); setMsg(messageFor(r.code).ja); }
          })}>
          {st === "confirmed" ? "確定済み" : done < questions.length ? `あと ${questions.length - done} 問で確定できます` : "この内容で確定する"}
        </button>
      </div>
    </div>
  );
}
