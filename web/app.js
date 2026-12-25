/*
 * Rimbun: data, alamat halaman, kolom cari, dan daftar hasil. Hutannya digambar oleh kanopi.js.
 *
 * Mode arsip   : hasil sepuluh kueri uji dibaca dari peta.json, yang dibuat dari results/top10.csv.
 *                Tidak butuh server, jadi folder web/ bisa dipasang di hosting biasa.
 * Mode langsung: kueri bebas dijawab server.py --live lewat /find, atau Streamlit lewat streamlit.js.
 *
 * Teks dari luar selalu dipasang sebagai teks, tidak pernah sebagai HTML.
 */
(function () {
  'use strict';

  const $ = (pilih, dalam = document) => dalam.querySelector(pilih);
  const $$ = (pilih, dalam = document) => [...dalam.querySelectorAll(pilih)];

  // skor: sebutan dan jumlah angka di belakang koma. Skala ketiganya berbeda, jadi tidak bisa saling dibandingkan.
  const METODE = {
    BM25: { bunga: 'bm25', skor: ['Skor BM25', 2], jelas: 'Artikel yang memuat kata-kata kueri. Kata yang jarang ada di koleksi dihitung lebih besar.' },
    Semantic: { bunga: 'semantic', skor: ['Kemiripan', 3], jelas: 'Artikel yang maknanya paling dekat dengan kueri, walaupun katanya tidak persis sama. Kemiripan paling tinggi 1.' },
    Hybrid: { bunga: 'hybrid', skor: ['Skor RRF', 5], jelas: 'Gabungan urutan BM25 dan Semantic. Artikel yang tinggi di keduanya naik ke atas.' },
  };
  const NAMA_METODE = Object.keys(METODE);
  const KATEGORI = { berita: 'Berita', 'ide-inovasi': 'Ide & Inovasi', aksi: 'Aksi' };
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const TAUTAN_AMAN = /^https:\/\/(www\.)?greeners\.co\//i;
  const KUERI_AWAL = 'pengelolaan limbah makanan';

  const tenang = matchMedia('(prefers-reduced-motion: reduce)');
  const sempit = matchMedia('(max-width: 860px)'); // sama dengan batas HP di style.css
  const keadaan = { halaman: '', kueri: '', metode: 'Semantic', jumlah: 5 };

  let peta = null; // isi peta.json
  let artikel = null; // Map id -> artikel
  let hutan = null; // Kanopi
  let data = null; // hasil untuk kueri yang sedang dibuka
  let langsung = false; // ada yang bisa menjawab kueri bebas

  /* ---------- bantuan ---------- */

  function el(tag, atribut = {}, ...isi) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(atribut)) {
      if (v === false || v == null) continue;
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...isi.filter((x) => x != null));
    return n;
  }

  /** Bunga berwarna untuk metode itu. kosong: hanya garisnya. */
  function bunga(metode, ukuran, { kosong = false, label = '' } = {}) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const use = document.createElementNS(ns, 'use');
    svg.setAttribute('class', `bunga m-${METODE[metode].bunga}${kosong ? ' kosong' : ''}`);
    svg.setAttribute('width', ukuran);
    svg.setAttribute('height', ukuran);
    if (label) {
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', label);
    } else {
      svg.setAttribute('aria-hidden', 'true');
    }
    use.setAttribute('href', `#bunga-${METODE[metode].bunga}`);
    svg.append(use);
    return svg;
  }

  const bulan = (iso) => `${BULAN[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
  const tanggal = (iso) => `${Number(iso.slice(8, 10))} ${bulan(iso)}`;
  const keterangan = (a) => `${KATEGORI[a.kategori] || a.kategori}, ${tanggal(a.tanggal)}`;
  const desimal = (angka, digit) => angka.toLocaleString('id-ID', { minimumFractionDigits: digit, maximumFractionDigits: digit });
  const rapikan = (teks) => teks.trim().replace(/\s+/g, ' ');

  /* ---------- data dan pencarian ---------- */

  async function muat(alamat, pilihan) {
    const jawaban = await fetch(alamat, pilihan);
    if (!jawaban.ok) throw new Error(`${alamat}: ${jawaban.status}`);
    return jawaban.json();
  }

  /** Yang menjawab kueri bebas. arsipDulu: sepuluh kueri uji tetap dijawab dari peta.json. */
  const penjawab = window.RimbunStreamlit || {
    arsipDulu: false,
    lama: 'Masih mencari…',
    putus: 'Server tidak menjawab. Pastikan server.py masih berjalan, lalu coba lagi.',
    siap: () => muat('info').then((info) => Boolean(info.live)).catch(() => false),
    cari: (teks, sinyal) => muat(`find?q=${encodeURIComponent(teks)}`, { signal: sinyal }),
  };

  const kueriUji = (teks) => peta.kueri.find((q) => q.teks === teks.toLowerCase());
  const simpanan = new Map(); // jawaban yang sudah pernah diterima
  let pengirim = null;

  /** Kueri yang belum dijawab dibatalkan begitu ada kueri lain atau halaman lain dibuka. */
  function batalkan() {
    if (pengirim) pengirim.abort();
    pengirim = null;
  }

  /**
   * Mengembalikan { teks, hasil: { BM25: [{ id, skor, relevan, cocok }], Semantic: [], Hybrid: [] }, berlabel }.
   * relevan dan cocok hanya ada untuk sepuluh kueri uji, karena hanya itu yang punya label.
   */
  async function cari(teks) {
    const uji = kueriUji(teks);
    if (uji && (!langsung || penjawab.arsipDulu)) return { teks: uji.teks, hasil: uji.hasil, berlabel: true };
    if (!langsung) throw new Error('Mode arsip hanya memuat sepuluh kueri uji. Pilih salah satu.');
    const kunci = teks.toLowerCase();
    if (simpanan.has(kunci)) return simpanan.get(kunci);

    batalkan();
    pengirim = new AbortController();
    let baris;
    try {
      baris = await penjawab.cari(teks, pengirim.signal);
    } catch (galat) {
      if (galat.name === 'AbortError') throw galat;
      throw new Error(penjawab.putus);
    }
    if (baris.error) throw new Error(baris.error);
    if (!baris.length) throw new Error('Tidak ada artikel yang cocok. Coba kata lain.');

    const label = new Map();
    if (uji) for (const m of NAMA_METODE) for (const x of uji.hasil[m]) label.set(x.id, { relevan: x.relevan, cocok: x.cocok });
    const hasil = {};
    for (const m of NAMA_METODE) {
      hasil[m] = baris
        .filter((r) => r.method === m && artikel.has(r.doc_id))
        .sort((a, b) => a.rank - b.rank)
        .map((r) => ({ id: r.doc_id, skor: Number(r.score), ...label.get(r.doc_id) }));
    }
    const berlabel = Boolean(uji) && NAMA_METODE.every((m) => hasil[m].every((x) => label.has(x.id)));
    const jawaban = { teks: uji ? uji.teks : teks, hasil, berlabel };
    simpanan.set(kunci, jawaban);
    return jawaban;
  }

  /** Posisi artikel di sebuah metode, atau 0 kalau tidak masuk daftar. */
  const posisi = (metode, id, batas = 10) => data.hasil[metode].slice(0, batas).findIndex((x) => x.id === id) + 1;

  const cocokJudul = (teks) => {
    const kata = teks.toLowerCase().split(/\s+/).filter((k) => k.length > 1);
    return peta.artikel.filter((a) => kata.every((k) => a.judul.toLowerCase().includes(k)));
  };

  /* ---------- hutan ---------- */

  const adaHutan = () => hutan && (keadaan.halaman === 'beranda' || keadaan.halaman === 'hasil');

  function tataHutan(animasi) {
    if (!adaHutan()) return;
    const W = document.documentElement.clientWidth;
    const H = innerHeight;
    if (keadaan.halaman === 'beranda') {
      const b = $('#rumpang').getBoundingClientRect();
      const penuh = sempit.matches && !saran.hidden; // saran memenuhi layar HP
      const x = penuh ? 46 : sempit.matches ? 34 : 86;
      const y = penuh ? 40 : sempit.matches ? 34 : 50;
      const rumpang = { x: b.left - x, y: b.top - y, w: b.width + x * 2, h: b.height + y * 2, sudut: penuh ? 8 : 3 };
      // Isinya lebih tinggi dari layar, misalnya di HP mendatar: sisakan hutan di kiri dan kanan saja.
      if (rumpang.h > H) Object.assign(rumpang, { y: -40, h: H + 80, sudut: 8 });
      hutan.pindah({ mode: 'penuh', rumpang }, animasi);
    } else if (sempit.matches) { // di atas daftar hasil
      const batas = $('.hasil-isi').getBoundingClientRect().top + scrollY;
      hutan.pindah({ mode: 'pulau', x: 14, y: 68, w: W - 28, h: batas - 80 }, animasi);
    } else {
      hutan.pindah({ mode: 'pulau', x: W * 0.6 + 10, y: 86, w: W * 0.4 - 40, h: H - 170 }, animasi);
    }
  }

  const pohonHasil = (daftar, metode, jumlah) =>
    daftar.slice(0, jumlah).map((x, i) => ({ id: x.id, nomor: i + 1, warna: METODE[metode].bunga }));

  function mekarkan() {
    if (!adaHutan()) return;
    if (keadaan.halaman === 'hasil') {
      hutan.mekarkan(pohonHasil(data.hasil[keadaan.metode], keadaan.metode, keadaan.jumlah));
    } else if (beranda.intip) { // kueri uji yang sedang ditunjuk
      hutan.mekarkan(pohonHasil(beranda.intip.hasil[keadaan.metode], keadaan.metode, 5), { berurutan: false });
    } else if (topik.value.trim().length >= 3) {
      hutan.mekarkan(cocokJudul(topik.value).map((a) => ({ id: a.id, warna: 'judul' })), { berurutan: false });
    } else {
      hutan.mekarkan([]);
    }
  }

  /* ---------- kartu dan sorotan pohon ---------- */

  const kartu = $('#kartu');
  let tersorot = null; // id pohon yang ditunjuk
  let dariPohon = false; // ditunjuk di hutan, bukan dari daftar
  let terpilih = null; // id pohon yang kartunya ditahan

  function sorotkan(id, asal = null) {
    if (tersorot === id && dariPohon === (asal === 'pohon')) return;
    tersorot = id;
    dariPohon = asal === 'pohon';
    hutan.sorotkan(id || terpilih);
    $$('.baris').forEach((n) => n.classList.toggle('aktif', n.dataset.id === (id || terpilih)));
    if (!terpilih) tampilkanKartu(dariPohon ? id : null);
  }

  function pilih(id) {
    terpilih = id;
    tersorot = null;
    hutan.sorotkan(id);
    $$('.baris').forEach((n) => n.classList.toggle('aktif', n.dataset.id === id));
    tampilkanKartu(id);
  }

  function tampilkanKartu(id) {
    kartu.hidden = !id;
    if (!id) return;
    const a = artikel.get(id);
    kartu.classList.toggle('tetap', Boolean(terpilih));
    $('#kartu-judul').textContent = a.judul;
    $('#kartu-meta').textContent = keterangan(a);
    $('#kartu-rinci').hidden = !terpilih;
    $('#kartu-cuplikan').textContent = a.cuplikan;
    const tautan = $('#kartu-tautan');
    tautan.hidden = !TAUTAN_AMAN.test(a.url);
    if (!tautan.hidden) tautan.href = a.url;
    if (sempit.matches) { // di HP kartunya menempel di bawah, diatur dari CSS
      kartu.removeAttribute('style');
      return;
    }
    const letak = letakKartu(hutan.posisi(id), id, kartu.offsetWidth, kartu.offsetHeight);
    kartu.style.left = `${letak.x}px`;
    kartu.style.top = `${letak.y}px`;
  }

  /** Memilih sisi pohon yang paling sedikit menutupi pohon berbunga dan kolom cari. */
  function letakKartu(p, id, lebar, tinggi) {
    const W = document.documentElement.clientWidth;
    const H = innerHeight;
    const r = p.r * 1.4;
    const jarak = 14;
    const atas = keadaan.halaman === 'hasil' ? 80 : 12;
    const berbunga = hutan.pohon.filter((x) => x.tMekar && x.id !== id);
    const kolom = keadaan.halaman === 'beranda' ? $('#rumpang').getBoundingClientRect() : null;
    const pilihan = [
      [p.x - lebar / 2, p.y - r - jarak - tinggi],
      [p.x - lebar / 2, p.y + r + jarak],
      [p.x - r - jarak - lebar, p.y - tinggi / 2],
      [p.x + r + jarak, p.y - tinggi / 2],
    ].map(([kx, ky], i) => {
      const x = Math.max(16, Math.min(W - lebar - 16, kx));
      const y = Math.max(atas, Math.min(H - tinggi - 16, ky));
      const menutup = (cx, cy, cr) => cx > x - cr && cx < x + lebar + cr && cy > y - cr && cy < y + tinggi + cr;
      let nilai = i * 0.1;
      if (Math.abs(x - kx) + Math.abs(y - ky) > 2) nilai += menutup(p.x, p.y, r) ? 50 : 0.5;
      nilai += berbunga.filter((b) => menutup(b.x, b.y, b.r)).length;
      if (kolom) {
        const lebarTutup = Math.min(x + lebar, kolom.right) - Math.max(x, kolom.left);
        const tinggiTutup = Math.min(y + tinggi, kolom.bottom) - Math.max(y, kolom.top);
        nilai += (Math.max(0, lebarTutup) * Math.max(0, tinggiTutup)) / 9000;
      }
      return { x, y, nilai };
    });
    return pilihan.reduce((a, b) => (b.nilai < a.nilai ? b : a));
  }

  $('#kartu-tutup').addEventListener('click', () => pilih(null));

  document.addEventListener('pointermove', (e) => {
    if (!adaHutan() || e.pointerType === 'touch') return;
    if (e.target.closest('.isi, .kartu')) {
      hutan.gerakKursor();
      if (dariPohon) sorotkan(null);
      return;
    }
    const p = hutan.kena(e.clientX, e.clientY);
    hutan.gerakKursor(e.clientX, e.clientY);
    sorotkan(p ? p.id : null, p ? 'pohon' : null);
  });

  document.documentElement.addEventListener('pointerleave', () => {
    if (!adaHutan()) return;
    hutan.gerakKursor();
    if (dariPohon) sorotkan(null);
  });

  document.addEventListener('click', (e) => {
    if (!adaHutan() || e.target.closest('.isi, .kartu')) return;
    const p = hutan.kena(e.clientX, e.clientY);
    pilih(p ? p.id : null);
    if (!p) bukaSaran(false);
  });

  // Di HP kartu menutupi daftar, jadi ditutup begitu halaman digulir.
  addEventListener('scroll', () => { if (sempit.matches && terpilih) pilih(null); }, { passive: true });

  /* ---------- hutan dengan keyboard ---------- */

  const ARAH = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  /** Pohon terdekat ke arah itu. Yang menyimpang dari garis lurus dihitung lebih jauh. */
  function pohonKeArah(dari, [ax, ay]) {
    let terbaik = null;
    let terdekat = Infinity;
    for (const p of hutan.pohon) {
      if (p.id === dari.id || p.x < 8 || p.y < 8 || p.x > innerWidth - 8 || p.y > innerHeight - 8) continue;
      const dx = p.x - dari.x;
      const dy = p.y - dari.y;
      const maju = dx * ax + dy * ay;
      const jarak = maju + (Math.abs(dx * ay) + Math.abs(dy * ax)) * 2.2;
      if (maju >= 4 && jarak < terdekat) {
        terdekat = jarak;
        terbaik = p;
      }
    }
    return terbaik;
  }

  function tunjukPohon(p) {
    if (!p) return;
    if (terpilih) pilih(null);
    sorotkan(p.id, 'pohon');
    const a = artikel.get(p.id);
    $('#suara').textContent = `${a.judul}. ${keterangan(a)}`;
  }

  const kanvasHutan = $('#hutan');

  kanvasHutan.addEventListener('keydown', (e) => {
    if (!hutan) return;
    const id = terpilih || tersorot;
    if (ARAH[e.key]) {
      e.preventDefault();
      const dari = id ? { id, ...hutan.posisi(id) } : { x: innerWidth / 2, y: 0 };
      tunjukPohon(pohonKeArah(dari, ARAH[e.key]));
    } else if (e.key === 'Enter' && id) {
      pilih(id);
      $('#kartu-tautan').focus();
    }
  });

  kanvasHutan.addEventListener('focus', () => {
    if (hutan && kanvasHutan.matches(':focus-visible') && !tersorot) tunjukPohon(pohonKeArah({ x: innerWidth / 2, y: 0 }, ARAH.ArrowDown));
  });
  kanvasHutan.addEventListener('blur', () => { if (dariPohon) sorotkan(null); });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !hutan) return;
    if (terpilih) {
      const id = terpilih;
      const lewatKeyboard = kartu.contains(document.activeElement) || document.activeElement === kanvasHutan;
      pilih(null);
      if (lewatKeyboard) { // kembali ke pohon yang tadi
        sorotkan(id, 'pohon');
        kanvasHutan.focus();
      }
    } else if (!$('#arti').hidden) {
      $('#buka-arti').click();
    } else if (!saran.hidden) {
      bukaSaran(false);
    }
  });

  /* ---------- beranda ---------- */

  const topik = $('#topik');
  const saran = $('#saran');
  const beranda = { intip: null, dibuka: 0 };

  const pesan = (teks) => { $('#pesan').textContent = teks; };

  function isiSaran() {
    saran.replaceChildren(...peta.kueri.map((q) => {
      const intip = () => {
        // Abaikan sesaat setelah daftar terbuka: kursor bisa kebetulan ada di atas salah satu saran.
        if (beranda.intip === q || Date.now() - beranda.dibuka < 500) return;
        beranda.intip = q;
        mekarkan();
      };
      const lepas = () => {
        beranda.intip = null;
        mekarkan();
      };
      return el('li', {}, el('button', {
        type: 'button',
        onclick: () => buka({ halaman: 'hasil', kueri: q.teks }),
        onpointermove: intip, onfocus: intip, onpointerleave: lepas, onblur: lepas,
      }, q.teks));
    }));
  }

  /** Saran yang tampil mengikuti ketikan. Di mode arsip selalu ada pilihan, karena hanya itu yang bisa dibuka. */
  function saringSaran(semua) {
    const kata = topik.value.toLowerCase().split(/\s+/).filter(Boolean);
    const cocok = peta.kueri.map((q) => kata.every((k) => q.teks.includes(k)));
    const ada = cocok.includes(true);
    [...saran.children].forEach((li, i) => { li.hidden = !semua && (ada ? !cocok[i] : langsung); });
  }

  function bukaSaran(ya, semua = false) {
    if (ya && saran.hidden) beranda.dibuka = Date.now();
    if (ya) saringSaran(semua);
    saran.hidden = !ya;
    $('.beranda').classList.toggle('terbuka', ya);
  }

  topik.addEventListener('focus', () => peta && bukaSaran(true));
  topik.addEventListener('input', () => {
    if (!peta) return;
    const jumlah = topik.value.trim().length >= 3 ? cocokJudul(topik.value).length : -1;
    pesan(jumlah < 0 ? '' : jumlah ? `${jumlah} judul memuat kata ini` : 'Tidak ada judul yang memuat kata ini');
    beranda.intip = null;
    bukaSaran(true);
    mekarkan();
  });

  $('#cari').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!peta) return;
    const teks = rapikan(topik.value);
    if (!teks) {
      pesan('Ketik topik dulu, atau pilih salah satu kueri uji.');
      bukaSaran(true);
      topik.focus();
      return;
    }
    if (langsung) pesan('Mencari…');
    const lama = setTimeout(() => {
      pesan(penjawab.lama);
      if (penjawab.arsipDulu) bukaSaran(true, true); // contohnya bisa dibuka sambil menunggu
    }, 2500);
    try {
      const jawaban = await cari(teks);
      buka({ halaman: 'hasil', kueri: jawaban.teks });
    } catch (galat) {
      if (galat.name === 'AbortError') return;
      pesan(galat.message);
      bukaSaran(true, penjawab.arsipDulu);
    } finally {
      clearTimeout(lama);
    }
  });

  $('#buka-arti').addEventListener('click', (e) => {
    const ya = $('#arti').hidden;
    $('#arti').hidden = !ya;
    $('#papan').classList.toggle('buka', ya);
    e.target.setAttribute('aria-expanded', ya);
    e.target.textContent = ya ? 'Tutup' : 'Cara membaca hutan ini';
  });

  function tampilkanBeranda() {
    topik.value = '';
    pesan('');
    beranda.intip = null;
    bukaSaran(false);
  }

  // Rumpang mengikuti ukuran isinya: saat saran terbuka, pohon di sekelilingnya menyingkir.
  let tinggiRumpang = 0;
  new ResizeObserver(([{ target }]) => {
    if (keadaan.halaman !== 'beranda' || Math.abs(target.offsetHeight - tinggiRumpang) < 6) return;
    tinggiRumpang = target.offsetHeight;
    tataHutan(true);
  }).observe($('#rumpang'));

  /** Penghitung artikel selama hutan tumbuh, mengikuti tanggal terbitnya. */
  function hitungTumbuh(lama) {
    const teks = $('#hitungan');
    const akhir = teks.textContent;
    const urut = peta.artikel.map((a) => a.tanggal).sort();
    let awal = 0;
    requestAnimationFrame(function langkah(t) {
      awal ||= t;
      const n = Math.max(1, Math.round(Math.min(1, (t - awal) / lama) * urut.length));
      teks.textContent = n < urut.length ? `${bulan(urut[n - 1])}: ${n} artikel` : akhir;
      if (n < urut.length) requestAnimationFrame(langkah);
    });
  }

  /* ---------- hasil pencarian ---------- */

  const daftar = $('#daftar');

  function judulArtikel(a, kelas) {
    if (!TAUTAN_AMAN.test(a.url)) return el('span', { class: kelas }, a.judul);
    return el('a', { class: kelas, href: a.url, target: '_blank', rel: 'noopener noreferrer' }, a.judul);
  }

  function barisHasil(x, i) {
    const a = artikel.get(x.id);
    const [sebutan, digit] = METODE[keadaan.metode].skor;
    const jejak = el('div', { class: 'jejak' });
    if (x.cocok) {
      const kata = kueriUji(data.teks).kata.map((k) => (k.akar.some((t) => x.cocok.includes(t))
        ? el('b', {}, k.teks)
        : el('s', {}, el('span', { class: 'sr' }, 'tidak ada: '), k.teks)));
      jejak.append(el('span', { class: 'kata' }, 'Kata yang ada:', ...kata));
    }
    for (const m of NAMA_METODE) {
      if (m === keadaan.metode) continue;
      const n = posisi(m, x.id);
      jejak.append(el('span', {}, bunga(m, 19, { kosong: !n }), n ? `${m} nomor ${n}` : `Tidak masuk 10 besar ${m}`));
    }
    return el('li', {
      class: 'baris', 'data-id': x.id,
      onpointerenter: () => sorotkan(x.id), onpointerleave: () => sorotkan(null),
      onfocusin: () => sorotkan(x.id), onfocusout: () => sorotkan(null),
    },
    el('span', { class: `merek nomor${i > 8 ? ' dua' : ''}`, 'aria-hidden': 'true' }, String(i + 1)),
    el('div', {},
      judulArtikel(a, 'baris-judul'),
      el('p', { class: 'meta' }, el('span', {}, keterangan(a)), el('span', { class: 'skor' }, `${sebutan} `, el('b', {}, desimal(x.skor, digit)))),
      el('p', { class: 'cuplikan' }, a.cuplikan),
      jejak));
  }

  function isiHasil() {
    const { metode, jumlah } = keadaan;
    const isi = data.hasil[metode].slice(0, jumlah);
    $$('#metode button').forEach((b) => {
      const ya = b.dataset.metode === metode;
      b.setAttribute('aria-selected', ya);
      b.tabIndex = ya ? 0 : -1;
      if (ya) $('#panel').setAttribute('aria-labelledby', b.id);
    });
    aturJumlah($('.hasil'));
    $('#jelas').textContent = METODE[metode].jelas;
    $('#ket-peta').textContent = `Pohon yang berbunga adalah hasil ${metode}. Pohon yang berdekatan topiknya mirip.`;
    daftar.replaceChildren(...(isi.length
      ? isi.map(barisHasil)
      : [el('li', { class: 'tidak-ada' }, 'Tidak ada artikel yang memuat kata di kueri ini. Coba metode Semantic.')]));
  }

  /** Menandai tombol 5 atau 10 teratas yang aktif di satu halaman. */
  function aturJumlah(bagian) {
    $$('[data-jumlah]', bagian).forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.jumlah) === keadaan.jumlah));
  }

  function tampilkanHasil() {
    $('#kueri').textContent = data.teks;
    isiHasil();
  }

  /** Mengganti metode atau jumlah hasil. Artikel yang tetap ada meluncur ke urutan barunya. */
  function gantiHasil(ubahan) {
    pilih(null);
    const lama = new Map($$('.baris').map((n) => [n.dataset.id, n.getBoundingClientRect().top]));
    Object.assign(keadaan, ubahan);
    history.replaceState(null, '', alamat(keadaan));
    isiHasil();
    mekarkan();
    if (tenang.matches) return;
    $$('.baris').forEach((n, i) => {
      const geser = lama.has(n.dataset.id) ? lama.get(n.dataset.id) - n.getBoundingClientRect().top : null;
      const gerak = { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' };
      if (geser === null) {
        n.animate([{ opacity: 0, transform: 'translateX(-26px)' }, { opacity: 1, transform: 'none' }], { ...gerak, delay: 60 + i * 40 });
      } else if (Math.abs(geser) > 1) {
        n.animate([{ transform: `translateY(${geser}px)` }, { transform: 'none' }], gerak);
      }
    });
  }

  $('#metode').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && b.dataset.metode !== keadaan.metode) gantiHasil({ metode: b.dataset.metode });
  });

  $('#metode').addEventListener('keydown', (e) => {
    const i = NAMA_METODE.indexOf(keadaan.metode);
    const ke = { ArrowRight: i + 1, ArrowLeft: i + 2, Home: 0, End: 2 }[e.key];
    if (ke === undefined) return;
    e.preventDefault();
    gantiHasil({ metode: NAMA_METODE[ke % 3] });
    $('#metode [aria-selected="true"]').focus();
  });

  $('.hasil .jumlah').addEventListener('click', (e) => {
    const jumlah = Number(e.target.dataset.jumlah);
    if (jumlah && jumlah !== keadaan.jumlah) gantiHasil({ jumlah });
  });

  $('#ganti-topik').addEventListener('click', () => {
    buka({ halaman: 'beranda' });
    topik.focus();
  });

  /* ---------- alamat halaman: #/hasil?q=sampah+plastik&metode=BM25 ---------- */

  // punyaKueri: kuerinya ikut di alamat. butuhHasil: tampil setelah pencarian selesai.
  // ukurUlang (opsional): dipanggil setelah ukuran jendela berubah.
  // halaman.js menambahkan Bandingkan, Evaluasi, dan Cara kerja ke daftar ini.
  const HALAMAN = {
    beranda: { judul: () => 'Rimbun', tampil: tampilkanBeranda },
    hasil: { judul: () => `${data.teks} | Rimbun`, punyaKueri: true, butuhHasil: true, tampil: tampilkanHasil },
  };

  function alamat({ halaman, kueri, metode, jumlah }) {
    if (halaman === 'beranda') return '#/';
    const p = new URLSearchParams();
    if (HALAMAN[halaman].punyaKueri) p.set('q', kueri);
    if (halaman === 'hasil') p.set('metode', metode);
    if (HALAMAN[halaman].butuhHasil && jumlah === 10) p.set('jumlah', 10);
    return `#/${halaman}${p.size ? `?${p}` : ''}`;
  }

  function bacaAlamat() {
    const [halaman, isi] = location.hash.replace(/^#\/?/, '').split('?');
    const p = new URLSearchParams(isi);
    return {
      halaman: HALAMAN[halaman] ? halaman : 'beranda',
      kueri: rapikan(p.get('q') || '') || keadaan.kueri || KUERI_AWAL,
      metode: METODE[p.get('metode')] ? p.get('metode') : keadaan.metode,
      jumlah: p.has('q') ? (p.get('jumlah') === '10' ? 10 : 5) : keadaan.jumlah,
    };
  }

  /** ganti: true memperbarui alamat tanpa menambah riwayat tombol kembali. */
  function buka(ubahan, { ganti = false } = {}) {
    const tujuan = alamat({ ...keadaan, ...ubahan });
    if (ganti) history.replaceState(null, '', tujuan);
    else history.pushState(null, '', tujuan);
    tampilkan();
  }

  let urutan = 0;

  async function tampilkan({ pertama = false } = {}) {
    batalkan();
    const tujuan = bacaAlamat();
    const ini = ++urutan;
    let galatCari = '';
    if (HALAMAN[tujuan.halaman].butuhHasil) {
      try {
        const jawaban = await cari(tujuan.kueri);
        if (ini !== urutan) return; // sudah pindah halaman lagi selagi menunggu
        data = jawaban;
      } catch (galat) {
        if (ini !== urutan || galat.name === 'AbortError') return;
        galatCari = galat.message;
        history.replaceState(null, '', '#/');
        tujuan.halaman = 'beranda';
      }
    }

    const pindah = tujuan.halaman !== keadaan.halaman;
    Object.assign(keadaan, tujuan);
    if (terpilih || tersorot) pilih(null);
    document.body.dataset.halaman = tujuan.halaman;
    $$('[data-bagian]').forEach((n) => { n.hidden = n.dataset.bagian !== tujuan.halaman; });
    $('.kepala').hidden = tujuan.halaman === 'beranda';
    $$('[data-ke]').forEach((n) => {
      const ke = n.dataset.ke;
      if (ke === tujuan.halaman) n.setAttribute('aria-current', 'page');
      else n.removeAttribute('aria-current');
      if (ke !== 'hasil') n.href = alamat({ ...keadaan, halaman: ke });
    });
    HALAMAN[tujuan.halaman].tampil();
    document.title = HALAMAN[tujuan.halaman].judul();

    if (galatCari) {
      topik.value = tujuan.kueri;
      pesan(galatCari);
      bukaSaran(true, penjawab.arsipDulu);
    }
    if (pindah && !pertama) {
      scrollTo(0, 0);
      const judul = $(`[data-bagian="${tujuan.halaman}"] h1[tabindex]`);
      if (judul) judul.focus({ preventScroll: true });
    }
    tinggiRumpang = $('#rumpang').offsetHeight;
    if (pindah) tataHutan(!pertama);
    mekarkan();
  }

  addEventListener('hashchange', () => tampilkan());

  /* ---------- mulai ---------- */

  function sesuaikan() {
    topik.placeholder = innerWidth < 480 ? 'Misalnya sampah plastik' : 'Ketik topik, misalnya sampah plastik';
    if (!hutan) return;
    // Bilah alamat di HP mengecil saat digulir. Hutannya tidak perlu ditata ulang karena itu.
    const bilah = sempit.matches && innerWidth === hutan.lebar && Math.abs(innerHeight - hutan.tinggi) < 160;
    if (bilah && keadaan.halaman === 'hasil') return;
    hutan.ukur(innerWidth, innerHeight);
    tataHutan(false);
    const { ukurUlang } = HALAMAN[keadaan.halaman];
    if (ukurUlang) ukurUlang();
  }

  let tunggu = 0;
  addEventListener('resize', () => {
    clearTimeout(tunggu);
    tunggu = setTimeout(sesuaikan, 120); // sekali saja setelah jendela berhenti berubah
  });
  sesuaikan();

  tenang.addEventListener('change', () => hutan && hutan.aturTenang(tenang.matches));

  // Sesekali angin lewat selama kursor ada di halaman.
  setInterval(() => {
    if (adaHutan() && !document.hidden && document.documentElement.matches(':hover')) hutan.hembuskan();
  }, 6500);

  async function mulai() {
    try {
      [peta, langsung] = await Promise.all([muat('peta.json'), penjawab.siap()]);
    } catch {
      pesan('Data tidak termuat. Jalankan "python server.py --open", lalu buka http://127.0.0.1:8765.');
      return;
    }
    artikel = new Map(peta.artikel.map((a) => [a.id, a]));
    await Promise.race([document.fonts.ready, new Promise((lanjut) => setTimeout(lanjut, 1500))]);

    $$('[data-contoh]').forEach((k) => Kanopi.contoh(k, JSON.parse(k.dataset.contoh)));
    isiSaran();
    hutan = new Kanopi($('#hutan'), peta.artikel, { tenang: tenang.matches });
    hutan.ukur(innerWidth, innerHeight);
    await tampilkan({ pertama: true });

    const lama = keadaan.halaman === 'beranda' && !tenang.matches ? 2100 : 0;
    hutan.tumbuh(lama);
    if (lama) hitungTumbuh(lama);
  }

  // Dipakai halaman.js untuk menambah halaman lain.
  window.Rimbun = {
    $, $$, el, bunga, HALAMAN, METODE, NAMA_METODE, KUERI_AWAL, TAUTAN_AMAN, keadaan,
    alamat, aturJumlah, buka, desimal, judulArtikel, kueriUji, posisi, sempit,
    get data() { return data; },
    get peta() { return peta; },
    artikel: (id) => artikel.get(id),
  };

  document.addEventListener('DOMContentLoaded', mulai);
})();
