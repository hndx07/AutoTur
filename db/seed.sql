-- Data awal wajib: kategori + pengaturan identitas. Aman dijalankan ulang (INSERT OR IGNORE).
INSERT OR IGNORE INTO categories (id, name, slug, description, sort_order) VALUES
 ('cat-berita','Berita','berita','Berita otomotif terbaru: peluncuran, harga, regulasi, recall, dan perkembangan industri.',1),
 ('cat-tutorial','Tutorial','tutorial','Panduan langkah demi langkah merawat dan memperbaiki kendaraan: oli, CVT, aki, busi, rem, AC, dan servis berkala.',2),
 ('cat-mobil','Mobil','mobil','Panduan, spesifikasi, dan pengetahuan seputar mobil.',3),
 ('cat-motor','Motor','motor','Panduan, perawatan, dan diagnosis masalah sepeda motor.',4),
 ('cat-bus','Bus','bus','Bus kota, bus antarkota, dan bus wisata: spesifikasi, perawatan, regulasi, dan perkembangan angkutan penumpang.',5),
 ('cat-truk','Truk','truk','Truk ringan hingga trailer: spesifikasi, perawatan, muatan, dan teknologi kendaraan niaga.',6),
 ('cat-teknologi','Teknologi','teknologi','Hybrid, kendaraan listrik, baterai, EFI, ADAS, dan sensor kendaraan dijelaskan dengan bahasa yang mudah dipahami.',7),
 ('cat-review','Review','review','Review dan perbandingan: spesifikasi, konsumsi BBM, mobil bekas, dan komparasi model.',8),
 ('cat-harga','Harga','harga','Informasi harga kendaraan dengan wilayah dan tanggal pembaruan.',9),
 ('cat-aksesori','Aksesori','aksesori','Ban, helm, dashcam, oli, dan perlengkapan touring.',10),
 ('cat-panduan','Panduan','panduan','Pengetahuan dasar dan panduan evergreen tentang kendaraan.',11);
INSERT OR IGNORE INTO site_settings (key, value, updated_at) VALUES
 ('site_name','Ototechpedia',strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 ('tagline','Lebih Paham Kendaraan. Lebih Cerdas Berkendara.',strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 ('description','Portal pengetahuan dan media otomotif berbahasa Indonesia: tutorial, perawatan, berita, teknologi, review, dan panduan kendaraan.',strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 ('editor_name','Redaksi Ototechpedia',strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 ('contact_email','info@autotechpedia.com',strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 ('social_instagram','',strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 ('social_facebook','',strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 ('social_youtube','',strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 ('social_x','',strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 ('content_version','1',strftime('%Y-%m-%dT%H:%M:%fZ','now'));
