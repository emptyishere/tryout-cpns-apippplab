import { verifyJWT, jsonResponse } from "../../_utils/auth.js";

const ADMIN_EMAILS = ["afif.blackberry19@gmail.com"];

export async function onRequestGet({ request, env }) {
  try {
    const payload = await verifyJWT(request, env.JWT_SECRET);
    if (!payload) {
      return jsonResponse({ error: "Belum login atau sesi habis." }, 401);
    }

    if (!ADMIN_EMAILS.includes((payload.email || "").toLowerCase())) {
      return jsonResponse({ error: "Akses ditolak. Khusus admin apippp.lab." }, 403);
    }

    const summary = await env.DB.prepare(`
      SELECT
        (SELECT COUNT(*) FROM users) AS total_users,
        (SELECT COUNT(*) FROM riwayat_tryout) AS total_attempts,
        (SELECT COUNT(*) FROM riwayat_tryout WHERE lulus_pg = 1) AS total_lulus_pg
    `).first();

    const usersRes = await env.DB.prepare(`
      SELECT
        u.id,
        u.nama,
        u.email,
        u.instansi_tujuan,
        CASE WHEN u.password_hash LIKE 'GOOGLE_OAUTH_%' THEN 'Google' ELSE 'Email' END AS metode_daftar,
        COUNT(r.id) AS jumlah_tryout,
        MAX(r.total_skor) AS skor_tertinggi
      FROM users u
      LEFT JOIN riwayat_tryout r ON r.user_id = u.id
      GROUP BY u.id
      ORDER BY u.id DESC
      LIMIT 200
    `).all();

    const attemptsRes = await env.DB.prepare(`
      SELECT
        r.*,
        u.nama,
        u.email,
        u.instansi_tujuan
      FROM riwayat_tryout r
      JOIN users u ON u.id = r.user_id
      ORDER BY r.id DESC
      LIMIT 200
    `).all();

    const attempts = (attemptsRes.results || []).map((row) => ({
      ...row,
      created_at:
        row.created_at ||
        row.waktu_selesai ||
        row.tanggal ||
        row.submitted_at ||
        `Percobaan #${row.id}`,
    }));

    return jsonResponse({
      ok: true,
      summary: summary || { total_users: 0, total_attempts: 0, total_lulus_pg: 0 },
      users: usersRes.results || [],
      attempts,
    });
  } catch (err) {
    return jsonResponse({ error: "Gagal memuat statistik admin: " + err.message }, 500);
  }
}

export async function onRequestPatch({ request, env }) {
  try {
    const payload = await verifyJWT(request, env.JWT_SECRET);
    if (!payload || !ADMIN_EMAILS.includes((payload.email || "").toLowerCase())) {
      return jsonResponse({ error: "Akses ditolak." }, 403);
    }

    const { id, hide } = await request.json();
    await env.DB.prepare("UPDATE riwayat_tryout SET hide_ranking = ? WHERE id = ?")
      .bind(hide ? 1 : 0, Number(id))
      .run();

    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ error: err.message }, 500);
  }
}