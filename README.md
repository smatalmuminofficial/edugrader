# EduGrade — Smart Grade Adjuster (Multi-Sekolah, Admin Sekolah & Guru Mapel)

Aplikasi web **Smart Grade Adjuster** berbasis client-side SPA yang terintegrasi dengan **Google Sheets (Google Apps Script)** untuk pengelolaan administrasi kelas & siswa, Capaian Pembelajaran (CP), penilaian akademik & sikap, simulasi katrol nilai real-time, perankingan kelas, analisis statistik deskriptif, serta pelaporan Excel (`.xlsx`) dan PDF/Cetak.

## Struktur Proyek

```
├── index.html     # Aplikasi utama (Multi-Sekolah, RBAC Admin vs Guru, CP, Sikap & GAS Sync)
├── Code.gs        # Backend Google Apps Script (Multi-School Isolation, Server-Side Auth, Leger & Sheet Sync)
├── vercel.json    # Konfigurasi routing (/ -> /index.html) & header keamanan Vercel
└── README.md      # Dokumentasi instalasi, reset spreadsheet & deployment

```

## Arsitektur Peran & Fitur (V4)

1. **Akses Awal Multi-Sekolah Terisolasi**:

   * Pengguna dapat memilih sekolah terdaftar atau mendaftarkan sekolah baru beserta akun **Admin Sekolah** pertamanya (`+ Daftar Sekolah Baru`).

   * Seluruh data kelas, siswa, guru, CP, dan nilai terisolasi berdasarkan `schoolId`.

2. **Peran Admin Sekolah (`role: 'admin'`) — Administrasi Murni**:

   * Tidak perlu mengampu mata pelajaran.

   * Mengelola **Master Kelas / Rombel**, **Master Data Siswa** (terintegrasi pilihan kelas & import massal), **Kelola Akun Guru & Penugasan Mapel**, **Identitas Sekolah & Predikat Nilai**, **Leger Lintas Mapel**, serta **Sinkronisasi Google Sheets**.

3. **Peran Guru Mapel (`role: 'teacher'`) — Penilaian & Katrol**:

   * Fokus pada pembelajaran: mengelola **Capaian Pembelajaran (CP)**, **Input Nilai Akademik & Sikap (Spiritual & Sosial) per Kelas**, **Katrol Nilai**, **Ranking Kelas**, **Analisis Nilai**, serta **Riwayat Katrol**.

## Panduan Reset Google Spreadsheets dari Awal

Jika Anda ingin mengosongkan dan memulai ulang Google Spreadsheets dari awal:

1. Buka Google Sheets Anda → **Ekstensi (Extensions) → Apps Script**.

2. Ganti seluruh kode dengan isi file **`Code.gs`** terbaru, lalu tekan **Ctrl + S**.

3. Pada toolbar atas Apps Script, pilih fungsi **`resetSpreadsheetFromEditor`** lalu klik **Run (Jalankan)** (berikan izin akses jika diminta). Seluruh sheet lama akan dibersihkan dan disisakan tab bersih `Leger_Lintas_Mapel`.

4. Klik **Deploy → Manage deployments → Edit (ikon pensil) → Version: New version → Deploy**.

5. Buka aplikasi web, klik **+ Daftar Sekolah Baru** untuk membuat akun Admin Sekolah pertama dan mulai mengisi Master Kelas, Master Siswa, serta Akun Guru Mapel.