/**
 * 地平線の風景（空・朝日・光・山並み・雲海）。素材は自作の WebP（scripts/visuals）。
 * 画像が読み込めなくても、背景のグラデーションで明るい空が表示される。文字は画像に焼き込まない。
 */
export function Horizon({ rays = true }: { rays?: boolean }) {
  return (
    <div className="ls-horizon" aria-hidden="true">
      <i className="ls-sky" />
      <i className="ls-sun" />
      {rays ? <i className="ls-rays" /> : null}
      <i className="ls-mountains" />
      <i className="ls-clouds" />
      <i className="ls-veil" />
    </div>
  );
}
