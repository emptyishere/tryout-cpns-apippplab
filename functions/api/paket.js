import { jsonResponse } from "../_utils/auth.js";

export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(`
      SELECT
        paket_id AS id,
        COUNT(*) AS jumlah_soal
      FROM bank_soal
      GROUP BY paket_id
      ORDER BY paket_id ASC
    `).all();

    const pakets = (results || []).map((row) => {
      const id = Number(row.id);
      const pad = String(id).padStart(2, "0");
      return {
        id,
        kode: `public-paket-${pad}`,
        judul: `Tryout SKD CPNS: Paket ${pad}`,
        ket: `(TWK 30, TIU 35, TKP 45) • 100 Menit`,
        jumlah_soal: Number(row.jumlah_soal || 110),
      };
    });

    return jsonResponse({ ok: true, pakets });
  } catch (err) {
    return jsonResponse({ error: "Gagal memuat daftar paket: " + err.message }, 500);
  }
}