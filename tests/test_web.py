"""Memeriksa folder web/ tanpa browser dan tanpa model."""
import html
import json
import re
import threading
import unittest
from pathlib import Path
from urllib.request import urlopen

from server import HTTPServer, Handler, queries, read, summary

WEB = Path('web')
METODE = ('BM25', 'Semantic', 'Hybrid')


class WebTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.peta = json.loads((WEB / 'peta.json').read_text(encoding='utf-8'))
        cls.html = (WEB / 'index.html').read_text(encoding='utf-8')
        cls.css = (WEB / 'style.css').read_text(encoding='utf-8')
        cls.js = {f.name: f.read_text(encoding='utf-8') for f in WEB.glob('*.js')}

    def test_artikel_sama_dengan_data(self):
        data = read('data/articles')
        self.assertEqual(len(self.peta['artikel']), 350)
        for pohon, a in zip(self.peta['artikel'], data, strict=True):
            self.assertEqual(pohon['id'], a['doc_id'])
            self.assertEqual(pohon['judul'], html.unescape(a['title']).strip())
            self.assertEqual(pohon['url'], a['url'])
            self.assertEqual(pohon['kategori'], a['category'])
            self.assertEqual(pohon['tanggal'], a['published_date'][:10])

    def test_letak_pohon(self):
        for sumbu in (('x', 'y'), ('px', 'py')):
            letak = {tuple(a[s] for s in sumbu) for a in self.peta['artikel']}
            self.assertEqual(len(letak), 350, 'Ada dua pohon di titik yang sama')
            self.assertTrue(all(0 <= n <= 1 for titik in letak for n in titik))

    def test_arsip_sama_dengan_hasil(self):
        rows = read('results/top10')
        self.assertEqual([q['teks'] for q in self.peta['kueri']], [q['query'] for q in queries])
        for q in self.peta['kueri']:
            for metode in METODE:
                asli = sorted((r for r in rows if r['query_id'] == q['id'] and r['method'] == metode),
                              key=lambda r: int(r['rank']))
                self.assertEqual([(x['id'], x['relevan']) for x in q['hasil'][metode]],
                                 [(r['doc_id'], int(r['relevant'])) for r in asli], (q['teks'], metode))
                for x, r in zip(q['hasil'][metode], asli, strict=True):
                    self.assertAlmostEqual(x['skor'], float(r['score']), places=4, msg=(q['teks'], metode, x['id']))

    def test_skor_ikut_dikirim_untuk_kueri_bebas(self):
        self.assertIn("'score'", Path('deploy/streamlit_app.py').read_text(encoding='utf-8'))
        self.assertIn('Number(r.score)', self.js['app.js'])

    def test_kata_kueri(self):
        for q, asli in zip(self.peta['kueri'], queries, strict=True):
            self.assertEqual([k['teks'] for k in q['kata']], asli['query'].split())
            self.assertEqual([a for k in q['kata'] for a in k['akar']], asli['query_tokens'].split())

    def test_ringkasan_sama_dengan_hasil(self):
        for row in summary:
            for kunci in ('P@5', 'Recall@5', 'MRR@5'):
                self.assertAlmostEqual(self.peta['ringkasan'][row['method']][kunci], float(row[kunci]), places=4)

    def test_berkas_yang_dipakai_ada(self):
        dipakai = re.findall(r'(?:href|src)="([^"#][^"]*)"', self.html) + re.findall(r'url\("([^")]+\.woff2)"\)', self.css)
        self.assertIn('halaman.js', dipakai)
        for nama in dipakai:
            self.assertTrue((WEB / nama).is_file(), nama)
        for font in (WEB / 'fonts').glob('*.woff2'):
            self.assertTrue(font.with_name(f'{font.stem}-lisensi.txt').is_file(), f'Lisensi {font.name} tidak ada')

    def test_jalan_tanpa_internet(self):
        """Tidak ada berkas, font, atau pustaka yang diambil dari situs lain."""
        boleh = ('http://www.w3.org/2000/svg', 'http://127.0.0.1:8765')
        for nama, isi in {'index.html': self.html, 'style.css': self.css, **self.js}.items():
            for alamat in re.findall(r'https?://[\w./:-]+', isi):
                self.assertTrue(alamat.startswith(boleh), f'{nama}: {alamat}')

    def test_teks_tidak_dipasang_sebagai_html(self):
        for nama, isi in self.js.items():
            self.assertIsNone(re.search(r'\.(innerHTML|outerHTML)\b|insertAdjacentHTML|document\.write', isi), nama)

    def test_paket_streamlit_sama_dengan_requirements(self):
        def paket(nama):
            baris = Path(nama).read_text(encoding='utf-8').splitlines()
            return {b.strip() for b in baris if b.strip() and not b.startswith(('#', '-'))}
        self.assertLessEqual(paket('requirements.txt'), paket('deploy/requirements.txt'))

    def test_jembatan_streamlit_dimuat_lebih_dulu(self):
        self.assertLess(self.html.index('streamlit.js'), self.html.index('app.js'))

    def test_server_menyajikan_web(self):
        with HTTPServer(('127.0.0.1', 0), Handler) as http:
            worker = threading.Thread(target=http.serve_forever, daemon=True)
            worker.start()
            try:
                for nama in ('', 'peta.json', 'kanopi.js', 'app.js', 'halaman.js', 'style.css', 'fonts/chango.woff2'):
                    with urlopen(f'http://127.0.0.1:{http.server_port}/{nama}') as jawaban:
                        self.assertEqual(jawaban.status, 200, nama)
            finally:
                http.shutdown()
                worker.join()


if __name__ == '__main__':
    unittest.main()
