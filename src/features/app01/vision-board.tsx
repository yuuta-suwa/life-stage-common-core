"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { messageFor } from "@/lib/errors";
import { saveVisionWorkspace, visionImageOp, type VisionOp } from "@/app/apps/APP01/vision-actions";
import type { VisionImage } from "./logic";
import {
  FEELING_OPTIONS, MAX_VISION_IMAGES, REFERENCE_OPTIONS, SCENE_OPTIONS, SELF_OPTIONS, SIZE_OPTIONS, STYLE_OPTIONS,
  VISION_ACCEPT, VISION_MAX_BYTES, WHO_OPTIONS, buildVisionPrompt, type Desire, type VisionInputs,
} from "./v2";

const CHATGPT_URL = "https://chatgpt.com/";
/** 同じ画面の「完成画像を登録」に、いま表示中のプロンプトを渡す（生成時の指示文として画像と一緒に保存） */
const currentPrompt: Record<string, string> = {};
type Save = "idle" | "saving" | "saved" | "error";

function Chips({ options, value, onChange, single }: { options: readonly string[]; value: string[]; onChange: (v: string[]) => void; single?: boolean }) {
  return (
    <div className="v2-chips">
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <button key={o} type="button" className="v2-chip" aria-pressed={on}
            onClick={() => onChange(single ? (on ? [] : [o]) : on ? value.filter((x) => x !== o) : [...value, o])}>{o}</button>
        );
      })}
    </div>
  );
}

function Q(props: { label: string; why: string; optional?: boolean; children: React.ReactNode; id?: string }) {
  return (
    <div className="v2-q" id={props.id}>
      <span className="lbl">{props.label}{props.optional ? <span className="opt">任意・未入力でも大丈夫です</span> : null}</span>
      <p className="why">{props.why}</p>
      {props.children}
    </div>
  );
}

