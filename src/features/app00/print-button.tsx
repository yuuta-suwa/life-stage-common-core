"use client";
/** BOOK の PDF 保存（端末の印刷機能で「PDF に保存」。装飾を減らした印刷用の表示になる） */
export function PrintButton({ label = "PDF で保存（印刷）" }: { label?: string }) {
  return <button type="button" className="a0-btn" onClick={() => window.print()}>{label}</button>;
}
