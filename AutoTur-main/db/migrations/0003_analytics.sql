-- Analytics first-party, agregat. Hari = tanggal kalender Asia/Jakarta (YYYY-MM-DD). Tidak ada IP mentah yang disimpan.
CREATE TABLE IF NOT EXISTS analytics_daily (
  day TEXT PRIMARY KEY NOT NULL,
  pageviews INTEGER NOT NULL DEFAULT 0,
  visitors INTEGER NOT NULL DEFAULT 0,   -- estimasi pengunjung unik per hari
  sessions INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS analytics_pages_daily (
  day TEXT NOT NULL, path TEXT NOT NULL, pageviews INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, path)
);
CREATE TABLE IF NOT EXISTS analytics_sources_daily (
  day TEXT NOT NULL, source TEXT NOT NULL, host TEXT NOT NULL DEFAULT '', sessions INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, source, host)
);
CREATE TABLE IF NOT EXISTS analytics_devices_daily (
  day TEXT NOT NULL, device TEXT NOT NULL, visitors INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, device)
);
CREATE TABLE IF NOT EXISTS analytics_countries_daily (
  day TEXT NOT NULL, country TEXT NOT NULL, visitors INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, country)
);
-- Penampung dedup sementara: hash harian (IP+UA+garam rahasia+tanggal) → tidak bisa dibalik dan tidak bisa dihubungkan antarhari.
-- Dihapus oleh cron setelah 2 hari (retensi singkat).
CREATE TABLE IF NOT EXISTS analytics_visitors_daily (
  day TEXT NOT NULL, vhash TEXT NOT NULL, last_ts INTEGER NOT NULL, last_path TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (day, vhash)
);
