# Rimbun

Mesin pencari untuk 350 artikel lingkungan dari [Greeners.co](https://www.greeners.co/). Rimbun membandingkan tiga cara mencari: BM25, pencarian semantik dengan MiniLM multibahasa, dan gabungan keduanya dengan Reciprocal Rank Fusion (RRF).

**Demo:** [rimbun.streamlit.app](https://rimbun.streamlit.app)

[![Beranda Rimbun: hutan 350 pohon dengan kolom cari di tengahnya](docs/beranda.jpg)](https://rimbun.streamlit.app)

[Notebook eksperimen](notebooks/Tugas3_Greeners.ipynb) · [Kueri uji](evaluation/queries.csv) · [Hasil per kueri](results/per_query.csv) · [Konfigurasi](results/config.json) · [Catatan perubahan](CATATAN_PERUBAHAN.md)

## Hasil evaluasi

| Metode | Precision@5 | Recall@5 | MRR@5 |
| --- | ---: | ---: | ---: |
| BM25 | 0,8400 | 0,3397 | 0,9500 |
| Semantik | 0,7200 | 0,2682 | 0,9500 |
| Hibrida RRF | 0,8000 | 0,3127 | 1,0000 |

Angka merupakan rata-rata sepuluh kueri. Label ditentukan secara otomatis berdasarkan aturan pada judul dan 1.600 karakter awal artikel. Penilaian manusia dapat berbeda.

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

## Menjalankan di komputer sendiri

### Mode arsip, tanpa memasang model

Gunakan Python 3.11 atau 3.12. Jalankan perintah berikut dari direktori utama repositori, atau klik dua kali `scripts/ARSIP.bat` pada Windows.

```bash
python server.py --open
```

Buka http://127.0.0.1:8765, klik kolom cari, pilih **pengelolaan limbah makanan**, lalu buka **Bandingkan metode**. Mode arsip menggunakan sepuluh kueri tersimpan. Tekan Ctrl+C untuk menghentikan server sebelum berpindah mode.

### Mode langsung, untuk kueri bebas

Pada Windows jalankan `scripts/MULAI.bat`. Pada Linux atau macOS gunakan lingkungan virtual berikut.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install torch==2.8.0 -r requirements.txt
python server.py --live --open
```

Koneksi internet diperlukan untuk memasang dependensi dan mengunduh [model MiniLM](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2) pertama kali. Kueri baru diproses di komputer lokal. Urutan artikel harus sesuai dengan matriks vektor.

## Struktur proyek

| Lokasi | Isi |
| --- | --- |
| [engine.py](engine.py) dan [server.py](server.py) | Mesin pencarian dan server lokal |
| [web](web/) | Antarmuka HTML, CSS, JavaScript, data peta, ikon, dan font |
| [deploy](deploy/) | Versi Streamlit beserta daftar paketnya |
| [data](data/) | Artikel dan matriks 350 × 384 |
| [notebooks](notebooks/) | Notebook Colab dengan keluaran eksperimen |
| [evaluation](evaluation/) | Kueri dan kriteria relevansi untuk 3.500 pasangan |
| [results](results/) | Peringkat, label, metrik, konfigurasi, dan formulir peninjauan |
| [scripts](scripts/) | Peluncur Windows dan pembuat peta hutan |
| [tests](tests/) | Pemeriksaan arsip, tampilan, dan pencarian langsung |
| [docs](docs/) | Gambar tampilan untuk README |

## Deploy

| Tempat | Pengaturan | Yang bisa dipakai |
| --- | --- | --- |
| Streamlit Community Cloud | Main file path `deploy/streamlit_app.py`, Python 3.12 | Sepuluh kueri uji dan kueri bebas |
| Hosting statis seperti Vercel | Folder `web/`, sudah diatur di `vercel.json` | Sepuluh kueri uji |

Aplikasi Streamlit gratis tidur kalau lama tidak dibuka. Buka beberapa menit sebelum presentasi, lalu coba satu kueri bebas supaya modelnya sudah siap.

## Reproduksi eksperimen

Buka notebook di Jupyter dari direktori utama atau folder notebooks. Di Colab, salin folder data dan evaluation ke `MyDrive/Temu Kembali Informasi/Tugas 3/` atau sesuaikan lokasi root pada sel konfigurasi. Setiap eksekusi menulis subfolder baru di results. Server membaca arsip utama sehingga hasil percobaan baru tidak otomatis menggantikan hasil demo.

Kalau arsip utama di data, evaluation, atau results memang diganti, buat ulang peta hutannya supaya tampilannya ikut berubah:

```bash
python -m pip install numpy scipy scikit-learn
python scripts/buat_peta.py
```

## Pengujian

- `python -m unittest tests.test_archive` memeriksa endpoint, urutan, label, dan metrik tanpa model.
- `python -m unittest tests.test_web` memeriksa bahwa data di tampilan sama dengan data, kueri, dan hasil di repositori.
- `python -m tests.check_live` membandingkan 300 posisi hasil dengan arsip dan mencoba kueri bebas setelah dependensi model terpasang.

## Tim

Proyek Temu Kembali Informasi, Informatika UMM.

- Ahmad Hamdan Hamidiy ([@hamdanhamidiy](https://github.com/hamdanhamidiy))
- Asfa Ahmad ([@Asfaahmad](https://github.com/Asfaahmad))

Pekerjaan tiap orang tercatat di [CATATAN_PERUBAHAN.md](CATATAN_PERUBAHAN.md). Teks dan tautan sumber Greeners.co digunakan untuk studi akademik.
