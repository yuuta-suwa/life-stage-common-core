import Link from "next/link";
import { CATHEDRAL, CATHEDRAL_PROVISIONAL, cathedralSrc } from "./cathedral";

/**
 * 大聖堂の画像（現在の段階を優先読み込み。次の段階は prefetch、それ以外は読み込まない）。
 * 画像の引き伸ばしを避けるため、仮素材の間は表示幅に上限を設け、周囲は同じ画像のぼかしで埋める。
 */
export function CathedralFigure({ level, priority, prefetchNext, className = "", muted }: {
  level: number; priority?: boolean; prefetchNext?: boolean; className?: string; muted?: boolean;
}) {
  const info = CATHEDRAL[level];
  return (
    <figure className={`cth-fig${CATHEDRAL_PROVISIONAL ? " provisional" : ""}${muted ? " muted" : ""} ${className}`} data-level={level}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 背景のぼかし（装飾） */}
      <img className="cth-back" src={cathedralSrc(level)} alt="" aria-hidden="true" loading={priority ? "eager" : "lazy"} decoding="async" />
      {/* eslint-disable-next-line @next/next/no-img-element -- 静的 WebP（画像最適化サーバー不使用・費用 0） */}
      <img className="cth-img" src={cathedralSrc(level)} alt={`${info.pct}%：${info.alt}`} loading={priority ? "eager" : "lazy"}
        decoding="async" fetchPriority={priority ? "high" : undefined} width={576} height={432} />
      {CATHEDRAL_PROVISIONAL ? <span className="cth-prov">仮素材（参考画像から切り出し・低解像度）</span> : null}
      {prefetchNext && level < 10 ? <link rel="prefetch" as="image" href={cathedralSrc(level + 1)} /> : null}
    </figure>
  );
}

/** HOME 上部の QUEST PROGRESS（人生設計の大聖堂） */
export function CathedralProgress({ count, xp, next, completed, recheck, error }: {
  count: number; xp: number; next?: { no: number; title: string } | null; completed?: boolean; recheck?: number; error?: boolean;
}) {
  if (error) {
    return (
      <section className="cth-hero" data-testid="a1-cathedral" data-state="error">
        <div className="cth-copy">
          <p className="cth-ey">QUEST PROGRESS｜人生設計の大聖堂</p>
          <p className="cth-msg">進捗を読み込めませんでした。時間をおいて再読み込みしてください（記録は消えていません）。</p>
        </div>
      </section>
    );
  }
  const info = CATHEDRAL[count];
  return (
    <section className="cth-hero" data-testid="a1-cathedral" data-level={count} aria-labelledby="cth-title">
      <div className="cth-head">
        <p className="cth-ey">APP01｜THE FINAL DISCOVERY　<span>YOUR LIFE. YOUR QUEST.</span></p>
        {completed ? <h2 id="cth-title" className="cth-h">THE CATHEDRAL OF MY LIFE<small>人生設計の大聖堂</small></h2>
          : <h1 id="cth-title" className="cth-h">THE CATHEDRAL OF MY LIFE<small>人生設計の大聖堂</small></h1>}
      </div>
      <CathedralFigure level={count} priority prefetchNext={!completed} />
      <div className="cth-copy">
        <div className="cth-stats">
          <p className="cth-pct" data-testid="a1-cathedral-pct">{info.pct}<small>%</small></p>
          <div className="cth-meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={info.pct} aria-label="建築進捗率"><i style={{ width: `${info.pct}%` }} /></div>
          <ul className="cth-kv">
            <li><b>{count} / 10</b> STAGES CLEAR</li>
            <li><b>{xp} / 1000</b> XP</li>
            <li><span>現在の建築段階</span>{info.en}｜{info.state}</li>
            {completed ? (
              <>
                <li data-testid="a1-cathedral-done"><span>大聖堂</span>100% 完成</li>
                <li><span>人生設計</span>{recheck ? "更新中" : "完成（いつでも見直せます）"}</li>
                {recheck ? <li><span>関連項目</span>{recheck} 件の確認が必要</li> : null}
              </>
            ) : next ? <li><span>次のステージ</span>LEVEL {String(next.no).padStart(2, "0")}｜{next.title}</li> : null}
          </ul>
        </div>
        <p className="cth-msg">{info.message}</p>
        <div className="cth-actions">
          {completed ? (
            <>
              <Link className="ls-btn primary" href="/apps/APP01/book/story">MY LIFE STORY</Link>
              <Link className="ls-btn ghost" href="/apps/APP01/vision?mode=future">MY VISION BOARD</Link>
              <Link className="ls-btn ghost" href="/apps/APP01/book/blueprint">MY LIFE BLUEPRINT</Link>
            </>
          ) : next ? (
            <Link className="ls-btn primary" href={`/apps/APP01/level/${next.no}`} data-testid="a1-cathedral-next">次のクエストへ <span aria-hidden="true">→</span></Link>
          ) : null}
          <Link className="ls-btn ghost" href="/apps/APP01/quest">10ステージ一覧を見る</Link>
          <Link className="ls-btn ghost" href="/apps/APP01/cathedral" data-testid="a1-cathedral-history-link">建築の軌跡を見る</Link>
        </div>
      </div>
    </section>
  );
}
