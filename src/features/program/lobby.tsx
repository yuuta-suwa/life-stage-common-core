/**
 * HOME 上部の背景（Pattern 04）：ログイン画面と同じ「開いた本から未来が立ち上がる」絵で、入口から HOME へ世界観をつなぐ。
 * 文字は画像に焼き込まない。左側は文字が読みやすいように白いもやを重ねる。画像が読めなくても明るい背景色で表示される。
 */
export function Lobby() {
  return (
    <div className="ls-lobby" aria-hidden="true">
      <picture>
        <source type="image/avif" srcSet="/v5/book.avif 1091w, /v5/book@2.avif 2182w" sizes="(min-width: 1240px) 1200px, 100vw" />
        <img src="/v5/book.webp" srcSet="/v5/book.webp 1091w, /v5/book@2.webp 2182w" sizes="(min-width: 1240px) 1200px, 100vw" alt="" decoding="async" fetchPriority="high" />
      </picture>
      <i className="ls-lobby-veil" />
    </div>
  );
}
