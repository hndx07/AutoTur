-- CONTOH konten untuk pengembangan lokal saja (jangan dijalankan di produksi). Isi bersifat ilustratif.
INSERT OR IGNORE INTO articles (id, title, slug, excerpt, content, category_id, status, is_featured, author_name, sources, published_at, created_at, updated_at) VALUES
('sample-1','Cara Merawat CVT Motor Matic agar Awet','cara-merawat-cvt-motor-matic','Panduan singkat menjaga CVT motor matic tetap halus dan awet.',
'CVT adalah jantung transmisi motor matic.

## Tanda CVT perlu diperiksa
- Tarikan terasa menghentak
- Suara kasar dari area transmisi

## Langkah perawatan
1. Bersihkan area CVT secara berkala.
2. Periksa kondisi V-belt dan roller.
3. Ganti sesuai interval di buku manual.

## Kapan ke bengkel
Bila ada getaran berlebih atau bau terbakar, hentikan berkendara dan periksakan ke bengkel resmi.','cat-tutorial','published',1,'Redaksi Ototechpedia','Buku manual pemilik kendaraan',strftime('%Y-%m-%dT%H:%M:%fZ','now','-2 day'),strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now','-2 day')),
('sample-2','Mengenal Sistem Hybrid pada Mobil','mengenal-sistem-hybrid','Bagaimana mesin bensin dan motor listrik bekerja sama.',
'Mobil hybrid memadukan mesin bensin dengan motor listrik.

## Cara kerja singkat
Motor listrik membantu saat melaju pelan, sementara mesin bensin bekerja saat butuh tenaga lebih.

## Perawatan
Ikuti jadwal servis berkala sesuai pabrikan.','cat-teknologi','published',0,'Redaksi Ototechpedia','',strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 day'),strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 day'));
