import { a0Src, a0SrcSet, type A0Photo } from "./photos";

/**
 * APP00 ビジュアル Ver.2.1 の共通部品。写真はリアル基調、操作部分はシンプルな UI のまま。
 * 文字は写真に焼き込まず HTML で重ねる。
 */

/** 写真（標準と高精細を端末で選択。遅延読み込み） */
export function A0Pic({ photo, sizes, className, priority }: { photo: A0Photo; sizes: string; className?: string; priority?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- 静的 WebP を srcset で出し分け（画像最適化サーバー不使用・費用 0）
    <img className={className} src={a0Src(photo)} srcSet={a0SrcSet(photo)} sizes={sizes} alt={photo.alt}
      loading={priority ? "eager" : "lazy"} decoding="async" fetchPriority={priority ? "high" : undefined}
      style={photo.pos ? { objectPosition: photo.pos } : undefined} />
  );
}

/** 映画のタイトルカードのようなキービジュアル（写真＋下側の陰影＋白文字） */
export function CineHero({ photo, eyebrow, title, sub, children, tall, testId }: {
  photo: A0Photo; eyebrow?: React.ReactNode; title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode; tall?: boolean; testId?: string;
}) {
  return (
    <section className={`a0-cine${tall ? " tall" : ""}`} data-testid={testId}>
      <A0Pic photo={photo} sizes="(min-width: 1000px) 980px, 100vw" className="bg" priority />
      <div className="shade" aria-hidden="true" />
      <div className="copy">
        {eyebrow ? <p className="ey">{eyebrow}</p> : null}
        <div className="t">{title}</div>
        {sub ? <div className="s">{sub}</div> : null}
        {children}
      </div>
    </section>
  );
}
