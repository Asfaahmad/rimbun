# Catatan perubahan

Siapa mengerjakan apa di repo Rimbun, yang terbaru di atas. Setiap perubahan dicatat di sini sebelum di-push, lalu kode commit-nya diisi setelah masuk ke GitHub.

## Rombak tampilan web (Asfa Ahmad)

Mulai 24 Desember 2026. Prototipe sudah disetujui, sekarang dipasang bertahap ke repo.

### Yang sudah dikerjakan

| No | Tanggal | Pekerjaan | Hasil |
| ---: | --- | --- | --- |
| 1 | 24 Des 2026 | Mencari referensi desain di Awwwards dan Dribbble | Tujuh referensi, daftarnya di bagian Sumber |
| 2 | 24 Des 2026 | Menyiapkan data peta hutan dari vektor MiniLM di `data/` | Letak 350 artikel, hasil 10 kueri uji, dan kata yang cocok dalam satu berkas JSON |
| 3 | 24 Des 2026 | Membuat prototipe untuk laptop dan HP | Lima halaman: Beranda, Hasil, Bandingkan, Evaluasi, Cara kerja |
| 4 | 24 Des 2026 | Memeriksa prototipe | Angka evaluasi sama dengan `results/summary.csv` dan `results/per_query.csv`, bisa dipakai dengan keyboard, kontras teks minimal 4,5:1 |

### Yang berubah

| Bagian | Sebelumnya | Sesudahnya |
| --- | --- | --- |
| Beranda | Latar langit dan kolom cari | Hutan 350 pohon. Satu pohon adalah satu artikel, dan pohonnya menyingkir saat kolom cari dibuka |
| Hasil | Daftar hasil saja | Daftar di kiri, peta hutan di kanan. Pohon yang menjadi hasil berbunga dan diberi nomor |
| Bandingkan | Tab di halaman hasil dan contoh singkat di beranda | Halaman sendiri berisi tiga kolom, dengan garis yang menghubungkan artikel yang sama |
| Evaluasi | Jendela kecil berisi angka | Halaman sendiri. Satu bunga adalah satu hasil, berwarna kalau berlabel relevan |
| Cara kerja | Jendela kecil berisi teks | Halaman sendiri dengan contoh hitungan dari kueri yang dipilih |
| Huruf | Inter | Climate Crisis untuk judul, Schibsted Grotesk untuk teks |

### Rencana commit

Dikerjakan di branch `tampilan-hutan`, satu topik per commit.

| No | Pesan commit | Berkas | Status | Kode |
| ---: | --- | --- | --- | --- |
| 1 | Tambah catatan perubahan | `CATATAN_PERUBAHAN.md` | Siap | |
| 2 | Tambah font Climate Crisis dan Schibsted Grotesk beserta lisensinya | `web/fonts/` | Siap | |
| 3 | Tambah data peta hutan dan skrip pembuatnya | `web/peta.json`, `scripts/buat_peta.py` | Data siap, skrip perlu dirapikan | |
| 4 | Gambar hutan 350 artikel | `web/kanopi.js` | Siap | |
| 5 | Ganti tampilan Beranda dan Hasil | `web/index.html`, `web/style.css`, `web/app.js` | Rencana | |
| 6 | Tambah halaman Bandingkan, Evaluasi, dan Cara kerja | Sama dengan nomor 5 | Rencana | |
| 7 | Rapikan tampilan HP dan pemakaian keyboard | Sama dengan nomor 5 | Rencana | |
| 8 | Tambah pengujian berkas web | `tests/test_web.py` | Rencana | |
| 9 | Perbarui README dan gambar tampilan | `README.md` | Rencana | |

### Yang tidak diubah

- `engine.py`, termasuk rumus BM25, Semantic, dan RRF.
- Isi `data/`, `evaluation/`, `results/`, dan `notebooks/`.
- Alamat server `/info` dan `/find`, supaya mode arsip dan mode langsung tetap bisa dipakai.

### Sumber

Font, keduanya berlisensi SIL Open Font License 1.1:

- [Climate Crisis](https://github.com/dancoull/ClimateCrisis)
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
