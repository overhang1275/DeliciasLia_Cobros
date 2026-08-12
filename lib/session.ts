export const SESSION_COOKIE = "delicias_lia_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
const PBKDF2_ITERATIONS = 600_000;

function sessionSecret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET es obligatorio en produccion.");
  return "delicias-lia-dev-secret";
}

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function base64urlToBytes(value: string) {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

async function digest(value: string) {
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
}

async function pbkdf2(password: string, salt: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return base64url(new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: PBKDF2_ITERATIONS }, key, 256)));
}

function equalHash(left: string, right: string) {
  let difference = left.length ^ right.length;
  for (let index = 0; index < 43; index++) difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  return difference === 0;
}

async function sign(value: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(sessionSecret()), { hash: "SHA-256", name: "HMAC" }, false, ["sign"]);
  return base64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value))));
}

export async function hashPassword(password: string, salt = crypto.randomUUID()) {
  return `pbkdf2$${PBKDF2_ITERATIONS}$${salt}$${await pbkdf2(password, salt)}`;
}

export async function verifyPassword(password: string, passwordHash: string, onUpgrade?: (passwordHash: string) => Promise<unknown>) {
  const parts = passwordHash.split("$");
  if (parts.length === 4 && parts[0] === "pbkdf2" && parts[1] === String(PBKDF2_ITERATIONS) && parts[2] && /^[A-Za-z0-9_-]{43}$/.test(parts[3])) {
    return equalHash(await pbkdf2(password, parts[2]), parts[3]);
  }
  if (parts.length !== 3 || parts[0] !== "sha256" || !parts[1] || !/^[A-Za-z0-9_-]{43}$/.test(parts[2])) return false;
  const valid = equalHash(await digest(`${parts[1]}:${password}`), parts[2]);
  if (valid && onUpgrade) await onUpgrade(await hashPassword(password));
  return valid;
}

export async function createSessionToken(usuario: string) {
  const payload = base64url(new TextEncoder().encode(JSON.stringify({ usuario, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS })));
  return `${payload}.${await sign(payload)}`;
}

export async function isValidSessionToken(token?: string) {
  if (!token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || (await sign(payload)) !== signature) return false;

  try {
    const data = JSON.parse(new TextDecoder().decode(base64urlToBytes(payload))) as { exp?: number };
    return typeof data.exp === "number" && data.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}
