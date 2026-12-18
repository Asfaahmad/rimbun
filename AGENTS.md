# Aturan kerja Rimbun
Tujuan proyek adalah demo lokal Tugas 3 Temu Kembali Informasi C, kelompok 21 UMM. Bahasa antarmuka Indonesia. Baca README.md, SKILL.md dan PROMPT_ANTIGRAVITY.md. Jalankan versi dasar sebelum membuat perubahan, lalu periksa diff. Pertahankan perubahan pengguna. Jangan hapus atau timpa notebook, data/, evaluation/ dan results/. Jangan gunakan Streamlit, data tiruan, layanan LLM, telemetri, atau unggahan eksternal. Jangan publish maupun push otomatis.

## Kontrak
- server.py hanya menyajikan web/ dan dua endpoint localhost. Jangan menyajikan root proyek. GET /info menghasilkan live, queries, summary dan per. GET /find?q=... menghasilkan larik berisi method, rank, score, doc_id, title, url, snippet, category. Konversi angka CSV sebelum memformat. URL kueri memakai encodeURIComponent. Tampilkan teks via textContent dan batasi tautan ke Greeners HTTPS.
- Pertahankan mode arsip untuk demonstrasi tanpa model dan mode langsung untuk kueri baru. Jangan mengganti mode diam-diam. Jangan mengirim isi artikel lengkap ke browser atau layanan pihak ketiga.
- engine.py berasal dari sel BM25 dan search notebook. Urutan ID harus sesuai dengan matriks 350 × 384. Verifikasi hash, parameter, normalisasi dan revisi di results/config.json. Dilarang fitting ulang. Kueri semantik memakai kalimat asli. BM25 memakai Sastrawi. RRF k=60 dan posisi dimulai dari 1. Jika skor seri gunakan ID numerik. Jangan menjumlahkan skor mentah.
- Metrik makro K=5 dari 10 kueri, sekalipun tampilan memilih 10 hasil. RR per kueri berbeda dengan MRR agregat. Jangan menyebut MRR akurasi. Tampilkan keterbatasan label aturan. Jangan menandai label sebagai hasil validasi manusia.
- Utamakan CSS, JS dan Python yang sudah ada. Hindari dependensi besar. Gunakan aset lokal berizin. Pertahankan tautan sumber. Jangan menyimpan .venv atau model di Git.

## Selesai bila
Periksa check.py, mode arsip, kueri bebas, perbandingan tiga kolom, tombol Top 5/10, error dan akses keyboard. Laporkan file berubah, hasil tes, kegagalan dan langkah menjalankan. Jika unduhan model gagal, selesaikan pekerjaan UI dengan arsip dan nyatakan batas pengujiannya.
