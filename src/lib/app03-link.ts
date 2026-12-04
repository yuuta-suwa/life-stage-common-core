/** Shared, non-secret validation for the browser and route. */
export const APP03_ORIGIN = "https://app03-make-it-real-work.suwayuuta.chatgpt.site";
export function validApp03LinkInput(state: unknown, hint: unknown): state is string {
  return typeof state === "string" && /^[A-Za-z0-9_.-]{40,512}$/.test(state)
    && typeof hint === "string" && /^[A-Za-z0-9_-]{4}$/.test(hint);
}
export function app03Callback(payload: string, signature: string): string {
  const url = new URL("/api/integrations/connect/callback", APP03_ORIGIN);
  url.searchParams.set("payload", payload);
  url.searchParams.set("signature", signature);
  return url.toString();
}
