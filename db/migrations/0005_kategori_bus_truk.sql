-- Kategori baru Bus & Truk (muncul di menu, chip kategori, dan kartu "Sajian Kami" beranda), ditempatkan setelah Motor.
-- Aman dijalankan ulang: urutan kategori lain hanya digeser sekali (selama kategori 'bus' belum ada).
UPDATE categories SET sort_order = sort_order + 2
  WHERE sort_order >= 5 AND NOT EXISTS (SELECT 1 FROM categories WHERE slug = 'bus');
INSERT OR IGNORE INTO categories (id, name, slug, description, sort_order) VALUES
 ('cat-bus','Bus','bus','Bus kota, bus antarkota, dan bus wisata: spesifikasi, perawatan, regulasi, dan perkembangan angkutan penumpang.',5),
 ('cat-truk','Truk','truk','Truk ringan hingga trailer: spesifikasi, perawatan, muatan, dan teknologi kendaraan niaga.',6);
