import { verifyJWT, jsonResponse } from "../../_utils/auth.js";

export async function onRequestGet({ request, env }) {
  const session = await verifyJWT(request, env.JWT_SECRET);
  if (!session) return jsonResponse({ user: null }, 200);

  const user = await env.DB.prepare("SELECT id, nama, email, instansi_tujuan FROM users WHERE id = ?")
    .bind(session.id)
    .first();

  const riwayat = await env.DB.prepare(
    "SELECT paket_id, MAX(total_skor) as best_skor, MAX(lulus_pg) as pernah_lulus, COUNT(*) as percobaan FROM riwayat_tryout WHERE user_id = ? GROUP BY paket_id"
  )
    .bind(session.id)
    .all();

  const history = await env.DB.prepare(
  "SELECT id, paket_id, skor_twk, skor_tiu, skor_tkp, total_skor, lulus_pg FROM riwayat_tryout WHERE user_id = ? ORDER BY id ASC LIMIT 30"
)
  .bind(session.id)
  .all();

  return jsonResponse({
    user: user || null,
    riwayat: riwayat.results || [],
    history: history.results || []
  });
}

export async function onRequestDelete() {
  return jsonResponse(
    { ok: true },
    200,
    { "Set-Cookie": "session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" }
  );
}