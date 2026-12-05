-- Halaman khusus Sejarah Otomotif: tonggak (linimasa) yang dapat disunting dari panel admin (tab "Sejarah Otomotif").
-- Judul & pengantar halaman disimpan di site_settings (kunci history_title, history_intro). Slider 10 terpopuler di beranda dihitung otomatis dari analytics.
CREATE TABLE IF NOT EXISTS history_events (
  id TEXT PRIMARY KEY NOT NULL,
  year_label TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_history_sort ON history_events(sort_order, year_label);
INSERT OR IGNORE INTO history_events (id, year_label, title, body, sort_order, updated_at) VALUES
  ('seed-sejarah-1', '1769', 'Kendaraan beruap Cugnot', 'Nicolas-Joseph Cugnot membuat kendaraan beruap yang sering disebut sebagai kendaraan darat bertenaga mesin pertama.', 10, '2026-12-05T00:00:00.000Z'),
  ('seed-sejarah-2', '1886', 'Benz Patent-Motorwagen', 'Karl Benz mematenkan kendaraan bermesin pembakaran dalam yang menjadi cikal bakal mobil modern.', 20, '2026-12-05T00:00:00.000Z'),
  ('seed-sejarah-3', '1908', 'Ford Model T', 'Model T diluncurkan dan membuat mobil terjangkau bagi jauh lebih banyak orang.', 30, '2026-12-05T00:00:00.000Z'),
  ('seed-sejarah-4', '1913', 'Lini perakitan bergerak', 'Ford menerapkan lini perakitan bergerak di Highland Park sehingga waktu produksi turun drastis.', 40, '2026-12-05T00:00:00.000Z'),
  ('seed-sejarah-5', '1997', 'Toyota Prius', 'Prius generasi pertama dipasarkan di Jepang sebagai mobil hibrida produksi massal pertama di dunia.', 50, '2026-12-05T00:00:00.000Z'),
  ('seed-sejarah-6', '2008', 'Tesla Roadster', 'Roadster mulai dikirim ke pelanggan dan membuka jalan bagi era mobil listrik modern.', 60, '2026-12-05T00:00:00.000Z'),
  ('seed-sejarah-7', '2020-an', 'Mobil terdefinisi perangkat lunak', 'Pembaruan perangkat lunak jarak jauh (OTA), bantuan pengemudi, dan konsep SDV mulai menjadi standar baru.', 70, '2026-12-05T00:00:00.000Z');
