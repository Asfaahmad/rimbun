# Rimbun — Pencarian artikel lingkungan

Rimbun membandingkan BM25, pencarian semantik dengan MiniLM multibahasa, dan Reciprocal Rank Fusion (RRF) pada 350 artikel [Greeners.co](https://www.greeners.co/).

[Notebook eksperimen](notebooks/Tugas3_Greeners.ipynb) · [Kueri uji](evaluation/queries.csv) · [Hasil per kueri](results/per_query.csv) · [Konfigurasi](results/config.json)

## Demo tanpa instalasi model

Gunakan Python 3.11 atau 3.12. Jalankan perintah berikut dari direktori utama repositori, atau klik dua kali `scripts/ARSIP.bat` pada Windows.

```bash
python server.py --open
```

Buka http://127.0.0.1:8765, pilih contoh **pengelolaan limbah makanan**, lalu pilih **Bandingkan**. Mode arsip menggunakan sepuluh kueri tersimpan. Tekan Ctrl+C untuk menghentikan server sebelum berpindah mode.

## Pencarian bebas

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
| [notebooks](notebooks/) | Notebook Colab dengan keluaran eksperimen |
| [data](data/) | Artikel dan matriks 350 × 384 |
| [evaluation](evaluation/) | Kueri dan kriteria relevansi untuk 3.500 pasangan |
| [results](results/) | Peringkat, label, metrik, konfigurasi, dan formulir peninjauan |
| [web](web/) | Antarmuka HTML, CSS, JavaScript, ikon, dan font |
| [scripts](scripts/) | Peluncur Windows |
| [tests](tests/) | Pemeriksaan arsip dan pencarian langsung |
| [server.py](server.py) dan [engine.py](engine.py) | Server lokal dan mesin pencarian |

## Reproduksi eksperimen

Buka notebook di Jupyter dari direktori utama atau folder notebooks. Di Colab, salin folder data dan evaluation ke `MyDrive/Temu Kembali Informasi/Tugas 3/` atau sesuaikan lokasi root pada sel konfigurasi. Setiap eksekusi menulis subfolder baru di results. Server membaca arsip utama sehingga hasil percobaan baru tidak otomatis menggantikan hasil demo.

| Metode | Precision@5 | Recall@5 | MRR@5 |
| --- | ---: | ---: | ---: |
| BM25 | 0,8400 | 0,3397 | 0,9500 |
| Semantik | 0,7200 | 0,2682 | 0,9500 |
| Hibrida RRF | 0,8000 | 0,3127 | 1,0000 |

Angka merupakan rata-rata sepuluh kueri. Label ditentukan secara otomatis berdasarkan aturan pada judul dan 1.600 karakter awal artikel. Penilaian manusia dapat berbeda. Teks dan tautan sumber Greeners.co digunakan untuk studi akademik.

## Pengujian

- `python -m unittest tests.test_archive` memeriksa endpoint, urutan, label, dan metrik tanpa model.
- `python -m tests.check_live` membandingkan 300 posisi hasil dengan arsip dan mencoba kueri bebas setelah dependensi model terpasang.

Proyek Temu Kembali Informasi, Informatika UMM — Ahmad Hamdan Hamidiy dan Asfa Ahmad.
