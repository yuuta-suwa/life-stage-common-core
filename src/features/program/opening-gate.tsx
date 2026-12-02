"use client";
import { useState, useSyncExternalStore } from "react";
import { ARRIVE_PREFIX, Opening, PASS_KEY } from "./opening";

/**
 * HOME（/account）を「新しく開いた・再読み込みした」ときだけ OPENING を重ねて表示する。
 * - 判定はページ読み込み時に一度だけ実行されるインラインスクリプト（HOME が一瞬見えるのを防ぐ）。
 * - アプリ内のリンクで HOME に戻った場合はスクリプトが動かないため、表示しない。
 * - Login → Google 認証から戻った直後は、OPENING を出し直さず扉の演出の続きを 1 回だけ再生する（arrive）。
 *   印は読み取った時点で消すため、二重再生・ループにならない。
 */
const DECIDE = `(function(){var d=document.documentElement;try{var p=sessionStorage.getItem(${JSON.stringify(PASS_KEY)});if(p){sessionStorage.removeItem(${JSON.stringify(PASS_KEY)});var a=p.indexOf(${JSON.stringify(ARRIVE_PREFIX)})===0;var t=Number(a?p.slice(${ARRIVE_PREFIX.length}):p);if(Date.now()-t<600000){d.setAttribute("data-ls-opening",a?"arrive":"skip");return;}}}catch(e){}if(d.getAttribute("data-ls-opening")!=="done")d.setAttribute("data-ls-opening","show");})();`;

const read = () => document.documentElement.getAttribute("data-ls-opening");

export function OpeningGate({ dest, googleAction }: { dest: string; googleAction: (f: FormData) => Promise<void> }) {
  const [closed, setClosed] = useState(false);
  // サーバー描画では表示用の要素を出しておき（CSS で隠れている）、読み込み時の判定結果に従う
  const state = useSyncExternalStore(() => () => {}, read, () => "show");
  const open = (state === "show" || state === "arrive") && !closed;
  const done = () => {
    document.documentElement.setAttribute("data-ls-opening", "done");
    setClosed(true);
  };
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: DECIDE }} />
      {open ? (
        <div className="ls-opening-gate">
          <Opening key={state ?? "none"} mode="gate" authed dest={dest} googleAction={googleAction} onDone={done} arrive={state === "arrive"} />
        </div>
      ) : null}
    </>
  );
}
