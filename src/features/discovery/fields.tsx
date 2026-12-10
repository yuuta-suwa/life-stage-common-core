"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { messageFor } from "@/lib/errors";
import type { Answer, Field } from "./content";
import type { SaveResult } from "@/app/apps/APP02_DISCOVERY/actions";

type Saver = (key: string, value: unknown, hold: boolean, expected: number) => Promise<SaveResult>;
type Phase = "idle" | "dirty" | "saving" | "saved" | "error" | "conflict";

const TEXT_DELAY = 1200;

/** 未保存の入力があるときはページ離脱を確認する（保存失敗で入力が消えないように） */
const dirtyKeys = new Set<string>();
function useLeaveGuard() {
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirtyKeys.size > 0) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, []);
}

/**
 * 1 つの設問の自動保存。
 * - 選択式は選んだ時点、文章は入力が止まってから（またはフォーカスが外れたとき）保存する
 * - 保存はサーバーの版番号で競合を検出（別の端末で先に保存されたら上書きせず再読み込みを案内）
 * - 失敗しても入力は残し、再試行できる。保存に成功するまで「保存済み」と表示しない
 */
function useAutosave(field: Field, initial: Answer | undefined, save: Saver, onSaved?: () => void) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [code, setCode] = useState<string | null>(null);
  const pending = useRef<{ value: unknown; hold: boolean } | null>(null);
  const busy = useRef(false);
  const ver = useRef(initial?.version ?? 0);

  const flush = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    // 保存中に新しい入力があれば、続けて最新の内容を保存する
    while (pending.current) {
      const job = pending.current;
      pending.current = null;
      setPhase("saving");
      let r: SaveResult;
      try {
        r = await save(field.key, job.value, job.hold, ver.current);
      } catch {
        r = { ok: false, code: "NETWORK" };
      }
      if (!r.ok) {
        // 失敗した内容を再試行用に戻す（新しい入力があればそちらを優先）。入力欄の内容は消さない
        pending.current = pending.current ?? job;
        busy.current = false;
        setCode(r.code);
        setPhase(r.code === "CONFLICT" ? "conflict" : "error");
        return;
      }
      ver.current = r.version;
    }
    busy.current = false;
    dirtyKeys.delete(field.key);
    setPhase("saved");
    setCode(null);
    onSaved?.();
  }, [field.key, save, onSaved]);

  const queue = useCallback(
    (value: unknown, hold: boolean) => {
      pending.current = { value, hold };
      dirtyKeys.add(field.key);
      setPhase("dirty");
    },
    [field.key],
  );

  return { phase, code, flush, queue };
}

function SaveState({ phase, code, onRetry }: { phase: Phase; code: string | null; onRetry: () => void }) {
  if (phase === "saving") return <span className="dsc-save saving" role="status">保存中…</span>;
  if (phase === "saved") return <span className="dsc-save ok" role="status" data-testid="dsc-saved">保存しました</span>;
  if (phase === "dirty") return <span className="dsc-save dirty" role="status">未保存</span>;
  if (phase === "conflict")
    return (
      <span className="dsc-save err" role="alert" data-testid="dsc-save-conflict">
        別の端末で先に保存されています。入力内容を控えてから
        <button type="button" className="dsc-linkbtn" onClick={() => window.location.reload()}>再読み込み</button>
        してください。
      </span>
    );
  if (phase === "error") {
    const m = code === "NETWORK" ? { ja: "通信できませんでした。入力は残っています。", en: "Network error." } : messageFor(code);
    return (
      <span className="dsc-save err" role="alert" data-testid="dsc-save-error">
        保存できませんでした：{m.ja}
        <button type="button" className="dsc-linkbtn" onClick={onRetry} data-testid="dsc-retry">再試行</button>
      </span>
    );
  }
  return null;
}

const Req = ({ f }: { f: Field }) =>
  f.required ? <span className="dsc-req">必須{f.hold ? "（保留可）" : ""}</span> : <span className="dsc-opt">任意</span>;

