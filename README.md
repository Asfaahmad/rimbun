# Rimbun — Pencarian artikel lingkungan

Rimbun membandingkan BM25, pencarian semantik dengan MiniLM multibahasa, dan Reciprocal Rank Fusion (RRF) pada 350 artikel [Greeners.co](https://www.greeners.co/).

[Notebook eksperimen](notebooks/Tugas3_Greeners.ipynb) · [Kueri uji](evaluation/queries.csv) · [Hasil per kueri](results/per_query.csv) · [Konfigurasi](results/config.json) · [Catatan perubahan](CATATAN_PERUBAHAN.md)

![Beranda Rimbun: hutan 350 pohon dengan kolom cari di tengahnya](docs/beranda.jpg)

## Demo tanpa instalasi model

Gunakan Python 3.11 atau 3.12. Jalankan perintah berikut dari direktori utama repositori, atau klik dua kali `scripts/ARSIP.bat` pada Windows.

```bash
python server.py --open
```

Buka http://127.0.0.1:8765, klik kolom cari, pilih **pengelolaan limbah makanan**, lalu buka **Bandingkan metode**. Mode arsip menggunakan sepuluh kueri tersimpan. Tekan Ctrl+C untuk menghentikan server sebelum berpindah mode.

## Pencarian bebas

Pada Windows jalankan `scripts/MULAI.bat`. Pada Linux atau macOS gunakan lingkungan virtual berikut.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install torch==2.8.0 -r requirements.txt
python server.py --live --open
```

Koneksi internet diperlukan untuk memasang dependensi dan mengunduh [model MiniLM](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2) pertama kali. Kueri baru diproses di komputer lokal. Urutan artikel harus sesuai dengan matriks vektor.

## Cara membaca hutan

Satu pohon adalah satu artikel.

| Yang terlihat | Artinya |
| --- | --- |
| Bentuk pohon | Kategori: berita, ide dan inovasi, atau aksi |
| Lebar tajuk | Panjang artikel |
| Warna daun | Tanggal terbit, makin muda makin baru |
| Letak | Kedekatan topik, dari vektor MiniLM yang diringkas dengan t-SNE |
| Bunga | Hasil pencarian: kuning untuk BM25, ungu untuk Semantic, jingga untuk Hybrid |

![Halaman hasil: daftar artikel di kiri, peta hutan dengan pohon berbunga di kanan](docs/hasil.jpg)

![Halaman Bandingkan: tiga kolom peringkat dengan garis yang menghubungkan artikel yang sama](docs/bandingkan.jpg)

Tampilannya memakai HTML, CSS, dan JavaScript biasa tanpa pustaka luar. Dalam mode arsip, folder [web](web/) tidak membutuhkan server Python, jadi bisa dipasang di hosting statis.

## Struktur proyek

| Lokasi | Isi |
| --- | --- |
| [notebooks](notebooks/) | Notebook Colab dengan keluaran eksperimen |
| [data](data/) | Artikel dan matriks 350 × 384 |
| [evaluation](evaluation/) | Kueri dan kriteria relevansi untuk 3.500 pasangan |
| [results](results/) | Peringkat, label, metrik, konfigurasi, dan formulir peninjauan |
| [web](web/) | Antarmuka HTML, CSS, JavaScript, data peta, ikon, dan font |
| [scripts](scripts/) | Peluncur Windows dan pembuat peta hutan |
| [tests](tests/) | Pemeriksaan arsip, tampilan, dan pencarian langsung |
| [docs](docs/) | Gambar tampilan untuk README |
| [server.py](server.py) dan [engine.py](engine.py) | Server lokal dan mesin pencarian |

## Reproduksi eksperimen

Buka notebook di Jupyter dari direktori utama atau folder notebooks. Di Colab, salin folder data dan evaluation ke `MyDrive/Temu Kembali Informasi/Tugas 3/` atau sesuaikan lokasi root pada sel konfigurasi. Setiap eksekusi menulis subfolder baru di results. Server membaca arsip utama sehingga hasil percobaan baru tidak otomatis menggantikan hasil demo.

Kalau arsip utama di data, evaluation, atau results memang diganti, buat ulang peta hutannya supaya tampilannya ikut berubah:

```bash
python -m pip install numpy scipy scikit-learn
python scripts/buat_peta.py
```

| Metode | Precision@5 | Recall@5 | MRR@5 |
| --- | ---: | ---: | ---: |
| BM25 | 0,8400 | 0,3397 | 0,9500 |
| Semantik | 0,7200 | 0,2682 | 0,9500 |
| Hibrida RRF | 0,8000 | 0,3127 | 1,0000 |

Angka merupakan rata-rata sepuluh kueri. Label ditentukan secara otomatis berdasarkan aturan pada judul dan 1.600 karakter awal artikel. Penilaian manusia dapat berbeda. Teks dan tautan sumber Greeners.co digunakan untuk studi akademik.

## Pengujian

- `python -m unittest tests.test_archive` memeriksa endpoint, urutan, label, dan metrik tanpa model.
- `python -m unittest tests.test_web` memeriksa bahwa data di tampilan sama dengan data, kueri, dan hasil di repositori.
- `python -m tests.check_live` membandingkan 300 posisi hasil dengan arsip dan mencoba kueri bebas setelah dependensi model terpasang.

Proyek Temu Kembali Informasi, Informatika UMM — Ahmad Hamdan Hamidiy dan Asfa Ahmad.
