/* Shared helpers used by every page. */
(function () {
  const D = window.SITE_DATA || { settings: {}, series: [], news: [], banners: [] };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');

  function parseDate(iso) { return new Date(iso + 'T12:00:00'); }
  function fmtDate(iso) {
    if (!iso) return '';
    return parseDate(iso).toLocaleDateString('en-US', { month: 'long', day: '2-digit', year: 'numeric' });
  }
  function shortDate(iso) {
    if (!iso) return '';
    return parseDate(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function ago(iso) {
    if (!iso) return '';
    const days = Math.round((Date.now() - parseDate(iso)) / 864e5);
    if (days <= 0) return 'today';
    if (days === 1) return 'yesterday';
    if (days < 7) return `${days} days ago`;
    if (days < 31) { const w = Math.round(days / 7); return `${w} week${w > 1 ? 's' : ''} ago`; }
    if (days < 365) { const m = Math.round(days / 30); return `${m} month${m > 1 ? 's' : ''} ago`; }
    const y = Math.round(days / 365); return `${y} year${y > 1 ? 's' : ''} ago`;
  }
  function isNew(iso) { return iso && (Date.now() - parseDate(iso)) / 864e5 < 8; }

  // Text with blank lines → paragraphs, single newlines → <br>
  function paras(text) {
    if (!text) return '';
    return text.split(/\n\s*\n/).map((p) => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
  }

  const pageUrl = (sid, cid, n) => `read.html?comic=${encodeURIComponent(sid)}&ch=${encodeURIComponent(cid)}&p=${n}`;

  // Every page in reading order, with links back to its comic and chapter.
  const flat = {};
  for (const s of D.series) {
    flat[s.id] = [];
    for (const c of s.chapters) for (const p of c.pages) flat[s.id].push({ s, c, p, i: flat[s.id].length });
  }
  const seriesById = (id) => D.series.find((s) => s.id === id);
  const pagesOf = (sid) => flat[sid] || [];
  const latestPages = () => Object.values(flat).flat()
    .sort((a, b) => b.p.date.localeCompare(a.p.date) || b.i - a.i);
  const pageName = (p) => p.title || `Page ${p.n}`;

  // ---------- local storage (favorites + reading progress) ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('pmave:' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('pmave:' + k, JSON.stringify(v)); } catch {} },
  };
  function findEntry(sid, cid, n) {
    return pagesOf(sid).find((e) => e.c.id === cid && e.p.n === Number(n)) || null;
  }
  const favorites = {
    list() { return store.get('favorites', []).filter((f) => findEntry(f.s, f.c, f.p)); },
    has(sid, cid, n) { return favorites.list().some((f) => f.s === sid && f.c === cid && f.p === n); },
    toggle(sid, cid, n) {
      let l = favorites.list();
      const on = !l.some((f) => f.s === sid && f.c === cid && f.p === n);
      l = on ? [{ s: sid, c: cid, p: n, at: Date.now() }, ...l] : l.filter((f) => !(f.s === sid && f.c === cid && f.p === n));
      store.set('favorites', l.slice(0, 200));
      updateShelfCount();
      return on;
    },
  };
  const progress = {
    all() { return store.get('progress', {}); },
    get(sid) { const p = progress.all()[sid]; return p && findEntry(sid, p.c, p.p) ? p : null; },
    set(sid, cid, n) { const a = progress.all(); a[sid] = { c: cid, p: n, at: Date.now() }; store.set('progress', a); },
  };

  function toast(msg) {
    const t = $('.toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  async function share(url, title) {
    const full = new URL(url, location.href).href;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title, url: full }); return; } catch { /* cancelled */ }
    }
    try { await navigator.clipboard.writeText(full); toast('Link copied!'); }
    catch { prompt('Copy this link:', full); }
  }

  // ---------- header ----------
  function updateShelfCount() {
    const el = $('.shelf-count');
    if (el) el.textContent = favorites.list().length;
  }
  function renderShelf() {
    const box = $('.shelf-drop');
    const favs = favorites.list();
    const reading = Object.entries(progress.all())
      .map(([sid, v]) => ({ sid, v, e: findEntry(sid, v.c, v.p) })).filter((x) => x.e)
      .sort((a, b) => b.v.at - a.v.at);
    const item = (e, extra = '') => `<a class="shelf-item" href="${pageUrl(e.s.id, e.c.id, e.p.n)}">
        <img src="${esc(e.p.thumb)}" alt="" loading="lazy">
        <span><b>${esc(e.s.title)}</b><small>${esc(e.c.title)} · ${esc(pageName(e.p))}</small></span>${extra}</a>`;
    box.innerHTML = `
      <h4>Continue reading</h4>
      ${reading.length ? reading.map((r) => item(r.e)).join('') : '<p class="shelf-empty">Start a comic and your place is saved here.</p>'}
      <h4 style="margin-top:14px">Favorite pages</h4>
      ${favs.length ? favs.map((f) => item(findEntry(f.s, f.c, f.p),
        `<button class="shelf-remove" title="Remove" data-s="${esc(f.s)}" data-c="${esc(f.c)}" data-p="${f.p}">×</button>`)).join('')
        : '<p class="shelf-empty">Tap ♥ Favorite on any page to save it here.</p>'}
      <p class="shelf-empty" style="margin-top:10px;font-size:11px">Saved on this device only.</p>`;
  }
  function initHeader(active) {
    const nav = $('.main-nav');
    if (!nav) return;
    $$('a', nav).forEach((a) => a.classList.toggle('active', a.dataset.nav === active));
    const toggle = $('.nav-toggle');
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open);
    });
    const sBtn = $('.search-btn'), sForm = $('.search-drop');
    sBtn.addEventListener('click', () => {
      const open = sForm.classList.toggle('open');
      sBtn.setAttribute('aria-expanded', open);
      if (open) $('input', sForm).focus();
    });
    const q = new URLSearchParams(location.search).get('q');
    if (q) $('input', sForm).value = q;

    const shelfBtn = $('.shelf-btn'), shelf = $('.shelf-drop');
    const openShelf = (e) => {
      e.stopPropagation();
      const open = shelf.hidden;
      if (open) renderShelf();
      shelf.hidden = !open;
      shelfBtn.setAttribute('aria-expanded', open);
    };
    shelfBtn.addEventListener('click', openShelf);
    $('.sh-reader')?.addEventListener('click', openShelf);
    $('.sh-reader').style.cursor = 'pointer';
    shelf.addEventListener('click', (e) => {
      e.stopPropagation();
      const rm = e.target.closest('.shelf-remove');
      if (rm) {
        e.preventDefault();
        favorites.toggle(rm.dataset.s, rm.dataset.c, Number(rm.dataset.p));
        renderShelf();
        document.dispatchEvent(new CustomEvent('favorites-changed'));
      }
    });
    document.addEventListener('click', () => { shelf.hidden = true; shelfBtn.setAttribute('aria-expanded', false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') shelf.hidden = true; });
    updateShelfCount();
  }

  const arrowSvg = (dir) => dir === 'left'
    ? '<svg viewBox="0 0 22 38"><path d="M19 3L4 19l15 16" fill="none" stroke="currentColor" stroke-width="5"/></svg>'
    : '<svg viewBox="0 0 22 38"><path d="M3 3l15 16L3 35" fill="none" stroke="currentColor" stroke-width="5"/></svg>';

  window.PA = { D, $, $$, esc, pad, fmtDate, shortDate, ago, isNew, paras, pageUrl, seriesById, pagesOf, latestPages,
    pageName, favorites, progress, toast, share, initHeader, arrowSvg, findEntry };
})();
