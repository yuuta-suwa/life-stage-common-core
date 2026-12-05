"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BASE, QUESTS, WORLDS, imageUrl, questHref } from "./progress";

/**
 * QUEST PROGRESS の演出（QUEST PROGRESS SYSTEM Ver.1.0 §07・§08）。
 * 実装方式（正直な記述）：2 枚の静止画（前の世界・新しい世界）のクロスフェードと光の重ね合わせ。3D 演出ではない。
 * - 表示の要否はサーバーの記録（最後に見た工程数・修了演出の閲覧記録）だけで決まる。どの端末でも同じ。
 * - 表示を始めた時点で「見た」と記録する（再読み込みやログインのたびに繰り返さない）。再生ボタンからの再表示は記録しない。
 * - スキップ可能。OS の「視差効果を減らす」設定では動きを省き、最後の画面だけを静止表示する。
 * - 進捗率は画像に描かれているため画像上に数字を重ねない（下の文字欄に表示）。演出で進捗は増えない。
 */
type ClearProps = { from: number; to: number; onSeen?: () => Promise<unknown> };

function reducedMotion() {
  try {
    return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  } catch {
    return false;
  }
}

function useTimeline(steps: number[], start: boolean) {
  const [phase, setPhase] = useState(0);
  const timers = useRef<number[]>([]);
  useEffect(() => {
    if (!start) return;
    if (reducedMotion()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- OS の設定はブラウザでしか判定できない
      setPhase(steps.length);
      return;
    }
    let acc = 0;
    timers.current = steps.map((ms, i) => {
      acc += ms;
      return window.setTimeout(() => setPhase(i + 1), acc);
    });
    return () => timers.current.forEach((t) => window.clearTimeout(t));
  }, [start, steps]);
  const finish = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    setPhase(steps.length);
  }, [steps.length]);
  return { phase, finish };
}

