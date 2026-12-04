"use client";
import { useState } from "react";
import { app03Callback } from "@/lib/app03-link";
import { messageFor } from "@/lib/errors";

export function ConnectButton({ state, hint }: { state: string; hint: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function connect() {
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/integrations/app03/connect", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state, hint }), cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.code || "UNKNOWN");
      if (typeof data.payload !== "string" || data.payload.length > 2048 || !/^[a-f0-9]{64}$/.test(data.signature)) throw new Error("UNKNOWN");
      window.location.replace(app03Callback(data.payload, data.signature));
    } catch (e) { setError(messageFor(e instanceof Error ? e.message : "UNKNOWN").ja); setBusy(false); }
  }
  return <><button type="button" onClick={connect} disabled={busy}>{busy ? "接続しています…" : "このアカウントを APP03 に接続する"}</button>{error && <p role="alert">{error}</p>}</>;
}
