/**
 * HOME 上部の背景（Ver.4.0）：扉が開いた先の明るいロビー（ログイン画面の絵コンテ コマ 4 を高画質化したもの）。
 * 文字は画像に焼き込まない。左側は文字が読みやすいように白いもやを重ねる。画像が読めなくても明るい背景色で表示される。
 */
export function Lobby() {
  return (
    <div className="ls-lobby" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/v4/f4.webp" srcSet="/v4/f4.webp 1106w, /v4/f4@2.webp 2212w" sizes="(min-width: 1240px) 1200px, 100vw" alt="" decoding="async" fetchPriority="high" />
      <i className="ls-lobby-veil" />
    </div>
  );
}
