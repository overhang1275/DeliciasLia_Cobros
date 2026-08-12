"use server";

import { redirect } from "next/navigation";
import { clearSession, setSession, verifyPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { upgradePasswordHash } from "@/lib/password-upgrade";

export async function login(formData: FormData) {
  const usuario = String(formData.get("usuario") || "").trim();
  const password = String(formData.get("password") || "");
  const next = String(formData.get("next") || "/");
  const admin = await db.usuario.findUnique({ where: { usuario } });

  if (!admin?.activo) {
    redirect(`/login?error=1&next=${encodeURIComponent(next)}`);
  }

  const valid = await verifyPassword(password, admin.passwordHash, async (passwordHash) => {
    await upgradePasswordHash((args) => db.usuario.updateMany(args), admin.id, admin.passwordHash, passwordHash);
  });
  if (!valid) redirect(`/login?error=1&next=${encodeURIComponent(next)}`);

  await setSession(admin.usuario);
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function logout() {
  await clearSession();
  redirect("/login");
}
