import { hashPassword, signJWT, jsonResponse, makeSessionCookie } from "../../_utils/auth.js";

export async function onRequestPost({ request, env }) {
  try {
    const { nama, email, password, instansi_tujuan } = await request.json();
    if (!nama || !email || !password || password.length < 6) {
      return jsonResponse({ error: "Nama, email, dan password (min. 6 karakter) wajib diisi." }, 400);
    }

    const cleanEmail = email.trim().toLowerCase();
    const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(cleanEmail).first();
    if (existing) {
      return jsonResponse({ error: "Email sudah terdaftar. Silakan login." }, 409);
    }

    const passwordHash = await hashPassword(password);
    const res = await env.DB.prepare(
      "INSERT INTO users (nama, email, password_hash, instansi_tujuan) VALUES (?, ?, ?, ?)"
    )
      .bind(nama.trim(), cleanEmail, passwordHash, (instansi_tujuan || "").trim())
      .run();

    const userId = res.meta.last_row_id;
    const token = await signJWT({ id: userId, nama: nama.trim(), email: cleanEmail }, env.JWT_SECRET);

    return jsonResponse(
      { ok: true, user: { id: userId, nama: nama.trim(), email: cleanEmail, instansi_tujuan } },
      201,
      { "Set-Cookie": makeSessionCookie(token) }
    );
  } catch (err) {
    return jsonResponse({ error: "Gagal mendaftar: " + err.message }, 500);
  }
}