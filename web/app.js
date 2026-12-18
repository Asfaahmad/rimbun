(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const METHODS = ['BM25', 'Semantic', 'Hybrid'];
  const METRICS = [
    { key: 'P@5', perKey: 'P@5', label: 'Precision@5' },
    { key: 'Recall@5', perKey: 'Recall@5', label: 'Recall@5' },
    { key: 'MRR@5', perKey: 'RR@5', label: 'MRR@5' }
  ];

  const METHOD_DESC = {
    BM25: 'Kecocokan leksikal dengan Sastrawi, IDF Robertson positif, k₁ = 1,2 dan b = 0,75.',
    Semantic: 'Kemiripan kosinus vektor MiniLM-L12-v2 (384 dimensi) menggunakan kueri kalimat asli.',
    Hybrid: 'Reciprocal Rank Fusion (k = 60, posisi mulai dari 1) tanpa menjumlahkan skor mentah.',
    Bandingkan: 'Perbandingan sejajar tiga metode. Skor tiap metode memakai skala berbeda — klik kartu untuk menyorot ID yang sama.'
  };

  const SCORE_LABEL = {
    BM25: 'Skor BM25',
    Semantic: 'Skor cosine',
    Hybrid: 'Skor RRF'
  };

  const METRIC_EXPLAIN = {
    'P@5': 'Precision@5 mengukur proporsi artikel berlabel relevan di antara lima hasil pertama. Nilai tinggi berarti hasil teratas lebih tepat sasaran menurut aturan evaluasi Tugas 2.',
    'Recall@5': 'Recall@5 mengukur bagian dari seluruh artikel relevan pada koleksi 350 artikel yang berhasil ditemukan dalam lima peringkat pertama.',
    'MRR@5': 'MRR@5 (Mean Reciprocal Rank) adalah rata-rata kebalikan peringkat artikel relevan pertama di 10 kueri uji — bukan akurasi. Nilai 1,00 (100%) pada Hybrid berarti peringkat #1 selalu berlabel relevan untuk seluruh 10 kueri uji.'
  };

  const SPOTLIGHT_COPY = {
    Q2: {
      heading: 'Q2 · “pengelolaan limbah makanan”',
      summary: 'Pada kueri konseptual ini, Semantic mencapai Precision@5 = 1,00 (100%) sementara BM25 berada di 0,60 (60%). Pencocokan vektor menangkap artikel sampah organik, pengelolaan sisa pangan, dan zero waste meskipun tidak mengulang frase yang persis sama.'
    },
    Q8: {
      heading: 'Q8 · “perubahan iklim banjir”',
      summary: 'Pada kueri dengan istilah literal tegas ini, BM25 dan Hybrid mencapai Precision@5 = 1,00 (100%), sedangkan Semantic di 0,60 (60%). Semantic menarik artikel iklim lebih luas (El Nino, suhu bumi) sementara BM25 menargetkan dokumen yang menyebut iklim dan banjir langsung.'
    }
  };

  const GREENERS_RE = /^https:\/\/(www\.)?greeners\.co\//i;
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  // Progressive motion activation
  if (!prefersReducedMotion()) {
    document.documentElement.classList.add('js-motion');
  }

  // Application State
  let info = null;
  let rows = [];
  let currentQuery = '';
  let hasSearched = false;
  let activeMethod = 'Semantic';
  let resultLimit = 5;
  let activeMetric = 'P@5';
  let activeSpotlight = 'Q2';
  let selectedDocId = null;
  let mobileCompareFilter = 'ALL';
  let requestSeq = 0;
  let activeController = null;
  let barsInView = false;

  // DOM helpers (textContent only — never innerHTML with external/user strings)
  function el(tag, attrs = {}, text = '') {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else if (v === true) node.setAttribute(k, '');
      else node.setAttribute(k, String(v));
    }
    if (text !== '') node.textContent = text;
    return node;
  }

  function createArrowSvg(size = 14) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2.1');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', 'M7 17 17 7M9 7h8v8');
    svg.appendChild(p);
    return svg;
  }

  function fmtPct(raw) {
    const n = Number(raw);
    if (!Number.isFinite(n)) return '—';
    return n.toLocaleString('id-ID', { style: 'percent', maximumFractionDigits: 2 });
  }

  function fmtDec(raw, digits = 2) {
    const n = Number(raw);
    if (!Number.isFinite(n)) return '—';
    return n.toLocaleString('id-ID', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  }

  function fmtScore(raw) {
    const n = Number(raw);
    if (!Number.isFinite(n)) return '0.00000';
    return n.toFixed(5);
  }

  function fmtCategory(cat) {
    return String(cat || 'artikel').replace(/-/g, ' ');
  }

  function setStatus(message, isError = false) {
    const msg = $('#msg');
    msg.textContent = message;
    msg.classList.toggle('is-error', Boolean(isError));
  }

  function setLoading(isLoading, text = 'Mencari di 350 artikel…') {
    const ind = $('#loading-indicator');
    const txt = $('#loading-text');
    if (txt) txt.textContent = text;
    if (ind) ind.hidden = !isLoading;
  }

  function smoothScrollTo(target) {
    if (!target) return;
    target.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start'
    });
  }

  function focusSearchInput(selectText = false) {
    const input = $('#q');
    smoothScrollTo($('#awal'));
    input.focus({ preventScroll: true });
    if (selectText && input.value) input.select();
  }

  // ========================================================================
  // HERO PHOTO LOAD & SCROLL-LINKED GPU MOTION
  // ========================================================================
  const heroPhoto = $('#hero-photo');
  if (heroPhoto) {
    if (heroPhoto.complete) heroPhoto.classList.add('is-loaded');
    else heroPhoto.addEventListener('load', () => heroPhoto.classList.add('is-loaded'), { once: true });
  }

  document.addEventListener('visibilitychange', () => {
    document.documentElement.classList.toggle('tab-hidden', document.hidden);
  });

  let scrollTicking = false;
  function updateScrollEffects() {
    scrollTicking = false;
    if (document.hidden) return;

    const hero = $('#awal');
    const storyStage = $('#story-stage');

    if (prefersReducedMotion()) {
      if (heroPhoto) {
        heroPhoto.style.setProperty('--hero-y', '0px');
        heroPhoto.style.setProperty('--hero-s', '1');
      }
      if (storyStage) storyStage.style.setProperty('--unfold', '1');
      return;
    }

    // 1. Hero parallax (restricted to hero area, max scale 1.06)
    if (hero && heroPhoto) {
      const h = hero.offsetHeight || window.innerHeight;
      const y = window.scrollY;
      if (y <= h * 1.15) {
        const p = Math.min(Math.max(y / h, 0), 1);
        heroPhoto.style.setProperty('--hero-y', (p * 56).toFixed(1) + 'px');
        heroPhoto.style.setProperty('--hero-s', (1 + p * 0.06).toFixed(4));
      }
    }

    // 2. Scene 2 Contoh Q2 sheets unfolding (desktop only)
    if (storyStage) {
      if (window.innerWidth < 900) {
        storyStage.style.setProperty('--unfold', '1');
      } else {
        const rect = storyStage.getBoundingClientRect();
        const vh = window.innerHeight || 900;
        const start = vh * 0.94;
        const end = vh * 0.36;
        const raw = (start - rect.top) / (start - end);
        const clamped = Math.min(Math.max(raw, 0), 1);
        // Smoothstep easing
        const eased = clamped * clamped * (3 - 2 * clamped);
        storyStage.style.setProperty('--unfold', eased.toFixed(3));
      }
    }
  }

  function requestScrollTick() {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(updateScrollEffects);
    }
  }

  window.addEventListener('scroll', requestScrollTick, { passive: true });
  window.addEventListener('resize', requestScrollTick, { passive: true });
  reducedMotionQuery.addEventListener('change', () => {
    document.documentElement.classList.toggle('js-motion', !prefersReducedMotion());
    requestScrollTick();
  });

  // Reveal Observer with guaranteed visible fallback
  function initObservers() {
    const reveals = $$('.reveal');
    if (!('IntersectionObserver' in window) || prefersReducedMotion()) {
      reveals.forEach(n => n.classList.add('is-visible'));
      barsInView = true;
      const bars = $('#bars');
      if (bars) bars.classList.add('is-animated');
      return;
    }

    const revealObs = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObs.unobserve(entry.target);
        }
      }
    }, { threshold: 0.06, rootMargin: '0px 0px -4% 0px' });

    reveals.forEach(node => {
      const rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.96) {
        node.classList.add('is-visible');
      } else {
        revealObs.observe(node);
      }
    });

    // Evaluation bars animation on viewport entry
    const barsEl = $('#bars');
    if (barsEl) {
      const barObs = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            barsInView = true;
            barsEl.classList.add('is-animated');
            barObs.unobserve(barsEl);
          }
        }
      }, { threshold: 0.2 });
      barObs.observe(barsEl);
    }

    // Method chapter spy for sticky conceptual SVG
    const chapters = $$('.method-chapter');
    if (chapters.length) {
      const chapObs = new IntersectionObserver(entries => {
        let best = null;
        for (const entry of entries) {
          if (entry.isIntersecting && (!best || entry.intersectionRatio > best.intersectionRatio)) {
            best = entry;
          }
        }
        if (best) {
          setActiveChapter(Number(best.target.dataset.step));
        }
      }, { threshold: [0.35, 0.6], rootMargin: '-18% 0px -32% 0px' });

      chapters.forEach(c => chapObs.observe(c));
    }
  }

  function setActiveChapter(stepIndex) {
    const stage = $('#diagram-stage');
    if (stage) stage.dataset.active = String(stepIndex);

    $$('.chapter-pill').forEach(btn => {
      const isAct = Number(btn.dataset.step) === stepIndex;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });

    $$('.method-chapter').forEach(ch => {
      ch.classList.toggle('active', Number(ch.dataset.step) === stepIndex);
    });
  }

  // Chapter pill click handlers
  $$('.chapter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      const step = Number(btn.dataset.step);
      setActiveChapter(step);
      const target = $(`#chapter-${step}`);
      if (target && window.innerWidth >= 900) {
        target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
      }
    });
  });

  // ========================================================================
  // ADEGAN 2: DEMONSTRASI CONTOH Q2 (REAL TOP-3 FROM /find)
  // ========================================================================
  async function loadStoryQ2() {
    const deck = $('#story-deck');
    if (!deck || !info) return;

    const q2Meta = info.queries.find(q => q.query_id === 'Q2') || info.queries[1];
    if (!q2Meta) return;

    const tryBtn = $('#try-q2');
    if (tryBtn) {
      tryBtn.onclick = () => go(q2Meta.query);
    }

    try {
      const res = await fetch('/find?q=' + encodeURIComponent(q2Meta.query));
      const data = await res.json();
      if (!Array.isArray(data) || !data.length) {
        deck.replaceChildren(el('p', { class: 'story-placeholder' }, 'Contoh Q2 tidak tersedia di server lokal.'));
        return;
      }

      // Compute which doc_ids appear across 2+ methods in Top-3
      const top3 = data.filter(r => Number(r.rank) <= 3);
      const docCounts = new Map();
      top3.forEach(r => {
        const set = docCounts.get(r.doc_id) || new Set();
        set.add(r.method);
        docCounts.set(r.doc_id, set);
      });

      const q2Per = new Map(
        info.per.filter(x => x.query_id === 'Q2').map(x => [x.method, Number(x['P@5'])])
      );

      const captions = {
        BM25: 'Menangkap kecocokan istilah langsung, termasuk limbah industri di luar topik pangan.',
        Semantic: 'Unggul pada Q2 (P@5 = 1,00): memetakan konteks sampah organik & zero waste.',
        Hybrid: 'Mengangkat D259 ke posisi #1 karena kuat di kedua daftar peringkat.'
      };

      deck.replaceChildren();
      METHODS.forEach((m, idx) => {
        const sheet = el('article', {
          class: 'story-sheet' + (m === 'Semantic' ? ' is-featured' : ''),
          dataset: { col: String(idx) }
        });

        const top = el('div', { class: 'sheet-top' });
        top.append(el('h3', { class: 'sheet-title' }, m));
        if (q2Per.has(m)) {
          top.append(el('span', { class: 'sheet-p5' }, `Q2 P@5 · ${fmtPct(q2Per.get(m))}`));
        }
        sheet.append(top);

        const ol = el('ol', { class: 'sheet-list' });
        const items = top3
          .filter(r => r.method === m)
          .sort((a, b) => Number(a.rank) - Number(b.rank));

        items.forEach(r => {
          const shared = (docCounts.get(r.doc_id)?.size || 0) >= 2;
          const li = el('li', { class: 'sheet-item' + (shared ? ' is-shared' : '') });
          const meta = el('div', { class: 'sheet-item-meta mono-meta' });
          meta.append(
            el('span', { class: 'rank-badge' }, `#${Number(r.rank)}`),
            el('span', { class: 'doc-id' }, r.doc_id),
            el('span', {}, fmtScore(r.score))
          );
          if (shared) {
            meta.append(el('span', { class: 'overlap-badge is-all' }, 'Lintas metode'));
          }
          li.append(meta, el('p', { class: 'sheet-item-title' }, r.title));
          ol.append(li);
        });

        sheet.append(ol, el('p', { class: 'sheet-caption' }, captions[m]));
        deck.append(sheet);
      });

      requestScrollTick();
    } catch {
      deck.replaceChildren(el('p', { class: 'story-placeholder' }, 'Gagal memuat demonstrasi Q2 dari server lokal.'));
    }
  }

  // ========================================================================
  // ADEGAN 3: HASIL PENELUSURAN, OVERLAP, DAN PERBANDINGAN INTERAKTIF
  // ========================================================================
  function computePresence(data, limit) {
    const map = new Map();
    for (const r of data) {
      const rank = Number(r.rank);
      if (rank > limit) continue;
      if (!map.has(r.doc_id)) {
        map.set(r.doc_id, { BM25: null, Semantic: null, Hybrid: null, title: r.title });
      }
      map.get(r.doc_id)[r.method] = rank;
    }
    return map;
  }

  function updateToolbarUI() {
    $$('#tabs .tab-btn').forEach(btn => {
      const isAct = btn.dataset.method === activeMethod;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
      btn.tabIndex = isAct ? 0 : -1;
    });

    $$('.results-toolbar .seg-btn').forEach(btn => {
      const isAct = Number(btn.dataset.count) === resultLimit;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-pressed', String(isAct));
    });
  }

  function updateSelectionUI() {
    const list = $('#list');
    const banner = $('#compare-banner');

    if (activeMethod !== 'Bandingkan') {
      banner.hidden = true;
      list.classList.remove('has-selection');
      return;
    }

    banner.hidden = false;
    const presence = computePresence(rows, resultLimit);
    const presenceAll = computePresence(rows, 10);

    // Ensure selectedDocId still exists in current limit
    if (selectedDocId && !presence.has(selectedDocId)) {
      selectedDocId = null;
    }

    list.classList.toggle('has-selection', Boolean(selectedDocId));

    $$('.result-card', list).forEach(card => {
      const isSel = Boolean(selectedDocId && card.dataset.docId === selectedDocId);
      card.classList.toggle('is-selected', isSel);
      card.setAttribute('aria-pressed', String(isSel));
    });

    banner.replaceChildren();
    banner.classList.toggle('has-selection', Boolean(selectedDocId));

    if (!selectedDocId) {
      const body = el('div', { class: 'compare-banner-body' });
      body.append(
        el('p', { class: 'compare-banner-title' }, 'Mode Perbandingan Sejajar'),
        el('p', { class: 'compare-banner-detail' }, 'Klik atau tekan Enter pada salah satu kartu artikel untuk menyorot ID yang sama di kolom lain dan melihat selisih posisinya.')
      );
      banner.append(body);
      return;
    }

    const entry = presence.get(selectedDocId);
    const entryAll = presenceAll.get(selectedDocId) || {};
    const bmTotal = rows.filter(r => r.method === 'BM25').length;

    const body = el('div', { class: 'compare-banner-body' });
    body.append(
      el('p', { class: 'compare-banner-title' }, `${selectedDocId} — ${entry.title}`)
    );

    // Explain rank deltas cleanly
    const notes = [];
    const presentMethods = METHODS.filter(m => entry[m] !== null);
    const missingMethods = METHODS.filter(m => entry[m] === null);

    if (entry.BM25 !== null && entry.Semantic !== null) {
      const diff = entry.BM25 - entry.Semantic;
      if (diff > 0) {
        notes.push(`Semantic menempatkan artikel ini ${diff} posisi lebih tinggi daripada BM25 (#${entry.Semantic} vs #${entry.BM25}).`);
      } else if (diff < 0) {
        notes.push(`BM25 menempatkan artikel ini ${Math.abs(diff)} posisi lebih tinggi daripada Semantic (#${entry.BM25} vs #${entry.Semantic}).`);
      } else {
        notes.push(`BM25 dan Semantic menempatkan artikel ini pada posisi yang sama (#${entry.BM25}).`);
      }
    }

    if (entry.Hybrid !== null && presentMethods.length >= 2) {
      notes.push(`Pada Hybrid RRF artikel ini berada di posisi #${entry.Hybrid}.`);
    }

    if (missingMethods.length) {
      const missingParts = missingMethods.map(m => {
        if (m === 'BM25' && bmTotal === 0) return 'BM25 (tidak ada kecocokan kata kunci)';
        if (resultLimit === 5 && entryAll[m] !== null && entryAll[m] !== undefined) {
          return `${m} (berada di #${entryAll[m]}, di luar batas Top 5)`;
        }
        return `${m} (tidak masuk batas Top ${resultLimit})`;
      });
      notes.push(`Tidak masuk batas tampilan yang dipilih pada: ${missingParts.join('; ')}.`);
    }

    body.append(el('p', { class: 'compare-banner-detail' }, notes.join(' ')));

    const pills = el('div', { class: 'compare-pills' });
    METHODS.forEach(m => {
      const rank = entry[m];
      const pillText = rank !== null
        ? `${m}: #${rank}`
        : (m === 'BM25' && bmTotal === 0 ? 'BM25: kosong' : `${m}: di luar Top ${resultLimit}`);
      pills.append(el('span', { class: 'compare-stat' + (rank === null ? ' is-missing' : '') }, pillText));
    });
    body.append(pills);

    const clearBtn = el('button', { type: 'button', class: 'btn-ghost' }, 'Hapus sorotan');
    clearBtn.addEventListener('click', () => {
      selectedDocId = null;
      updateSelectionUI();
    });

    banner.append(body, clearBtn);
  }

  function renderMobileCompareNav() {
    const nav = $('#mobile-compare-nav');
    if (activeMethod !== 'Bandingkan') {
      nav.hidden = true;
      nav.replaceChildren();
      return;
    }

    nav.hidden = false;
    nav.replaceChildren();
    const opts = [
      { key: 'ALL', label: 'Semua kolom' },
      { key: 'BM25', label: 'BM25' },
      { key: 'Semantic', label: 'Semantic' },
      { key: 'Hybrid', label: 'Hybrid' }
    ];

    opts.forEach(opt => {
      const b = el('button', {
        type: 'button',
        class: 'seg-btn' + (mobileCompareFilter === opt.key ? ' active' : ''),
        'aria-pressed': String(mobileCompareFilter === opt.key)
      }, opt.label);
      b.addEventListener('click', () => {
        mobileCompareFilter = opt.key;
        applyMobileCompareFilter();
        renderMobileCompareNav();
      });
      nav.append(b);
    });
  }

  function applyMobileCompareFilter() {
    $$('#list .method-col').forEach(col => {
      const m = col.dataset.method;
      const hidden = mobileCompareFilter !== 'ALL' && m !== mobileCompareFilter;
      col.dataset.hiddenMobile = String(hidden);
    });
  }

  function buildResultCard(r, presence, isCompare, index, colIndex) {
    const delay = Math.min(index * 45, 250);
    const rankNum = Number(r.rank);
    const cardAttrs = {
      class: 'result-card',
      dataset: { docId: r.doc_id, method: r.method },
      style: `--delay:${delay}ms;--col:${colIndex + 1};--rank:${rankNum}`
    };
    if (isCompare) {
      cardAttrs.tabindex = '0';
      cardAttrs.role = 'button';
      cardAttrs['aria-pressed'] = String(selectedDocId === r.doc_id);
    }

    const card = el('article', cardAttrs);

    const meta = el('div', { class: 'card-meta' });
    meta.append(
      el('span', { class: 'rank-badge' }, `#${Number(r.rank)}`),
      el('span', { class: 'doc-id' }, r.doc_id),
      el('span', { class: 'cat-badge' }, fmtCategory(r.category))
    );

    // Consistent cross-method ID marking
    const p = presence.get(r.doc_id);
    if (p) {
      const others = METHODS.filter(m => m !== r.method && p[m] !== null);
      const totalCount = others.length + 1;
      if (totalCount === 3) {
        meta.append(el('span', {
          class: 'overlap-badge is-all',
          title: `Muncul di BM25 #${p.BM25}, Semantic #${p.Semantic}, Hybrid #${p.Hybrid}`
        }, '3 metode'));
      } else if (totalCount === 2) {
        const otherM = others[0];
        meta.append(el('span', {
          class: 'overlap-badge',
          title: `Juga muncul di ${otherM} peringkat #${p[otherM]}`
        }, `+${otherM} #${p[otherM]}`));
      }
    }

    card.append(meta);
    card.append(el('h3', { class: 'card-title' }, r.title));

    const cleanSnippet = String(r.snippet || '').trim().replace(/[.…]+$/, '');
    const snippetText = cleanSnippet ? cleanSnippet + '…' : '';
    card.append(el('p', { class: 'card-snippet' }, snippetText));

    const footer = el('div', { class: 'card-footer' });
    const scoreWrap = el('span', { class: 'score-pill' });
    scoreWrap.append(
      document.createTextNode((SCORE_LABEL[r.method] || 'Skor') + ' '),
      el('strong', {}, fmtScore(r.score))
    );
    footer.append(scoreWrap);

    if (GREENERS_RE.test(String(r.url || ''))) {
      const link = el('a', {
        class: 'source-link',
        href: r.url,
        target: '_blank',
        rel: 'noopener noreferrer'
      });
      link.append(el('span', {}, 'Baca di Greeners'), createArrowSvg(14));
      link.addEventListener('click', e => e.stopPropagation());
      footer.append(link);
    }

    card.append(footer);

    if (isCompare) {
      const toggleSelect = () => {
        selectedDocId = selectedDocId === r.doc_id ? null : r.doc_id;
        updateSelectionUI();
      };
      card.addEventListener('click', toggleSelect);
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleSelect();
        }
      });
    }

    return card;
  }

  function renderResults() {
    updateToolbarUI();

    const desc = $('#desc');
    desc.textContent = `Menampilkan Top ${resultLimit} · ${METHOD_DESC[activeMethod]}`;

    const list = $('#list');
    const isCompare = activeMethod === 'Bandingkan';
    list.className = 'results-list' + (isCompare ? ' multi' : '');
    list.replaceChildren();

    const presence = computePresence(rows, resultLimit);
    const methodsToShow = isCompare ? METHODS : [activeMethod];

    const colSubtitles = {
      BM25: 'Leksikal · Sastrawi',
      Semantic: 'Vektor · MiniLM',
      Hybrid: 'RRF · k = 60'
    };

    methodsToShow.forEach((m, colIndex) => {
      const col = el('div', { class: 'method-col', dataset: { method: m } });
      const head = el('div', { class: 'col-header', style: `--col:${colIndex + 1}` });
      head.append(el('h3', {}, m), el('span', {}, colSubtitles[m]));
      col.append(head);

      const matches = rows
        .filter(x => x.method === m && Number(x.rank) <= resultLimit)
        .sort((a, b) => Number(a.rank) - Number(b.rank));

      if (!matches.length) {
        const empty = el('div', { class: 'empty-card', style: `--col:${colIndex + 1}` });
        empty.append(
          el('strong', {}, `Tidak ada hasil ${m} untuk kueri ini.`),
          el('span', {}, m === 'BM25'
            ? 'Kata kunci pada kueri tidak cocok secara leksikal dengan token indeks BM25. Periksa kolom Semantic atau Hybrid.'
            : 'Tidak ada artikel yang memenuhi kriteria metode ini.')
        );
        col.append(empty);
      } else {
        matches.forEach((r, idx) => {
          col.append(buildResultCard(r, presence, isCompare, idx, colIndex));
        });
      }

      list.append(col);
    });

    renderMobileCompareNav();
    applyMobileCompareFilter();
    updateSelectionUI();
  }

  // ========================================================================
  // SEARCH FLOW (WITH RACE-CONDITION GUARD & ABORTCONTROLLER)
  // ========================================================================
  async function go(rawQuery) {
    const q = String(rawQuery || '').trim();
    const input = $('#q');
    input.value = q;
    updateClearBtn();

    if (!q) {
      setLoading(false);
      setStatus('Masukkan kata kunci 1–240 karakter untuk memulai pencarian.', true);
      input.focus();
      return;
    }

    if (q.length > 240) {
      setLoading(false);
      setStatus('Kueri maksimal 240 karakter.', true);
      input.focus();
      return;
    }

    if (activeController) activeController.abort();
    activeController = new AbortController();
    const mySeq = ++requestSeq;

    setStatus('');
    setLoading(true, info && info.live ? 'Menghitung BM25, vektor MiniLM & RRF…' : 'Memuat hasil arsip…');

    try {
      const res = await fetch('/find?q=' + encodeURIComponent(q), {
        signal: activeController.signal
      });
      const data = await res.json();

      if (mySeq !== requestSeq) return;
      setLoading(false);

      if (!res.ok || (data && !Array.isArray(data) && data.error)) {
        setStatus((data && data.error) || 'Permintaan tidak dapat diproses oleh server.', true);
        return;
      }

      if (!Array.isArray(data) || !data.length) {
        const hint = info && !info.live
          ? 'Kueri belum tersedia di Mode Arsip (10 kueri uji). Pilih contoh kueri di atas atau jalankan Mode Langsung melalui MULAI.bat.'
          : 'Tidak ditemukan artikel yang cocok untuk kueri tersebut.';
        setStatus(hint, true);
        return;
      }

      rows = data;
      currentQuery = q;
      hasSearched = true;
      selectedDocId = null;
      mobileCompareFilter = 'ALL';

      const topic = $('#topic');
      topic.textContent = q;
      $('#result-mode-chip').textContent = info && info.live ? 'Mode Langsung' : 'Mode Arsip';

      const bmCount = rows.filter(r => r.method === 'BM25').length;
      const semCount = rows.filter(r => r.method === 'Semantic').length;
      $('#result-count-chip').textContent = `BM25 ${bmCount} · Semantic ${semCount} · Hybrid ${rows.filter(r => r.method === 'Hybrid').length}`;

      const section = $('#hasil');
      section.hidden = false;
      renderResults();
      setStatus(`Menampilkan hasil untuk “${q}”.`, false);

      smoothScrollTo(section);
      window.setTimeout(() => {
        topic.focus({ preventScroll: true });
      }, prefersReducedMotion() ? 0 : 280);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (mySeq !== requestSeq) return;
      setLoading(false);
      setStatus('Pencarian gagal. Periksa apakah server lokal masih berjalan di http://127.0.0.1:8765.', true);
    }
  }

  // ========================================================================
  // ADEGAN 4: EVALUASI (HANYA DARI /info — MAKRO K=5)
  // ========================================================================
  function renderModeNotice() {
    const box = $('#eval-mode-note');
    if (!box || !info) return;
    box.replaceChildren();

    const textWrap = el('div');
    if (info.live) {
      textWrap.append(
        el('strong', {}, 'Mode Langsung aktif. '),
        document.createTextNode('Anda dapat memasukkan kueri bebas di kolom pencarian atas. Angka evaluasi pada bagian ini tetap berasal dari 10 kueri uji Colab (K=5) dan tidak dihitung untuk kueri bebas.')
      );
    } else {
      textWrap.append(
        el('strong', {}, 'Mode Arsip aktif (10 kueri uji Colab). '),
        document.createTextNode('Tidak membutuhkan model atau internet untuk demonstrasi ini. Untuk mengaktifkan pencarian kueri bebas secara langsung, tutup server ini (Ctrl+C) lalu jalankan '),
        el('code', {}, 'MULAI.bat'),
        document.createTextNode(' atau '),
        el('code', {}, '.venv\\Scripts\\python.exe server.py --live --open'),
        document.createTextNode('.')
      );
    }
    box.append(textWrap);
  }

  function renderChart() {
    if (!info) return;

    const metricWrap = $('#metric');
    if (!metricWrap.children.length) {
      METRICS.forEach(m => {
        const b = el('button', {
          type: 'button',
          class: 'tab-btn' + (activeMetric === m.key ? ' active' : ''),
          dataset: { metric: m.key },
          'aria-pressed': String(activeMetric === m.key)
        }, m.label);
        b.addEventListener('click', () => {
          activeMetric = m.key;
          renderChart();
        });
        metricWrap.append(b);
      });
    } else {
      $$('.tab-btn', metricWrap).forEach(b => {
        const act = b.dataset.metric === activeMetric;
        b.classList.toggle('active', act);
        b.setAttribute('aria-pressed', String(act));
      });
    }

    const bars = $('#bars');
    bars.replaceChildren();

    const ordered = METHODS
      .map(m => info.summary.find(r => r.method === m))
      .filter(Boolean);

    const maxVal = Math.max(...ordered.map(r => Number(r[activeMetric]) || 0));

    ordered.forEach((r, idx) => {
      const val = Number(r[activeMetric]) || 0;
      const row = el('div', { class: 'bar-row' });

      const labelRow = el('div', { class: 'bar-label-row' });
      labelRow.append(el('span', { class: 'bar-method' }, r.method));

      const values = el('span', { class: 'bar-values' });
      values.append(
        el('span', { class: 'bar-pct' }, fmtPct(val)),
        el('span', { class: 'bar-dec' }, `(${fmtDec(val, 2)})`)
      );
      labelRow.append(values);

      const track = el('div', { class: 'bar-track' });
      const fill = el('div', {
        class: 'bar-fill-el' + (val === maxVal ? ' is-top' : ''),
        style: `--target-scale:${Math.min(Math.max(val, 0), 1)};--bar-delay:${idx * 55}ms`
      });
      track.append(fill);

      row.append(labelRow, track);
      bars.append(row);
    });

    if (barsInView || prefersReducedMotion()) {
      // Trigger transition smoothly on metric switch
      bars.classList.remove('is-animated');
      void bars.offsetWidth;
      bars.classList.add('is-animated');
    }

    $('#explain').textContent = METRIC_EXPLAIN[activeMetric] || '';
    renderBreakdown();
  }

  function renderSpotlight() {
    if (!info) return;

    $$('#spotlight-tabs .seg-btn').forEach(btn => {
      const act = btn.dataset.qid === activeSpotlight;
      btn.classList.toggle('active', act);
      btn.setAttribute('aria-pressed', String(act));
    });

    const container = $('#spotlight-body');
    container.replaceChildren();

    const qMeta = info.queries.find(q => q.query_id === activeSpotlight);
    const copy = SPOTLIGHT_COPY[activeSpotlight];
    const perRows = info.per.filter(r => r.query_id === activeSpotlight);
    if (!qMeta || !copy || !perRows.length) return;

    const maxP5 = Math.max(...perRows.map(r => Number(r['P@5']) || 0));

    const left = el('div', { class: 'spotlight-copy' });
    left.append(
      el('h4', {}, copy.heading),
      el('p', {}, copy.summary)
    );
    const btn = el('button', { type: 'button', class: 'btn-primary' });
    btn.append(el('span', {}, `Uji ${activeSpotlight} di pencarian`), createArrowSvg(15));
    btn.addEventListener('click', () => go(qMeta.query));
    left.append(btn);

    const right = el('div', { class: 'spotlight-metrics' });
    METHODS.forEach(m => {
      const row = perRows.find(r => r.method === m);
      if (!row) return;
      const p5 = Number(row['P@5']);
      const rec5 = Number(row['Recall@5']);
      const rr5 = Number(row['RR@5']);

      const card = el('div', { class: 'spot-card' + (p5 === maxP5 ? ' is-winner' : '') });
      card.append(
        el('div', { class: 'spot-card-head' }, m),
        el('div', { class: 'spot-card-p5' }, fmtDec(p5, 2))
      );
      const sub = el('div', { class: 'spot-card-sub' });
      sub.append(
        el('span', {}, `P@5: ${fmtPct(p5)}`),
        el('span', {}, `Recall@5: ${fmtPct(rec5)}`),
        el('span', {}, `RR@5: ${fmtDec(rr5, 2)}`)
      );
      card.append(sub);
      right.append(card);
    });

    container.append(left, right);
  }

  function renderBreakdown() {
    if (!info) return;
    const metricObj = METRICS.find(m => m.key === activeMetric) || METRICS[0];
    const colKey = metricObj.perKey;

    $('#breakdown-metric-tag').textContent = colKey === 'RR@5' ? 'RR@5 per kueri' : metricObj.label;
    $('#breakdown-hint').textContent = colKey === 'RR@5'
      ? 'Menampilkan Reciprocal Rank (RR@5) per kueri. Rata-rata RR@5 seluruh 10 kueri menghasilkan MRR@5 agregat di atas.'
      : `Menampilkan ${metricObj.label} untuk setiap kueri uji (Q1–Q10). Klik tombol Uji untuk menjalankan kueri tersebut.`;

    const tbody = $('#breakdown');
    tbody.replaceChildren();

    info.queries.forEach(q => {
      const tr = el('tr');
      const perMap = new Map(
        info.per.filter(x => x.query_id === q.query_id).map(x => [x.method, Number(x[colKey])])
      );
      const best = Math.max(...METHODS.map(m => perMap.get(m) ?? -1));

      tr.append(
        el('td', { class: 'mono-meta' }, q.query_id),
        el('td', {}, q.query)
      );

      METHODS.forEach(m => {
        const v = perMap.get(m);
        const label = colKey === 'RR@5' ? fmtDec(v, 2) : fmtPct(v);
        tr.append(el('td', { class: 'num' + (v === best ? ' is-best' : '') }, label));
      });

      const actTd = el('td', { class: 'act' });
      const tryBtn = el('button', { type: 'button', class: 'table-try-btn' }, 'Uji');
      tryBtn.addEventListener('click', () => go(q.query));
      actTd.append(tryBtn);
      tr.append(actTd);

      tbody.append(tr);
    });
  }

  // ========================================================================
  // INPUT, NAVIGATION, AND KEYBOARD INTERACTIONS
  // ========================================================================
  const qInput = $('#q');
  const clearBtn = $('#clear-q');

  function updateClearBtn() {
    if (!clearBtn || !qInput) return;
    clearBtn.hidden = !qInput.value.length;
  }

  qInput.addEventListener('input', updateClearBtn);

  clearBtn.addEventListener('click', () => {
    qInput.value = '';
    updateClearBtn();
    setStatus('');
    qInput.focus();
  });

  $('#search-form').addEventListener('submit', e => {
    e.preventDefault();
    go(qInput.value);
  });

  // Smart "Hasil" navigation: focuses search input if no search performed yet
  $('#nav-hasil').addEventListener('click', e => {
    e.preventDefault();
    if (!hasSearched) {
      focusSearchInput(false);
      setStatus('Masukkan topik atau pilih salah satu contoh kueri untuk melihat hasil.', false);
    } else {
      const section = $('#hasil');
      smoothScrollTo(section);
      window.setTimeout(() => $('#topic').focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 250);
    }
  });

  $('#edit-query-btn').addEventListener('click', () => focusSearchInput(true));
  $('#search-again-btn').addEventListener('click', () => focusSearchInput(true));

  // Method tab clicks & arrow-key navigation (focus stays on activated tab)
  const tabBtns = $$('#tabs .tab-btn');
  tabBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      activeMethod = btn.dataset.method;
      if (activeMethod !== 'Bandingkan') selectedDocId = null;
      renderResults();
      btn.focus();
    });

    btn.addEventListener('keydown', e => {
      let nextIdx = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabBtns.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabBtns.length) % tabBtns.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabBtns.length - 1;
      if (nextIdx !== null) {
        e.preventDefault();
        const nextBtn = tabBtns[nextIdx];
        activeMethod = nextBtn.dataset.method;
        if (activeMethod !== 'Bandingkan') selectedDocId = null;
        renderResults();
        nextBtn.focus();
      }
    });
  });

  // Top-5 / Top-10 toggle
  $$('.results-toolbar .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = Number(btn.dataset.count);
      if (next === resultLimit) return;
      resultLimit = next;
      renderResults();
      btn.focus();
    });
  });

  // Q2 / Q8 spotlight controls
  $$('#spotlight-tabs .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activeSpotlight = btn.dataset.qid;
      renderSpotlight();
      btn.focus();
    });
  });

  // Global keyboard shortcuts: '/' focuses search, 'Escape' clears comparison highlight
  document.addEventListener('keydown', e => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable;

    if (e.key === '/' && !isTyping && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      focusSearchInput(true);
    } else if (e.key === 'Escape' && selectedDocId) {
      selectedDocId = null;
      updateSelectionUI();
    }
  });

  // ========================================================================
  // BOOTSTRAP FROM /info
  // ========================================================================
  function populateSuggestions() {
    const wrap = $('#suggest');
    wrap.replaceChildren();
    if (!info || !Array.isArray(info.queries)) return;

    // Popular examples highlighting Q1, Q2 (Semantic excels), Q5, Q8 (BM25 excels)
    const featuredIds = ['Q2', 'Q8', 'Q1'];
    featuredIds.forEach(qid => {
      const q = info.queries.find(item => item.query_id === qid);
      if (!q) return;
      const b = el('button', { type: 'button', class: 'suggest-chip' }, q.query);
      b.addEventListener('click', () => go(q.query));
      wrap.append(b);
    });

    const select = el('select', {
      class: 'suggest-select',
      'aria-label': 'Pilih salah satu dari 10 kueri uji'
    });
    select.append(el('option', { value: '' }, 'Semua 10 kueri uji'));
    info.queries.forEach(q => {
      select.append(el('option', { value: q.query }, `${q.query_id} · ${q.query}`));
    });
    select.addEventListener('change', () => {
      if (select.value) go(select.value);
      select.selectedIndex = 0;
    });
    wrap.append(select);
  }

  async function init() {
    initObservers();
    requestScrollTick();

    try {
      const res = await fetch('/info');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      info = await res.json();

      const modePill = $('#mode');
      const modeText = $('#mode-text');
      modePill.classList.toggle('is-live', Boolean(info.live));
      modeText.textContent = info.live ? 'Pencarian langsung' : 'Arsip 10 kueri';

      populateSuggestions();
      renderModeNotice();
      renderChart();
      renderSpotlight();
      loadStoryQ2();
    } catch {
      const modeText = $('#mode-text');
      if (modeText) modeText.textContent = 'Server tidak aktif';
      setStatus('Buka aplikasi melalui server lokal http://127.0.0.1:8765 (jalankan ARSIP.bat atau python server.py).', true);
      const deck = $('#story-deck');
      if (deck) deck.replaceChildren(el('p', { class: 'story-placeholder' }, 'Server lokal tidak merespons. Jalankan python server.py lalu muat ulang halaman.'));
    }
  }

  init();
})();
