import { createHash, createHmac } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { expectFail, invitedUser, rpc, sql, superAdmin } from "./helpers";

let root: { id: string };
const state = "A".repeat(48);
type Proof = { payload: string; signature: string };
beforeAll(async () => { root = await superAdmin(); });
async function token() { return rpc<{ id: string; token: string; hint: string }>(root.id, "admin_issue_integration_token", ["APP03", "self-link-test"]); }
const issue = (uid: string | null, hint: string, challenge = state) => rpc<Proof>(uid, "issue_app03_link_proof", [challenge, hint], "aal1");

describe("APP03 identity proof", () => {
  it("binds the subject to auth.uid, expiration, audience, state and machine-token signature without exposing its key", async () => {
    const u = await invitedUser(root.id, ["APP03"]); const t = await token();
    const before = Math.floor(Date.now()/1000);
    const proof = await issue(u.id, t.hint);
    const body = JSON.parse(proof.payload);
    expect(body).toMatchObject({ sub: u.id, state, aud: "https://app03-make-it-real-work.suwayuuta.chatgpt.site" });
    expect(body.exp).toBeGreaterThanOrEqual(before + 300);
    expect(body.exp).toBeLessThanOrEqual(Math.floor(Date.now()/1000) + 300);
    const key = createHash("sha256").update(t.token).digest();
    expect(proof.signature).toBe(createHmac("sha256", key).update(proof.payload).digest("hex"));
    expect(proof.signature).not.toBe(createHmac("sha256", key).update(proof.payload.replace(u.id, root.id)).digest("hex"));
    expect(Object.keys(proof).sort()).toEqual(["payload", "signature"]);
    const [audit] = await sql<{ details: string }>("select coalesce(after_state::text,'') as details from public.audit_logs where actor_id=$1 and action='integration.link_proof' order by occurred_at desc limit 1", [u.id]);
    expect(audit.details).not.toContain(state);
  });
  it("rejects anonymous users, missing APP03 access and current suspension", async () => {
    const t = await token();
    await expectFail(issue(null, t.hint), /permission denied/);
    const noApp = await invitedUser(root.id, ["APP01"]);
    await expectFail(issue(noApp.id, t.hint), "APP_ACCESS_DENIED");
    const u = await invitedUser(root.id, ["APP03"]);
    await rpc(root.id, "admin_set_user_status", [u.id, "suspend", "test"]);
    await expectFail(issue(u.id, t.hint), "ACCOUNT_NOT_ACTIVE");
  });
  it("rejects invalid state, unavailable/revoked/scope-limited tokens and ambiguous hints", async () => {
    const u = await invitedUser(root.id, ["APP03"]); const t = await token();
    await expectFail(issue(u.id, t.hint, "short"), "INVALID_REQUEST");
    await expectFail(issue(u.id, t.hint, "A".repeat(513)), "INVALID_REQUEST");
    await expectFail(issue(u.id, "!!!!"), "INVALID_REQUEST");
    await sql("update public.integration_clients set scopes = array['app02_growth_plan'] where id = $1", [t.id]);
    await expectFail(issue(u.id, t.hint), "INVALID_TOKEN");
    await sql("update public.integration_clients set scopes = array['app01_life_blueprint','app02_growth_plan'], revoked_at=now() where id = $1", [t.id]);
    await expectFail(issue(u.id, t.hint), "INVALID_TOKEN");
    const a = await token(), b = await token();
    await sql("update public.integration_clients set token_hint=$1 where id=$2", [a.hint, b.id]);
    await expectFail(issue(u.id, a.hint), "INVALID_TOKEN");
  });
});
