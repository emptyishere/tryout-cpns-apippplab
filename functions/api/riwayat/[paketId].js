import { verifyJWT, jsonResponse } from "../../_utils/auth.js";

export async function onRequestGet({ request, params, env }) {
  try {
    const session = await verifyJWT(request, env.JWT_SECRET);
    if (!session) {
      return jsonResponse({ error: "Sesi habis. Silakan login terlebih dahulu." }, 401);
    }

    const paketId = Number(params.paketId);
    if (!paketId) return jsonResponse({ error: "Paket tidak valid." }, 400);

    const riwayat = await env.DB.prepare(
      `SELECT skor_twk, skor_tiu, skor_tkp, total_skor, lulus_pg, durasi_detik, jawaban_user_json
       FROM riwayat_tryout
       WHERE user_id = ? AND paket_id = ?
       ORDER BY id DESC LIMIT 1`
    )
      .bind(session.id, paketId)
      .first();

    if (!riwayat) {
      return jsonResponse({ error: "Belum ada riwayat pengerjaan untuk paket ini." }, 404);
    }

    const jawaban = JSON.parse(riwayat.jawaban_user_json || "{}");
    const { results: soalList } = await env.DB.prepare(
      "SELECT nomor, kategori AS subtes, kunci_skor_json, pembahasan FROM bank_soal WHERE paket_id = ? ORDER BY nomor ASC"
    )
      .bind(paketId)
      .all();

    const detailHasil = (soalList || []).map((soal) => {
      const userAns = (jawaban[String(soal.nomor)] || "").toUpperCase();
      const meta = JSON.parse(soal.kunci_skor_json);
      let poin = 0;
      let kunciTerbaik = "";

      if (soal.subtes === "TKP") {
        const skorMap = meta.skor_opsi || meta;
        poin = userAns && skorMap[userAns] ? Number(skorMap[userAns]) : 0;
        kunciTerbaik = Object.entries(skorMap).sort((a, b) => b[1] - a[1])[0]?.[0] || "";
      } else {
        kunciTerbaik = (meta.kunci || Object.keys(meta).find((k) => meta[k] === 5) || "").toUpperCase();
        poin = userAns && userAns === kunciTerbaik ? 5 : 0;
      }

      return {
        nomor: soal.nomor,
        subtes: soal.subtes,
        jawaban_user: userAns || "-",
        kunci: kunciTerbaik,
        poin,
        skor_opsi: soal.subtes === "TKP" ? meta.skor_opsi || meta : null,
        pembahasan: soal.pembahasan,
      };
    });

    return jsonResponse({
      ok: true,
      order: jawaban._order || null,
      ringkasan: {
        paket_id: paketId,
        skor_twk: riwayat.skor_twk,
        skor_tiu: riwayat.skor_tiu,
        skor_tkp: riwayat.skor_tkp,
        total_skor: riwayat.total_skor,
        lulus_pg: Boolean(riwayat.lulus_pg),
        passing_grade: { twk: 65, tiu: 80, tkp: 166 },
      },
      detail: detailHasil,
    });
  } catch (err) {
    return jsonResponse({ error: "Gagal memuat pembahasan: " + err.message }, 500);
  }
}