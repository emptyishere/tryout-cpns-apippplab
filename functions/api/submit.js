import { verifyJWT, jsonResponse } from "../_utils/auth.js";

export async function onRequestPost({ request, env }) {
  try {
    const session = await verifyJWT(request, env.JWT_SECRET);
    if (!session) {
      return jsonResponse({ error: "Sesi habis. Silakan login terlebih dahulu." }, 401);
    }

    const { paket_id, jawaban = {}, durasi_detik = 0 } = await request.json();
    const paketId = Number(paket_id);
    if (!paketId) return jsonResponse({ error: "Paket tidak valid." }, 400);

    const { results: soalList } = await env.DB.prepare(
      "SELECT nomor, kategori AS subtes, kunci_skor_json, pembahasan FROM bank_soal WHERE paket_id = ? ORDER BY nomor ASC"
    )
      .bind(paketId)
      .all();

    if (!soalList || soalList.length === 0) {
      return jsonResponse({ error: "Data kunci paket tidak ditemukan di database." }, 404);
    }

    let skorTwk = 0;
    let skorTiu = 0;
    let skorTkp = 0;
    const detailHasil = [];

    for (const soal of soalList) {
      const userAns = (jawaban[String(soal.nomor)] || "").toUpperCase();
      const meta = JSON.parse(soal.kunci_skor_json);
      let poin = 0;
      let kunciTerbaik = "";

      if (soal.subtes === "TKP") {
        const skorMap = meta.skor_opsi || meta;
        poin = userAns && skorMap[userAns] ? Number(skorMap[userAns]) : 0;
        skorTkp += poin;
        kunciTerbaik = Object.entries(skorMap).sort((a, b) => b[1] - a[1])[0]?.[0] || "";
      } else {
        kunciTerbaik = (meta.kunci || Object.keys(meta).find((k) => meta[k] === 5) || "").toUpperCase();
        poin = userAns && userAns === kunciTerbaik ? 5 : 0;
        if (soal.subtes === "TWK") skorTwk += poin;
        if (soal.subtes === "TIU") skorTiu += poin;
      }

      detailHasil.push({
        nomor: soal.nomor,
        subtes: soal.subtes,
        jawaban_user: userAns || "-",
        kunci: kunciTerbaik,
        poin,
        skor_opsi: soal.subtes === "TKP" ? meta.skor_opsi || meta : null,
        pembahasan: soal.pembahasan,
      });
    }

    const totalSkor = skorTwk + skorTiu + skorTkp;
    const lulusPg = skorTwk >= 65 && skorTiu >= 80 && skorTkp >= 166 ? 1 : 0;

    await env.DB.prepare(
      `INSERT INTO riwayat_tryout
       (user_id, paket_id, skor_twk, skor_tiu, skor_tkp, total_skor, lulus_pg, durasi_detik, jawaban_user_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        session.id,
        paketId,
        skorTwk,
        skorTiu,
        skorTkp,
        totalSkor,
        lulusPg,
        Number(durasi_detik) || 0,
        JSON.stringify(jawaban)
      )
      .run();

    return jsonResponse({
      ok: true,
      ringkasan: {
        paket_id: paketId,
        skor_twk: skorTwk,
        skor_tiu: skorTiu,
        skor_tkp: skorTkp,
        total_skor: totalSkor,
        lulus_pg: Boolean(lulusPg),
        passing_grade: { twk: 65, tiu: 80, tkp: 166 },
      },
      detail: detailHasil,
    });
  } catch (err) {
    return jsonResponse({ error: "Gagal memproses penilaian: " + err.message }, 500);
  }
}