/**
 * Session handling for the panel. One operator, one password.
 *
 * The password and the signing secret live in server-side environment
 * variables only. The browser gets an HttpOnly cookie holding an expiry time
 * and its HMAC - nothing that could be replayed after it expires, and nothing
 * readable by scripts. Uses Web Crypto so it runs in middleware as well.
 */
export const SESSION_COOKIE = "studio_session";
export const SESSION_DAYS = 7;

const encoder = new TextEncoder();
const bytes = (value: string) =>
  encoder.encode(value) as Uint8Array<ArrayBuffer>;
const hex = (bytes: ArrayBuffer) =>
  [...new Uint8Array(bytes)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

const hmac = async (secret: string, message: string) => {
  const key = await crypto.subtle.importKey(
    "raw",
    bytes(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(await crypto.subtle.sign("HMAC", key, bytes(message)));
};

/** Constant-time comparison of two strings of any length. */
const same = async (a: string, b: string) => {
  const [x, y] = await Promise.all(
    [a, b].map(
      async (v) =>
        new Uint8Array(await crypto.subtle.digest("SHA-256", bytes(v))),
    ),
  );
  let diff = 0;
  for (let i = 0; i < x.length; i++) {
    diff |= x[i] ^ y[i];
  }
  return diff === 0;
};

export const authConfigured = () =>
  Boolean(
    process.env.PANEL_PASSWORD && (process.env.PANEL_SECRET ?? "").length >= 16,
  );

export const checkPassword = async (attempt: string) =>
  authConfigured() &&
  (await same(attempt, process.env.PANEL_PASSWORD as string));

export const createSession = async () => {
  const expires = Date.now() + SESSION_DAYS * 86400_000;
  return `${expires}.${await hmac(process.env.PANEL_SECRET as string, `session:${expires}`)}`;
};

export const validSession = async (cookie: string | undefined) => {
  if (!cookie || !authConfigured()) {
    return false;
  }
  const [expires, signature] = cookie.split(".");
  if (!expires || !signature || Number(expires) < Date.now()) {
    return false;
  }
  return same(
    signature,
    await hmac(process.env.PANEL_SECRET as string, `session:${expires}`),
  );
};
