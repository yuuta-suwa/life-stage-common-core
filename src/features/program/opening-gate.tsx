"use client";
import { useState, useSyncExternalStore } from "react";
import { Opening, PASS_KEY } from "./opening";

/**
 * HOME（/account）を「新しく開いた・再読み込みした」ときだけ OPENING を重ねて表示する。
 * - 判定はページ読み込み時に一度だけ実行されるインラインスクリプト（画面が一瞬見えるのを防ぐ）。
 * - アプリ内のリンクで HOME に戻った場合はスクリプトが動かないため、表示しない。
 * - Login から Google 認証を経て戻った直後は表示しない（二重表示の防止）。
 */
const DECIDE = `(function(){var d=document.documentElement;try{var p=sessionStorage.getItem(${JSON.stringify(PASS_KEY)});if(p&&Date.now()-Number(p)<600000){sessionStorage.removeItem(${JSON.stringify(PASS_KEY)});d.setAttribute("data-ls-opening","skip");return;}}catch(e){}if(d.getAttribute("data-ls-opening")!=="done")d.setAttribute("data-ls-opening","show");})();`;

export function OpeningGate({ dest, googleAction }: { dest: string; googleAction: (f: FormData) => Promise<void> }) {
  const [closed, setClosed] = useState(false);
  // サーバー描画では表示用の要素を出しておき（CSS で隠れている）、読み込み時の判定結果に従う
  const show = useSyncExternalStore(() => () => {}, () => document.documentElement.getAttribute("data-ls-opening") === "show", () => true);
  const open = show && !closed;
  const done = () => {
    document.documentElement.setAttribute("data-ls-opening", "done");
    setClosed(true);
  };
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: DECIDE }} />
      {open ? (
        <div className="ls-opening-gate">
          <Opening mode="gate" authed dest={dest} googleAction={googleAction} onDone={done} />
        </div>
      ) : null}
    </>
  );
}
