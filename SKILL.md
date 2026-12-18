---
name: greeners
description: Mengembangkan dan menguji Rimbun, demo pencarian Greeners lokal dengan BM25, Semantic Search, dan Hybrid RRF.
---

# Alur desain dan implementasi
1. Baca kontrak AGENTS.md. Jalankan python server.py. Ambil tangkapan layar 1440×900 dan 390×844. Periksa struktur header, hasil, evaluasi dan metode. Catat perbedaan mode sebelum mengedit.
2. Pertahankan identitas editorial Indonesia. Gunakan hijau #102e22, kanvas #f6f6ed, aksen #d6ff91, teks #112f22. Judul serif kontras dengan italic untuk satu frasa, kontrol sans dan ID monospace. Grid desktop 12 kolom, margin 7vw, lebar isi 1160 px. Mobile 4 kolom, margin 20 px. Hierarki tipografi clamp, ruang negatif, garis tipis. Foto lokal forest.jpg memakai object-fit cover, overlay gelap di sisi teks. Jangan gunakan kembali logo situs referensi.
3. Untuk motion gunakan transform dan opacity. Reveal 450–750 ms, easing cubic-bezier(.22,1,.36,1), jeda antarelemen 40–65 ms maksimal 250 ms. Gerakan latar dibatasi area hero, sticky hanya desktop. Gunakan IntersectionObserver atau CSS view timeline dengan fallback terlihat. Batasi animasi pada viewport, hentikan saat tab tersembunyi. Hindari pengambilalihan scroll, kursor buatan, marquee otomatis dan video besar. Reduced motion menonaktifkan parallax, animasi masuk dan smooth scroll.
4. Uji alur kueri dengan Q2 dan Q8. Pada Q2 Precision@5 Semantic 1 dan BM25 0,6. Pada Q8 Semantic 0,6 dan BM25 1. Gunakan data asli. Tampilkan metode, peringkat, ID, skor, cuplikan dan tautan. Selaraskan posisi pada desktop dan gunakan tab atau urutan vertikal berlabel pada mobile. Skor RRF membutuhkan setidaknya lima desimal. Periksa fokus setelah pergantian tab, Enter, aria-live, ukuran target 44 px dan kontras 4,5:1.
5. Uji kueri kosong, kata asing, HTML sebagai teks, respons lambat, permintaan beruntun, hasil BM25 kosong, server mati. Abaikan respons lama. Pastikan tidak ada overflow horizontal di 360, 390, 768, 1366 dan 1920 px. Periksa console dan jaringan. Uji kedua mode terpisah. Jalankan python check.py di lingkungan model. Catat bila skor floating point CPU berbeda sedikit.
6. Simpan ringkasan perubahan dan cara demo. Jangan memasukkan hasil baru ke folder hasil Colab atau membuat bukti pengujian fiktif.
