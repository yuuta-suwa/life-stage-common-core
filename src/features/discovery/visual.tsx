"use client";
import { useEffect, useRef, useState } from "react";
import { IMAGE_SIZE, altOf, imageSrcSet, imageUrl, percentOf } from "./progress";

const SIZES = "(max-width: 700px) 100vw, 960px";

/**
 * 進捗ビジュアル（4:3 の枠に収める。引き伸ばし・文字の切れはなし）。
 * 画像に進捗率が描かれているため数値は重ねない。数値は読み上げ用テキストとして持つ。
 * 読み込みに失敗したときは、別の段階の画像に差し替えず、進捗率を文字で表示する。
 */
export function ProgressVisual({ level, prefetchLevel = null, priority = true, className = "" }: { level: number; prefetchLevel?: number | null; priority?: boolean; className?: string }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // 表示準備（ハイドレーション）より前に読み込みが失敗した場合も文字表示に切り替える
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);
  // 次の段階の画像だけを、表示が落ち着いてから低優先で事前読み込み（11 枚すべては読まない）
  useEffect(() => {
    if (prefetchLevel === null) return;
    const run = () => {
      const img = new Image();
      img.decoding = "async";
      img.sizes = SIZES;
      img.srcset = imageSrcSet(prefetchLevel);
      img.src = imageUrl(prefetchLevel);
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(run);
    else window.setTimeout(run, 1200);
  }, [prefetchLevel]);
  return (
    <figure className={`dsc-visual ${className}`} data-testid="dsc-visual" data-level={level} data-failed={failed ? "1" : "0"}>
      {failed ? (
        <div className="dsc-visual-fallback" role="img" aria-label={altOf(level)} data-testid="dsc-visual-fallback">
          <span className="pct">{percentOf(level)}<small>%</small></span>
          <span className="cap">{level === 10 ? "COMPLETE" : "QUEST PROGRESS"}</span>
          <span className="note">画像を表示できませんでした（進捗の記録には影響ありません）</span>
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- 権限確認付きルートから配信するため next/image の最適化は使わない
        <img
          ref={ref}
          src={imageUrl(level)}
          srcSet={imageSrcSet(level)}
          sizes={SIZES}
          width={IMAGE_SIZE.width}
          height={IMAGE_SIZE.height}
          alt={altOf(level)}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          loading={priority ? "eager" : "lazy"}
          onError={() => setFailed(true)}
        />
      )}
      <figcaption className="sr-only">進捗率 {percentOf(level)}%</figcaption>
    </figure>
  );
}
