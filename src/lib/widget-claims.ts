import "server-only";
import crypto from "node:crypto";
import { q, tx } from "./db";
import { env } from "./env";
import { errorJson, json } from "./http";
import { MAX_DEVICES, phoneUrl } from "./paired-devices";
import { clientIp, rateLimit } from "./ratelimit";
import { formatCode, normalizeCode, randomCode } from "./pairing-code";

// Pairing for widgets that can't be typed into, such as a Claude app widget on the iPhone. The widget starts it:
// it gets a secret it keeps and a short code it shows. The owner types the code in Mizan (signed in). On its next
// refresh the widget sends the secret and gets its own widget key back. The key never passes through a person, a
// URL or a chat. Until the widget uses that key, asking again replaces it, so a refresh that fails halfway through
// doesn't lose the pairing.

export const CLAIM_TTL_MIN = 30;
const SECRET_RE = /^mzc_[A-Za-z0-9_-]{43}$/;

const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest();
const codeDigest = (code: string) => crypto.createHmac("sha256", env.sessionSecret()).update(`claim:${code}`).digest();

export const looksLikeClaimSecret = (s: string) => SECRET_RE.test(s);

/** A new claim: the secret the widget keeps, and the code it shows. Old unapproved claims are cleared out. */
export async function createClaim() {
  const secret = `mzc_${crypto.randomBytes(32).toString("base64url")}`;
  const code = randomCode();
  await q(`DELETE FROM app.widget_claims WHERE expires_at < now() - interval '1 day'`);
  const { rows } = await q<{ expires_at: string }>(
    `INSERT INTO app.widget_claims (secret_digest, code_digest, expires_at)
     VALUES ($1, $2, now() + make_interval(mins => $3)) RETURNING expires_at`,
    [sha256(secret), codeDigest(code), CLAIM_TTL_MIN],
  );
  return { secret, code: formatCode(code), expiresAt: rows[0].expires_at };
}

/** The owner typed a widget's code in Mizan. False if no live, unapproved claim has it. */
export async function approveClaim(rawCode: string, name: string): Promise<boolean> {
  const code = normalizeCode(rawCode);
  if (!code) return false;
  const { rowCount } = await q(
    `UPDATE app.widget_claims SET approved_at = now(), device_name = $2
     WHERE code_digest = $1 AND expires_at > now() AND approved_at IS NULL`,
    [codeDigest(code), name.trim().slice(0, 60) || null],
  );
  return rowCount === 1;
}

export type ClaimState =
  | { status: "waiting"; expiresAt: string }
  | { status: "connected"; token: string; deviceId: string }
  | { status: "expired" }
  | { status: "limit" };

/**
 * What the widget gets when it asks with its secret: still waiting, or (once approved) its new widget key. The key is
 * made here, at that moment, so it is never stored anywhere but as a digest.
 */
export async function collectClaim(secret: string): Promise<ClaimState> {
  if (!SECRET_RE.test(secret)) return { status: "expired" };
  return tx(async (run) => {
    const found = await run<{ id: string; expires_at: string; approved_at: string | null; device_name: string | null; device_id: string | null; confirmed: boolean | null }>(
      `SELECT c.id, c.expires_at, c.approved_at, c.device_name, c.device_id, d.last_seen_at IS NOT NULL AS confirmed
       FROM app.widget_claims c LEFT JOIN app.paired_devices d ON d.id = c.device_id
       WHERE c.secret_digest = $1 FOR UPDATE OF c`,
      [sha256(secret)],
    );
    const c = found.rows[0];
    if (!c) return { status: "expired" } as const;
    // Once approved, the widget has an hour past the code's own time to pick its key up.
    const until = Date.parse(c.expires_at) + (c.approved_at ? 3600e3 : 0);
    if (Date.now() > until || c.confirmed) return { status: "expired" } as const;
    if (!c.approved_at) return { status: "waiting", expiresAt: c.expires_at } as const;
    if (c.device_id) await run(`DELETE FROM app.paired_devices WHERE id = $1 AND last_seen_at IS NULL`, [c.device_id]);
    const active = await run<{ n: number }>(`SELECT count(*)::int AS n FROM app.paired_devices WHERE revoked_at IS NULL AND kind = 'widget'`);
    if (active.rows[0].n >= MAX_DEVICES) return { status: "limit" } as const;
    const token = `mzd_${crypto.randomBytes(32).toString("base64url")}`;
    const dev = await run<{ id: string }>(
      `INSERT INTO app.paired_devices (name, token_digest, token_hint, kind) VALUES ($1, $2, $3, 'widget') RETURNING id`,
      [c.device_name || "Claude widget", sha256(token), token.slice(-4)],
    );
    await run(`UPDATE app.widget_claims SET device_id = $1 WHERE id = $2`, [dev.rows[0].id, c.id]);
    return { status: "connected", token, deviceId: dev.rows[0].id } as const;
  });
}

/** The route that hands a widget a new claim (POST /api/widgets/claim, GET or POST /api/widgets/claim/new). */
export async function newClaim(req: Request) {
  const ip = clientIp(req);
  if (!(await rateLimit(`claim:ip:${ip}`, 10, 600)) || !(await rateLimit("claim:global", 60, 600))) {
    return errorJson(429, "Too many tries. Wait a few minutes and refresh the widget.");
  }
  const c = await createClaim();
  return json({ ok: true, claim: c.secret, code: c.code, expiresAt: c.expiresAt, server: phoneUrl(req) });
}
