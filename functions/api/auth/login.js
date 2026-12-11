import { verifyPassword, signJWT, jsonResponse, makeSessionCookie } from "../../_utils/auth.js";

export async function onRequestPost({ request, env }) {
  try {
    const { email, password } = await request.json();
    if (!email || !password) {
      return jsonResponse({ error: "Email dan password wajib diisi." }, 400);
    }

    const user = await env.DB.prepare(
      "SELECT id, nama, email, password_hash, instansi_tujuan FROM users WHERE email = ?"
    )
      .bind(email.trim().toLowerCase())
      .first();

    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return jsonResponse({ error: "Email atau password salah." }, 401);
    }

    const token = await signJWT({ id: user.id, nama: user.nama, email: user.email }, env.JWT_SECRET);
    return jsonResponse(
      {
        ok: true,
        user: { id: user.id, nama: user.nama, email: user.email, instansi_tujuan: user.instansi_tujuan },
      },
      200,
      { "Set-Cookie": makeSessionCookie(token) }
    );
  } catch (err) {
    return jsonResponse({ error: "Gagal login: " + err.message }, 500);
  }
}