function FxImages({ from, to, revealed }: { from: number; to: number; revealed: boolean }) {
  return (
    <div className={`dsc-fx-stage${revealed ? " revealed" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 前の世界 */}
      <img className="before" src={imageUrl(from, true)} alt="" aria-hidden="true" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
      {/* eslint-disable-next-line @next/next/no-img-element -- 新しい世界（クロスフェードで現れる） */}
      <img className="after" src={imageUrl(to, true)} alt={`${to * 10}%｜${WORLDS[to]}`} onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
      <span className="light" aria-hidden="true" />
    </div>
  );
}

const CLEAR_STEPS = [500, 1300, 500]; // QUEST CLEAR → WORLD TRANSITION → NEW POSSIBILITY → NEXT QUEST

/** クエストクリア演出（約 2.3 秒＋次の操作） */
export function QuestClearFx({ from, to, onSeen }: ClearProps) {
  const [open, setOpen] = useState(true);
  const { phase, finish } = useTimeline(CLEAR_STEPS, open);
  const marked = useRef(false);
  useEffect(() => {
    if (marked.current || !onSeen) return;
    marked.current = true;
    void onSeen();
  }, [onSeen]);
  if (!open) return null;
  const done = phase >= CLEAR_STEPS.length;
  const cleared = QUESTS[to - 1];
  const next = to < 10 ? QUESTS[to] : null;
  return (
    <div className="dsc-fx" role="dialog" aria-modal="true" aria-label="QUEST CLEAR" data-testid="dsc-clear-fx" data-phase={phase} data-to={to}>
      <FxImages from={from} to={to} revealed={phase >= 1} />
      <div className="dsc-fx-copy" aria-live="polite">
        {phase === 0 ? (
          <><p className="ey">QUEST {String(to).padStart(2, "0")}｜{cleared?.en}</p><p className="t">QUEST CLEAR</p></>
        ) : phase === 1 ? (
          <><p className="ey">WORLD TRANSITION</p><p className="t sm">{WORLDS[to]}</p></>
        ) : phase === 2 ? (
          <><p className="ey">NEW POSSIBILITY</p><p className="t sm">新しい可能性が見えてきました。</p></>
        ) : (
          <>
            <p className="ey">QUEST PROGRESS {to * 10}%</p>
            <p className="t sm">{cleared ? `「${cleared.ja}」をクリアしました。` : null}</p>
            {next ? <p className="m">NEXT QUEST｜{String(next.no).padStart(2, "0")} {next.en}・{next.ja}</p> : null}
          </>
        )}
      </div>
      <div className="dsc-fx-ctl">
        {done ? (
          <>
            {next ? <Link className="ls-btn gold" href={questHref(next.no)} data-testid="dsc-fx-next">次のクエストへ</Link> : null}
            <button type="button" className="ls-btn ghost" onClick={() => setOpen(false)} data-testid="dsc-fx-home">HOME に戻る</button>
          </>
        ) : (
          <button type="button" className="ls-btn primary" onClick={finish} data-testid="dsc-fx-skip">スキップ</button>
        )}
      </div>
    </div>
  );
}

const COMPLETE_STEPS = [1000, 2000, 2000, 2000, 1000]; // 最終クリア → 90→100 → 100% COMPLETE → BOOK → 記念カード

/** 100% COMPLETE 特別演出（約 8 秒）。replay=true は再生ボタンからの再表示（閲覧記録は付けない） */
export function CompleteFx({ onSeen, onClose, completedAt }: { onSeen?: () => Promise<unknown>; onClose?: () => void; completedAt: string | null }) {
  const [open, setOpen] = useState(true);
  const { phase, finish } = useTimeline(COMPLETE_STEPS, open);
  const marked = useRef(false);
  useEffect(() => {
    if (marked.current || !onSeen) return;
    marked.current = true;
    void onSeen();
  }, [onSeen]);
  if (!open) return null;
  const close = () => { setOpen(false); onClose?.(); };
  const done = phase >= COMPLETE_STEPS.length;
  const date = completedAt ? new Date(completedAt).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "long", day: "numeric" }) : "";
  return (
    <div className="dsc-fx complete" role="dialog" aria-modal="true" aria-label="100% COMPLETE" data-testid="dsc-complete-fx" data-phase={phase}>
      <FxImages from={9} to={10} revealed={phase >= 1} />
      <div className="dsc-fx-copy" aria-live="polite">
        {phase === 0 ? (
          <><p className="ey">QUEST 10｜PERSONAL DISCOVERY BOOK</p><p className="t">FINAL QUEST CLEAR</p></>
        ) : phase === 1 ? (
          <><p className="ey">QUEST PROGRESS</p><p className="t">90% → 100%</p></>
        ) : phase === 2 ? (
          <><p className="ey">100% COMPLETE</p><p className="t sm">自分の可能性を発見しました。</p></>
        ) : phase === 3 ? (
          <><p className="ey">PERSONAL DISCOVERY BOOK</p><p className="t sm">私の可能性発見ブック</p></>
        ) : (
          <div className="dsc-card" data-testid="dsc-memorial">
            <p className="ey">DISCOVERY COMPLETE</p>
            <p className="t sm">自分の可能性を発見しました。</p>
            {date ? <p className="m">修了日：{date}</p> : null}
            <p className="m">10 QUESTS｜100% COMPLETE</p>
          </div>
        )}
      </div>
      <div className="dsc-fx-ctl">
        {done ? (
          <>
            <Link className="ls-btn gold" href={`${BASE}/journey`}>MY DISCOVERY JOURNEY</Link>
            <button type="button" className="ls-btn ghost" onClick={close} data-testid="dsc-fx-home">HOME に戻る</button>
          </>
        ) : (
          <button type="button" className="ls-btn primary" onClick={finish} data-testid="dsc-fx-skip">スキップ</button>
        )}
      </div>
    </div>
  );
}

/** HOME から演出を起動するクライアント側の入口 */
export function DiscoveryFx({ plan, completedAt, markProgressSeen, markCompletionSeen }: {
  plan: { kind: "none" } | { kind: "clear"; from: number; to: number } | { kind: "complete"; from: number };
  completedAt: string | null;
  markProgressSeen: () => Promise<unknown>;
  markCompletionSeen: () => Promise<unknown>;
}) {
  const [replay, setReplay] = useState(false);
  const seenComplete = useCallback(async () => { await markProgressSeen(); await markCompletionSeen(); }, [markProgressSeen, markCompletionSeen]);
  return (
    <>
      {plan.kind === "clear" ? <QuestClearFx from={plan.from} to={plan.to} onSeen={markProgressSeen} /> : null}
      {plan.kind === "complete" ? <CompleteFx onSeen={seenComplete} completedAt={completedAt} /> : null}
      {completedAt && plan.kind !== "complete" ? (
        <p className="dsc-replay">
          <button type="button" className="ls-btn ghost small" onClick={() => setReplay(true)} data-testid="dsc-replay">修了演出をもう一度見る</button>
        </p>
      ) : null}
      {replay ? <CompleteFx completedAt={completedAt} onClose={() => setReplay(false)} /> : null}
    </>
  );
}
