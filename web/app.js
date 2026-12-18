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
    BM25: 'Kecocokan akar kata Sastrawi, IDF Robertson positif, k₁ = 1,2 dan b = 0,75.',
    Semantic: 'Kemiripan kosinus vektor MiniLM multibahasa menggunakan kalimat asli.',
    Hybrid: 'Reciprocal Rank Fusion (k = 60, posisi mulai 1) tanpa menjumlahkan skor mentah.',
    Bandingkan: 'Perbandingan tiga metode berdampingan. Skor tiap kolom berbeda skala — klik kartu untuk menyorot dokumen yang sama.'
  };

  const METRIC_EXPLAIN = {
    'P@5': 'Proporsi artikel berlabel relevan di antara lima hasil pertama.',
    'Recall@5': 'Bagian dari seluruh artikel relevan pada koleksi yang tertangkap di lima posisi pertama.',
    'MRR@5': 'Rata-rata kebalikan posisi hasil relevan pertama di 10 kueri (bukan akurasi). Nilai 100% berarti peringkat #1 relevan pada semua kueri uji.'
  };

  const GREENERS_RE = /^https:\/\/(www\.)?greeners\.co\//i;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const supportsViewTimeline = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('animation-timeline: view()');

  let info = null;
  let rows = [];
  let activeMethod = 'Semantic';
  let resultLimit = 5;
  let activeMetric = 'P@5';
  let selectedDocId = null;
  let requestSeq = 0;
  let activeController = null;
  let suppressDialogFocusReturn = false;

  // Safe DOM factory (textContent only — zero innerHTML with external/user data)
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

  function arrowSvg(size = 14) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M7 17 17 7M9 7h8v8');
    svg.appendChild(path);
    return svg;
  }

  function fmtPct(raw) {
    const n = Number(raw);
    return Number.isFinite(n)
      ? n.toLocaleString('id-ID', { style: 'percent', maximumFractionDigits: 2 })
      : '—';
  }

  function fmtDec(raw) {
    const n = Number(raw);
    return Number.isFinite(n)
      ? n.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : '—';
  }

  function fmtScore(raw) {
    const n = Number(raw);
    return Number.isFinite(n) ? n.toFixed(5) : '0.00000';
  }

  function setStatus(text, isError = false) {
    const wrap = $('.status-line');
    $('#msg').textContent = text;
    wrap.classList.toggle('is-error', Boolean(text && isError));
  }

  function setLoading(on) {
    $('#loading-dot').hidden = !on;
    if (on) setStatus('Mencari…', false);
  }

  // ========================================================================
  // FLOATING NAVBAR & SCROLL FALLBACKS
  // ========================================================================
  let scrollRaf = false;
  function onScrollFrame() {
    scrollRaf = false;
    document.body.classList.toggle('nav-floating', window.scrollY > 48);

    // Fallback sun parallax if CSS scroll-timeline is unsupported
    if (!supportsViewTimeline && !reducedMotion.matches) {
      const vh = window.innerHeight || 800;
      const p = Math.min(Math.max(window.scrollY / (vh * 0.8), 0), 1);
      $('#sun').style.setProperty('--sun-p', p.toFixed(4));
    }
  }

  window.addEventListener('scroll', () => {
    if (!scrollRaf) {
      scrollRaf = true;
      window.requestAnimationFrame(onScrollFrame);
    }
  }, { passive: true });
  onScrollFrame();

  // IntersectionObserver fallback for .lift-item when CSS view timeline unsupported
  function initLiftFallback() {
    if (supportsViewTimeline || reducedMotion.matches || !('IntersectionObserver' in window)) return;
    document.documentElement.classList.add('js-io');
    const obs = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          obs.unobserve(entry.target);
        }
      }
    }, { threshold: 0.12 });

    $$('.lift-item').forEach(node => obs.observe(node));
  }

  // ========================================================================
  // DETERMINISTIC 7-LAYER ATMOSPHERIC MOUNTAIN CANVAS
  // Re-renders ONLY when canvas dimensions actually change
  // ========================================================================
  const canvas = $('#terrain');
  const ctx = canvas.getContext('2d');
  let lastCanvasW = 0;
  let lastCanvasH = 0;

  function drawTerrain(force = false) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (!force && w === lastCanvasW && h === lastCanvasH) return;
    lastCanvasW = w;
    lastCanvasH = h;

    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);

    // 7 atmospheric layers: misty apricot -> terracotta -> dusky ridge -> deep evergreen #092523
    const layers = [
      { top: '#f4ae6b', bot: '#eba05c', baseY: 0.44, amp: 0.088, freq: 7.4, phase: 0.2, trees: 0 },
      { top: '#e0854e', bot: '#d47443', baseY: 0.51, amp: 0.084, freq: 7.9, phase: 1.9, trees: 0 },
      { top: '#b05b3c', bot: '#9e4c34', baseY: 0.58, amp: 0.080, freq: 8.2, phase: 3.6, trees: 0 },
      { top: '#693c35', bot: '#593330', baseY: 0.65, amp: 0.074, freq: 8.6, phase: 5.2, trees: 0 },
      { top: '#2c453f', bot: '#233b36', baseY: 0.72, amp: 0.068, freq: 8.4, phase: 6.9, trees: 0.014 },
      { top: '#133935', bot: '#0f302d', baseY: 0.79, amp: 0.062, freq: 8.8, phase: 8.7, trees: 0.022 },
      { top: '#092523', bot: '#092523', baseY: 0.86, amp: 0.056, freq: 8.2, phase: 10.4, trees: 0.030 }
    ];

    let seed = 79;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

    layers.forEach((layer, j) => {
      const pts = new Float32Array(w + 1);
      for (let x = 0; x <= w; x++) {
        const t = x / w;
        const k = t * layer.freq + layer.phase;
        // Valley dip near center to frame the rising sun calmly
        const valley = -0.32 * Math.pow(Math.abs(2 * t - 1), 1.55);
        const ridge =
          layer.baseY +
          valley +
          layer.amp * Math.sin(k) +
          0.032 * Math.sin(2.1 * k + 1.1) +
          0.013 * Math.cos(5.0 * k) +
          0.005 * Math.sin(16.0 * k) +
          rand() * 0.007;
        pts[x] = ridge * h;
      }

      const grad = ctx.createLinearGradient(0, Math.min(...pts), 0, h);
      grad.addColorStop(0, layer.top);
      grad.addColorStop(1, layer.bot);

      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x++) ctx.lineTo(x, pts[x]);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle atmospheric mist glaze on distant/mid layers
      if (j < 4) {
        ctx.save();
        ctx.globalAlpha = 0.07;
        ctx.fillStyle = '#fff2d8';
        ctx.fill();
        ctx.restore();
      }

      // Deterministic small pine silhouettes on foreground ridges
      if (layer.trees > 0) {
        ctx.fillStyle = layer.top;
        const step = Math.max(2, Math.round(2 * dpr));
        for (let x = 0; x < w; x += step) {
          const r = rand();
          const s = Math.pow(r, 2.7) * layer.trees * h;
          if (s < 2.2) continue;
          const y = pts[x];
          const halfW = s * 0.24;
          ctx.beginPath();
          ctx.moveTo(x - halfW, y + 4);
          ctx.lineTo(x, y - s);
          ctx.lineTo(x + halfW, y + 4);
          ctx.closePath();
          ctx.fill();
        }
      }
    });

    // Subtle film grain on the painted landscape only (keeps transparent sky untouched)
    const img = ctx.getImageData(0, 0, w, h);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      const grain = (rand() - 0.5) * 14;
      data[i] = Math.min(255, Math.max(0, data[i] + grain));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + grain));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + grain));
    }
    ctx.putImageData(img, 0, 0);
  }

  drawTerrain(true);
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => drawTerrain(false), 180);
  });

  // ========================================================================
  // POPOVER CONTOH PENCARIAN (KEYBOARD + OUTSIDE CLICK + FOCUS RETURN)
  // ========================================================================
  const examplesBtn = $('#examples');
  const suggestPop = $('#suggest');

  function setPopover(open, returnFocus = false) {
    suggestPop.hidden = !open;
    examplesBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      const first = suggestPop.querySelector('.suggest-item');
      if (first) first.focus();
    } else if (returnFocus) {
      examplesBtn.focus();
    }
  }

  examplesBtn.addEventListener('click', () => {
    setPopover(suggestPop.hidden, false);
  });

  examplesBtn.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' && suggestPop.hidden) {
      e.preventDefault();
      setPopover(true, false);
    }
  });

  suggestPop.addEventListener('keydown', e => {
    const items = $$('.suggest-item', suggestPop);
    if (!items.length) return;
    const idx = items.indexOf(document.activeElement);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(idx + 1) % items.length].focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(idx - 1 + items.length) % items.length].focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0].focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1].focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setPopover(false, true);
    }
  });

  document.addEventListener('click', e => {
    if (!suggestPop.hidden && !e.target.closest('#suggest, #examples')) {
      setPopover(false, false);
    }
  });

  // ========================================================================
  // SEPARATE NATIVE DIALOGS (CARA KERJA & EVALUASI)
  // ========================================================================
  const dialogHow = $('#dialog-how');
  const dialogEval = $('#dialog-eval');
  const btnHow = $('#how');
  const btnEval = $('#eval');

  function openModal(dialog) {
    setPopover(false, false);
    if (!dialog.open) dialog.showModal();
  }

  btnHow.addEventListener('click', () => openModal(dialogHow));
  btnEval.addEventListener('click', () => {
    renderEval();
    openModal(dialogEval);
  });

  $$('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => {
      const dlg = $('#' + btn.dataset.close);
      if (dlg && dlg.open) dlg.close();
    });
  });

  // Close when clicking backdrop outside modal box
  [dialogHow, dialogEval].forEach(dlg => {
    dlg.addEventListener('click', e => {
      const rect = dlg.getBoundingClientRect();
      const inside =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      if (!inside) dlg.close();
    });
  });

  dialogHow.addEventListener('close', () => {
    if (!suppressDialogFocusReturn) btnHow.focus();
    suppressDialogFocusReturn = false;
  });

  dialogEval.addEventListener('close', () => {
    if (!suppressDialogFocusReturn) btnEval.focus();
    suppressDialogFocusReturn = false;
  });

  // ========================================================================
  // EVALUASI (SUMMARY + PER FROM /info — MACRO K=5 ONLY)
  // ========================================================================
  function renderEval() {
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
          renderEval();
          b.focus();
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

    ordered.forEach(r => {
      const val = Number(r[activeMetric]) || 0;
      const item = el('div');
      const head = el('div', { class: 'eval-row-head' });
      head.append(
        el('span', {}, r.method),
        el('span', { class: 'eval-row-val' }, `${fmtPct(val)}`)
      );
      const track = el('div', { class: 'eval-track' });
      const fill = el('div', {
        class: 'eval-fill' + (val === maxVal ? ' is-top' : ''),
        style: `--scale:${Math.min(Math.max(val, 0), 1)}`
      });
      track.append(fill);
      item.append(head, track);
      bars.append(item);
    });

    $('#explain').textContent = METRIC_EXPLAIN[activeMetric] || '';

    // Per-query table (hidden inside <details> until expanded)
    const mObj = METRICS.find(m => m.key === activeMetric) || METRICS[0];
    const perCol = mObj.perKey;
    $('#breakdown-col').textContent = perCol === 'RR@5' ? 'RR@5' : mObj.label;

    const wrap = $('#breakdown');
    wrap.replaceChildren();
    const table = el('table', { class: 'breakdown-table' });
    const thead = el('thead');
    const hr = el('tr');
    ['ID', 'Kueri', 'BM25', 'Semantic', 'Hybrid'].forEach((label, idx) => {
      hr.append(el('th', { class: idx >= 2 ? 'num' : '' }, label));
    });
    thead.append(hr);

    const tbody = el('tbody');
    info.queries.forEach(q => {
      const tr = el('tr');
      const map = new Map(
        info.per.filter(x => x.query_id === q.query_id).map(x => [x.method, Number(x[perCol])])
      );

      tr.append(el('td', { class: 'mono-tag' }, q.query_id));
      const qTd = el('td');
      const qBtn = el('button', { type: 'button', class: 'breakdown-qbtn' }, q.query);
      qBtn.addEventListener('click', () => {
        suppressDialogFocusReturn = true;
        dialogEval.close();
        go(q.query);
      });
      qTd.append(qBtn);
      tr.append(qTd);

      METHODS.forEach(m => {
        const v = map.get(m);
        tr.append(el('td', { class: 'num' }, perCol === 'RR@5' ? fmtDec(v) : fmtPct(v)));
      });
      tbody.append(tr);
    });

    table.append(thead, tbody);
    wrap.append(table);
  }

  // ========================================================================
  // SEARCH RESULTS & CROSS-COLUMN COMPARISON (ZERO RE-FETCH ON TAB SWITCH)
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

  function syncToolbar() {
    $$('#tabs .tab-btn').forEach(btn => {
      const act = btn.dataset.method === activeMethod;
      btn.classList.toggle('active', act);
      btn.setAttribute('aria-selected', String(act));
      btn.tabIndex = act ? 0 : -1;
    });

    $$('.limit-toggle .limit-btn').forEach(btn => {
      const act = Number(btn.dataset.count) === resultLimit;
      btn.classList.toggle('active', act);
      btn.setAttribute('aria-pressed', String(act));
    });
  }

  function updateCompareHighlight() {
    const list = $('#list');
    const note = $('#compare-note');

    if (activeMethod !== 'Bandingkan') {
      note.hidden = true;
      list.classList.remove('has-selection');
      return;
    }

    const presence = computePresence(rows, resultLimit);
    if (selectedDocId && !presence.has(selectedDocId)) selectedDocId = null;

    list.classList.toggle('has-selection', Boolean(selectedDocId));
    $$('.result-card', list).forEach(card => {
      const sel = Boolean(selectedDocId && card.dataset.docId === selectedDocId);
      card.classList.toggle('is-selected', sel);
      card.setAttribute('aria-pressed', String(sel));
    });

    note.replaceChildren();
    if (!selectedDocId) {
      note.hidden = true;
      return;
    }

    const entry = presence.get(selectedDocId);
    const bmTotal = rows.filter(r => r.method === 'BM25').length;
    const summaryParts = METHODS.map(m => {
      const rank = entry[m];
      if (rank !== null) return `${m} #${rank}`;
      return m === 'BM25' && bmTotal === 0 ? 'BM25 kosong' : `${m} di luar Top ${resultLimit}`;
    });

    note.hidden = false;
    note.classList.add('is-active');
    note.append(
      el('span', {}, `${selectedDocId} — ${summaryParts.join(' · ')}`),
      (() => {
        const b = el('button', { type: 'button', class: 'compare-note-clear' }, 'Hapus sorotan');
        b.addEventListener('click', () => {
          selectedDocId = null;
          updateCompareHighlight();
        });
        return b;
      })()
    );
  }

  function renderResults() {
    syncToolbar();
    $('#desc').textContent = `Top ${resultLimit} · ${METHOD_DESC[activeMethod]}`;

    const list = $('#list');
    const isCompare = activeMethod === 'Bandingkan';
    list.className = 'results-list' + (isCompare ? ' multi' : '');
    list.replaceChildren();

    const presence = computePresence(rows, resultLimit);
    const visibleMethods = isCompare ? METHODS : [activeMethod];

    visibleMethods.forEach((m, colIdx) => {
      const col = el('div', { class: 'method-col', dataset: { method: m } });
      if (isCompare) {
        const title = el('h3', { class: 'col-title', style: `--col:${colIdx + 1}` }, m);
        col.append(title);
      }

      const matches = rows
        .filter(r => r.method === m && Number(r.rank) <= resultLimit)
        .sort((a, b) => Number(a.rank) - Number(b.rank));

      if (!matches.length) {
        col.append(el('div', { class: 'empty-state', style: `--col:${colIdx + 1}` }, 'Tidak ada kata yang cocok pada metode ini.'));
      } else {
        matches.forEach((r, idx) => {
          const rank = Number(r.rank);
          const delay = Math.min(idx * 36, 180);
          const attrs = {
            class: 'result-card',
            dataset: { docId: r.doc_id },
            style: `--delay:${delay}ms;--col:${colIdx + 1};--rank:${rank}`
          };
          if (isCompare) {
            attrs.tabindex = '0';
            attrs.role = 'button';
            attrs['aria-pressed'] = String(selectedDocId === r.doc_id);
          }

          const card = el('article', attrs);

          const meta = el('div', { class: 'card-meta' });
          meta.append(
            el('span', { class: 'card-rank' }, `#${rank}`),
            el('span', {}, r.doc_id),
            el('span', {}, fmtScore(r.score))
          );

          const p = presence.get(r.doc_id);
          if (p) {
            const others = METHODS.filter(other => other !== r.method && p[other] !== null);
            if (others.length === 2) {
              meta.append(el('span', { class: 'card-overlap' }, '3 metode'));
            } else if (others.length === 1) {
              meta.append(el('span', { class: 'card-overlap' }, `+${others[0]} #${p[others[0]]}`));
            }
          }

          card.append(meta, el('h3', { class: 'card-title' }, r.title));

          const snip = String(r.snippet || '').trim().replace(/[.…]+$/, '');
          if (snip) card.append(el('p', { class: 'card-snippet' }, snip + '…'));

          if (GREENERS_RE.test(String(r.url || ''))) {
            const foot = el('div', { class: 'card-foot' });
            const link = el('a', {
              class: 'card-link',
              href: r.url,
              target: '_blank',
              rel: 'noopener noreferrer'
            });
            link.append(el('span', {}, 'Baca di Greeners'), arrowSvg(14));
            link.addEventListener('click', e => e.stopPropagation());
            foot.append(link);
            card.append(foot);
          }

          if (isCompare) {
            const toggleSel = () => {
              selectedDocId = selectedDocId === r.doc_id ? null : r.doc_id;
              updateCompareHighlight();
            };
            card.addEventListener('click', toggleSel);
            card.addEventListener('keydown', e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleSel();
              }
            });
          }

          col.append(card);
        });
      }

      list.append(col);
    });

    updateCompareHighlight();
  }

  // ========================================================================
  // SEARCH REQUEST (STALE-RESPONSE GUARD + ABORTCONTROLLER)
  // ========================================================================
  const qInput = $('#q');
  const clearBtn = $('#clear-q');

  function syncClearBtn() {
    clearBtn.hidden = !qInput.value.length;
  }

  qInput.addEventListener('input', syncClearBtn);
  clearBtn.addEventListener('click', () => {
    qInput.value = '';
    syncClearBtn();
    setStatus('');
    qInput.focus();
  });

  async function go(rawQuery, preferredMethod = null) {
    const q = String(rawQuery || '').trim();
    setPopover(false, false);
    qInput.value = q;
    syncClearBtn();

    if (!q) {
      setLoading(false);
      setStatus('Masukkan 1–240 karakter untuk mencari.', true);
      qInput.focus();
      return;
    }

    if (q.length > 240) {
      setLoading(false);
      setStatus('Kueri maksimal 240 karakter.', true);
      qInput.focus();
      return;
    }

    if (activeController) activeController.abort();
    activeController = new AbortController();
    const mySeq = ++requestSeq;

    setLoading(true);

    try {
      const res = await fetch('/find?q=' + encodeURIComponent(q), {
        signal: activeController.signal
      });
      const data = await res.json();
      if (mySeq !== requestSeq) return;
      setLoading(false);

      if (data && !Array.isArray(data) && data.error) {
        setStatus(data.error, true);
        return;
      }

      if (!Array.isArray(data) || !data.length) {
        setStatus(
          info && !info.live
            ? 'Mode arsip hanya memuat 10 kueri uji. Pilih Contoh pencarian atau jalankan mode langsung.'
            : 'Tidak ditemukan artikel yang cocok.',
          true
        );
        return;
      }

      rows = data;
      selectedDocId = null;
      if (preferredMethod) activeMethod = preferredMethod;
      else activeMethod = 'Semantic';

      const topic = $('#topic');
      topic.textContent = q;
      setStatus('');

      const section = $('#hasil');
      section.hidden = false;
      renderResults();

      section.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
      topic.focus({ preventScroll: true });
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (mySeq !== requestSeq) return;
      setLoading(false);
      setStatus('Pencarian gagal. Periksa apakah server lokal masih berjalan.', true);
    }
  }

  $('#search-form').addEventListener('submit', e => {
    e.preventDefault();
    go(qInput.value);
  });

  $('#back-search').addEventListener('click', () => {
    $('#awal').scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    qInput.focus({ preventScroll: true });
    qInput.select();
  });

  // Tab clicks & keyboard arrows (no DOM destruction -> focus preserved!)
  const tabBtns = $$('#tabs .tab-btn');
  tabBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      activeMethod = btn.dataset.method;
      if (activeMethod !== 'Bandingkan') selectedDocId = null;
      renderResults();
      btn.focus();
    });

    btn.addEventListener('keydown', e => {
      let next = null;
      if (e.key === 'ArrowRight') next = (idx + 1) % tabBtns.length;
      else if (e.key === 'ArrowLeft') next = (idx - 1 + tabBtns.length) % tabBtns.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabBtns.length - 1;
      if (next !== null) {
        e.preventDefault();
        activeMethod = tabBtns[next].dataset.method;
        if (activeMethod !== 'Bandingkan') selectedDocId = null;
        renderResults();
        tabBtns[next].focus();
      }
    });
  });

  // Top 5 / Top 10 toggle (uses cached rows, zero re-fetch)
  $$('.limit-toggle .limit-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = Number(btn.dataset.count);
      if (next === resultLimit) return;
      resultLimit = next;
      renderResults();
      btn.focus();
    });
  });

  // Global keyboard shortcuts
  document.addEventListener('keydown', e => {
    const anyDialog = dialogHow.open || dialogEval.open;
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable;

    if (e.key === '/' && !anyDialog && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      $('#awal').scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      qInput.focus({ preventScroll: true });
      if (qInput.value) qInput.select();
    } else if (e.key === 'Escape' && !anyDialog) {
      if (!suggestPop.hidden) {
        setPopover(false, true);
      } else if (selectedDocId) {
        selectedDocId = null;
        updateCompareHighlight();
      }
    }
  });

  // ========================================================================
  // DARK SHOWCASE: SATU TOPIK. TIGA PERINGKAT. (SAMPAH PLASTIK TOP-3)
  // ========================================================================
  $('#try').addEventListener('click', () => go('sampah plastik', 'Bandingkan'));

  async function loadSampleShowcase() {
    const sample = $('#sample');
    try {
      const res = await fetch('/find?q=' + encodeURIComponent('sampah plastik'));
      const data = await res.json();
      if (!Array.isArray(data) || !data.length) throw new Error('empty');

      sample.replaceChildren();
      METHODS.forEach(m => {
        const col = el('div', { class: 'sample-col lift-item' });
        col.append(el('h3', { class: 'sample-col-head' }, m));

        const top3 = data
          .filter(r => r.method === m)
          .sort((a, b) => Number(a.rank) - Number(b.rank))
          .slice(0, 3);

        top3.forEach(r => {
          const rowBtn = el('button', { type: 'button', class: 'sample-row' });
          rowBtn.append(
            el('span', { class: 'sample-rank' }, '0' + Number(r.rank)),
            el('span', {}, r.title)
          );
          rowBtn.addEventListener('click', () => go('sampah plastik', 'Bandingkan'));
          col.append(rowBtn);
        });

        sample.append(col);
      });

      initLiftFallback();
    } catch {
      sample.replaceChildren(el('p', {}, 'Contoh perbandingan belum dapat dimuat dari server lokal.'));
    }
  }

  // ========================================================================
  // INITIALIZE FROM /info
  // ========================================================================
  async function init() {
    try {
      const res = await fetch('/info');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      info = await res.json();

      const modeEl = $('#mode');
      modeEl.textContent = info.live ? 'Langsung' : 'Arsip 10 kueri';
      modeEl.classList.toggle('is-live', Boolean(info.live));

      // Populate 10-query popover
      suggestPop.replaceChildren();
      info.queries.forEach(item => {
        const btn = el('button', {
          type: 'button',
          role: 'option',
          class: 'suggest-item'
        });
        btn.append(
          el('span', {}, item.query),
          el('span', { class: 'suggest-qid' }, item.query_id)
        );
        btn.addEventListener('click', () => go(item.query));
        suggestPop.append(btn);
      });

      renderEval();
      loadSampleShowcase();
    } catch {
      $('#mode').textContent = 'Server tidak aktif';
      setStatus('Buka melalui server lokal http://127.0.0.1:8765.', true);
    }
  }

  init();
})();
