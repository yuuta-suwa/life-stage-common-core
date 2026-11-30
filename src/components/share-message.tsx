"use client";
import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * 送る文章を作って、コピー・共有（LINE／メールなど端末の共有メニュー）・LINE・メールで送る（APP03 コミット送付）。
 * 文章は画面上で自由に直せる。アプリから自動送信はしない（送るのは本人の端末から）。
 */
export function ShareMessage({ initial, subject }: { initial: string; subject: string }) {
  const [text, setText] = useState(initial);
  const [copied, setCopied] = useState(false);
  // サーバー描画では false、端末が共有メニューに対応していれば true
  const canShare = useSyncExternalStore(noop, () => typeof navigator.share === "function", () => false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.getElementById("sv-share-text") as HTMLTextAreaElement | null;
      ta?.select();
      document.execCommand("copy");
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="sv-share">
      <label htmlFor="sv-share-text" className="small">送る文章（自由に直せます）</label>
      <textarea id="sv-share-text" rows={10} value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} />
      <div className="row sv-share-buttons">
        <button type="button" className="btn gold" onClick={copy}>{copied ? "コピーしました" : "文章をコピー"}</button>
        {canShare ? (
          <button type="button" className="btn" onClick={() => navigator.share({ title: subject, text }).catch(() => {})}>共有（LINE・メールなど）</button>
        ) : null}
        <a className="btn ghost" href={`https://line.me/R/share?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">LINE で送る</a>
        <a className="btn ghost" href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`}>メールで送る</a>
      </div>
      <p className="small muted">「共有」を押すと、端末の共有メニューから LINE・メールなど送り先のアプリを選べます。うまく開かないときは「文章をコピー」して、LINE やメールに貼り付けてください。</p>
    </div>
  );
}
