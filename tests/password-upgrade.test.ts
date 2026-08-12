import assert from "node:assert/strict";
import test from "node:test";
import { upgradePasswordHash } from "../lib/password-upgrade";

test("upgradePasswordHash only updates when the original hash still matches", async () => {
  let args: unknown;
  await upgradePasswordHash(async (input) => {
    args = input;
    return { count: 0 };
  }, 7, "sha256$old", "pbkdf2$new");

  assert.deepEqual(args, {
    where: { id: 7, passwordHash: "sha256$old" },
    data: { passwordHash: "pbkdf2$new" }
  });
});
