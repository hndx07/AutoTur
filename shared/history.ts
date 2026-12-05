// Konten bawaan halaman Sejarah Otomotif. Dipakai Worker sebagai cadangan bila tabel D1 belum dimigrasi/kosong,
// dan identik dengan seed di db/migrations/0004_sejarah.sql.
export interface HistoryEvent { id: string; year_label: string; title: string; body: string; sort_order: number }
export const HISTORY_TITLE = 'Sejarah Otomotif';
export const HISTORY_INTRO = 'Dari mesin uap hingga kendaraan yang diperbarui lewat perangkat lunak: tonggak penting yang membentuk cara kita berkendara hari ini.';
export const HISTORY_DEFAULTS: Omit<HistoryEvent, 'id'>[] = [
  { year_label: '1769', title: 'Kendaraan beruap Cugnot', body: 'Nicolas-Joseph Cugnot membuat kendaraan beruap yang sering disebut sebagai kendaraan darat bertenaga mesin pertama.', sort_order: 10 },
  { year_label: '1886', title: 'Benz Patent-Motorwagen', body: 'Karl Benz mematenkan kendaraan bermesin pembakaran dalam yang menjadi cikal bakal mobil modern.', sort_order: 20 },
  { year_label: '1908', title: 'Ford Model T', body: 'Model T diluncurkan dan membuat mobil terjangkau bagi jauh lebih banyak orang.', sort_order: 30 },
  { year_label: '1913', title: 'Lini perakitan bergerak', body: 'Ford menerapkan lini perakitan bergerak di Highland Park sehingga waktu produksi turun drastis.', sort_order: 40 },
  { year_label: '1997', title: 'Toyota Prius', body: 'Prius generasi pertama dipasarkan di Jepang sebagai mobil hibrida produksi massal pertama di dunia.', sort_order: 50 },
  { year_label: '2008', title: 'Tesla Roadster', body: 'Roadster mulai dikirim ke pelanggan dan membuka jalan bagi era mobil listrik modern.', sort_order: 60 },
  { year_label: '2020-an', title: 'Mobil terdefinisi perangkat lunak', body: 'Pembaruan perangkat lunak jarak jauh (OTA), bantuan pengemudi, dan konsep SDV mulai menjadi standar baru.', sort_order: 70 },
];
