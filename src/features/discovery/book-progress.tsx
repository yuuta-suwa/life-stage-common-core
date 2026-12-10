import { QUESTS, percentOf } from "./progress";

/**
 * 進捗ビジュアル｜10 区画の本（APP02 Visual Design Master Ver.4.0 §09）。
 * - 背景は「白紙の本」の写真 1 枚だけ（発注者提供の 0% 素材の本と机の部分。焼き込まれた旧名称は切り取って使わない）。
 * - 各区画の文字・完了マーク・進捗率・バーは実データから HTML で描画する（画像に答えを焼き込まない）。
 * - 区画は工程番号に結び付ける：完了記録のある工程だけを埋める。区画 10 は正式修了（completed_at）後だけ。
 * - 進捗率は表示段階（displayLevel）と一致させる。100% と COMPLETE は正式修了後だけ。
 */

/** 白紙の本の写真上の区画位置（%）。左ページ 01〜05、右ページ 06〜10（写真の番号札の中心に合わせる） */
const CENTERS = [250, 356, 459, 565, 669, 792, 897, 1003, 1110, 1216];
const W = 1448, H = 776;

/** 区画の短い見出し（正式 10 工程の日本語名をそのまま 2 行に収める） */
const SHORT: readonly string[] = [
  "人生願望の再確認", "人生を豊かにする7つの力", "能力によって広がる未来", "私の願望と7大能力の関係", "能力習得への欲求診断",
  "現在の自分と理想の自分", "10年間の成長の可能性", "成長環境の理解", "これからの自分への意思決定", "私の可能性発見ブック",
];

const ICON: readonly string[] = [
  "M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z", // 願望
  "M12 3l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 15.4 7.2 17.9l.9-5.4L4.2 8.7l5.4-.8z", // 7 つの力
  "M3 17l6-6 4 4 8-8M15 7h6v6", // 広がる未来
  "M7 7h4v4H7zM13 13h4v4h-4zM11 9h4M9 11v4", // 関係
  "M4 20V10M10 20V4M16 20v-7M22 20H2", // 欲求診断
  "M12 2v4M12 18v4M2 12h4M18 12h4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z", // 現在地
  "M3 20l5-8 4 4 4-7 5 11z", // 10 年
  "M12 22V12M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 12c0-4 3-7 7-7 0 4-3 7-7 7z", // 成長環境
  "M5 12l4 4L19 6", // 意思決定
  "M4 5h7v14H4zM13 5h7v14h-7z", // BOOK
];

export type BookState = {
  /** 完了記録のある工程番号 */
  cleared: readonly number[];
  /** 表示段階（0〜10）。10 は正式修了後だけ */
  level: number;
  /** 演出で新しく現れる区画 */
  reveal?: number | null;
  /** 区画 n の完了日（表示用） */
  dates?: Record<number, string | null>;
  /** 区画 n の短い要約（本人の保存済み回答から作ったもの） */
  notes?: Record<number, string>;
};

const fmt = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric" }) : "");

export function sectionFilled(no: number, s: Pick<BookState, "cleared" | "level">) {
  return no === 10 ? s.level === 10 : s.cleared.includes(no) && no <= 9;
}

export function BookProgress({ cleared, level, reveal = null, dates = {}, notes = {}, compact = false }: BookState & { compact?: boolean }) {
  const pct = percentOf(level);
  const complete = level === 10;
  return (
    <figure className={`bk${complete ? " complete" : ""}${compact ? " compact" : ""}`} data-testid="dsc-visual" data-level={level} data-failed="0"
      style={{ "--dawn": String(0.15 + level * 0.085) } as React.CSSProperties}>
      <header className="bk-head">
        <p className="bk-brand">LIFE STAGE｜THE EXPANSION OF MY LIFE</p>
        <p className="bk-title">PERSONAL DISCOVERY BOOK</p>
        <p className="bk-sub">私の可能性発見ブック</p>
        <div className="bk-meter" role="img" aria-label={`進捗 ${pct}%（${cleared.filter((n) => sectionFilled(n, { cleared, level })).length} / 10 区画）`}>
          <span className="bk-pct">PROGRESS <b>{pct}%</b>{complete ? <i>COMPLETE</i> : null}</span>
          <span className="bk-bar"><span style={{ width: `${pct}%` }} /></span>
        </div>
      </header>
      <div className="bk-stage">
        <picture>
          <source media="(max-width: 700px)" srcSet="/app02/book/book-960.webp" />
          <img src="/app02/book/book-1448.webp" width={W} height={H} alt="" aria-hidden="true" decoding="async" fetchPriority="high" />
        </picture>
        <span className="bk-dawn" aria-hidden="true" />
        <ol className="bk-sections" aria-label="10 の区画">
          {QUESTS.map((q, i) => {
            const filled = sectionFilled(q.no, { cleared, level });
            const waiting = q.no === 10 && cleared.includes(10) && !complete;
            return (
              <li key={q.no} data-no={q.no} data-filled={filled ? "1" : "0"}
                className={`${filled ? "on" : ""}${reveal === q.no ? " reveal" : ""}`}
                style={{ left: `${((CENTERS[i] - 50) / W) * 100}%`, width: `${(100 / W) * 100}%`, top: "21%", height: "50%" } as React.CSSProperties}>
                <span className="sr-only">{String(q.no).padStart(2, "0")} {q.ja}：{filled ? "完成" : waiting ? "修了の確認待ち" : "白紙"}</span>
                {filled ? (
                  <span className="ink" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={ICON[i]} /></svg>
                    <b>{SHORT[i]}</b>
                    <small>{q.en}</small>
                    {notes[q.no] ? <q className="nt">{notes[q.no]}</q> : null}
                    <em>✓ CLEAR{dates[q.no] ? ` ${fmt(dates[q.no])}` : ""}</em>
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
        {complete ? <span className="bk-seal" aria-hidden="true">EXPANSION<br />COMPLETE</span> : null}
      </div>
      <figcaption className="sr-only">進捗率 {pct}%</figcaption>
    </figure>
  );
}