/** STEP02〜05：未来のイメージ具体化 → 本人の表現 → プロンプト作成 → ChatGPT へ */
export function VisionAssist(props: {
  desire: Desire; initialInputs: VisionInputs; initialPrompt: string; savedAt: string | null;
}) {
  const { desire } = props;
  const storeKey = `ls-app01-vision-${desire.id}`;
  const [inputs, setInputs] = useState<VisionInputs>(props.initialInputs);
  const auto = useMemo(() => buildVisionPrompt(desire, inputs), [desire, inputs]);
  // 本人が編集したプロンプトは、入力を変えても勝手に上書きしない
  const [custom, setCustom] = useState<string | null>(props.initialPrompt && props.initialPrompt !== buildVisionPrompt(desire, props.initialInputs) ? props.initialPrompt : null);
  const prompt = custom ?? auto;
  const [save, setSave] = useState<Save>("idle");
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);
  const dirty = useRef(false);
  const latest = useRef({ inputs, prompt });
  const area = useRef<HTMLTextAreaElement>(null);

  // 通信が切れても入力を失わない：端末にも控えを残し、サーバーより新しければ復元する
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storeKey);
      if (!raw) return;
      const local = JSON.parse(raw) as { at: number; inputs: VisionInputs; prompt: string | null };
      const server = props.savedAt ? Date.parse(props.savedAt) : 0;
      if (local.at > server + 1000) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- 端末の控えはマウント後にしか読めない
        setInputs(local.inputs);
        setCustom(local.prompt);
        dirty.current = true;
      }
    } catch { /* 控えが読めない環境ではサーバーの内容を使う */ }
  }, [storeKey, props.savedAt]);

  const persist = useCallback(async () => {
    setSave("saving");
    const r = await saveVisionWorkspace(desire.id, latest.current.inputs, latest.current.prompt).catch(() => ({ ok: false as const, code: "NETWORK" }));
    if (r.ok) { dirty.current = false; setSave("saved"); } else setSave("error");
    return r.ok;
  }, [desire.id]);

  useEffect(() => {
    latest.current = { inputs, prompt };
    currentPrompt[desire.id] = prompt;
    if (!dirty.current) return;
    try { window.localStorage.setItem(storeKey, JSON.stringify({ at: Date.now(), inputs, prompt: custom })); } catch { /* 無視 */ }
    const t = setTimeout(() => void persist(), 900);
    return () => clearTimeout(t);
  }, [inputs, prompt, custom, persist, storeKey, desire.id]);

  useEffect(() => {
    const flush = () => { if (dirty.current) void persist(); };
    const onHide = () => { if (document.visibilityState === "hidden") flush(); };
    document.addEventListener("visibilitychange", onHide);
    return () => { document.removeEventListener("visibilitychange", onHide); flush(); };
  }, [persist]);

  const set = <K extends keyof VisionInputs>(k: K, v: VisionInputs[K]) => { dirty.current = true; setInputs((x) => ({ ...x, [k]: v })); };

  async function copy() {
    setCopied(null);
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied("ok");
    } catch {
      // コピーできない端末では、文章を選択状態にして手動コピーを案内する
      area.current?.focus();
      area.current?.select();
      setCopied("fail");
    }
    if (dirty.current) void persist();
  }

  const noPerson = inputs.self === "none";

  return (
    <div className="v2-assist">
      <div style={{ display: "grid", gap: 12 }}>
        <p className="v2-eyebrow">STEP02｜未来のイメージを具体化する</p>
        <Q label="叶えたい願望" why="LEVEL01 であなたが登録した願望です（変更は LEVEL01 で行えます）。">
          <p className="ls-serif" style={{ margin: 0, fontSize: 17, color: "var(--ls-navy)" }}>{desire.summary}</p>
        </Q>
        <Q label="いつ実現していますか？" why="時期があると、季節や年齢感など未来の場面が具体的になります。" optional>
          <input type="text" maxLength={100} placeholder="例：2030年の春／5年後" value={inputs.when ?? ""} onChange={(e) => set("when", e.target.value)} />
        </Q>
        <Q label="願望が叶った瞬間、あなたはどこにいますか？" why="場所が決まると、画像の背景がはっきりします。" optional>
          <Chips options={SCENE_OPTIONS} value={inputs.scene ?? []} onChange={(v) => set("scene", v)} />
          <input type="text" maxLength={500} placeholder="その他・具体的な場所（例：海の見えるテラス）" value={inputs.scene_note ?? ""} onChange={(e) => set("scene_note", e.target.value)} />
        </Q>
        {!noPerson ? (
          <Q label="誰といますか？" why="一緒にいる人を選ぶと、その場面の温かさが伝わります。" optional>
            <Chips options={WHO_OPTIONS} value={inputs.who ?? []} onChange={(v) => set("who", v)} />
          </Q>
        ) : null}
        <Q label="何をしていますか？" why="動きのある場面にすると、毎日見返したくなる画像になります。" optional>
          <textarea rows={2} maxLength={500} placeholder="例：家族と夕食を囲み、旅の計画を話している" value={inputs.action ?? ""} onChange={(e) => set("action", e.target.value)} />
        </Q>
        <Q label="その瞬間、どのような感情を感じていますか？" why="感情を伝えると、光や表情の雰囲気に反映されます（複数選べます）。" optional>
          <Chips options={FEELING_OPTIONS} value={inputs.feelings ?? []} onChange={(v) => set("feelings", v)} />
          <input type="text" maxLength={500} placeholder="その他の気持ち" value={inputs.feeling_note ?? ""} onChange={(e) => set("feeling_note", e.target.value)} />
        </Q>
        <Q label="ビジュアル表現" why="写真風にすると現実感が、イラストにすると柔らかな印象になります。" optional>
          <Chips single options={STYLE_OPTIONS.map((s) => s.label)} value={STYLE_OPTIONS.filter((s) => s.value === inputs.style).map((s) => s.label)}
            onChange={(v) => set("style", STYLE_OPTIONS.find((s) => s.label === v[0])?.value ?? "")} />
        </Q>
        <Q label="画像サイズ（使う場所）" why="毎日見る端末に合わせると、きれいに表示できます。" optional>
          <select value={inputs.size ?? ""} onChange={(e) => set("size", e.target.value)} aria-label="画像サイズ">
            <option value="">選択しない</option>
            {SIZE_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          {inputs.size === "free" ? <input type="text" maxLength={100} style={{ marginTop: 8 }} placeholder="例：横長 3:2" value={inputs.size_note ?? ""} onChange={(e) => set("size_note", e.target.value)} /> : null}
        </Q>

        <p className="v2-eyebrow" style={{ marginTop: 8 }}>STEP03｜本人の表現方法を選ぶ</p>
        <Q label="あなた自身をどう表現しますか？" why="自分が未来を体験している画像にすると、実現したときの気持ちを感じやすくなります。" optional>
          <div style={{ display: "grid", gap: 6 }}>
            {SELF_OPTIONS.map((o) => (
              <label key={o.value} className="check"><input type="radio" name="self" checked={inputs.self === o.value} onChange={() => set("self", o.value)} /> {o.label}</label>
            ))}
          </div>
          {inputs.self === "free" ? <textarea rows={2} maxLength={500} style={{ marginTop: 8 }} placeholder="例：家族の笑顔を中心に、私は少し後ろから見守っている" value={inputs.self_note ?? ""} onChange={(e) => set("self_note", e.target.value)} /> : null}
        </Q>
        <Q label="ChatGPT に添付する参考画像" why="写真の添付は、あなたが ChatGPT 上で行います。APP01 に写真を保存したり、外部へ送ったりはしません。" optional>
          <Chips options={REFERENCE_OPTIONS.filter((r) => !(noPerson && r === "本人写真"))} value={inputs.refs ?? []} onChange={(v) => set("refs", v)} />
          <p className="ls-small ls-sub" style={{ margin: 0 }}>家族や友人など第三者の写真は、本人の許可がある場合だけ使ってください。</p>
        </Q>
        <Q label="追加条件" why="色合い・季節・服装など、こだわりがあれば自由に書いてください。" optional>
          <textarea rows={2} maxLength={1000} value={inputs.extra ?? ""} onChange={(e) => set("extra", e.target.value)} />
        </Q>
      </div>

      <div className="v2-sticky" style={{ display: "grid", gap: 12 }}>
        <p className="v2-eyebrow">STEP04｜画像生成プロンプト</p>
        <div className="v2-q">
          <span className="lbl">ChatGPT に貼り付ける文章</span>
          <p className="why">入力内容から自動で作成しています。自由に書き換えられます。{custom !== null ? "（編集済み）" : ""}</p>
          <textarea ref={area} className="v2-prompt" value={prompt} aria-label="画像生成プロンプト" data-testid="a1-vision-prompt"
            onChange={(e) => { dirty.current = true; setCustom(e.target.value); }} />
          {custom !== null ? <button type="button" className="ls-btn ghost" style={{ marginTop: 8 }} onClick={() => { dirty.current = true; setCustom(null); }}>入力内容から作り直す</button> : null}
          <p className="v2-save" role="status" aria-live="polite">
            {save === "saving" ? "保存中…" : save === "saved" ? "✓ 入力内容を保存しました（ChatGPT に移動しても失われません）" : save === "error" ? "保存できませんでした。この端末に控えを残しています。" : "入力すると自動で保存します"}
            {save === "error" ? <button type="button" className="ls-btn ghost" style={{ marginLeft: 8 }} onClick={() => void persist()}>再試行</button> : null}
          </p>
        </div>
        <p className="v2-eyebrow">STEP05｜ChatGPT で画像を生成する</p>
        <div className="v2-q">
          <div className="v2-actions" style={{ marginTop: 0 }}>
            <button type="button" className="ls-btn gold" onClick={() => void copy()} data-testid="a1-vision-copy">プロンプトをコピー</button>
            <a className="ls-btn primary" href={CHATGPT_URL} target="_blank" rel="noopener noreferrer" onClick={() => { if (dirty.current) void persist(); }}>ChatGPT を開く ↗</a>
            <a className="ls-btn ghost" href="#a1-vision-howto">画像生成の方法を見る</a>
            <a className="ls-btn ghost" href="#a1-vision-register">完成画像を登録</a>
          </div>
          {copied === "ok" ? <div className="notice ok" role="status" style={{ marginTop: 10 }}>コピーしました</div> : null}
          {copied === "fail" ? <div className="notice warn" role="status" style={{ marginTop: 10 }}>自動でコピーできませんでした。上の文章を選択した状態にしたので、長押し（または Ctrl+C／⌘+C）でコピーしてください。</div> : null}
          <details id="a1-vision-howto" style={{ marginTop: 12 }}>
            <summary><b>画像生成の方法</b></summary>
            <ol className="v2-guide" style={{ marginTop: 8 }}>
              <li>「プロンプトをコピー」を押します。</li>
              <li>「ChatGPT を開く」を押します（アプリが開かない場合は、ブラウザ版の ChatGPT が開きます）。</li>
              <li>必要に応じて、本人写真や参考画像を ChatGPT の入力欄に添付します。</li>
              <li>プロンプトを貼り付けて送信し、画像を生成します。</li>
              <li>完成した画像を端末に保存します（iPhone・iPad は画像を長押し→「写真に保存」、Mac は右クリック→「画像を保存」）。</li>
              <li>APP01 に戻り、この画面の「完成画像を登録」から画像を選びます。</li>
            </ol>
            <p className="ls-small ls-sub">画像の仕上がりは ChatGPT の生成機能によります。生成できる枚数などは、お使いの ChatGPT の契約・利用状況によって異なります。</p>
          </details>
        </div>
      </div>
    </div>
  );
}

