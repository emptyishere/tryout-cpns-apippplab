import { jsonResponse } from "../../_utils/auth.js";

export async function onRequestGet({ params, env }) {
  const paketId = Number(params.paketId);
  if (!paketId) return jsonResponse({ error: "Paket tidak valid." }, 400);

  const { results } = await env.DB.prepare(
    `SELECT
       u.nama,
       u.instansi_tujuan,
       MAX(r.total_skor) AS total_skor,
       r.skor_twk,
       r.skor_tiu,
       r.skor_tkp,
       r.lulus_pg,
       MIN(r.durasi_detik) AS durasi_detik
     FROM riwayat_tryout r
     JOIN users u ON u.id = r.user_id
     WHERE r.paket_id = ?
     GROUP BY r.user_id
     ORDER BY r.lulus_pg DESC, total_skor DESC, durasi_detik ASC
     LIMIT 100`
  )
    .bind(paketId)
    .all();

  return jsonResponse({ paket_id: paketId, ranking: results || [] });
}