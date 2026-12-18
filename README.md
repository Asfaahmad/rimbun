# Rimbun • Demo lokal TKI C / 21
Ekstrak seluruh ZIP ke folder pendek, misalnya D:\Rimbun. Buka folder yang memuat server.py di Antigravity. Gunakan Python 3.11 atau 3.12 64-bit, dengan perintah python di PATH.

1. Untuk pratinjau cepat, klik ARSIP.bat atau jalankan `python server.py --open`. Hanya 10 kueri Colab. Tidak membutuhkan pip atau koneksi. Tutup dengan Ctrl+C sebelum berganti mode.
2. Untuk demo kueri bebas, klik MULAI.bat. Proses awal membutuhkan internet untuk PyTorch CPU, pustaka dan MiniLM sekitar 470 MB untuk bobot. Tunggu sampai browser terbuka. Sesudah pemasangan, jalankan langsung dengan `.venv\Scripts\python.exe server.py --live --open`. Jika port sibuk hentikan server sebelumnya.
3. Alamat http://127.0.0.1:8765. Jangan membuka index.html langsung. Di macOS/Linux buat venv, instal torch CPU 2.8.0 dan requirements.txt, lalu jalankan python server.py --live.
4. Untuk audit jalankan `.venv\Scripts\python.exe check.py`. Untuk mengembangkan desain, tempel isi PROMPT_ANTIGRAVITY.md di Agent. SKILL.md juga disalin di .agents/skills/greeners/.
5. Coba pengelolaan limbah makanan, perubahan iklim banjir, lalu pertanyaan bebas. Gunakan Bandingkan. Metrik evaluasi hanya berasal dari 10 kueri Colab. Arsip memakai results/top10.csv. Mode langsung memakai data/articles.csv dan mean_*.npy. Notebook disimpan untuk rujukan dan tetap menggunakan path Colab semula.
6. Sumber foto https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1800&q=85 . Artikel Greeners.co untuk demo akademik lokal. Jangan unggah folder utuh ke repositori publik. Hasil Colab 20261218_192853_159183_UTC. Tidak ada kunci API. Windows launcher belum diuji di Windows.
