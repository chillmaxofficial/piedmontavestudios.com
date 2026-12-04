/* Homepage: strip, slideshow, chapter shelf, latest pages, comics, news. */
(function () {
  const { D, $, esc, pad, pageUrl, pagesOf, latestPages, pageName, progress, findEntry, isNew, paras, shortDate, ago, arrowSvg } = PA;
  PA.initHeader('home');
  const multi = D.series.length > 1;

  // ---------- announcement strip ----------
  const st = D.settings;
  if (st.announcement) {
    const strip = $('#strip');
    strip.innerHTML = st.announcementLink
      ? `<a href="${esc(st.announcementLink)}" style="text-decoration:none">${esc(st.announcement)}</a>`
      : esc(st.announcement);
    strip.hidden = false;
  }

  // ---------- continue reading ----------
  const recent = Object.entries(progress.all()).sort((a, b) => b[1].at - a[1].at)
    .map(([sid, v]) => findEntry(sid, v.c, v.p)).filter(Boolean)[0];
  if (recent) {
    const all = pagesOf(recent.s.id);
    const next = all[recent.i + 1];
    const target = next || recent;
    const bar = $('#continue');
    bar.innerHTML = `<div class="wrap"><span>📖 <b>${esc(recent.s.title)}</b> — you were on ${esc(recent.c.title)}, ${esc(pageName(recent.p))}.
      ${next ? '' : ' You\'re all caught up!'}</span>
      <a class="btn-dark" style="padding:10px 20px;font-size:12px" href="${pageUrl(target.s.id, target.c.id, target.p.n)}">${next ? 'Keep reading' : 'View page'}</a></div>`;
    bar.hidden = false;
  }

  // ---------- hero slideshow ----------
  const hero = $('#hero');
  let slides = D.banners.map((b) => ({ ...b, auto: false }));
  if (!slides.length) {
    slides = D.series.map((s) => {
      const first = pagesOf(s.id)[0];
      return {
        auto: true, image: s.banner || s.cover, art: s.cover, title: s.title,
        sub: (s.description || '').split(/(?<=[.!?])\s/)[0],
        button: 'READ NOW', link: pageUrl(s.id, first.c.id, first.p.n),
      };
    });
  }
  if (!slides.length) {
    hero.innerHTML = `<div class="hero-empty"><div><h2 style="margin:0 0 6px">No comics yet</h2>
      <p style="margin:0;color:#bbb">Put page images in the <b>comics</b> folder and run <b>Update Site</b>.</p></div></div>`;
  } else {
    hero.innerHTML = slides.map((s, i) => `
      <a class="hero-slide${s.auto ? ' auto' : ''}${i ? '' : ' on'}" href="${esc(s.link || 'read.html?latest=1')}" aria-label="${esc(s.title || 'Read now')}">
        <span class="hero-bg" style="background-image:url('${esc(s.image)}')"></span>
        ${s.auto && s.art ? `<img class="hero-art" src="${esc(s.art)}" alt="">` : ''}
        ${s.title ? `<h2 class="hero-title">${esc(s.title)}</h2>` : ''}
        ${s.sub ? `<p class="hero-sub">${esc(s.sub)}</p>` : ''}
        <span class="read-now">${esc(s.button || 'READ NOW')}</span>
      </a>`).join('') +
      (slides.length > 1 ? `<div class="hero-bars">${slides.map((_, i) => `<button class="hero-bar" aria-label="Slide ${i + 1}"><i></i></button>`).join('')}</div>` : '');

    const els = hero.querySelectorAll('.hero-slide');
    const bars = hero.querySelectorAll('.hero-bar');
    const DUR = 6000;
    hero.style.setProperty('--dur', DUR + 'ms');
    let cur = 0, timer = null, left = DUR, started = 0;
    function show(i) {
      cur = (i + els.length) % els.length;
      els.forEach((e, j) => e.classList.toggle('on', j === cur));
      bars.forEach((b, j) => {
        b.classList.remove('on');
        b.classList.toggle('done', j < cur);
        if (j === cur) { void b.offsetWidth; b.classList.add('on'); }
      });
      schedule(DUR);
    }
    function schedule(ms) {
      clearTimeout(timer);
      if (els.length < 2) return;
      left = ms; started = Date.now();
      timer = setTimeout(() => show(cur + 1), ms);
    }
    bars.forEach((b, i) => b.addEventListener('click', (e) => { e.preventDefault(); show(i); }));
    hero.addEventListener('mouseenter', () => { clearTimeout(timer); left -= Date.now() - started; hero.classList.add('paused'); });
    hero.addEventListener('mouseleave', () => { hero.classList.remove('paused'); schedule(Math.max(left, 300)); });
    let x0 = null;
    hero.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener('touchend', (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 50) { e.preventDefault(); show(cur + (dx < 0 ? 1 : -1)); }
      x0 = null;
    });
    if (els.length > 1) show(0);
  }

  // ---------- chapter shelf (5 x 2 with arrows) ----------
  const chapters = D.series.flatMap((s) => s.chapters.map((c) => ({ s, c })));
  const grid = $('#ch-grid'), prev = $('#ch-prev'), next = $('#ch-next'), sort = $('#ch-sort');
  prev.innerHTML = arrowSvg('left'); next.innerHTML = arrowSvg('right');
  let page = 0;
  const perPage = () => {
    const w = innerWidth;
    return (w <= 600 ? 2 : w <= 920 ? 3 : w <= 1000 ? 4 : 5) * 2;
  };
  function chapterCard({ s, c }) {
    return `<a class="ep-card" href="${pageUrl(s.id, c.id, 1)}" title="${esc(s.title + ' — ' + c.title)}">
      <img src="${esc(c.cover)}" alt="" loading="lazy">
      <span class="ep-label">ch${pad(c.num)}</span>
      ${isNew(c.updated) ? '<span class="ep-new">NEW</span>' : ''}
      ${multi ? `<span class="ep-series">${esc(s.short || s.title)}</span>` : ''}
      <span class="ep-title">${esc(c.title)}</span></a>`;
  }
  function renderChapters() {
    const list = chapters.slice().sort((a, b) => {
      const d = (a.c.updated || '').localeCompare(b.c.updated || '') || a.c.num - b.c.num;
      return sort.value === 'old' ? d : -d;
    });
    const n = perPage(), pages = Math.max(1, Math.ceil(list.length / n));
    page = Math.min(page, pages - 1);
    grid.innerHTML = list.length ? list.slice(page * n, page * n + n).map(chapterCard).join('')
      : '<p class="empty-note" style="grid-column:1/-1">No chapters yet.</p>';
    prev.disabled = page === 0;
    next.disabled = page >= pages - 1;
    prev.hidden = next.hidden = pages < 2;
  }
  sort.addEventListener('change', () => { page = 0; renderChapters(); });
  prev.addEventListener('click', () => { page--; renderChapters(); });
  next.addEventListener('click', () => { page++; renderChapters(); });
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(renderChapters, 150); });
  renderChapters();

  // ---------- latest pages ----------
  const latest = latestPages().slice(0, perPage());
  $('#latest-grid').innerHTML = latest.length ? latest.map((e) => `
    <a class="ep-card" href="${pageUrl(e.s.id, e.c.id, e.p.n)}">
      <img src="${esc(e.p.thumb)}" alt="" loading="lazy">
      <span class="ep-label">c${pad(e.c.num)}p${pad(e.p.n)}</span>
      ${isNew(e.p.date) ? '<span class="ep-new">NEW</span>' : ''}
      ${multi ? `<span class="ep-series">${esc(e.s.short || e.s.title)}</span>` : ''}
      <span class="ep-title">${esc(pageName(e.p))}</span></a>`).join('')
    : '<p class="empty-note" style="grid-column:1/-1">No pages yet.</p>';

  // ---------- comics ----------
  $('#series-grid').innerHTML = D.series.map((s) => {
    const all = pagesOf(s.id), first = all[0], last = all[all.length - 1];
    const prog = progress.get(s.id);
    return `<article class="series-card">
      <a class="sc-cover" href="read.html?comic=${encodeURIComponent(s.id)}&view=chapters"><img src="${esc(s.cover)}" alt="${esc(s.title)} cover" loading="lazy"></a>
      <div class="sc-body">
        <h3><a href="read.html?comic=${encodeURIComponent(s.id)}&view=chapters">${esc(s.title)}</a></h3>
        <div class="sc-meta">${s.chapters.length} chapter${s.chapters.length > 1 ? 's' : ''} · ${s.pageCount} pages · updated ${esc(ago(s.updated))}</div>
        <p class="sc-desc">${esc(s.description)}</p>
        <div class="sc-actions">
          ${prog ? `<a class="btn-gold" href="${pageUrl(s.id, prog.c, prog.p)}">Continue</a>` : `<a class="btn-gold" href="${pageUrl(s.id, first.c.id, 1)}">Start reading</a>`}
          <a class="btn-plain" href="${pageUrl(s.id, last.c.id, last.p.n)}">Latest page</a>
        </div>
      </div></article>`;
  }).join('') || '<p class="empty-note">No comics yet.</p>';

  // ---------- news ----------
  if (D.news.length) {
    $('#news-sec').hidden = false;
    $('#news-grid').innerHTML = D.news.slice(0, 3).map((n) => `
      <a class="news-card" href="news.html?post=${encodeURIComponent(n.id)}">
        ${n.image ? `<img src="${esc(n.image)}" alt="" loading="lazy">` : ''}
        <div class="nc-body"><time>${esc(shortDate(n.date))}</time><h3>${esc(n.title)}</h3>${n.body ? `<p>${esc(n.body.slice(0, 220))}</p>` : ''}</div>
      </a>`).join('');
  }
})();
