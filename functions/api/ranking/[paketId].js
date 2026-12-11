import { jsonResponse } from "../../_utils/auth.js";

export async function onRequestGet({ params, env }) {
  const paketId = Number(params.paketId);
  if (!paketId) return jsonResponse({ error: "Paket tidak valid." }, 400);

  const countRow = await env.DB.prepare(
    "SELECT COUNT(DISTINCT user_id) AS total_peserta FROM riwayat_tryout WHERE paket_id = ? AND COALESCE(hide_ranking, 0) = 0"
  )
    .bind(paketId)
    .first();
  const totalPeserta = Number(countRow?.total_peserta || 0);

  const { results } = await env.DB.prepare(
    `WITH percobaan_terbaik AS (
       SELECT
         user_id,
         total_skor,
         skor_twk,
         skor_tiu,
         skor_tkp,
         lulus_pg,
         durasi_detik,
         ROW_NUMBER() OVER (
           PARTITION BY user_id
           ORDER BY lulus_pg DESC, total_skor DESC, durasi_detik ASC
         ) AS rn
       FROM riwayat_tryout
       WHERE paket_id = ? AND COALESCE(hide_ranking, 0) = 0
     )
     SELECT
       u.nama,
       u.instansi_tujuan,
       p.total_skor,
       p.skor_twk,
       p.skor_tiu,
       p.skor_tkp,
       p.lulus_pg,
       p.durasi_detik
     FROM percobaan_terbaik p
     JOIN users u ON u.id = p.user_id
     WHERE p.rn = 1
     ORDER BY p.lulus_pg DESC, p.total_skor DESC, p.durasi_detik ASC
     LIMIT 100`
  )
    .bind(paketId)
    .all();

  const ranking = (results || []).map((row, idx) => {
    const persentase = totalPeserta > 1
      ? Math.max(1, Math.round(((totalPeserta - (idx + 1)) / (totalPeserta - 1)) * 100))
      : 100;
    return { ...row, persentase };
  });

  return jsonResponse({ paket_id: paketId, total_peserta: totalPeserta, ranking });
}