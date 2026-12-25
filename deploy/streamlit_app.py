"""Rimbun di Streamlit Community Cloud.

Tampilannya folder web/ yang sama dengan server.py, dibuka sebagai komponen Streamlit.
Sepuluh kueri uji langsung dijawab dari web/peta.json. Kueri lain dikirim ke sini oleh
web/streamlit.js dan dijawab engine.py.
"""
import importlib
import json
import sys
from concurrent.futures import Future, ThreadPoolExecutor
from pathlib import Path

import streamlit as st
import streamlit.components.v1 as components

AKAR = Path(__file__).resolve().parent.parent
if str(AKAR) not in sys.path:
    sys.path.insert(0, str(AKAR))

st.set_page_config(page_title='Rimbun', page_icon=str(AKAR / 'web/favicon.svg'), layout='wide', initial_sidebar_state='collapsed')

# Halaman Rimbun memenuhi jendela, jadi hiasan bawaan Streamlit disembunyikan.
st.html('''<style>
  [data-testid="stHeader"], [data-testid="stToolbar"], [data-testid="stDecoration"], [data-testid="stStatusWidget"] { display: none !important; }
  .stApp, [data-testid="stAppViewContainer"], [data-testid="stMain"] { background: #eff4ef; }
  [data-testid="stMain"] { overflow: hidden; }
  [data-testid="stElementContainer"] { opacity: 1 !important; }
  iframe[data-testid="stCustomComponentV1"] { position: fixed; z-index: 10; inset: 0; width: 100vw; height: 100vh; height: 100dvh; border: 0; }
</style>''')

rimbun = components.declare_component('rimbun', path=str(AKAR / 'web'))


@st.cache_resource(show_spinner=False)
def mesin() -> Future:
    """engine.py memuat model MiniLM saat diimpor. Dikerjakan di belakang supaya halamannya langsung terbuka."""
    return ThreadPoolExecutor(1, thread_name_prefix='mesin').submit(lambda: importlib.import_module('engine').search)


def pencari():
    """Fungsi search dari engine.py. Kalau pemuatan sebelumnya gagal, dicoba sekali lagi."""
    tugas = mesin()
    if tugas.done() and tugas.exception():
        mesin.clear()
        tugas = mesin()
    return tugas.result()


@st.cache_data(show_spinner=False, max_entries=300)
def cari(teks: str) -> list[dict]:
    hasil = pencari()(teks, 10)
    return json.loads(hasil[['doc_id', 'method', 'rank', 'score']].to_json(orient='records'))


def jawab(permintaan: dict) -> dict:
    teks = str(permintaan.get('teks', '')).strip()
    jawaban = {'nomor': permintaan.get('nomor')}
    if not 1 <= len(teks) <= 240:
        return jawaban | {'galat': 'Gunakan 1 sampai 240 karakter.'}
    try:
        return jawaban | {'baris': cari(teks)}
    except Exception as galat:
        print(f'Pencarian gagal: {galat!r}', file=sys.stderr, flush=True)
        return jawaban | {'galat': 'Pencarian bebas sedang tidak bisa dipakai. Pilih salah satu dari sepuluh contoh.'}


mesin()  # mulai memuat model sejak kunjungan pertama
jawaban = st.session_state.get('jawaban')
permintaan = rimbun(jawaban=jawaban, key='rimbun', default=None)
if permintaan and permintaan.get('nomor') != (jawaban or {}).get('nomor'):
    st.session_state.jawaban = jawab(permintaan)
    st.rerun()
