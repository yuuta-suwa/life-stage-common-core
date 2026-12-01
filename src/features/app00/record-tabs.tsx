import Link from "next/link";
import { messageFor } from "@/lib/errors";
import { A0 } from "./content";

/** RECORD（日々の記録）の切り替え */
export function RecordTabs({ active }: { active: "daily" | "commitment" | "practice" }) {
  const tabs = [
    { key: "daily", href: `${A0}/daily`, label: "DAILY VICTORY" },
    { key: "commitment", href: `${A0}/commitment`, label: "SELF COMMITMENT" },
    { key: "practice", href: `${A0}/practice`, label: "30 DAYS PRACTICE" },
  ];
  return (
    <div className="a0-row a0-noprint" style={{ marginBottom: 14 }}>
      {tabs.map((t) => <Link key={t.key} href={t.href} className={`a0-btn small ${active === t.key ? "navy" : "ghost"}`} aria-current={active === t.key ? "page" : undefined}>{t.label}</Link>)}
    </div>
  );
}

export function Flash({ ok, error, okText }: { ok?: string; error?: string; okText?: string }) {
  if (error) return <p className="a0-notice error" role="alert">{messageFor(error).ja}</p>;
  if (ok) return <p className="a0-notice ok" role="status">{okText ?? "保存しました。"}</p>;
  return null;
}
