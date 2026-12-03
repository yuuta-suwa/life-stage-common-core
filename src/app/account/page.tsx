import Link from "next/link";
import { CopyButton } from "@/components/copy-button";
import { signInWithGoogle } from "@/app/auth/actions";
import { programFonts } from "@/features/program/fonts";
import { ProgramHeader } from "@/features/program/header";
import { Lobby } from "@/features/program/lobby";
import { OpeningGate } from "@/features/program/opening-gate";
import { APP_ART, AppArt } from "@/features/program/app-art";
import { loadJourney, progressPercent, type AppProgress } from "@/features/program/journey";
import "@/features/program/program.css";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { RoleBadges, StatusBadge, formatDateTime } from "@/components/ui";
import { messageFor } from "@/lib/errors";
import { SubmitButton } from "@/components/submit-button";
import { cancelDeletion, recordPrivacyConsent, requestDeletion, revokeShare, updateDisplayName } from "./actions";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const access = await requirePage({ kind: "active" }, "/account");
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: consents }, { data: shares }, { data: deletions }, journey] = await Promise.all([
    supabase.from("consent_records").select("id, consent_type, consent_version, granted_at, withdrawn_at").order("granted_at", { ascending: false }),
    supabase.from("data_shares").select("id, app_code, resource_type, permission, status, expires_at, created_at").eq("owner_id", access.user_id!).order("created_at", { ascending: false }),
    supabase.from("deletion_requests").select("id, status, requested_at").in("status", ["requested", "confirmed"]),
    loadJourney(supabase, access),
  ]);
  const privacyAgreed = (consents ?? []).some((c) => c.consent_type === "privacy" && !c.withdrawn_at);
  const openDeletion = (deletions ?? [])[0];

  const main = ["APP00", "APP01", "APP02", "APP03"];
  const others = access.apps.filter((a) => !main.includes(a.code));
  const cont = journey.continueWith;
  const contApp = cont ? access.apps.find((a) => a.code === cont.code) : null;
  const contPct = cont ? progressPercent(cont) : null;
  const name = access.display_name?.trim();
  const flashErr = sp.error ? messageFor(sp.error) : null;

  return (
    <div className={`ls-root ${programFonts}`}>
      <OpeningGate dest="/account" googleAction={signInWithGoogle} />
      <ProgramHeader access={access} />
      <main className="ls-page">
        <section className="ls-hero" aria-label="LIFE STAGE Program">
          <Lobby />
          <div className="ls-hero-copy ls-fade-in">
            <p className="ls-hero-eyebrow"><span>WELCOME TO LIFE STAGE Program</span></p>
            <p className="ls-hero-hello">{name ? <>ようこそ、<span className="ls-hero-name">{name}</span> さん。</> : "ようこそ。"}</p>
            <h1>あなたの人生創造の旅へ。</h1>
            <svg className="ls-hero-swoosh" viewBox="0 0 400 16" preserveAspectRatio="none" aria-hidden="true">
              <defs><linearGradient id="ls-hero-sw" x1="0" x2="1"><stop offset="0" stopColor="#d9b46a" stopOpacity="0" /><stop offset="0.35" stopColor="#c99a45" /><stop offset="0.75" stopColor="#e7c47c" /><stop offset="1" stopColor="#e7c47c" stopOpacity="0" /></linearGradient></defs>
              <path d="M4 12 C 120 2, 280 2, 396 10" fill="none" stroke="url(#ls-hero-sw)" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            <p className="ls-hero-sub">人生創造&amp;経営プログラム</p>
          </div>
        </section>

        {flashErr ? <p className="ls-notice error" role="alert">{flashErr.ja}</p> : sp.ok ? <p className="ls-notice ok" role="status">保存しました。</p> : null}

        <div className="ls-home-top">
          <section className="ls-card ls-glass" aria-labelledby="ls-continue">
            <p className="ls-eyebrow" id="ls-continue">CONTINUE｜次のステップ</p>
            {cont && contApp ? (
              <div className="ls-continue" style={{ marginTop: 10 }}>
                <div className={`ls-ring${contPct === null ? " unknown" : ""}`} style={{ "--p": contPct ?? 0 } as React.CSSProperties} role="img" aria-label={`${cont.code} の進捗 ${contPct ?? "未取得"}%`}>
                  <span>{contPct === null ? "—" : <>{contPct}<small>%</small></>}</span>
                </div>
                <div>
                  <p className="ls-small ls-sub" style={{ margin: 0 }}>{cont.code}｜{contApp.name_en}</p>
                  <h3>{cont.next?.label}</h3>
                  <p className="ls-small ls-sub" style={{ margin: "0 0 10px" }}>{cont.done ?? 0} / {cont.total} {cont.unit} 確定</p>
                  <Link className="ls-btn primary" href={cont.next?.href ?? `/apps/${cont.code}`} prefetch={false} data-testid="ls-continue-cta">続ける <span aria-hidden="true">→</span></Link>
                </div>
              </div>
            ) : (
              <p className="ls-sub" style={{ marginTop: 10 }}>{access.apps.some((a) => a.granted) ? "すべて完了しているか、続きの記録がありません。下のアプリから選んでください。" : "利用できるアプリはまだありません。管理者からの利用権限の付与をお待ちください。"}</p>
            )}
          </section>
          <section className="ls-card ls-glass" aria-labelledby="ls-myjourney">
            <p className="ls-eyebrow" id="ls-myjourney">MY JOURNEY｜プログラムの現在地</p>
            <ul className="ls-journey-list" style={{ marginTop: 8 }}>
              {main.map((code) => {
                const p = journey.apps[code];
                const label = p.state === "locked" ? "権限なし" : p.state === "unknown" ? "未取得" : p.state === "done" ? "完了" : p.state === "doing" ? `${p.done}/${p.total} ${p.unit}` : "未開始";
                return (
                  <li key={code}>
                    <b>{code}</b>
                    <span className="ls-small ls-sub">{access.apps.find((a) => a.code === code)?.name_ja ?? "—"}</span>
                    <span className={`ls-pill ${p.state === "done" ? "done" : p.state === "doing" ? "doing" : "none"}`}>{label}</span>
                  </li>
                );
              })}
            </ul>
            <p className="ls-small ls-sub" style={{ margin: "8px 0 0" }}>進捗はあなたの記録から表示しています（外部サイトのアプリは取得できないため「未取得」）。</p>
          </section>
        </div>

        <h2 className="ls-h2"><b>LIFE STAGE APPS</b><span>プログラムのアプリ</span></h2>
        <div className="ls-apps">
          {main.map((code) => {
            const a = access.apps.find((x) => x.code === code);
            const p: AppProgress = journey.apps[code];
            const body = (
              <>
                <AppArt kind={APP_ART[code]} />
                <div className="ls-app-body">
                  <span className="ls-code">{code}</span>
                  <span className="ls-name">{a?.name_en ?? "—"}</span>
                  <span className="ls-ja">{a?.name_ja ?? "準備中"}</span>
                  <div className="ls-foot">
                    <span className={`ls-pill ${p.state === "done" ? "done" : p.state === "doing" ? "doing" : "none"}`}>
                      {!a ? "準備中" : !a.granted ? "権限なし" : p.state === "unknown" ? (a.base_url ? "外部サイト" : "未取得") : p.state === "done" ? "完了" : p.state === "doing" ? `${p.done}/${p.total} ${p.unit}` : "未開始"}
                    </span>
                    {a?.granted ? <span className="ls-go" aria-hidden="true">→</span> : null}
                  </div>
                </div>
              </>
            );
            return a?.granted
              ? <Link key={code} href={`/apps/${code}`} prefetch={false} className={`ls-app${cont?.code === code ? " current" : ""}`} data-testid={`ls-app-${code}`}>{body}</Link>
              : <div key={code} className="ls-app off" aria-disabled="true">{body}</div>;
          })}
        </div>

        {others.length ? (
          <>
            <h2 className="ls-h2"><b>MORE APPS</b><span>その他のアプリ</span></h2>
            <div className="ls-mini-apps">
              {others.map((a) => a.granted ? (
                <div key={a.code} className="ls-mini" data-testid={`ls-mini-${a.code}`}>
                  <span style={{ flex: 1 }}><b>{a.name_en}</b><br /><span className="ls-small ls-sub">{a.name_ja}</span>{a.base_url ? <><br /><span className="ls-small ls-sub">外部サイトに移動します</span></> : null}</span>
                  <Link className="ls-btn ghost small" href={`/apps/${a.code}`} prefetch={false}>開く <span aria-hidden="true">→</span></Link>
                </div>
              ) : (
                <div key={a.code} className="ls-mini" aria-disabled="true" style={{ opacity: 0.7 }}>
                  <span><b>{a.name_en}</b><br /><span className="ls-small ls-sub">{a.name_ja}｜権限なし</span></span>
                </div>
              ))}
            </div>
          </>
        ) : null}

        <h2 className="ls-h2" id="settings"><b>MY PAGE</b><span>アカウント・設定</span></h2>
        <div className="ls-card ls-settings">
          <details open>
            <summary>プロフィール</summary>
            <div className="ls-panel">
      <div>
        <dl className="kv">
          <dt>連携用ID<small>外部アプリ（APP03）の本人照合に使います</small></dt><dd><code>{access.user_id}</code> <CopyButton label="コピー" text={access.user_id ?? ""} /></dd>
          <dt>メールアドレス</dt><dd>{access.email}</dd>
          <dt>状態</dt><dd><StatusBadge status={access.status} /></dd>
          <dt>役割</dt><dd><RoleBadges roles={access.roles} /></dd>
        </dl>
        <form action={updateDisplayName} className="row" style={{ marginTop: 14 }}>
          <div className="field">
            <label htmlFor="display_name">表示名<small>Display name</small></label>
            <input id="display_name" name="display_name" type="text" maxLength={80} defaultValue={access.display_name ?? ""} />
          </div>
          <div className="field" style={{ flex: "0 0 auto" }}><SubmitButton>保存</SubmitButton></div>
        </form>
      </div>

            </div>
          </details>
          <details>
            <summary>同意</summary>
            <div className="ls-panel">
      <div>
        {privacyAgreed ? (
          <p>プライバシーポリシー（2026-11版）に同意済みです。</p>
        ) : (
          <form action={recordPrivacyConsent}>
            <p>データの利用目的・保持期間・削除方法（暫定版 2026-11）を確認のうえ同意してください。</p>
            <SubmitButton className="btn gold">同意する｜Agree</SubmitButton>
          </form>
        )}
        {(consents ?? []).length ? (
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table>
              <thead><tr><th>種類</th><th>版</th><th>同意日時</th><th>撤回</th></tr></thead>
              <tbody>
                {(consents ?? []).map((c) => (
                  <tr key={c.id}><td>{c.consent_type}</td><td>{c.consent_version}</td><td>{formatDateTime(c.granted_at)}</td><td>{c.withdrawn_at ? formatDateTime(c.withdrawn_at) : "—"}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>

            </div>
          </details>
          <details id="settings-sharing">
            <summary>共有の管理</summary>
            <div className="ls-panel">
      <div>
        <p className="small muted">
          共有はご本人の操作でのみ行われ、いつでもアプリ内の閲覧権限を撤回できます。ただし、相手がダウンロード済みの画像・PDFや外部へのコピーは回収できません。
        </p>
        {(shares ?? []).length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>アプリ</th><th>対象</th><th>権限</th><th>状態</th><th>期限</th><th></th></tr></thead>
              <tbody>
                {(shares ?? []).map((s) => (
                  <tr key={s.id}>
                    <td>{s.app_code}</td><td>{s.resource_type}</td><td>{s.permission}</td>
                    <td>{s.status === "active" ? <span className="badge ok">共有中</span> : <span className="badge plain">撤回済</span>}</td>
                    <td>{formatDateTime(s.expires_at)}</td>
                    <td className="actions">
                      {s.status === "active" ? (
                        <form action={revokeShare}><input type="hidden" name="share_id" value={s.id} /><SubmitButton className="btn small danger">撤回</SubmitButton></form>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="muted">共有はありません。</p>}
      </div>

            </div>
          </details>
          <details>
            <summary>データの出力・削除</summary>
            <div className="ls-panel">
      <div>
        <p>ご自身のデータを JSON 形式でダウンロードできます。</p>
        <a className="btn ghost" href="/api/me/export">データを出力する｜Export</a>
        <hr style={{ border: 0, borderTop: "1px solid var(--line)", margin: "18px 0" }} />
        {openDeletion ? (
          <form action={cancelDeletion}>
            <p>削除手続きを申請中です（{formatDateTime(openDeletion.requested_at)}）。管理者の確認後、アクセスが停止されます。</p>
            <SubmitButton className="btn ghost">申請を取り消す</SubmitButton>
          </form>
        ) : (
          <details>
            <summary>アカウント削除を申請する</summary>
            <form action={requestDeletion} style={{ marginTop: 12 }}>
              <p className="small">
                申請後、管理者の確認（二段階確認）を経て利用停止・削除手続きに入ります。保存義務のある記録（操作履歴等）とバックアップは、運用ポリシーで定める期間保持されたのち削除されます。
              </p>
              <div className="field"><label htmlFor="reason">理由（任意）</label><textarea id="reason" name="reason" rows={2} maxLength={1000} /></div>
              <label className="check"><input type="checkbox" name="confirm" /> 内容を理解しました</label>
              <div style={{ marginTop: 12 }}><SubmitButton className="btn danger" confirm="削除手続きを申請します。よろしいですか？">削除を申請する</SubmitButton></div>
            </form>
          </details>
        )}
      </div>
            </div>
          </details>
        </div>
      </main>
    </div>
  );
}
