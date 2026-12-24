/*
 * Tiga halaman di luar pencarian: Bandingkan, Evaluasi, dan Cara kerja.
 * Semua angkanya dihitung dari peta.json atau dari jawaban server, tidak ada yang ditulis tangan.
 */
(function () {
  'use strict';

  const R = window.Rimbun;
  const { $, $$, el, bunga, METODE, NAMA_METODE, keadaan } = R;

  const desimal = (angka, digit) => angka.toLocaleString('id-ID', { minimumFractionDigits: digit, maximumFractionDigits: digit });

  /** Mengisi pilihan kueri: sepuluh kueri uji, ditambah kueri bebas yang sedang dibuka. */
  function isiPilihan(select, terpilih) {
    const teks = R.peta.kueri.map((q) => q.teks);
    if (!teks.includes(terpilih)) teks.unshift(terpilih);
    select.replaceChildren(...teks.map((t) => el('option', { value: t, selected: t === terpilih }, t)));
  }

  /* ---------- Bandingkan ---------- */

  const TINGGI_BARIS = 78; // sama dengan tinggi .sel di style.css
  const LEBAR_JALUR = 92;
  const KOLOM = ['BM25', 'Hybrid', 'Semantic']; // Hybrid di tengah supaya garisnya terbaca ke dua sisi
  const SINGKAT = { BM25: 'kata yang sama', Hybrid: 'gabungan keduanya', Semantic: 'makna yang dekat' };
  const WARNA_JALUR = ['#C98A00', '#8A4CC4'];
  const JUMLAH = ['Tidak ada', 'Hanya satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh'];

  const teratas = (metode) => R.data.hasil[metode].slice(0, keadaan.jumlah);

  /** Bunga penanda label. Kueri bebas belum punya label, jadi tidak ada bunganya. */
  function bungaLabel(metode, x, ukuran) {
    if (!R.data.berlabel) return null;
    return bunga(metode, ukuran, { kosong: !x.relevan, label: x.relevan ? 'berlabel relevan' : 'tidak berlabel relevan' });
  }

  function kolomMetode(metode) {
    const isi = teratas(metode).map((x, i) => {
      const a = R.artikel(x.id);
      const tautan = R.TAUTAN_AMAN.test(a.url) ? { href: a.url, target: '_blank', rel: 'noopener noreferrer' } : {};
      return el('li', {}, el('a', {
        ...tautan, class: 'sel', 'data-id': x.id,
        onpointerenter: () => tunjuk(x.id), onpointerleave: () => tunjuk(null),
        onfocus: () => tunjuk(x.id), onblur: () => tunjuk(null),
      },
      el('span', { class: 'merek' }, String(i + 1)),
      el('span', { class: 'judul' }, a.judul),
      bungaLabel(metode, x, 24)));
    });
    return el('div', {},
      el('div', { class: 'kolom-kepala' },
        bunga(metode, 38),
        el('div', {}, el('h2', {}, metode), el('p', {}, SINGKAT[metode]))),
      el('canvas', { class: 'pulau', 'data-metode': metode, 'aria-hidden': 'true' }),
      isi.length ? el('ol', {}, ...isi) : el('p', { class: 'tidak-ada' }, 'Tidak ada artikel yang memuat kata di kueri ini.'));
  }

  /** Garis yang menghubungkan artikel yang sama di dua kolom bersebelahan. */
  function jalur(kiri, kanan, warna) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const baris = Math.max(...KOLOM.map((m) => teratas(m).length));
    svg.setAttribute('class', 'jalur');
    svg.setAttribute('height', baris * TINGGI_BARIS);
    svg.setAttribute('aria-hidden', 'true');
    teratas(kiri).forEach((x, i) => {
      const n = R.posisi(kanan, x.id, keadaan.jumlah);
      if (!n) return;
      const y1 = (i + 0.5) * TINGGI_BARIS;
      const y2 = (n - 0.5) * TINGGI_BARIS;
      const tengah = LEBAR_JALUR / 2;
      const garis = document.createElementNS(ns, 'path');
      garis.setAttribute('d', `M4 ${y1}C${tengah} ${y1} ${tengah} ${y2} ${LEBAR_JALUR - 4} ${y2}`);
      garis.setAttribute('stroke', warna);
      garis.dataset.id = x.id;
      svg.append(garis);
    });
    return svg;
  }

  let pulau = []; // peta kecil di kepala tiap kolom

  function gambarPulau(id = null) {
    for (const { metode, hutan } of pulau) {
      const isi = teratas(metode).filter((x) => !id || x.id === id);
      hutan.mekarkan(isi.map((x) => ({ id: x.id, warna: METODE[metode].bunga })), { redup: true });
    }
  }

  function siapkanPulau() {
    if (R.sempit.matches) return; // di HP yang tampil tabel kecil
    pulau = $$('#banding .pulau').map((kanvas) => {
      const hutan = new Kanopi(kanvas, R.peta.artikel, { tenang: true });
      const lebar = Math.min(Math.floor(kanvas.parentNode.clientWidth), 330);
      hutan.ukur(lebar, 220);
      hutan.pindah({ mode: 'pulau', x: 4, y: 4, w: lebar - 8, h: 208 }, false);
      hutan.tumbuh(0);
      return { metode: kanvas.dataset.metode, hutan };
    });
    gambarPulau();
  }

  /** Menyalakan satu artikel di semua kolom, garis, dan peta kecil. */
  function tunjuk(id) {
    $$('#banding [data-id]').forEach((n) => {
      n.classList.toggle('nyala', n.dataset.id === id);
      n.classList.toggle('samar', Boolean(id) && n.dataset.id !== id);
    });
    gambarPulau(id);
  }

  /** Untuk HP: satu daftar artikel dengan posisinya di tiap metode. */
  function tabelKecil() {
    const n = keadaan.jumlah;
    const semua = new Map(KOLOM.flatMap(teratas).map((x) => [x.id, x]));
    const nilai = (id) => KOLOM.reduce((jumlah, m) => jumlah + (R.posisi(m, id, n) || n + 4), 0);
    const urut = [...semua.values()].sort((a, b) => nilai(a.id) - nilai(b.id));
    $('#banding-kecil').replaceChildren(
      el('thead', {}, el('tr', {}, el('td'), ...KOLOM.map((m) => el('th', { scope: 'col' }, bunga(m, 26), m)))),
      el('tbody', {}, ...urut.map((x) => el('tr', {},
        el('th', { scope: 'row' }, R.judulArtikel(R.artikel(x.id))),
        ...KOLOM.map((m) => {
          const posisi = R.posisi(m, x.id, n);
          return el('td', {}, posisi
            ? el('span', { class: `posisi m-${METODE[m].bunga}${x.relevan ? '' : ' kosong'}` }, String(posisi))
            : el('span', { 'aria-label': `tidak masuk ${n} teratas` }, '–'));
        })))),
    );
  }

  function tampilkanBanding() {
    const { teks, berlabel } = R.data;
    const n = keadaan.jumlah;
    const sama = teratas('BM25').filter((x) => R.posisi('Semantic', x.id, n)).length;
    isiPilihan($('#kueri-banding'), teks);
    R.aturJumlah($('#jumlah-banding'));
    const hp = R.sempit.matches;
    const tanpaLabel = 'Kueri ini di luar sepuluh kueri uji, jadi artikelnya belum punya label relevan.';
    $('#ringkas-banding').textContent = `${JUMLAH[sama]} artikel yang masuk ${n} teratas BM25 sekaligus Semantic${hp
      ? '. Angka di bawah adalah posisinya di tiap metode.'
      : ` untuk “${teks}”. Garis menghubungkan artikel yang sama, dan Hybrid di tengah menggabungkan keduanya.`}`;
    $('#catatan-banding').textContent = hp
      ? `${berlabel ? 'Kotak berwarna berarti berlabel relevan.' : tanpaLabel} Tanda minus berarti tidak masuk ${n} teratas.`
      : `${berlabel ? 'Bunga berwarna di kanan judul berarti artikel itu berlabel relevan, bunga kosong berarti tidak.' : tanpaLabel} Peta kecil menunjukkan letak hasilnya di hutan.`;
    $('#banding').replaceChildren(
      kolomMetode('BM25'), jalur('BM25', 'Hybrid', WARNA_JALUR[0]),
      kolomMetode('Hybrid'), jalur('Hybrid', 'Semantic', WARNA_JALUR[1]),
      kolomMetode('Semantic'),
    );
    siapkanPulau();
    tabelKecil();
  }

  $('#kueri-banding').addEventListener('change', (e) => R.buka({ kueri: e.target.value }));
  $('#jumlah-banding').addEventListener('click', (e) => {
    const jumlah = Number(e.target.dataset.jumlah);
    if (jumlah && jumlah !== keadaan.jumlah) R.buka({ jumlah }, { ganti: true });
  });

  /* ---------- Evaluasi ---------- */

  const UKURAN = [
    ['P@5', 'Precision@5', 'Dari lima hasil teratas, berapa bagian yang relevan.'],
    ['Recall@5', 'Recall@5', 'Dari semua artikel relevan di koleksi, berapa bagian yang muncul di lima teratas.'],
    ['MRR@5', 'MRR@5', 'Seberapa cepat hasil relevan pertama muncul. Nilai 1 berarti selalu di posisi pertama.'],
  ];

  function tampilkanEvaluasi() {
    const { kueri, ringkasan } = R.peta;
    const relevan = (q, m) => q.hasil[m].slice(0, 5).filter((x) => x.relevan).length;

    $('#taman-kepala').replaceChildren(el('td'), ...NAMA_METODE.map((m) => el('th', { scope: 'col' },
      el('b', {}, m),
      el('span', { class: 'merek' }, String(kueri.reduce((jumlah, q) => jumlah + relevan(q, m), 0))),
      el('small', {}, `dari ${kueri.length * 5} hasil relevan`))));

    $('#taman-kueri').replaceChildren(...kueri.map((q, i) => el('tr', {},
      el('th', { scope: 'row' }, el('a', { href: R.alamat({ ...keadaan, halaman: 'hasil', kueri: q.teks }) }, q.teks)),
      ...NAMA_METODE.map((m, k) => {
        const lima = el('div', { class: 'lima', role: 'img', 'aria-label': `${relevan(q, m)} dari 5 relevan` });
        q.hasil[m].slice(0, 5).forEach((x, n) => {
          const b = bunga(m, 38, { kosong: !x.relevan });
          b.style.setProperty('--tunda', `${i * 45 + (k * 5 + n) * 22}ms`);
          lima.append(b);
        });
        return el('td', {}, lima);
      }))));

    $('#taman-ukuran').replaceChildren(...UKURAN.map(([kunci, nama, arti]) => el('tr', {},
      el('th', { scope: 'row' }, el('b', {}, nama), el('small', {}, arti)),
      ...NAMA_METODE.map((m) => el('td', {}, el('span', { class: 'nilai' }, bunga(m, 22), desimal(ringkasan[m][kunci], 2)))))));
  }

  /* ---------- Cara kerja ---------- */

  function barisBukti(isi, panjang, nilai, i) {
    const batang = el('div', { class: 'batang' });
    batang.style.width = `${panjang}%`;
    batang.style.animationDelay = `${i * 90}ms`;
    return el('div', { class: 'bukti-baris' }, isi, el('div', {}, batang), el('b', {}, nilai));
  }

  /** Posisi di metode lain. Kalau di luar sepuluh besar, dihitung balik dari skor RRF: skor = 1/(60+a) + 1/(60+b). */
  function posisiAsli(q, metode, x, posisiPasangan) {
    const n = q.hasil[metode].findIndex((y) => y.id === x.id) + 1;
    return n || Math.round(1 / (x.skor - 1 / (60 + posisiPasangan)) - 60);
  }

  function tampilkanCara() {
    const q = R.kueriUji(keadaan.kueri) || R.kueriUji(R.KUERI_AWAL);
    isiPilihan($('#kueri-cara'), q.teks);

    const terbesar = Math.max(...q.kata.map((k) => k.bobot));
    $('#bukti-kata').replaceChildren(...q.kata.map((k, i) => barisBukti(
      el('span', {}, k.teks, el('small', {}, `kata dasar ${k.akar.join(' + ')}, ada di ${k.artikel.join(' dan ')} artikel`)),
      (k.bobot / terbesar) * 100, desimal(k.bobot, 2), i)));

    $('#bukti-makna').replaceChildren(...q.hasil.Semantic.slice(0, 4).map((x, i) => barisBukti(
      el('span', {}, R.artikel(x.id).judul), x.skor * 100, desimal(x.skor, 3), i)));

    const x = q.hasil.Hybrid[0];
    const diSemantic = q.hasil.Semantic.findIndex((y) => y.id === x.id) + 1;
    const a = posisiAsli(q, 'BM25', x, diSemantic);
    const b = posisiAsli(q, 'Semantic', x, a);
    const nilai = [a, b].map((n) => 1 / (60 + n));
    $('#bukti-rrf').replaceChildren(
      el('h3', {}, `Contoh: ${R.artikel(x.id).judul}`),
      el('div', { class: 'hitung' },
        el('span', {}, `BM25 posisi ${a}`), el('span', {}, `1 / (60 + ${a})`), el('b', {}, desimal(nilai[0], 5)),
        el('span', {}, `Semantic posisi ${b}`), el('span', {}, `1 / (60 + ${b})`), el('b', {}, desimal(nilai[1], 5)),
        el('p', { class: 'jumlahnya' }, `Jumlahnya ${desimal(nilai[0] + nilai[1], 5)}, yang tertinggi, jadi artikel ini posisi 1 di Hybrid.`)),
    );
  }

  $('#kueri-cara').addEventListener('change', (e) => R.buka({ kueri: e.target.value }));

  Object.assign(R.HALAMAN, {
    bandingkan: {
      judul: () => `Bandingkan: ${R.data.teks} | Rimbun`,
      punyaKueri: true, butuhHasil: true, tampil: tampilkanBanding, ukurUlang: tampilkanBanding,
    },
    evaluasi: { judul: () => 'Evaluasi | Rimbun', tampil: tampilkanEvaluasi },
    'cara-kerja': { judul: () => 'Cara kerja | Rimbun', punyaKueri: true, tampil: tampilkanCara },
  });
})();
