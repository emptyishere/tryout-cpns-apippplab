CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nama TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  google_id TEXT UNIQUE,
  instansi_tujuan TEXT DEFAULT '',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS riwayat_tryout (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  paket_id INTEGER NOT NULL,
  skor_twk INTEGER NOT NULL,
  skor_tiu INTEGER NOT NULL,
  skor_tkp INTEGER NOT NULL,
  total_skor INTEGER NOT NULL,
  lulus_pg INTEGER NOT NULL DEFAULT 0,
  durasi_detik INTEGER NOT NULL DEFAULT 0,
  jawaban_user_json TEXT,
  selesai_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_ranking_paket
ON riwayat_tryout (paket_id, lulus_pg DESC, total_skor DESC, selesai_at ASC);