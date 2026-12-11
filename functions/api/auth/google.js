import { signJWT, jsonResponse, makeSessionCookie } from "../../_utils/auth.js";

export async function onRequestPost({ request, env }) {
  try {
    const { credential, instansi_tujuan } = await request.json();
    if (!credential) {
      return jsonResponse({ error: "Token Google tidak ditemukan." }, 400);
    }

    const googleRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    );
    const payload = await googleRes.json();

    if (!googleRes.ok || !payload.email || payload.email_verified !== "true") {
      return jsonResponse({ error: "Verifikasi akun Google gagal." }, 401);
    }

    if (env.GOOGLE_CLIENT_ID && payload.aud !== env.GOOGLE_CLIENT_ID) {
      return jsonResponse({ error: "Client ID Google tidak cocok." }, 401);
    }

    const cleanEmail = payload.email.trim().toLowerCase();
    const namaGoogle = (payload.name || cleanEmail.split("@")[0]).trim();

    let user = await env.DB.prepare(
      "SELECT id, nama, email, instansi_tujuan FROM users WHERE email = ?"
    )
      .bind(cleanEmail)
      .first();

    if (!user) {
      const dummyHash = "GOOGLE_OAUTH_" + crypto.randomUUID();
      const res = await env.DB.prepare(
        "INSERT INTO users (nama, email, password_hash, instansi_tujuan) VALUES (?, ?, ?, ?)"
      )
        .bind(namaGoogle, cleanEmail, dummyHash, (instansi_tujuan || "").trim())
        .run();

      user = {
        id: res.meta.last_row_id,
        nama: namaGoogle,
        email: cleanEmail,
        instansi_tujuan: (instansi_tujuan || "").trim(),
      };
    }

    const token = await signJWT(
      { id: user.id, nama: user.nama, email: user.email },
      env.JWT_SECRET
    );

    return jsonResponse(
      { ok: true, user },
      200,
      { "Set-Cookie": makeSessionCookie(token) }
    );
  } catch (err) {
    return jsonResponse({ error: "Gagal login dengan Google: " + err.message }, 500);
  }
}