function useImageOps(initial: VisionImage[]) {
  const router = useRouter();
  const [images, setImages] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const run = async (op: VisionOp, okText?: string) => {
    setBusy(true); setMsg(null);
    const r = await visionImageOp(op).catch(() => ({ ok: false as const, code: "NETWORK" }));
    setBusy(false);
    if (r.ok) {
      if (r.images) setImages(r.images);
      if (okText) setMsg({ kind: "ok", text: okText });
      router.refresh();
    } else setMsg({ kind: "error", text: `${messageFor(r.code).ja}（登録済みの画像と回答はそのまま保持されています）` });
    return r.ok;
  };
  return { images, setImages, busy, setBusy, msg, setMsg, run };
}

/** STEP06：完成画像の登録・管理（願望ごと） */
export function VisionImages(props: {
  userId: string; desire: Desire; images: VisionImage[]; urls: Record<string, string>; total: number; prompt: string;
}) {
  const { images, busy, setBusy, msg, setMsg, run } = useImageOps(props.images);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [zoom, setZoom] = useState<VisionImage | null>(null);
  const [supabase] = useState(() => createClient());
  const mine = images.filter((i) => i.desire_id === props.desire.id || (!i.desire_id && props.images.some((p) => p.key === i.key)));
  mine.sort((a, b) => Number(Boolean(b.main)) - Number(Boolean(a.main)));
  const src = (k: string) => previews[k] ?? props.urls[k] ?? "";

  async function upload(file: File) {
    setMsg(null);
    if (!(VISION_ACCEPT as readonly string[]).includes(file.type)) return setMsg({ kind: "error", text: "PNG・JPEG・WebP の画像を選んでください。" });
    if (file.size > VISION_MAX_BYTES) return setMsg({ kind: "error", text: "10MB 以下の画像を選んでください。" });
    if (props.total + (images.length - props.images.length) >= MAX_VISION_IMAGES) return setMsg({ kind: "error", text: messageFor("VISION_LIMIT").ja });
    // 画像として読み込めるか確認（元画像は縮小せずそのまま保存）
    const url = URL.createObjectURL(file);
    const okImage = await new Promise<boolean>((res) => { const im = new Image(); im.onload = () => res(im.naturalWidth > 0); im.onerror = () => res(false); im.src = url; });
    if (!okImage) { URL.revokeObjectURL(url); return setMsg({ kind: "error", text: "画像を読み込めませんでした。別の画像を選んでください。" }); }
    setBusy(true);
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const key = `${props.userId}/APP01/vision/${crypto.randomUUID().replace(/-/g, "")}.${ext}`;
    const { error } = await supabase.storage.from("user-files").upload(key, file, { contentType: file.type, upsert: false });
    if (error) { setBusy(false); return setMsg({ kind: "error", text: "画像を保存できませんでした。通信を確認して再試行してください（登録済みの画像はそのままです）。" }); }
    setPreviews((p) => ({ ...p, [key]: url }));
    const ok = await run({ type: "add", key, desire_id: props.desire.id, prompt: (currentPrompt[props.desire.id] ?? props.prompt).slice(0, 1500) }, "画像を登録しました");
    if (!ok) await supabase.storage.from("user-files").remove([key]);
  }

  return (
    <section id="a1-vision-register" className="v2-section" aria-labelledby="a1-reg">
      <p className="v2-eyebrow">STEP06｜完成画像を APP01 に登録する</p>
      <h2 id="a1-reg" className="v2-h2"><b>MY IMAGES</b><span>この願望の画像（{mine.length} 枚）</span></h2>
      <div className="v2-upload">
        <label className="ls-btn primary" style={{ cursor: busy ? "wait" : "pointer", justifySelf: "start" }}>
          {busy ? "保存中…" : "＋ 写真ライブラリ・ファイルから登録"}
          <input type="file" accept={VISION_ACCEPT.join(",")} hidden disabled={busy} data-testid="a1-vision-file"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
        </label>
        <p className="ls-small ls-sub" style={{ margin: 0 }}>PNG・JPEG・WebP、1枚 10MB まで、ビジョンボード全体で {MAX_VISION_IMAGES} 枚まで。画像は非公開で保存され、本人だけが表示できます。元の画質のまま保存します。</p>
        {msg ? <div className={`notice ${msg.kind === "ok" ? "ok" : "error"}`} role="status">{msg.text}</div> : null}
      </div>
      {mine.length ? (
        <div className="v2-gallery" style={{ marginTop: 14 }}>
          {mine.map((img, i) => (
            <div key={img.key} className={`v2-img${img.main ? " main" : ""}`} data-testid="a1-vision-img">
              <button type="button" className="zoom" onClick={() => setZoom(img)} aria-label="拡大表示">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src(img.key)} alt={img.caption || props.desire.name} loading="lazy" />
              </button>
              <div className="b">
                {img.main ? <span className="v2-pill gold" style={{ justifySelf: "start" }}>メイン画像</span> : null}
                <input type="text" maxLength={200} defaultValue={img.caption ?? ""} placeholder="キャプション（例：海辺の家で家族と）" aria-label="キャプション"
                  onBlur={(e) => { if (e.target.value !== (img.caption ?? "")) void run({ type: "update", key: img.key, fields: { caption: e.target.value } }, "キャプションを保存しました"); }} />
                <span className="ls-small ls-sub">{img.added_at ? `登録：${new Date(img.added_at).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" })}` : "登録日：—"}</span>
                <div className="tools">
                  {!img.main ? <button type="button" className="ls-btn ghost" disabled={busy} onClick={() => void run({ type: "main", key: img.key }, "メイン画像にしました")}>メインにする</button> : null}
                  <button type="button" className="ls-btn ghost" disabled={busy || i === 0} onClick={() => void run({ type: "move", key: img.key, dir: -1 })} aria-label="前へ">←</button>
                  <button type="button" className="ls-btn ghost" disabled={busy || i === mine.length - 1} onClick={() => void run({ type: "move", key: img.key, dir: 1 })} aria-label="後ろへ">→</button>
                  {src(img.key) ? <a className="ls-btn ghost" href={src(img.key)} download target="_blank" rel="noopener noreferrer">保存</a> : null}
                  <button type="button" className="ls-btn ghost" style={{ color: "#a33" }} disabled={busy}
                    onClick={() => { if (window.confirm("この画像を削除します。よろしいですか？（他の画像・回答は削除されません）")) void run({ type: "remove", key: img.key }, "画像を削除しました"); }}>削除</button>
                </div>
                {img.prompt ? <details><summary className="ls-small">生成時の指示文</summary><pre style={{ whiteSpace: "pre-wrap", fontSize: 12, margin: "6px 0 0" }}>{img.prompt}</pre></details> : null}
              </div>
            </div>
          ))}
        </div>
      ) : <p className="ls-sub" style={{ marginTop: 12 }}>まだこの願望の画像はありません。ChatGPT で生成した画像を登録しましょう。</p>}
      {zoom ? (
        <div className="v2-lightbox" role="dialog" aria-modal="true" aria-label="画像の拡大表示" onClick={() => setZoom(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src(zoom.key)} alt={zoom.caption || props.desire.name} />
          <div className="bar"><button type="button" className="ls-btn primary" onClick={() => setZoom(null)}>閉じる</button></div>
        </div>
      ) : null}
    </section>
  );
}

