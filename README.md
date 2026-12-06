# EduGrade — Smart Grade Adjuster (Multi-Guru, Multi-Mapel & Capaian Pembelajaran)

Aplikasi web **Smart Grade Adjuster** berbasis client-side SPA yang terintegrasi dengan **Google Sheets (Google Apps Script)** untuk pengelolaan nilai siswa, Capaian Pembelajaran (CP), simulasi katrol nilai real-time, perankingan kelas, analisis statistik deskriptif, serta pelaporan Excel (`.xlsx`) dan PDF/Cetak.

## Struktur Proyek

```text
├── index.html     # Aplikasi utama (UI, Logic, SHA-256 PIN Auth, Chart, Excel/PDF & GAS Sync)
├── Code.gs        # Backend Google Apps Script (Scoped Multi-Teacher Merge, Leger & CP Sync)
├── vercel.json    # Konfigurasi routing (/ -> /index.html) & header keamanan Vercel
└── README.md      # Dokumentasi instalasi & deployment
```

## Pembaruan Keamanan & Integritas Data (V2 Hardened)

1. **Routing Vercel Terkoreksi (`vercel.json`)**: Rute utama `/` mengarah langsung ke `/index.html`.
2. **Enkripsi PIN Guru (SHA-256)**: PIN guru di-hash menggunakan Web Crypto API (`SHA-256`) sebelum disimpan ke `localStorage` dan disinkronkan ke Google Sheets, dengan dukungan migrasi otomatis untuk PIN lama.
3. **Scoped Multi-Teacher Merge (`Code.gs`)**: Sinkronisasi hanya memperbarui CP dan konfigurasi katrol milik mata pelajaran aktif sehingga perubahan guru lain tidak saling menimpa.
4. **Pelacakan Penghapusan Siswa (`deletedNis`)**: Siswa yang dihapus tidak akan muncul kembali saat sinkronisasi ulang dari Google Sheets.
5. **Proteksi API Token (`APP_SECRET_TOKEN`)**: Validasi token pada `doGet` dan `doPost` di `Code.gs`.
6. **Penamaan Tab Mapel Paralel**: Jika satu mapel diampu lebih dari satu guru, tab otomatis diberi akhiran nama guru (`Mapel_<Mapel>_<Guru>`).

## Cara Memperbarui `Code.gs` di Google Sheets

1. Buka Google Sheets → **Ekstensi (Extensions) → Apps Script**.
2. Ganti seluruh isi kode dengan file **`Code.gs`** terbaru, lalu tekan **Ctrl+S**.
3. Pastikan konstanta `APP_SECRET_TOKEN` pada `Code.gs` sama dengan `GasSync.API_TOKEN` pada `index.html` (`EDUGRADE_ALMUMIN_2026`).
4. Klik **Deploy → Manage deployments → Edit (ikon pensil) → Version: New version → Deploy**.
