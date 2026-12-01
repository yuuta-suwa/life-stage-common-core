import Link from "next/link";
import { requirePage } from "@/lib/access";

/** MY PAGE｜共有・受信・APP00 参照・アカウント（既存の画面へのまとめ） */
export default async function MyPage() {
  const access = await requirePage({ kind: "app", code: "APP01" }, "/apps/APP01/mypage");
  const items = [
    { href: "/apps/APP01/shares", en: "SHARES", ja: "共有と返信", d: "メンター等への共有履歴・撤回・届いた返信" },
    { href: "/apps/APP01/received", en: "RECEIVED", ja: "受け取った共有", d: "担当している方から届いた共有（メンター・トレーナー・リーダー）" },
    { href: "/apps/APP01/app00", en: "FROM APP00", ja: "APP00 からの参照", d: "APP00 SELF DISCOVERY から引き継いだ内容（読み取り専用）" },
    { href: "/account#settings", en: "ACCOUNT", ja: "アカウント・設定", d: "表示名・同意・データ出力・削除申請" },
  ];
  return (
    <>
      <div className="a1-head">
        <p className="ls-eyebrow">MY PAGE</p>
        <h1>{access.display_name ? `${access.display_name} さんのページ` : "マイページ"}</h1>
        <p>共有はあなたが選んだ内容だけを、あなたの操作でのみ行います。</p>
      </div>
      <div className="a1-book-grid">
        {items.map((i) => (
          <Link key={i.href} href={i.href} className="ls-card" style={{ textDecoration: "none", display: "block" }}>
            <p className="ls-eyebrow">{i.en}</p>
            <h3 className="ls-serif" style={{ margin: "4px 0", fontSize: 19 }}>{i.ja}</h3>
            <p className="ls-small ls-sub" style={{ margin: 0 }}>{i.d}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
