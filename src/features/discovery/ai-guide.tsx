"use client";

import { useEffect, useState } from "react";
import { CopyButton } from "@/components/copy-button";

export type GuideData = {
  step: string;
  purpose: string;
  desires: string[];
  questions: string[];
  prompt: string;
  links: { href: string; label: string }[];
};

/**
 * AI GUIDE（Ver.5.3）：右パネル（iPad/PC）・全画面（スマホ）。
 * 有料 AI API には接続しない。本人が依頼文をコピーして普段使いの AI に貼る方式。自動送信なし。
 */
export function AiGuide({ data }: { data: GuideData }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);
  return (
    <>
      <button type="button" className="x-guide-btn" aria-expanded={open} aria-controls="x-guide" onClick={() => setOpen((v) => !v)} data-testid="dsc-guide-toggle">
        <span className="en">AI GUIDE</span><span className="ja">考えるヒント</span>
      </button>
      <aside id="x-guide" className="x-guide" data-open={open ? "1" : "0"} hidden={!open} aria-label="AI GUIDE｜考えるヒント" data-testid="dsc-guide">
        <header>
          <p className="en">AI GUIDE｜考えるヒント</p>
          <button type="button" className="x-guide-close" onClick={() => setOpen(false)} aria-label="閉じる">×</button>
        </header>
        <p className="x-guide-note" data-testid="dsc-guide-note">この欄は AI に接続していません。あなたの回答を AI が読み取ることはなく、自動で送信もしません。下の依頼文を、必要なときだけ普段お使いの AI に貼り付けて使えます。</p>
        <h3>この画面の目的</h3>
        <p><b>{data.step}</b><br />{data.purpose}</p>
        {data.desires.length ? (
          <>
            <h3>あなたが APP01 で描いた人生願望</h3>
            <ul>{data.desires.map((d) => <li key={d}>{d}</li>)}</ul>
          </>
        ) : null}
        {data.questions.length ? (
          <>
            <h3>考えるための問い</h3>
            <ol>{data.questions.map((q) => <li key={q}>{q}</li>)}</ol>
          </>
        ) : null}
        <h3>外部 AI に相談するときの依頼文（任意）</h3>
        <pre className="dsc-prompt" data-testid="dsc-guide-prompt">{data.prompt}</pre>
        <p className="dsc-ai-actions">
          <CopyButton text={data.prompt} label="依頼文をコピー" className="ls-btn gold" />
          {data.links.map((l) => <a key={l.href} className="ls-btn ghost" href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>)}
        </p>
        <p className="x-guide-note">AI の答えは参考です。あなた自身の言葉と一致する部分だけを、回答欄に書いてください。</p>
      </aside>
    </>
  );
}
