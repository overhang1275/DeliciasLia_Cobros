import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, verifyPassword } from "../lib/session";

const legacyHash = "sha256$legacy-salt$7zl4lOkdet-rIJGMN9NOZ7-xI2M0J3Hx0K0_PT6lU1o";

test("genera y verifica hashes PBKDF2", async () => {
  const hash = await hashPassword("secreto", "test-salt");
  assert.match(hash, /^pbkdf2\$600000\$test-salt\$/);
  assert.equal(await verifyPassword("secreto", hash), true);
  assert.equal(await verifyPassword("incorrecta", hash), false);
});

test("verifica y actualiza un hash SHA-256 válido", async () => {
  let upgraded = "";
  assert.equal(await verifyPassword("secreto", legacyHash, async (hash) => { upgraded = hash; }), true);
  assert.match(upgraded, /^pbkdf2\$600000\$/);
  assert.equal(await verifyPassword("secreto", upgraded), true);
});

test("rechaza hashes heredados incorrectos y formatos inválidos", async () => {
  let upgraded = false;
  assert.equal(await verifyPassword("incorrecta", legacyHash, async () => { upgraded = true; }), false);
  assert.equal(upgraded, false);
  assert.equal(await verifyPassword("secreto", "desconocido$valor"), false);
  assert.equal(await verifyPassword("secreto", "pbkdf2$no-numero$salt$hash"), false);
});

test("no actualiza un hash PBKDF2", async () => {
  let upgraded = false;
  const hash = await hashPassword("secreto", "test-salt");
  assert.equal(await verifyPassword("secreto", hash, async () => { upgraded = true; }), true);
  assert.equal(upgraded, false);
});