/** 願望に紐づいていない画像（願望の削除・旧データ）。無断で削除せず、再紐づけ・保持・削除を選べる */
export function UnlinkedImages(props: { images: VisionImage[]; urls: Record<string, string>; desires: Desire[] }) {
  const { images, busy, msg, run } = useImageOps(props.images);
  const visible = images.filter((i) => props.images.some((p) => p.key === i.key) && !props.desires.some((d) => d.id === i.desire_id));
  if (!visible.length) return msg ? <div className={`notice ${msg.kind}`}>{msg.text}</div> : null;
  return (
    <section className="v2-section" aria-labelledby="a1-unlinked">
      <h2 id="a1-unlinked" className="v2-h2"><b>OTHER IMAGES</b><span>願望が設定されていない画像（{visible.length} 枚）</span></h2>
      <p className="ls-small ls-sub">願望を選んで紐づけるか、このまま保持できます。削除は本人が選んだときだけ行います。</p>
      {msg ? <div className={`notice ${msg.kind === "ok" ? "ok" : "error"}`} role="status">{msg.text}</div> : null}
      <div className="v2-gallery">
        {visible.map((img) => (
          <div key={img.key} className="v2-img">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <div className="zoom" style={{ aspectRatio: "4 / 3", background: "#eef2f7" }}><img src={props.urls[img.key] ?? ""} alt={img.caption || "ビジョン画像"} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></div>
            <div className="b">
              {img.desire ? <span className="ls-small">以前の願望：{img.desire}</span> : null}
              <select aria-label="紐づける願望" defaultValue="" disabled={busy}
                onChange={(e) => { if (e.target.value) void run({ type: "update", key: img.key, fields: { desire_id: e.target.value } }, "願望に紐づけました"); }}>
                <option value="">願望を選んで紐づける</option>
                {props.desires.map((d) => <option key={d.id} value={d.id}>{d.priority ? `★${d.priority} ` : ""}{d.name}</option>)}
              </select>
              <button type="button" className="ls-btn ghost" style={{ color: "#a33" }} disabled={busy}
                onClick={() => { if (window.confirm("この画像を削除します。よろしいですか？")) void run({ type: "remove", key: img.key }, "画像を削除しました"); }}>削除</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** MY FUTURE MODE の全画面表示 */
export function FullscreenButton({ target }: { target: string }) {
  return (
    <button type="button" className="ls-btn ghost" onClick={() => {
      const el = document.getElementById(target);
      if (el?.requestFullscreen) void el.requestFullscreen().catch(() => undefined);
    }}>全画面で見る</button>
  );
}

export function BackToBoard() {
  return <Link className="ls-btn ghost" href="/apps/APP01/vision">← 願望一覧へ戻る</Link>;
}
