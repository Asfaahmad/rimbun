# Catatan perubahan

Siapa mengerjakan apa di repo Rimbun, yang terbaru di atas. Setiap perubahan dicatat di sini beserta kode commit-nya.

## Rombak tampilan web (Asfa Ahmad)

24 Desember 2026, di branch `tampilan-hutan`. Semua bagian sudah dipasang dan sudah online di [rimbun.streamlit.app](https://rimbun.streamlit.app), dan sudah digabung ke `main` lewat PR #3.

### Yang sudah dikerjakan

| No | Tanggal | Pekerjaan | Hasil |
| ---: | --- | --- | --- |
| 1 | 24 Des 2026 | Mencari referensi desain di Awwwards dan Dribbble | Tujuh referensi, daftarnya di bagian Sumber |
| 2 | 24 Des 2026 | Menyiapkan data peta hutan dari vektor MiniLM di `data/` | Letak 350 artikel, hasil 10 kueri uji, dan kata yang cocok dalam satu berkas JSON |
| 3 | 24 Des 2026 | Membuat prototipe untuk laptop dan HP | Lima halaman: Beranda, Hasil, Bandingkan, Evaluasi, Cara kerja |
| 4 | 24 Des 2026 | Memeriksa prototipe | Angka evaluasi sama dengan `results/summary.csv` dan `results/per_query.csv`, bisa dipakai dengan keyboard, kontras teks minimal 4,5:1 |
| 5 | 24 Des 2026 | Memasang desain ke repo | Satu topik per commit, daftarnya di bawah |
| 6 | 24 Des 2026 | Memeriksa hasil akhirnya | Sepuluh pengujian lulus, 300 posisi hasil di layar sama dengan `results/top10.csv`, dan tidak ada yang keluar layar pada lebar 320 sampai 1440 px |
| 7 | 24 Des 2026 | Memasang versi Streamlit | Kueri bebas bisa dipakai online dengan model MiniLM yang asli. Sepuluh kueri uji dijalankan ulang di sana, 300 dari 300 posisi sama dengan `results/top10.csv` |
| 8 | 24 Des 2026 | Merapikan repo | README disusun ulang, dan Vercel di repo ini diatur supaya hanya memasang folder `web/` |
| 9 | 24 Des 2026 | Mengganti huruf judul | Climate Crisis diganti karena kurang terbaca. Setelah mencoba Dela Gothic One, dipilih Chango. Teks di Beranda juga dibuat lebih besar dan tebal |
| 10 | 24 Des 2026 | Membersihkan file | Formulir peninjauan yang masih kosong dihapus. Notebook membuatnya lagi setiap kali dijalankan |
| 11 | 26 Des 2026 | Menampilkan skor di daftar hasil | Tiap hasil menampilkan skor kemiripan, skor BM25, atau skor RRF, termasuk untuk kueri bebas. 300 skor di layar sama dengan `results/top10.csv` |

### Yang berubah

| Bagian | Sebelumnya | Sesudahnya |
| --- | --- | --- |
| Beranda | Latar langit dan kolom cari | Hutan 350 pohon. Satu pohon adalah satu artikel, dan pohonnya menyingkir saat kolom cari dibuka |
| Hasil | Daftar hasil saja | Daftar di kiri, peta hutan di kanan. Pohon yang menjadi hasil berbunga dan diberi nomor. Skornya tampil di setiap hasil |
| Bandingkan | Tab di halaman hasil dan contoh singkat di beranda | Halaman sendiri berisi tiga kolom, dengan garis yang menghubungkan artikel yang sama |
| Evaluasi | Jendela kecil berisi angka | Halaman sendiri. Satu bunga adalah satu hasil, berwarna kalau berlabel relevan |
| Cara kerja | Jendela kecil berisi teks | Halaman sendiri dengan contoh hitungan dari kueri yang dipilih |
| Huruf | Inter | Chango untuk judul, Schibsted Grotesk untuk teks |
| Kueri bebas | Hanya di laptop yang memasang modelnya | Bisa juga online lewat Streamlit |

### Daftar commit

| No | Kode | Pesan commit | Berkas utama |
| ---: | --- | --- | --- |
| 1 | `6883cc9` | Tambah catatan perubahan | `CATATAN_PERUBAHAN.md` |
| 2 | `a6ec865` | Tambah font Climate Crisis dan Schibsted Grotesk beserta lisensinya | `web/fonts/` |
| 3 | `0670506` | Tambah data peta hutan dan skrip pembuatnya | `web/peta.json`, `scripts/buat_peta.py` |
| 4 | `f2bbbb1` | Gambar hutan 350 artikel | `web/kanopi.js` |
| 5 | `96683ec` | Ganti tampilan Beranda dan Hasil | `web/index.html`, `web/style.css`, `web/app.js`, `web/favicon.svg`. Font Inter dihapus |
| 6 | `d78a9e4` | Tambah halaman Bandingkan, Evaluasi, dan Cara kerja | `web/halaman.js`, `web/index.html`, `web/style.css` |
| 7 | `a77d86c` | Rapikan tampilan HP dan pemakaian keyboard | `web/style.css`, `web/app.js`, `web/halaman.js`, `web/kanopi.js` |
| 8 | `bc84b42` | Tambah pengujian berkas web | `tests/test_web.py` |
| 9 | `d555e32` | Perbarui README dan gambar tampilan | `README.md`, `docs/` |
| 10 | `f075def` | Isi kode commit di catatan perubahan | `CATATAN_PERUBAHAN.md` |
| 11 | `1ed1287` | Tambah versi Streamlit supaya kueri bebas bisa dipakai online | `deploy/`, `.streamlit/config.toml`, `web/streamlit.js`, `web/app.js`, `tests/test_web.py` |
| 12 | `a6efaad` | Atur Vercel supaya hanya memasang folder web | `vercel.json` |
| 13 | `f906ffc` | Sisakan ruang untuk tombol Streamlit di HP | `web/streamlit.js`, `web/style.css` |
| 14 | `aa316b8` | Rapikan README dan tambah tautan demo | `README.md`, `.gitattributes` |
| 15 | `139213d` | Catat pekerjaan deploy | `CATATAN_PERUBAHAN.md` |
| 16 | `1f1a8c6` | Jelaskan deploy Streamlit di README | `README.md`, `CATATAN_PERUBAHAN.md` |
| 17 | `081e73d` | Perbarui status di catatan perubahan | `CATATAN_PERUBAHAN.md` |
| 18 | `a1f3617` | Ganti huruf judul supaya lebih mudah dibaca | `web/fonts/`, `web/style.css`, `web/index.html`, `docs/` |
| 19 | `a4cdc8c` | Catat penggantian huruf judul | `CATATAN_PERUBAHAN.md` |
| 20 | `8a0fea8` | Ganti huruf judul ke Chango | `web/fonts/`, `web/style.css`, `web/index.html`, `docs/` |
| 21 | `74c6cde` | Catat pilihan huruf Chango | `CATATAN_PERUBAHAN.md` |
| 22 | `4e746a5` | Hapus formulir peninjauan yang kosong | `results/review_template.csv`, `README.md` |
| 23 | `7f34b6b` | Tampilkan skor di daftar hasil | `web/app.js`, `web/style.css`, `deploy/streamlit_app.py`, `tests/test_web.py`, `docs/hasil.jpg` |

Nomor 1 sampai 16 masuk lewat PR #3, nomor 18 sampai 21 lewat PR #4, nomor 22 lewat PR #5, dan nomor 23 lewat PR #6. Commit terakhir hanya memperbarui catatan ini.

### Yang tidak diubah

- `engine.py`, termasuk rumus BM25, Semantic, dan RRF.
- Isi `data/`, `evaluation/`, `results/`, dan `notebooks/`.
- `server.py`, jadi alamat `/info` dan `/find` untuk mode arsip dan mode langsung tetap sama.

### Sumber

Font, keduanya berlisensi SIL Open Font License 1.1:

- [Chango](https://fonts.google.com/specimen/Chango)
- [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk)

Referensi tampilan:

- Awwwards: [Searching for Birds](https://searchingforbirds.visualcinnamon.com/), [Future Library](https://www.futurelibrary.no/), [FŪDO](https://fudo.tree-public-squares.com/), [Harvard Film Archive](https://harvardfilmarchive.org/)
- Dribbble: [Sunshine Muse](https://dribbble.com/shots/27976732-Sunshine-Muse-Paper-Cut-Illustration), [Samina Agroflorestal](https://dribbble.com/shots/27616945-Samina-Agroflorestal-Logo-Brand-Identity), [Seelo](https://dribbble.com/shots/24777800-Seelo-A-Website-For-Biodiversity)

## Sebelumnya (Ahmad Hamdan Hamidiy)

| Tanggal | Perubahan | Kode |
| --- | --- | --- |
| 23 Des 2026 | Merapikan eksperimen, mengembalikan data dan notebook, menambah pengujian arsip | `c780724` |
| 19 Des 2026 | Tampilan versi 2: beranda baru, huruf Inter, jendela terpisah untuk Cara kerja dan Evaluasi | `b411abd` |
| 19 Des 2026 | Commit awal: demo pencarian lokal | `36d78ae` |
