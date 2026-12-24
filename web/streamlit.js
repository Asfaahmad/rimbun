/*
 * Rimbun di dalam Streamlit (deploy/streamlit_app.py).
 *
 * Di Streamlit, folder web/ dibuka sebagai komponen di dalam iframe. Kueri bebas dikirim ke Python lewat
 * pesan antarjendela, lalu jawabannya datang bersama pesan "streamlit:render" berikutnya.
 * Di server.py atau hosting statis berkas ini tidak melakukan apa-apa.
 */
(function () {
  'use strict';

  if (!new URLSearchParams(location.search).has('streamlitUrl')) return;
  document.documentElement.classList.add('di-streamlit'); // memberi ruang untuk tombol Streamlit, lihat style.css

  const kirim = (type, isi) => parent.postMessage({ isStreamlitMessage: true, type, ...isi }, '*');
  const awal = Date.now(); // nomor permintaan tidak boleh berulang setelah halaman dimuat ulang
  let hitung = 0;
  let tunggu = null; // permintaan yang belum dijawab

  addEventListener('message', ({ source, data }) => {
    if (source !== parent || !data || data.type !== 'streamlit:render') return;
    const { jawaban } = data.args;
    if (!tunggu || !jawaban || jawaban.nomor !== tunggu.nomor) return;
    const { selesai } = tunggu;
    tunggu = null;
    selesai(jawaban.galat ? { error: jawaban.galat } : jawaban.baris);
  });

  window.RimbunStreamlit = {
    arsipDulu: true, // sepuluh kueri uji dijawab dari peta.json, tidak perlu menunggu model
    lama: 'Model pencarian sedang disiapkan, bisa sampai dua menit. Sementara itu, sepuluh contoh sudah bisa dibuka.',
    putus: 'Belum ada jawaban. Muat ulang halaman ini, lalu coba lagi.',
    siap: () => Promise.resolve(true),
    cari: (teks, sinyal) => new Promise((selesai, batal) => {
      const nomor = `${awal}-${++hitung}`;
      tunggu = { nomor, selesai };
      const berhenti = (galat) => {
        if (tunggu && tunggu.nomor === nomor) tunggu = null;
        batal(galat);
      };
      sinyal.addEventListener('abort', () => berhenti(new DOMException('Dibatalkan', 'AbortError')));
      setTimeout(() => berhenti(new Error('Tidak dijawab')), 240000); // misalnya sambungan ke Streamlit terputus
      kirim('streamlit:setComponentValue', { dataType: 'json', value: { nomor, teks } });
    }),
  };

  kirim('streamlit:componentReady', { apiVersion: 1 });
  kirim('streamlit:setFrameHeight', { height: 600 }); // ukuran sebenarnya diatur dari CSS di streamlit_app.py
})();
