EduGrade — Smart Grade Adjuster

Aplikasi manajemen penilaian akademik, Capaian Pembelajaran (CP), penilaian sikap, dan simulasi katrol nilai berbasis web dengan arsitektur Multi-Sekolah Terisolasi serta pemisahan peran antara Admin Sekolah dan Guru Mapel.

Fitur Utama

Mulai dari Nol & Multi-Sekolah Terisolasi:

Saat pertama kali dibuka, tidak ada data sekolah bawaan. Pengguna wajib mendaftarkan sekolah baru beserta akun Admin Sekolah pertama.

Mendukung banyak sekolah terpisah dalam satu instansi aplikasi.

Pemisahan Peran Tegas (Admin Sekolah vs Guru Mapel):

Admin Sekolah: Mengelola Master Kelas / Rombel, Master Data Siswa, Akun Guru Mapel & Penugasan Mata Pelajaran, Identitas Sekolah, Kategori Predikat Nilai, Leger Lintas Mapel, serta sinkronisasi Google Sheets. Admin tidak mengampu mata pelajaran.

Guru Mapel: Fokus pada penilaian mata pelajaran yang diampu—mengelola Capaian Pembelajaran (CP), Input Nilai Akademik & Sikap (Spiritual & Sosial) per Kelas, Katrol Nilai (Linear Min-Max & Tambah Konstan), Ranking Kelas, Analisis Statistik, dan Riwayat Skenario Katrol.

Sinkronisasi Dua Arah Google Sheets (Code.gs):

Penyimpanan terisolasi per schoolId dengan verifikasi PIN SHA-256 salted di sisi server.

Otomatis membuat tab Leger_Lintas_Mapel, Daftar_Kelas, Daftar_Guru, Capaian_Pembelajaran, Riwayat_Katrol_All, serta tab khusus per mata pelajaran.

Cara Reset Bersih Google Spreadsheets

Buka Google Spreadsheets Anda → klik menu Extensions → Apps Script.

Tempel seluruh kode terbaru dari file Code.gs lalu simpan (Ctrl+S).

Pada toolbar atas Apps Script, pilih fungsi resetSpreadsheetFromEditor lalu klik Run untuk mengosongkan seluruh tab lama di Spreadsheets.

Klik Deploy → Manage deployments → Edit (ikon pensil) → Version: New version → Deploy.
