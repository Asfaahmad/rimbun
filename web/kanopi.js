/*
 * Kanopi: hutan 350 artikel yang digambar di <canvas>, tanpa pustaka luar.
 *
 * Satu pohon adalah satu artikel:
 *   bentuk = kategori          lebar tajuk = panjang artikel
 *   letak  = kedekatan topik   warna daun  = tanggal terbit
 *   bunga  = hasil pencarian, satu warna untuk satu metode
 *
 * Pemakaian:
 *   const hutan = new Kanopi(kanvas, artikel, { tenang: false });
 *   hutan.ukur(lebar, tinggi);
 *   hutan.pindah({ mode: 'penuh', rumpang: { x, y, w, h } }, true);  // memenuhi layar, menyisakan ruang kosong
 *   hutan.pindah({ mode: 'pulau', x, y, w, h }, true);               // berkumpul di satu kotak
 *   hutan.mekarkan([{ id: 'D12', nomor: 1, warna: 'bm25' }]);        // pohon hasil berbunga, yang lain meredup
 */
(function () {
  'use strict';

  const PUTARAN = Math.PI * 2;
  const LANTAI = '#0B3B30';
  const LEWAT = 34; // hutan penuh sedikit melewati tepi layar (px)
  const JENIS = { berita: 0, 'ide-inovasi': 1, aksi: 2 };

  // Daun tua ke daun muda, masing-masing [gelap, tengah, terang].
  const DAUN = [
    ['#0F4C3E', '#176350', '#2C7F63'],
    ['#14583F', '#20744C', '#3E9159'],
    ['#22693C', '#368748', '#5EA653'],
    ['#467F33', '#669E3F', '#93BF52'],
    ['#6F9632', '#97B940', '#C6D961'],
  ];

  // Pohon berbunga: [gelap, tengah, kelopak, inti].
  const BUNGA = {
    bm25: ['#E39A00', '#FFC42E', '#FFE58A', '#8A4B00'],
    semantic: ['#7C41B8', '#A768DD', '#DDB9F7', '#FFE58A'],
    hybrid: ['#D23A1B', '#FF6A3D', '#FFB797', '#FFF1C9'],
    judul: ['#9FC7B0', '#D8EBDD', '#FFFFFF', '#0F4C3E'],
  };

  /* ---------- bantuan ---------- */

  const batasi = (v, bawah, atas) => (v < bawah ? bawah : v > atas ? atas : v);

  /** Bilangan acak dengan benih tetap, supaya bentuk pohon selalu sama setiap kali dibuka. */
  function acak(benih) {
    let a = benih >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  function campur(hexA, hexB, t) {
    const b = rgb(hexB);
    return `rgb(${rgb(hexA).map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
  }

  /** Tiga warna daun untuk umur 0 (paling lama terbit) sampai 1 (paling baru). */
  function warnaDaun(umur) {
    const p = batasi(umur, 0, 0.9999) * (DAUN.length - 1);
    const i = Math.floor(p);
    return [0, 1, 2].map((k) => campur(DAUN[i][k], DAUN[i + 1][k], p - i));
  }

  /** Warna daun yang diredupkan saat ada hasil pencarian. */
  function redupkan(warna) {
    const x = warna.match(/\d+/g).map(Number);
    const dasar = rgb('#0E4436');
    const terang = x[0] * 0.3 + x[1] * 0.59 + x[2] * 0.11;
    return `rgb(${x.map((v, i) => Math.round((v * 0.55 + terang * 0.45) * 0.36 + dasar[i] * 0.64)).join(',')})`;
  }

  /* ---------- bentuk pohon, dilihat dari atas ---------- */

  /** Garis tepi daun yang bergelombang. */
  function gerigi(c, cx, cy, R, jumlah, dalam, fase, goyang, rnd) {
    const titik = jumlah * 10;
    const tinggi = Array.from({ length: jumlah }, () => 1 + (rnd() - 0.5) * goyang);
    c.beginPath();
    for (let i = 0; i <= titik; i++) {
      const sudut = (i / titik) * PUTARAN;
      const u = (i / titik) * jumlah;
      const k = Math.floor(u) % jumlah;
      const f = u - Math.floor(u);
      const lengkung = Math.pow(Math.sin(Math.PI * f), 0.55);
      const r = R * (1 - dalam + dalam * lengkung) * (tinggi[k] * (1 - f) + tinggi[(k + 1) % jumlah] * f);
      const x = cx + Math.cos(sudut + fase) * r;
      const y = cy + Math.sin(sudut + fase) * r;
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.closePath();
  }

  /** Berita: tajuk bulat seperti beringin. */
  function beringin(c, R, w, rnd) {
    const fase = rnd() * PUTARAN;
    const n = 9 + Math.floor(rnd() * 4);
    c.fillStyle = w[0];
    gerigi(c, 0, 0, R, n, 0.17, fase, 0.14, rnd);
    c.fill();
    c.fillStyle = w[1];
    gerigi(c, -R * 0.05, -R * 0.07, R * 0.74, n - 2, 0.2, fase + 0.5, 0.2, rnd);
    c.fill();
    c.fillStyle = w[2];
    gerigi(c, -R * 0.12, -R * 0.15, R * 0.42, Math.max(5, n - 5), 0.24, fase + 1.1, 0.24, rnd);
    c.fill();
    c.lineCap = 'round';
    for (let i = 0; i < 17; i++) { // sayatan kecil di antara daun
      const a = rnd() * PUTARAN;
      const d = R * (0.5 + rnd() * 0.38);
      const L = R * (0.05 + rnd() * 0.05);
      c.strokeStyle = d > R * 0.74 ? w[1] : w[2];
      c.lineWidth = R * 0.035;
      c.beginPath();
      c.arc(Math.cos(a) * d, Math.sin(a) * d, L, a - 1.1, a + 1.1);
      c.stroke();
    }
  }

  /** Ide & Inovasi: pelepah palem bergerigi, dua lapis. */
  function palem(c, R, w, rnd) {
    const n = 11 + Math.floor(rnd() * 3);
    const fase = rnd() * PUTARAN;
    const arah = rnd() < 0.5 ? -1 : 1;
    const gigi = 11;
    for (let lapis = 0; lapis < 2; lapis++) {
      for (let i = 0; i < n; i++) {
        if (i % 2 !== lapis) continue;
        const a = fase + ((i + (rnd() - 0.5) * 0.4) / n) * PUTARAN;
        const L = R * (lapis ? 1.02 : 1.18) * (0.9 + rnd() * 0.2);
        const W = R * (0.17 + rnd() * 0.03);
        const lentur = arah * (0.18 + rnd() * 0.22);
        const titik = (t, y) => [L * t, y + lentur * L * t * t * 0.55];
        c.save();
        c.rotate(a);
        c.fillStyle = lapis ? w[1] : w[0];
        c.beginPath();
        for (const sisi of [-1, 1]) {
          for (let j = 0; j <= gigi; j++) {
            const t = sisi < 0 ? j / gigi : 1 - j / gigi;
            const lebar = Math.pow(Math.sin(Math.PI * batasi(t * 0.9 + 0.1, 0, 1)), 0.75);
            const [x, y] = titik(t + (j % 2 ? 0.035 : 0), sisi * W * lebar * (j % 2 ? 1 : 0.72));
            if (sisi < 0 && j === 0) c.moveTo(x, y);
            else c.lineTo(x, y);
          }
        }
        c.closePath();
        c.fill();
        c.strokeStyle = w[2]; // tulang daun
        c.lineWidth = R * 0.04;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(R * 0.05, 0);
        for (let j = 1; j <= 6; j++) c.lineTo(...titik((j / 6) * 0.86, 0));
        c.stroke();
        c.restore();
      }
    }
    c.fillStyle = w[2];
    c.beginPath();
    c.arc(0, 0, R * 0.13, 0, PUTARAN);
    c.fill();
    c.fillStyle = w[0];
    c.beginPath();
    c.arc(0, 0, R * 0.05, 0, PUTARAN);
    c.fill();
  }

  /** Aksi: daun lebar seperti pisang, separuh daunnya kena cahaya. */
  function pisang(c, R, w, rnd) {
    const n = 6 + Math.floor(rnd() * 2);
    const fase = rnd() * PUTARAN;
    for (let lapis = 0; lapis < 2; lapis++) {
      for (let i = 0; i < n; i++) {
        if (i % 2 !== lapis) continue;
        const a = fase + ((i + (rnd() - 0.5) * 0.3) / n) * PUTARAN;
        const L = R * (lapis ? 0.94 : 1.04) * (0.94 + rnd() * 0.12);
        const W = R * (0.27 + rnd() * 0.05);
        c.save();
        c.rotate(a);
        c.fillStyle = lapis ? w[1] : w[0];
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(L * 0.18, -W * 1.25, L * 0.78, -W * 1.15, L, 0);
        c.bezierCurveTo(L * 0.78, W * 1.15, L * 0.18, W * 1.25, 0, 0);
        c.fill();
        c.fillStyle = lapis ? w[2] : w[1];
        c.globalAlpha = 0.55;
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(L * 0.18, -W * 1.25, L * 0.78, -W * 1.15, L, 0);
        c.closePath();
        c.fill();
        c.globalAlpha = 1;
        c.strokeStyle = w[0];
        c.lineWidth = R * 0.028;
        c.lineCap = 'round';
        for (let k = 0; k < 4; k++) { // sobekan daun
          const t = 0.28 + k * 0.17 + rnd() * 0.06;
          const sisi = rnd() < 0.5 ? -1 : 1;
          c.beginPath();
          c.moveTo(L * t, sisi * W * 0.12);
          c.lineTo(L * (t + 0.1), sisi * W * 0.82);
          c.stroke();
        }
        c.strokeStyle = w[2];
        c.lineWidth = R * 0.045;
        c.beginPath();
        c.moveTo(R * 0.05, 0);
        c.lineTo(L * 0.92, 0);
        c.stroke();
        c.restore();
      }
    }
    c.fillStyle = w[2];
    c.beginPath();
    c.arc(0, 0, R * 0.1, 0, PUTARAN);
    c.fill();
  }

  const BENTUK = [beringin, palem, pisang];

  function bungaKecil(c, x, y, r, w, putar, kelopak) {
    c.save();
    c.translate(x, y);
    c.rotate(putar);
    c.fillStyle = w[2];
    for (let i = 0; i < kelopak; i++) {
      c.rotate(PUTARAN / kelopak);
      c.beginPath();
      c.ellipse(r * 0.62, 0, r * 0.5, r * 0.36, 0, 0, PUTARAN);
      c.fill();
    }
    c.fillStyle = w[3];
    c.beginPath();
    c.arc(0, 0, r * 0.26, 0, PUTARAN);
    c.fill();
    c.restore();
  }

  /* ---------- hutan ---------- */

  const GUDANG = {}; // gambar pohon, dipakai bersama oleh semua kanvas yang ukurannya sama
  const TATA_PULAU = {}; // tata letak pulau yang sudah pernah dihitung

  class Kanopi {
    constructor(kanvas, artikel, { tenang = false } = {}) {
      this.kanvas = kanvas;
      this.c = kanvas.getContext('2d');
      this.tenang = tenang; // true: langsung ke posisi akhir, tanpa gerak
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.lebar = 0;
      this.tinggi = 0;
      this.wadah = null; // tempat hutan sekarang: 'penuh' atau 'pulau'
      this.kursor = null;
      this.sorot = -1; // indeks pohon yang sedang ditunjuk
      this.angin = 0;
      this.tutup = 1; // 0: pohon berdiri sendiri-sendiri, 1: lantai hutan sudah menutup
      this.tahan = 0; // detik sebelum lantai hutan mulai menutup
      this.bingkai = 0;
      this.putaran = this.putaran.bind(this);

      const urut = artikel.map((a) => a.kata).sort((a, b) => a - b);
      const tengah = urut[urut.length >> 1];
      // Awalan t = tujuan, awalan v = kecepatan.
      this.pohon = artikel.map((a, i) => ({
        i, id: a.id, umur: a.umur, jenis: JENIS[a.kategori] || 0, ragam: (i * 7919) % 6,
        u: a.x, v: a.y, pu: a.px, pv: a.py, // letak di peta: layar lebar dan layar tinggi
        besar: Math.pow(batasi(a.kata / tengah, 0.5, 3.2), 0.42),
        ax: 0, ay: 0, x: 0, y: 0, r: 0, tx: 0, ty: 0, tr: 0, vx: 0, vy: 0, vr: 0,
        s: 0, ts: 1, vs: 0, tunda: 0, // tumbuh dari 0 ke 1
        mekar: 0, tMekar: 0, tundaMekar: 0, redup: 0, tRedup: 0, warna: null, warnaLama: null, nomor: 0,
        gx: 0, gy: 0, // geser menjauhi kursor
        lantai: 0.9, tLantai: 0.9, tambalan: null,
      }));
      this.urutGambar = this.pohon.slice();
      this.cari = Object.fromEntries(this.pohon.map((p) => [p.id, p]));
    }

    ukur(lebar, tinggi) {
      if (lebar === this.lebar && tinggi === this.tinggi) return;
      this.lebar = lebar;
      this.tinggi = tinggi;
      this.kanvas.width = Math.round(lebar * this.dpr);
      this.kanvas.height = Math.round(tinggi * this.dpr);
      this.kanvas.style.width = `${lebar}px`;
      this.kanvas.style.height = `${tinggi}px`;
    }

    /* ---------- tata letak ---------- */

    pindah(tujuan, animasi) {
      const wadah = tujuan.rumpang ? { ...tujuan, rumpang: this.potong(tujuan.rumpang) } : tujuan;
      this.wadah = wadah;
      const t = wadah.mode === 'pulau' ? this.tataPulau(wadah) : this.tata(wadah);
      this.siapkanGambar(t.R);
      this.pohon.forEach((p, i) => {
        p.ax = t.X[i];
        p.ay = t.Y[i];
        p.tr = t.R[i];
        p.tLantai = t.tepi[i] ? 0.9 : 1.42;
        p.tambalan = null;
      });
      for (const [i, dx, dy] of t.tambalan) (this.pohon[i].tambalan ||= []).push([dx, dy]);
      this.renggangkan();
      // Tajuk bulat digambar lebih dulu supaya tidak menutupi daun palem dan pisang, lalu dari kecil ke besar.
      this.urutGambar.sort((a, b) => (a.jenis > 0) - (b.jenis > 0) || a.tr - b.tr || a.i - b.i);
      if (animasi && !this.tenang) {
        this.jalan();
        return;
      }
      for (const p of this.pohon) {
        Object.assign(p, { x: p.tx, y: p.ty, r: p.tr, vx: 0, vy: 0, vr: 0, lantai: p.tLantai });
      }
      this.gambar();
    }

    /** Rumpang tidak boleh melewati batas hutan, supaya luas yang tersisa untuk pohon tidak habis. */
    potong({ x, y, w, h, sudut }) {
      const kiri = Math.max(x, -LEWAT);
      const atas = Math.max(y, -LEWAT);
      return {
        x: kiri,
        y: atas,
        w: Math.min(x + w, this.lebar + LEWAT) - kiri,
        h: Math.min(y + h, this.tinggi + LEWAT) - atas,
        sudut,
      };
    }

    /** Pulau berukuran sama cukup dihitung sekali, lalu digeser. */
    tataPulau({ x, y, w, h }) {
      const kunci = `${Math.round(w)}x${Math.round(h)}|${this.pohon.length}`;
      const t = (TATA_PULAU[kunci] ||= this.tata({ mode: 'pulau', x: 0, y: 0, w, h }));
      return { ...t, X: t.X.map((v) => v + x), Y: t.Y.map((v) => v + y) };
    }

    tata(wadah) {
      const P = this.pohon;
      const n = P.length;
      const pulau = wadah.mode === 'pulau';
      const rumpang = pulau ? null : wadah.rumpang;
      const lewat = pulau ? 0 : LEWAT;
      const x0 = pulau ? wadah.x : -lewat;
      const y0 = pulau ? wadah.y : -lewat;
      const W = pulau ? wadah.w : this.lebar + 2 * lewat;
      const H = pulau ? wadah.h : this.tinggi + 2 * lewat;
      const luas = pulau ? (Math.PI / 4) * W * H : W * H - (rumpang ? rumpang.w * rumpang.h * 0.93 : 0);
      const sudut = (rumpang && rumpang.sudut) || 3; // makin besar, rumpang makin kotak
      const tinggi = W / H < 1;

      const jumlah = P.reduce((a, p) => a + p.besar * p.besar, 0);
      const skala = Math.sqrt((luas * (pulau ? 0.92 : 1.12)) / (Math.PI * jumlah));
      const X = new Float64Array(n);
      const Y = new Float64Array(n);
      const R = new Float64Array(n);

      for (let i = 0; i < n; i++) {
        const u = tinggi ? P[i].pu : P[i].u;
        const v = tinggi ? P[i].pv : P[i].v;
        R[i] = P[i].besar * skala;
        if (pulau) { // persegi menjadi elips
          const a = u * 2 - 1;
          const b = v * 2 - 1;
          X[i] = x0 + W / 2 + a * Math.sqrt(1 - (b * b) / 2) * W * 0.44;
          Y[i] = y0 + H / 2 + b * Math.sqrt(1 - (a * a) / 2) * H * 0.44;
          continue;
        }
        X[i] = x0 + u * W;
        Y[i] = y0 + v * H;
        if (rumpang) { // dorong keluar dari rumpang sambil menjaga kerapatan
          const cx = rumpang.x + rumpang.w / 2;
          const cy = rumpang.y + rumpang.h / 2;
          const dx = X[i] - cx || (Y[i] === cy ? 1 : 0);
          const dy = Y[i] - cy;
          const kx = dx > 0 ? (x0 + W - cx) / dx : (x0 - cx) / dx;
          const ky = dy > 0 ? (y0 + H - cy) / dy : (y0 - cy) / dy;
          const keTepi = Math.min(Math.abs(kx), Math.abs(ky));
          const keRumpang = Math.pow(
            Math.pow(Math.abs(dx) / (rumpang.w / 2), sudut) + Math.pow(Math.abs(dy) / (rumpang.h / 2), sudut),
            -1 / sudut,
          );
          const q = Math.min(keRumpang / keTepi, 0.98);
          const t = 1 / keTepi;
          const baru = Math.sqrt(q * q + t * t * (1 - q * q));
          X[i] = cx + dx * keTepi * baru;
          Y[i] = cy + dy * keTepi * baru;
        }
      }

      // Pohon yang bertumpuk saling mendorong sampai berjarak, lalu dikembalikan ke dalam batas.
      const rapat = 0.86;
      const bx = x0 + W / 2;
      const by = y0 + H / 2;
      for (let ulang = 0; ulang < 70; ulang++) {
        for (let i = 0; i < n; i++) {
          for (let j = i + 1; j < n; j++) {
            let ex = X[j] - X[i];
            const min = (R[i] + R[j]) * rapat;
            if (ex > min || ex < -min) continue;
            let ey = Y[j] - Y[i];
            if (ey > min || ey < -min) continue;
            const d2 = ex * ex + ey * ey;
            if (d2 >= min * min) continue;
            const d = Math.sqrt(d2) || 0.01;
            const g = ((min - d) / d) * 0.32;
            ex *= g;
            ey *= g;
            X[i] -= ex;
            Y[i] -= ey;
            X[j] += ex;
            Y[j] += ey;
          }
        }
        for (let i = 0; i < n; i++) {
          if (pulau) {
            const fx = (X[i] - bx) / (W / 2 - R[i] * 0.9);
            const fy = (Y[i] - by) / (H / 2 - R[i] * 0.9);
            const a = Math.atan2(fy, fx);
            const f = Math.sqrt(fx * fx + fy * fy) / (0.93 + 0.07 * Math.sin(3 * a + 1.2) + 0.045 * Math.sin(5 * a + 0.4));
            if (f > 1) {
              X[i] = bx + (X[i] - bx) / f;
              Y[i] = by + (Y[i] - by) / f;
            }
            continue;
          }
          X[i] = batasi(X[i], x0, x0 + W);
          Y[i] = batasi(Y[i], y0, y0 + H);
          if (rumpang) {
            const hx = rumpang.w / 2 + R[i] * 0.95;
            const hy = rumpang.h / 2 + R[i] * 0.95;
            const gx = (X[i] - rumpang.x - rumpang.w / 2) / hx;
            const gy = (Y[i] - rumpang.y - rumpang.h / 2) / hy;
            let z = Math.pow(Math.pow(Math.abs(gx), sudut) + Math.pow(Math.abs(gy), sudut), 1 / sudut);
            if (z < 1) {
              z = Math.max(z, 0.05);
              X[i] = rumpang.x + rumpang.w / 2 + (gx * hx) / z;
              Y[i] = rumpang.y + rumpang.h / 2 + (gy * hy) / z;
            }
          }
        }
      }

      const tepi = this.cariTepi(X, Y, R, wadah);
      return { X, Y, R, tepi, tambalan: this.tambal(X, Y, R, tepi, x0, y0, W, H, rumpang) };
    }

    /** Pohon di pinggir hutan: punya celah lebar tanpa tetangga. */
    cariTepi(X, Y, R, wadah) {
      const n = X.length;
      const tepi = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        const sudut = [];
        for (let j = 0; j < n; j++) {
          if (j === i) continue;
          const dx = X[j] - X[i];
          const dy = Y[j] - Y[i];
          const dekat = (R[i] + R[j]) * 1.45;
          if (dx * dx + dy * dy < dekat * dekat) sudut.push(Math.atan2(dy, dx));
        }
        sudut.sort((a, b) => a - b);
        let celah = PUTARAN;
        let arah = 0;
        if (sudut.length) {
          const akhir = sudut[sudut.length - 1];
          celah = sudut[0] + PUTARAN - akhir;
          arah = akhir + celah / 2;
        }
        for (let j = 1; j < sudut.length; j++) {
          if (sudut[j] - sudut[j - 1] > celah) {
            celah = sudut[j] - sudut[j - 1];
            arah = sudut[j - 1] + celah / 2;
          }
        }
        if (celah <= 1.75) continue;
        if (wadah.mode === 'pulau') {
          tepi[i] = 1;
        } else if (wadah.rumpang) { // di layar penuh, hanya yang menghadap rumpang
          const { x, y, w, h } = wadah.rumpang;
          if (Math.cos(arah) * (x + w / 2 - X[i]) + Math.sin(arah) * (y + h / 2 - Y[i]) > 0) tepi[i] = 1;
        }
      }
      return tepi;
    }

    /**
     * Celah sempit di bagian dalam ditutup lantai hutan; lapangan terbuka dan tepi hutan dibiarkan.
     * Caranya: isi lapangan terbuka dari titik awal pada kisi 8 px, lalu tandai kotak yang tidak terjangkau.
     */
    tambal(X, Y, R, tepi, x0, y0, W, H, rumpang) {
      const g = 8;
      const sempit = 8; // celah di bawah 2 x 8 px dianggap tertutup
      const jauh = sempit + 10; // jarak aman dari lapangan terbuka
      const pinggir = rumpang ? 0 : 3;
      const nx = Math.ceil(W / g) + pinggir * 2;
      const ny = Math.ceil(H / g) + pinggir * 2;
      const n = X.length;
      const kena = new Uint8Array(nx * ny); // sudah tertutup tajuk
      const lebar = new Uint8Array(nx * ny); // tertutup tajuk yang dilebarkan
      const luar = new Uint8Array(nx * ny); // dekat lapangan terbuka

      const cap = (kisi, tambah) => {
        for (let i = 0; i < n; i++) {
          const q = (R[i] * (tepi[i] ? 0.9 : 1.42) + tambah) / g;
          if (q <= 0) continue;
          const gx = (X[i] - x0) / g + pinggir;
          const gy = (Y[i] - y0) / g + pinggir;
          for (let b = Math.max(0, Math.floor(gy - q)); b <= Math.min(ny - 1, gy + q); b++) {
            for (let a = Math.max(0, Math.floor(gx - q)); a <= Math.min(nx - 1, gx + q); a++) {
              const dx = a + 0.5 - gx;
              const dy = b + 0.5 - gy;
              if (dx * dx + dy * dy < q * q) kisi[b * nx + a] = 1;
            }
          }
        }
      };
      cap(kena, -4);
      cap(lebar, sempit);

      const sekitar = [];
      const k = Math.ceil(jauh / g);
      for (let b = -k; b <= k; b++) {
        for (let a = -k; a <= k; a++) if ((a * a + b * b) * g * g <= jauh * jauh) sekitar.push([a, b]);
      }

      const awal = rumpang
        ? Math.floor((rumpang.y + rumpang.h / 2 - y0) / g) * nx + Math.floor((rumpang.x + rumpang.w / 2 - x0) / g)
        : 0;
      const antre = [];
      const masuk = (m) => {
        if (!lebar[m]) {
          lebar[m] = 2;
          antre.push(m);
        }
      };
      if (awal >= 0 && awal < lebar.length) masuk(awal);
      while (antre.length) {
        const m = antre.pop();
        const mx = m % nx;
        const my = (m / nx) | 0;
        for (const [a, b] of sekitar) {
          const ax = mx + a;
          const ay = my + b;
          if (ax >= 0 && ay >= 0 && ax < nx && ay < ny) luar[ay * nx + ax] = 1;
        }
        if (mx > 0) masuk(m - 1);
        if (mx < nx - 1) masuk(m + 1);
        if (my > 0) masuk(m - nx);
        if (my < ny - 1) masuk(m + nx);
      }

      const hasil = [];
      for (let b = 0; b < ny; b++) {
        for (let a = 0; a < nx; a++) {
          if (kena[b * nx + a] || luar[b * nx + a]) continue;
          const px = x0 + (a - pinggir + 0.5) * g;
          const py = y0 + (b - pinggir + 0.5) * g;
          let dekat = 0;
          let terdekat = Infinity;
          for (let i = 0; i < n; i++) {
            const d = (X[i] - px) ** 2 + (Y[i] - py) ** 2;
            if (d < terdekat) {
              terdekat = d;
              dekat = i;
            }
          }
          hasil.push([dekat, px - X[dekat], py - Y[dekat]]); // ikut bergerak bersama pohon terdekat
        }
      }
      return hasil;
    }

    /** Pohon bernomor yang berdempetan saling memberi jarak supaya angkanya terbaca. */
    renggangkan() {
      const B = [];
      for (const p of this.pohon) {
        p.tx = p.ax;
        p.ty = p.ay;
        if (p.tMekar && p.nomor) B.push(p);
      }
      for (let ulang = 0; ulang < 40; ulang++) {
        for (let i = 0; i < B.length; i++) {
          for (let j = i + 1; j < B.length; j++) {
            const a = B[i];
            const b = B[j];
            const dx = b.tx - a.tx;
            const dy = b.ty - a.ty;
            const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
            const min = (a.tr * this.perbesar(a) + b.tr * this.perbesar(b)) * 0.8;
            if (d >= min) continue;
            const g = ((min - d) / d) * 0.5;
            a.tx -= dx * g;
            a.ty -= dy * g;
            b.tx += dx * g;
            b.ty += dy * g;
          }
        }
      }
    }

    /* ---------- perintah dari halaman ---------- */

    /** Pohon tumbuh menurut tanggal terbit artikelnya. lama = 0 berarti langsung jadi. */
    tumbuh(lama) {
      for (const p of this.pohon) {
        p.ts = 1;
        p.s = this.tenang || !lama ? 1 : 0;
        p.vs = 0;
        p.tunda = p.s ? 0 : p.umur * lama;
      }
      this.tutup = this.tenang || !lama ? 1 : 0;
      this.tahan = this.tutup ? 0 : (lama * 0.94) / 1000;
      this.perbarui();
    }

    /** daftar: [{ id, nomor, warna }]. Daftar kosong mengembalikan hutan seperti semula, kecuali redup = true. */
    mekarkan(daftar, { berurutan = true, redup = false } = {}) {
      const hasil = new Map(daftar.map((d) => [d.id, d]));
      for (const p of this.pohon) {
        const d = hasil.get(p.id);
        if (d) {
          if (p.warna !== d.warna) {
            p.warnaLama = p.mekar > 0.05 ? p.warna : null;
            p.warna = d.warna;
            if (p.warnaLama) p.mekar = 0.35;
          }
          p.nomor = d.nomor || 0;
          p.tundaMekar = berurutan && !this.tenang ? p.nomor * 70 : 0;
        } else {
          p.nomor = 0;
          p.tundaMekar = 0;
        }
        p.tMekar = d ? 1 : 0;
        p.tRedup = !d && (hasil.size || redup) ? 1 : 0;
        if (this.tenang) {
          p.mekar = p.tMekar;
          p.redup = p.tRedup;
        }
      }
      if (this.wadah) {
        this.renggangkan();
        if (this.tenang) for (const p of this.pohon) Object.assign(p, { x: p.tx, y: p.ty });
      }
      this.perbarui();
    }

    sorotkan(id) {
      const p = id && this.cari[id];
      this.sorot = p ? p.i : -1;
      this.perbarui();
    }

    /** Pohon di sekitar kursor menyingkir sedikit. Panggil tanpa angka saat kursor pergi. */
    gerakKursor(x, y) {
      this.kursor = x == null ? null : { x, y };
      if (this.tenang) return;
      this.angin = 1;
      this.jalan();
    }

    hembuskan() {
      if (this.tenang) return;
      this.angin = 1;
      this.jalan();
    }

    /** Pohon paling atas di titik itu, atau null. */
    kena(x, y) {
      for (let i = this.urutGambar.length - 1; i >= 0; i--) {
        const p = this.urutGambar[i];
        const dx = p.x + p.gx - x;
        const dy = p.y + p.gy - y;
        const r = p.r * p.s * 0.92;
        if (dx * dx + dy * dy < r * r) return p;
      }
      return null;
    }

    posisi(id) {
      const p = this.cari[id];
      return p ? { x: p.x + p.gx, y: p.y + p.gy, r: p.r * p.s } : null;
    }

    /** Dipanggil saat pengaturan "kurangi gerakan" di perangkat berubah. */
    aturTenang(ya) {
      this.tenang = ya;
      if (!ya) return;
      Object.assign(this, { tutup: 1, tahan: 0, angin: 0 });
      for (const p of this.pohon) {
        Object.assign(p, {
          x: p.tx, y: p.ty, r: p.tr, s: p.ts, mekar: p.tMekar, redup: p.tRedup, lantai: p.tLantai,
          vx: 0, vy: 0, vr: 0, vs: 0, gx: 0, gy: 0, tunda: 0, tundaMekar: 0,
        });
      }
      this.gambar();
    }

    /* ---------- gerak ---------- */

    perbarui() {
      if (this.tenang) this.gambar();
      else this.jalan();
    }

    jalan() {
      if (this.bingkai) return;
      this.waktuLalu = 0;
      this.bingkai = requestAnimationFrame(this.putaran);
    }

    /** Satu bingkai animasi. Berhenti sendiri kalau semua pohon sudah diam. */
    putaran(t) {
      const dt = this.waktuLalu ? Math.min((t - this.waktuLalu) / 1000, 0.034) : 0.016;
      this.waktuLalu = t;
      this.waktu = t / 1000;
      const bergerak = this.maju(dt);
      this.gambar();
      this.bingkai = bergerak ? requestAnimationFrame(this.putaran) : 0;
    }

    maju(dt) {
      let bergerak = false;
      if (this.angin > 0) this.angin = Math.max(0, this.angin - dt * 0.28);
      if (this.tahan > 0) {
        this.tahan -= dt;
        bergerak = true;
      } else if (this.tutup < 1) {
        this.tutup = Math.min(1, this.tutup + dt * 1.5);
        bergerak = true;
      }

      const mendekat = (dari, ke, laju) => dari + (ke - dari) * Math.min(1, dt * laju);
      const kaku = 62; // pegas menuju posisi tujuan
      const redam = 13.5;
      for (const p of this.pohon) {
        if (p.tunda > 0) {
          p.tunda -= dt * 1000;
          bergerak = true;
          if (p.tunda > 0) continue;
        }
        p.vx += ((p.tx - p.x) * kaku - p.vx * redam) * dt;
        p.vy += ((p.ty - p.y) * kaku - p.vy * redam) * dt;
        p.vr += ((p.tr - p.r) * kaku - p.vr * redam) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.r += p.vr * dt;
        p.lantai = mendekat(p.lantai, p.tLantai, 5);
        p.vs += ((p.ts - p.s) * 150 - p.vs * 15) * dt;
        p.s += p.vs * dt;

        if (p.tundaMekar > 0 && p.tMekar) {
          p.tundaMekar -= dt * 1000;
          bergerak = true;
        } else {
          p.mekar = mendekat(p.mekar, p.tMekar, p.tMekar ? 6.5 : 9);
        }
        p.redup = mendekat(p.redup, p.tRedup, 7);

        let gx = 0;
        let gy = 0;
        if (this.kursor && this.sorot !== p.i) {
          const dx = p.x - this.kursor.x;
          const dy = p.y - this.kursor.y;
          const jarak = Math.sqrt(dx * dx + dy * dy) || 1;
          if (jarak < 130) {
            const dorong = Math.pow(1 - jarak / 130, 2) * 15;
            gx = (dx / jarak) * dorong;
            gy = (dy / jarak) * dorong;
          }
        }
        p.gx = mendekat(p.gx, gx, 9);
        p.gy = mendekat(p.gy, gy, 9);

        bergerak ||=
          Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) + (Math.abs(p.vx) + Math.abs(p.vy)) * 0.05 > 0.08 ||
          Math.abs(p.ts - p.s) > 0.003 ||
          Math.abs(p.tMekar - p.mekar) > 0.004 ||
          Math.abs(p.tRedup - p.redup) > 0.004 ||
          Math.abs(gx - p.gx) + Math.abs(gy - p.gy) > 0.05;
      }
      return bergerak || this.angin > 0;
    }

    /* ---------- gambar ---------- */

    siapkanGambar(R) {
      const terbesar = Math.ceil((Math.max(...R) * 1.3) / 8) * 8;
      if (this.jariGambar && terbesar <= this.jariGambar * 1.05) return;
      this.jariGambar = terbesar;
      this.simpanan = GUDANG[`${terbesar}@${this.dpr}`] ||= {};
    }

    /** Pohon digambar sekali ke kanvas kecil, lalu ditempel berkali-kali supaya ringan. */
    gambarSatu(jenis, ragam, nada, gaya = '') {
      const kunci = [jenis, ragam, nada, gaya].join('|');
      if (this.simpanan[kunci]) return this.simpanan[kunci];
      const R = Math.round(this.jariGambar * this.dpr);
      const sisi = Math.ceil(R * 2.5);
      const kanvas = document.createElement('canvas');
      kanvas.width = kanvas.height = sisi;
      const c = kanvas.getContext('2d');
      c.translate(sisi / 2, sisi / 2);

      let warna = warnaDaun(nada / 7);
      if (gaya === 'bayang') warna = ['#04231C', '#04231C', '#04231C'];
      else if (gaya === 'redup') warna = warna.map(redupkan);
      else if (gaya) warna = BUNGA[gaya];
      BENTUK[jenis](c, R, warna, acak(1000 + jenis * 97 + ragam * 13));

      if (BUNGA[gaya]) {
        const rnd = acak(77 + ragam);
        for (let i = 0; i < 13; i++) { // bunga tersebar mengikuti sudut emas
          const a = i * 2.39996 + ragam;
          const d = R * 0.84 * Math.sqrt((i + 0.5) / 13);
          const besar = R * (0.13 + rnd() * 0.05);
          bungaKecil(c, Math.cos(a) * d, Math.sin(a) * d, besar, warna, rnd() * PUTARAN, gaya === 'semantic' ? 6 : 5);
        }
      }
      return (this.simpanan[kunci] = { kanvas, skala: sisi / (2 * R) });
    }

    /** Pohon hasil diperbesar, terutama di pulau kecil, supaya bunganya terlihat di sekeliling angka. */
    perbesar(p) {
      if (!this.wadah || this.wadah.mode !== 'pulau') return 1.1;
      return Math.max(1.38, (p.nomor ? 16.5 : 10.5) / Math.max(p.tr, 4));
    }

    gambar() {
      if (!this.jariGambar) return;
      const c = this.c;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, this.kanvas.width, this.kanvas.height);
      c.scale(this.dpr, this.dpr);

      // Bayangan hutan di tanah.
      c.fillStyle = 'rgba(11,59,48,.16)';
      c.beginPath();
      for (const p of this.urutGambar) {
        const R = p.r * p.s;
        if (R < 1) continue;
        const x = p.x + p.gx + 5;
        const y = p.y + p.gy + 9;
        c.moveTo(x + R, y);
        c.arc(x, y, R, 0, PUTARAN);
      }
      c.fill();

      // Lantai hutan yang gelap, termasuk tambalan untuk celah sempit.
      const tutup = this.tutup * this.tutup * (3 - 2 * this.tutup);
      c.fillStyle = LANTAI;
      c.beginPath();
      for (const p of this.urutGambar) {
        const R = p.r * p.s * (0.9 + (p.lantai - 0.9) * tutup);
        if (R < 1) continue;
        c.moveTo(p.x + p.gx + R, p.y + p.gy);
        c.arc(p.x + p.gx, p.y + p.gy, R, 0, PUTARAN);
        if (!p.tambalan) continue;
        const r = 8.5 * p.s * tutup;
        for (const [dx, dy] of p.tambalan) {
          c.moveTo(p.x + dx + r, p.y + dy);
          c.arc(p.x + dx, p.y + dy, r, 0, PUTARAN);
        }
      }
      c.fill();

      const atas = []; // pohon berbunga dan yang ditunjuk digambar paling akhir
      for (const p of this.urutGambar) {
        if (p.mekar > 0.02 || p.i === this.sorot) atas.push(p);
        else this.gambarPohon(p);
      }
      atas.sort((a, b) => a.mekar - b.mekar || b.nomor - a.nomor);
      atas.forEach((p) => this.gambarPohon(p));

      if (this.sorot >= 0) {
        const p = this.pohon[this.sorot];
        c.strokeStyle = '#FFFFFF';
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(p.x + p.gx, p.y + p.gy, p.r * p.s * 1.16 * (1 + (this.perbesar(p) - 1) * p.mekar) + 5, 0, PUTARAN);
        c.stroke();
      }
      for (const p of atas) if (p.nomor && p.mekar > 0.5) this.gambarNomor(p);
    }

    gambarPohon(p) {
      const c = this.c;
      const ditunjuk = p.i === this.sorot;
      const R = p.r * p.s * (ditunjuk ? 1.16 : 1) * (1 + (this.perbesar(p) - 1) * p.mekar);
      if (R < 1.5) return;
      let x = p.x + p.gx;
      let y = p.y + p.gy;
      let putar = 0;
      if (this.angin && !this.tenang) {
        const g = Math.sin(this.waktu * 1.9 - (x + y) * 0.012 + p.i) * this.angin;
        x += g * 1.6;
        y += g * 0.8;
        putar = g * 0.035;
      }
      const tempel = (s, r, alfa) => {
        const h = r * s.skala;
        c.globalAlpha = alfa;
        c.drawImage(s.kanvas, -h, -h, h * 2, h * 2);
      };
      const nada = Math.round(p.umur * 7);

      c.save();
      c.translate(x + R * (ditunjuk ? 0.2 : 0.1), y + R * (ditunjuk ? 0.3 : 0.16));
      tempel(this.gambarSatu(p.jenis, p.ragam, 0, 'bayang'), R, (ditunjuk ? 0.5 : 0.34) * (1 - p.redup * 0.5));
      c.restore();

      c.save();
      c.translate(x, y);
      if (putar) c.rotate(putar);
      if (p.redup < 0.98) tempel(this.gambarSatu(p.jenis, p.ragam, nada), R, 1);
      if (p.redup > 0.02) tempel(this.gambarSatu(p.jenis, p.ragam, nada, 'redup'), R, Math.min(1, p.redup));
      c.restore();

      if (p.mekar > 0.02 && p.warna) {
        const m = batasi(p.mekar, 0, 1);
        c.save();
        c.translate(x, y);
        if (p.warnaLama && m < 0.9) tempel(this.gambarSatu(p.jenis, p.ragam, 0, p.warnaLama), R, 1);
        const membesar = 0.55 + 0.45 * (1 - Math.pow(1 - m, 3));
        tempel(this.gambarSatu(p.jenis, p.ragam, 0, p.warna), R * membesar, Math.min(1, m * 1.6));
        c.restore();
      }
      c.globalAlpha = 1;
    }

    gambarNomor(p) {
      const c = this.c;
      const x = p.x + p.gx;
      const y = p.y + p.gy;
      const r = batasi(p.r * this.perbesar(p) * 0.47, 8.5, 15);
      c.globalAlpha = batasi((p.mekar - 0.5) * 2, 0, 1);
      c.fillStyle = '#FFFFFF';
      c.beginPath();
      c.arc(x, y, r, 0, PUTARAN);
      c.fill();
      c.fillStyle = '#143D2F';
      c.font = `800 ${(r * 1.22).toFixed(1)}px "Schibsted Grotesk", sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(p.nomor), x, y + r * 0.07);
      c.globalAlpha = 1;
    }

    /** Satu pohon di kanvas kecil, untuk keterangan "Cara membaca hutan ini". */
    static contoh(kanvas, { kategori = 'berita', umur = 0.62, warna = null, ukuran = 50 }) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const sisi = ukuran * dpr;
      const jenis = JENIS[kategori];
      kanvas.width = kanvas.height = sisi;
      kanvas.style.width = kanvas.style.height = `${ukuran}px`;
      const c = kanvas.getContext('2d');
      c.translate(sisi / 2, sisi / 2);
      BENTUK[jenis](c, sisi * 0.44, warna ? BUNGA[warna] : warnaDaun(umur), acak(1000 + jenis * 97 + 13));
      if (!warna) return;
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4;
        const d = sisi * 0.36 * Math.sqrt((i + 0.5) / 11);
        bungaKecil(c, Math.cos(a) * d, Math.sin(a) * d, sisi * 0.062, BUNGA[warna], a, 5);
      }
    }
  }

  window.Kanopi = Kanopi;
})();