/** 設問 1 件（種類に応じた入力） */
export function AnswerField({ field, initial, save }: { field: Field; initial: Answer | undefined; save: Saver }) {
  useLeaveGuard();
  const router = useRouter();
  // 開始年など、同じ画面の表（70 マスの年表示）に関わる値は保存後に画面を更新（入力中の内容は保持される）
  const refresh = useCallback(() => router.refresh(), [router]);
  const s = useAutosave(field, initial, save, field.kind === "year" ? refresh : undefined);
  const [choice, setChoice] = useState<string>(typeof initial?.value === "string" && field.kind !== "text" ? (initial.value as string) : "");
  const [text, setText] = useState<string>(field.kind === "text" && typeof initial?.value === "string" ? initial.value : "");
  const [hold, setHold] = useState<boolean>(field.kind === "text" && initial?.status === "hold");
  const [ack, setAck] = useState<boolean>(initial?.value === true);
  const [year, setYear] = useState<string>(typeof initial?.value === "number" ? String(initial.value) : "");
  const timer = useRef<number | null>(null);
  const id = `f-${field.key.replace(".", "-")}`;

  const later = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void s.flush(), TEXT_DELAY);
  };
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  const head = (
    <div className="dsc-q-head">
      <span className="dsc-q-label" id={`${id}-l`}>{field.label}</span>
      <Req f={field} />
    </div>
  );

  let body: React.ReactNode = null;
  if (field.kind === "ack") {
    body = (
      <label className="dsc-ack">
        <input
          type="checkbox"
          checked={ack}
          onChange={(e) => { setAck(e.target.checked); s.queue(e.target.checked, false); void s.flush(); }}
          data-testid={`dsc-f-${field.key}`}
        />
        <span>{field.label}</span>
      </label>
    );
  } else if (field.kind === "choice" || field.kind === "scale5") {
    body = (
      <div className={`dsc-choices ${field.kind}`} role="radiogroup" aria-labelledby={`${id}-l`} data-testid={`dsc-f-${field.key}`}>
        {(field.options ?? []).map(([v, label]) => (
          <label key={v} className={choice === v ? "on" : undefined}>
            <input type="radio" name={id} value={v} checked={choice === v}
              onChange={() => { setChoice(v); s.queue(v, false); void s.flush(); }} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    );
  } else if (field.kind === "text") {
    body = (
      <>
        <textarea
          id={id}
          aria-labelledby={`${id}-l`}
          value={text}
          maxLength={4000}
          rows={4}
          disabled={hold}
          onChange={(e) => { setText(e.target.value); s.queue(e.target.value, false); later(); }}
          onBlur={() => { if (timer.current) window.clearTimeout(timer.current); void s.flush(); }}
          data-testid={`dsc-f-${field.key}`}
        />
        {field.hold ? (
          <label className="dsc-hold">
            <input type="checkbox" checked={hold} data-testid={`dsc-hold-${field.key}`}
              onChange={(e) => { setHold(e.target.checked); s.queue(e.target.checked ? "" : text, e.target.checked); void s.flush(); }} />
            <span>今はまだ答えられない（保留して進む）</span>
          </label>
        ) : null}
      </>
    );
  } else if (field.kind === "year") {
    body = (
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={2000}
        max={2100}
        value={year}
        aria-labelledby={`${id}-l`}
        onChange={(e) => {
          setYear(e.target.value);
          const n = Number(e.target.value);
          if (/^\d{4}$/.test(e.target.value) && n >= 2000 && n <= 2100) { s.queue(n, false); later(); }
        }}
        onBlur={() => void s.flush()}
        data-testid={`dsc-f-${field.key}`}
      />
    );
  }

  return (
    <div className="dsc-q" data-key={field.key} data-kind={field.kind} data-required={field.required ? "1" : "0"} data-hold={field.hold ? "1" : "0"} data-phase={s.phase}>
      {field.kind === "ack" ? null : head}
      {body}
      <div className="dsc-q-foot">
        {field.kind === "ack" ? <Req f={field} /> : null}
        <SaveState phase={s.phase} code={s.code} onRetry={() => void s.flush()} />
      </div>
    </div>
  );
}

/** 70 マス（7 能力 × 10 年）。1 マスの入力が止まったら全体を保存する */
export function CellsField({ initial, save, rows, years, startYear, focus }: {
  initial: Answer | undefined;
  save: Saver;
  rows: { no: number; ja: string; code: string }[];
  years: number;
  startYear: number | null;
  focus: number[];
}) {
  useLeaveGuard();
  const field: Field = { key: "q7.cells", label: "70マス", kind: "cells", required: false, hold: false };
  const s = useAutosave(field, initial, save);
  const [cells, setCells] = useState<Record<string, string>>(() => {
    const v = initial?.value;
    return v && typeof v === "object" ? (v as Record<string, string>) : {};
  });
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  const set = (k: string, v: string) => {
    const next = { ...cells };
    if (v.trim() === "") delete next[k];
    else next[k] = v.slice(0, 500);
    setCells(next);
    s.queue(next, false);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void s.flush(), TEXT_DELAY);
  };
  const [sel, setSel] = useState<string | null>(null);
  const filled = Object.keys(cells).length;
  const selRow = sel ? rows.find((r) => r.no === Number(sel.split("-")[0])) : null;
  const selYear = sel ? Number(sel.split("-")[1]) : 0;
  return (
    <div className="dsc-q" data-key="q7.cells" data-phase={s.phase}>
      <div className="x-cells-meta" data-testid="dsc-cells-meta">
        <span>記入 <b>{filled}</b> / {rows.length * years} マス</span>
        <span className="bar" aria-hidden="true"><span style={{ width: `${(filled / (rows.length * years)) * 100}%` }} /></span>
        <span className="hint">マスを選ぶと、下で大きく書けます。すべて埋める必要はありません。</span>
      </div>
      <div className="dsc-cells-wrap" role="region" aria-label="10ヵ年70マス" tabIndex={0}>
        <table className="dsc-cells" data-testid="dsc-cells">
          <thead>
            <tr>
              <th scope="col">能力</th>
              {Array.from({ length: years }, (_, i) => {
                const n = rows.filter((r) => cells[`${r.no}-${i + 1}`]).length;
                return <th key={i} scope="col" data-filled={n > 0 ? "1" : "0"}>YEAR {String(i + 1).padStart(2, "0")}{startYear ? <small>{startYear + i}</small> : null}<i className="yc">{n}/{rows.length}</i></th>;
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.no} className={focus.includes(r.no) ? "focus" : undefined}>
                <th scope="row">{r.ja}<small>{r.code}</small>{focus.includes(r.no) ? <em>重点候補</em> : null}</th>
                {Array.from({ length: years }, (_, i) => {
                  const k = `${r.no}-${i + 1}`;
                  return (
                    <td key={k} data-filled={cells[k] ? "1" : "0"} data-sel={sel === k ? "1" : undefined}>
                      <textarea aria-label={`${r.ja} YEAR ${i + 1}`} value={cells[k] ?? ""} maxLength={500} rows={3}
                        onFocus={() => setSel(k)} onChange={(e) => set(k, e.target.value)} onBlur={() => void s.flush()} data-testid={`dsc-cell-${k}`} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sel && selRow ? (
        <div className="x-cell-detail" data-testid="dsc-cell-detail">
          <p className="k">YEAR {String(selYear).padStart(2, "0")}{startYear ? `（${startYear + selYear - 1}年）` : ""}｜{selRow.ja}<small>{selRow.code}</small>{focus.includes(selRow.no) ? <em>重点候補</em> : null}</p>
          <p className="hint">この年、この力について「何を学び、どう実践し、どんな状態になっていたいか」を書きましょう（500 字まで・自動保存）。</p>
          <textarea aria-label={`${selRow.ja} YEAR ${selYear}（詳細）`} value={cells[sel] ?? ""} maxLength={500} rows={5}
            onChange={(e) => set(sel, e.target.value)} onBlur={() => void s.flush()} />
          <p className="ct">{(cells[sel] ?? "").length} / 500</p>
        </div>
      ) : null}
      <div className="dsc-q-foot"><span className="dsc-opt">任意</span><SaveState phase={s.phase} code={s.code} onRetry={() => void s.flush()} /></div>
    </div>
  );
}
