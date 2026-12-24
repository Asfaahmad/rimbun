"""Membuat web/peta.json: letak pohon, keterangan artikel, dan arsip hasil 10 kueri uji.

Tidak perlu dijalankan untuk membuka demo, karena web/peta.json sudah ada di repositori.
Jalankan ulang hanya kalau isi data/, evaluation/, atau results/ berubah:

    python -m pip install numpy scipy scikit-learn
    python scripts/buat_peta.py
"""
import csv
import html
import json
import math
import re
from pathlib import Path

import numpy as np
from scipy.optimize import linear_sum_assignment
from scipy.spatial import cKDTree
from sklearn.manifold import TSNE

ROOT = Path(__file__).resolve().parents[1]
METODE = ('BM25', 'Semantic', 'Hybrid')


def baca(nama):
    with open(ROOT / f'{nama}.csv', encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


# ---------- letak pohon ----------

def titik_merata(n, lebar, ulang=80):
    """n titik yang jaraknya hampir sama di bidang selebar `lebar` dan setinggi 1 (algoritme Lloyd)."""
    titik = np.random.default_rng(1).random((n, 2)) * [lebar, 1]
    gx, gy = np.meshgrid(np.linspace(0, lebar, 240), np.linspace(0, 1, 150))
    kisi = np.c_[gx.ravel(), gy.ravel()]
    for _ in range(ulang):
        milik = cKDTree(titik).query(kisi)[1]
        isi = np.maximum(np.bincount(milik, minlength=n), 1)
        for sumbu in (0, 1):
            titik[:, sumbu] = np.bincount(milik, kisi[:, sumbu], n) / isi
    return titik


def ratakan(peta, lebar, putar):
    """Memindahkan setiap artikel ke satu titik merata terdekat, supaya hutannya penuh tanpa bertumpuk."""
    a = np.deg2rad(putar)
    z = (peta - peta.mean(0)) @ np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
    bawah, atas = np.percentile(z, [2, 98], axis=0)
    z = (z - bawah) / (atas - bawah) * [lebar, 1]
    titik = titik_merata(len(z), lebar)
    jarak = ((z[:, None] - titik[None]) ** 2).sum(-1)
    return titik[linear_sum_assignment(jarak)[1]] / [lebar, 1]


def letak_pohon():
    """384 angka MiniLM diringkas menjadi 2 dimensi dengan t-SNE dari jarak kosinus.

    Perplexity, benih acak, dan sudut putar dipilih dari beberapa percobaan karena paling
    menjaga delapan tetangga terdekat (trustworthiness sekitar 0,90 setelah diratakan).
    """
    kunci = json.loads((ROOT / 'results/config.json').read_text(encoding='utf-8'))['hash_input']
    vektor = np.load(ROOT / 'data' / f'mean_{kunci}.npy').astype(float)
    jarak = np.clip(1 - vektor @ vektor.T, 0, None)
    np.fill_diagonal(jarak, 0)
    peta = TSNE(2, perplexity=20, metric='precomputed', init='random', random_state=2,
                early_exaggeration=12).fit_transform(jarak)
    return ratakan(peta, 1.6, 105), ratakan(peta, .55, 0)  # layar lebar, layar tinggi


# ---------- keterangan artikel ----------

def cuplikan(teks, batas=210):
    teks = html.unescape(re.sub(r'\s+', ' ', teks)).strip()
    teks = re.sub(r'^(?:Di )?Jakarta \(Greeners\)\s*[–—-]\s*', '', teks)
    teks = re.sub(r'\s+([),.;:])', r'\1', teks)
    teks = re.sub(r'\(\s+', '(', teks)
    if len(teks) > batas:
        teks = teks[:batas].rsplit(' ', 1)[0].rstrip(' ,.;:–-') + '…'
    return teks


def susun_artikel(artikel):
    lebar, tinggi = letak_pohon()
    urut = sorted(range(len(artikel)), key=lambda i: artikel[i]['published_date'])
    umur = {i: r / (len(artikel) - 1) for r, i in enumerate(urut)}  # 0 paling lama, 1 paling baru
    return [dict(
        id=a['doc_id'], judul=html.unescape(a['title']).strip(), url=a['url'], kategori=a['category'],
        tanggal=a['published_date'][:10], kata=int(a['word_count']), cuplikan=cuplikan(a['content']),
        umur=round(umur[i], 4),
        x=round(float(lebar[i, 0]), 4), y=round(float(lebar[i, 1]), 4),
        px=round(float(tinggi[i, 0]), 4), py=round(float(tinggi[i, 1]), 4),
    ) for i, a in enumerate(artikel)]


# ---------- arsip kueri uji ----------

def bobot(n, total):
    """IDF Robertson yang sama dengan BM25Retriever di engine.py."""
    return math.log(1 + (total - n + .5) / (n + .5))


def pasangkan(kata, akar):
    """Setiap kata punya satu kata dasar, kecuali yang dipecah Sastrawi: keanekaragaman -> aneka, ragam."""
    sisa, pasangan = list(akar), []
    for i, teks in enumerate(kata):
        punya = [sisa.pop(0)]
        while len(sisa) > len(kata) - i - 1 and sisa[0] in teks:
            punya.append(sisa.pop(0))
        pasangan.append((teks, punya))
    assert not sisa, (kata, akar)
    return pasangan


def susun_kueri(artikel):
    isi = {a['doc_id']: set(a['processed_text'].split()) for a in artikel}
    hasil = baca('results/top10')
    kueri = []
    for q in baca('evaluation/queries'):
        akar = q['query_tokens'].split()
        kata = []
        for teks, punya in pasangkan(q['query'].split(), akar):
            muncul = [sum(t in s for s in isi.values()) for t in punya]
            kata.append(dict(teks=teks, akar=punya, artikel=muncul,
                             bobot=round(sum(bobot(n, len(artikel)) for n in muncul), 3)))
        daftar = {m: [dict(id=r['doc_id'], skor=round(float(r['score']), 5), relevan=int(r['relevant']),
                           cocok=[t for t in akar if t in isi[r['doc_id']]])
                      for r in sorted((r for r in hasil if r['query_id'] == q['query_id'] and r['method'] == m),
                                      key=lambda r: int(r['rank']))]
                  for m in METODE}
        kueri.append(dict(id=q['query_id'], teks=q['query'], kata=kata, hasil=daftar))
    return kueri


def tulis(data, berkas):
    """Satu artikel dan satu kueri per baris, supaya perubahannya mudah dibaca di GitHub."""
    baris = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    bagian = [f'"{nama}":[\n' + ',\n'.join(map(baris, data[nama])) + '\n]' for nama in ('artikel', 'kueri')]
    berkas.write_text('{' + ',\n'.join(bagian + [f'"ringkasan":{baris(data["ringkasan"])}']) + '}\n', encoding='utf-8')


if __name__ == '__main__':
    artikel = baca('data/articles')
    ringkasan = {r['method']: {k: round(float(r[k]), 4) for k in ('P@5', 'Recall@5', 'MRR@5')}
                 for r in baca('results/summary')}
    tujuan = ROOT / 'web/peta.json'
    tulis(dict(artikel=susun_artikel(artikel), kueri=susun_kueri(artikel), ringkasan=ringkasan), tujuan)
    print(f'{tujuan.relative_to(ROOT)}: {len(artikel)} artikel, {tujuan.stat().st_size / 1024:.0f} KB')
