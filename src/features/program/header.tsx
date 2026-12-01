import Link from "next/link";
import type { Access } from "@/lib/access-policy";
import { isAdmin } from "@/lib/access-policy";
import { signOut } from "@/app/auth/actions";
import { Compass } from "./compass";

/** 共通ヘッダー（LIFE STAGE Program）。アカウント・設定・管理・ログアウトの既存機能はメニューに集約 */
export function ProgramHeader({ access, children }: { access: Access; children?: React.ReactNode }) {
  return (
    <header className="ls-header ls-no-print">
      <Link href="/account" className="ls-brand" aria-label="LIFE STAGE Program HOME">
        <Compass size={34} />
        <span><b>LIFE STAGE Program</b><small>人生創造&amp;経営プログラム</small></span>
      </Link>
      <nav aria-label="メニュー">
        {children}
        <Link href="/account" className="ls-hide-sm">HOME</Link>
        <details>
          <summary aria-label="アカウントメニュー">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
            <span className="ls-hide-sm">MY PAGE</span>
          </summary>
          <div className="ls-menu">
            <div className="ls-who">{access.display_name ? <b>{access.display_name}<br /></b> : null}{access.email}</div>
            <Link href="/account#settings">アカウント・設定</Link>
            <Link href="/account#settings-sharing">共有の管理</Link>
            <a href="/api/me/export">データを出力する</a>
            {isAdmin(access) ? <Link href="/admin">ADMIN 管理画面</Link> : null}
            <form action={signOut}><button type="submit">ログアウト</button></form>
          </div>
        </details>
      </nav>
    </header>
  );
}
