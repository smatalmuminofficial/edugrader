EduGrade — Smart Grade Adjuster (Multi-Guru, Multi-Mapel & Capaian Pembelajaran)

Aplikasi web Smart Grade Adjuster berbasis client-side SPA yang terintegrasi dengan Google Sheets (Google Apps Script) untuk pengelolaan nilai siswa, Capaian Pembelajaran (CP), simulasi katrol nilai real-time, perankingan kelas, analisis statistik deskriptif, serta pelaporan Excel (.xlsx) dan PDF/Cetak.

Struktur Proyek

├── edugrade_smart_grade_adjuster.html   # Aplikasi utama (UI, Logic, Chart, Import/Export & GAS Sync)
├── Code.gs                              # Backend Google Apps Script (Multi-Guru, Leger & CP Sync)
├── vercel.json                          # Konfigurasi routing & header keamanan untuk Vercel
└── README.md                            # Dokumentasi instalasi & deployment


Fitur Utama

Multi-Guru & Multi-Mata Pelajaran

Setiap guru memiliki akun terpisah (NIP/Username & PIN) dan dapat mengampu satu atau lebih mata pelajaran.

Beralih antar mata pelajaran langsung dari bilah atas tanpa memuat ulang halaman.

Manajemen Capaian Pembelajaran (CP) & Deskripsi Otomatis

Kelola Kode CP, Elemen/Lingkup Materi, serta Rumusan Deskripsi CP per mata pelajaran.

Input nilai per CP otomatis menghitung rata-rata Nilai Asli Mapel dan menyusun Deskripsi Capaian Rapor berdasarkan CP tertinggi dan terendah siswa.

Smart Grade Adjuster (Katrol Nilai Real-Time)

Mendukung metode Linear Min-Max dan Tambah Konstan (+ Delta) dengan pengaturan KKM, Batas Bawah (clipping), dan pembulatan desimal.

Preview perubahan nilai, selisih, serta pergeseran peringkat kelas secara langsung sebelum disimpan ke riwayat skenario.

Analisis Statistik & Pelaporan

Dashboard & Analisis Nilai lengkap (Mean, Median, Modus, Min/Max, Range, Standar Deviasi, ketuntasan KKM, histogram, dan distribusi predikat).

Ekspor rapi ke Excel (.xlsx), CSV, Backup JSON, serta Cetak / Simpan PDF siap tanda tangan.

Auto-Sync & Smart Merge Google Sheets (Code.gs)

Menggunakan LockService dan penggabungan cerdas per mata pelajaran sehingga nilai mapel & CP Guru A tidak tertimpa saat Guru B melakukan sinkronisasi secara bersamaan.

Otomatis membentuk tab Leger_Lintas_Mapel, Capaian_Pembelajaran, Daftar_Guru, Riwayat_Katrol_All, dan Mapel_<Nama_Mapel>.

Cara Deploy ke Vercel

Pastikan keempat file (edugrade_smart_grade_adjuster.html, Code.gs, vercel.json, README.md) berada di dalam direktori root repositori GitHub/GitLab/Bitbucket Anda (atau folder proyek lokal).

Via Dashboard Vercel:

Buka vercel.com → Add New… → Project.

Pilih repositori proyek ini.

Pada bagian Build & Output Settings, biarkan default (Framework Preset: Other), karena vercel.json sudah mengarahkan rute utama / ke /edugrade_smart_grade_adjuster.html.

Klik Deploy.

Via Vercel CLI:

npm i -g vercel
vercel --prod


Cara Memperbarui Script Code.gs di Google Sheets

Buka Google Sheets Anda, lalu pilih menu Ekstensi (Extensions) → Apps Script.

Ganti seluruh kode lama di editor Apps Script dengan isi terbaru dari file Code.gs, lalu tekan Ctrl+S untuk menyimpan.

Klik Deploy → Manage deployments → Edit (ikon pensil) → Version: New version → Deploy agar URL Web App tetap sama tanpa perlu mengubah pengaturan di aplikasi.

Jika menggunakan URL Web App baru, tempelkan URL /exec tersebut pada menu Pengaturan → Sinkronisasi Google Sheets di dalam aplikasi, lalu klik Salin Link Guru untuk dibagikan ke rekan guru.
