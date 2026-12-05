-- Atribusi/kredit gambar (fotografer, sumber, lisensi). Ditampilkan di bawah gambar pada artikel.
ALTER TABLE media ADD COLUMN credit TEXT NOT NULL DEFAULT '';
