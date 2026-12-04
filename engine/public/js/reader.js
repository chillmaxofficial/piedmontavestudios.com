/* Reader page: the comic viewer, chapter lists, comics list, archive and search. */
(function () {
  const { D, $, $$, esc, pad, fmtDate, shortDate, ago, paras, pageUrl, seriesById, pagesOf, latestPages, pageName,
    favorites, progress, toast, share } = PA;
  const ST = D.settings;
  const prefs = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('pmave:pref:' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('pmave:pref:' + k, JSON.stringify(v)); } catch {} },
  };

  const ICON = {
    first: '<svg viewBox="0 0 16 16"><path d="M3 2h2v12H3zM14 2v12L6 8z" fill="currentColor"/></svg>',
    prev: '<svg viewBox="0 0 16 16"><path d="M12 2v12L3 8z" fill="currentColor"/></svg>',
    next: '<svg viewBox="0 0 16 16"><path d="M4 2v12l9-6z" fill="currentColor"/></svg>',
    last: '<svg viewBox="0 0 16 16"><path d="M11 2h2v12h-2zM2 2v12l8-6z" fill="currentColor"/></svg>',
    fit: '<svg viewBox="0 0 16 16"><path d="M8 1l3 3H9v8h2l-3 3-3-3h2V4H5z" fill="currentColor"/></svg>',
    full: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 5V1h4M11 1h4v4M15 11v4h-4M5 15H1v-4"/></svg>',
    theater: '<svg viewBox="0 0 30 20"><rect x="1" y="1" width="28" height="18" rx="2" fill="#fff"/><rect x="4" y="4" width="15" height="12" fill="#0b2638"/><path d="M22 6l4 4-4 4z" fill="#0b2638"/></svg>',
    grid: '<svg viewBox="0 0 30 20" fill="#2cc0f2"><rect x="2" y="2" width="7" height="4"/><rect x="11" y="2" width="7" height="4"/><rect x="20" y="2" width="7" height="4"/><rect x="2" y="8" width="7" height="4"/><rect x="11" y="8" width="7" height="4"/><rect x="20" y="8" width="7" height="4"/><rect x="2" y="14" width="7" height="4"/><rect x="11" y="14" width="7" height="4"/><rect x="20" y="14" width="7" height="4"/></svg>',
  };

  const main = $('#main'), bar = $('#bar'), banner = $('#banner'), lower = $('#lower');
  let st = {};              // current { view, s, entry, q }
  let listSort = 'order';
  let listFilter = '';
  let infoTab = 'info';

  // ---------- URL → state ----------
  function resolve() {
    const P = new URLSearchParams(location.search);
    let s = seriesById(P.get('comic'));
    let view = P.get('view');
    const q = (P.get('q') || '').trim();
    let entry = null;
    if (P.get('latest')) {
      if (!s) s = D.series[0];
      const all = s ? pagesOf(s.id) : [];
      entry = all[all.length - 1] || null;
      view = 'page';
    } else if (q && !s) {
      view = 'search';
    } else if (!view) {
      view = s ? 'page' : 'comics';
    }
    if (view === 'page') {
      if (!s) { view = 'comics'; }
      else if (!entry) {
        const all = pagesOf(s.id);
        entry = all.find((e) => e.c.id === P.get('ch') && e.p.n === Number(P.get('p')))
          || all.find((e) => e.c.id === P.get('ch'))
          || (P.get('ch') || P.get('p') ? null : (() => { const pr = progress.get(s.id); return pr && all.find((e) => e.c.id === pr.c && e.p.n === pr.p); })())
          || all[0];
      }
    }
    if ((view === 'chapters') && !s) view = 'comics';
    return { view, s: s || null, entry, q };
  }

  function setUrl(url, replace) {
    try { history[replace ? 'replaceState' : 'pushState'](null, '', url); } catch { /* file:// in some browsers */ }
  }

  // ---------- channel chrome ----------
  function renderChrome() {
    const s = st.s;
    const name = s ? s.title : ST.title;
    const avatar = s ? s.cover : 'img/favicon.svg';
    const all = s ? pagesOf(s.id) : [];

    // banner
    if (s && s.banner) {
      banner.className = 'ch-banner';
      banner.style.backgroundImage = `url('${s.banner}')`;
      banner.innerHTML = '';
    } else {
      banner.className = 'ch-banner gen';
      banner.style.backgroundImage = '';
      banner.style.setProperty('--bimg', s ? `url('${new URL(s.cover, location.href).href}')` : 'none');
      const cta = s ? `<a class="b-cta" href="${pageUrl(s.id, all[all.length - 1].c.id, all[all.length - 1].p.n)}">Latest page &gt;</a>`
        : `<a class="b-cta" href="read.html?latest=1">Read now &gt;</a>`;
      banner.innerHTML = `<h2 class="b-title">${esc(name)}</h2>${cta}`;
    }

    // channel bar
    const tabs = s
      ? [['page', 'Read', pageUrl(s.id, (st.entry || all[0]).c.id, (st.entry || all[0]).p.n)],
         ['chapters', 'Chapters', `read.html?comic=${encodeURIComponent(s.id)}&view=chapters`],
         ['archive', 'All Pages', `read.html?comic=${encodeURIComponent(s.id)}&view=archive`],
         ['comics', 'Comics', 'read.html?view=comics']]
      : [['comics', 'Comics', 'read.html?view=comics'], ['archive', 'Archive', 'read.html?view=archive'], ['news', 'News', 'news.html']];
    bar.innerHTML = `
      <div class="ch-id">
        <img class="ch-avatar" src="${esc(avatar)}" alt="">
        <div class="ch-names"><b>${esc(name)}</b><small>${esc(s ? (s.creator || ST.title) : 'Official site')}'s channel</small></div>
        <a class="btn-sub" href="feed.xml" title="Subscribe with any RSS reader">Subscribe</a>
      </div>
      <nav class="ch-tabs">${tabs.map(([v, label, href]) => `<a class="ch-tab${st.view === v ? ' on' : ''}" href="${href}" data-view="${v}">${label}</a>`).join('')}</nav>
      <div class="ch-views">
        ${st.view === 'page' ? `<button class="${prefs.get('wide', false) ? 'on' : ''}" id="v-wide" title="Wide reader">${ICON.theater}</button>` : ''}
        ${s ? `<button class="${st.view === 'archive' ? 'on' : ''}" id="v-grid" title="All pages">${ICON.grid}</button>` : ''}
      </div>`;
    $('#v-wide')?.addEventListener('click', () => {
      const on = !prefs.get('wide', false);
      prefs.set('wide', on);
      main.classList.toggle('wide', on);
      $('#v-wide').classList.toggle('on', on);
    });
    $('#v-grid')?.addEventListener('click', () => navigate(`read.html?comic=${encodeURIComponent(s.id)}&view=archive`));

    renderLower();
  }

  function renderLower() {
    const s = st.s;
    const all = s ? pagesOf(s.id) : [];
    const firstE = all[0], lastE = all[all.length - 1];
    const others = D.series.filter((x) => !s || x.id !== s.id);
    const promoS = others.length ? others[Math.floor(Math.random() * others.length)] : s || D.series[0];
    const promoFirst = promoS && pagesOf(promoS.id)[0];

    const rows = s ? [
      ['Name', s.title], ['Creator', s.creator], ['Status', s.status], s.genre && ['Genre', s.genre],
      ['Chapters', s.chapters.length], ['Pages', s.pageCount], ['Started', fmtDate(s.started)], ['Last update', fmtDate(s.updated)],
    ].filter(Boolean) : [
      ['Name', ST.title], ['Comics', D.series.length], ['Total pages', D.series.reduce((n, x) => n + x.pageCount, 0)],
      ['News posts', D.news.length],
    ];
    const site = s ? s.website : ST.url;

    // recent activity: newest pages + news
    const acts = [
      ...latestPages().slice(0, 8).map((e) => ({ date: e.p.date, html: `
        <a class="act-item" href="${pageUrl(e.s.id, e.c.id, e.p.n)}"><img src="${esc(e.p.thumb)}" alt="" loading="lazy">
        <span><b>New page:</b> ${esc(e.s.title)} — ${esc(e.c.title)}, ${esc(pageName(e.p))}<small>${esc(ago(e.p.date))}</small></span></a>` })),
      ...D.news.slice(0, 4).map((n) => ({ date: n.date, html: `
        <a class="act-item" href="news.html?post=${encodeURIComponent(n.id)}"><span class="ai-ico">📰</span>
        <span><b>News:</b> ${esc(n.title)}<small>${esc(ago(n.date))}</small></span></a>` })),
    ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);

    lower.innerHTML = `
      <div>
        <div class="box prof-card">
          <img class="big-av" src="${esc(s ? s.cover : 'img/favicon.svg')}" alt="">
          <div>
            <b>${esc(s ? s.title : ST.title)}</b>
            <a class="btn-sub" href="feed.xml">Subscribe &#9662;</a>
            <div class="links">
              ${s ? `<a href="${pageUrl(s.id, firstE.c.id, 1)}">First page</a><span>|</span><a href="${pageUrl(s.id, lastE.c.id, lastE.p.n)}">Latest page</a><br>
                <a href="read.html?comic=${encodeURIComponent(s.id)}&view=chapters">Chapters</a><span>|</span><a href="about.html">About</a>`
                : `<a href="index.html">Home</a><span>|</span><a href="news.html">News</a><span>|</span><a href="about.html">About</a>`}
            </div>
          </div>
        </div>
        <div class="box profile">
          <h2>Profile</h2>
          <table>${rows.map(([k, v]) => `<tr><td>${esc(k)}:</td><td>${esc(v)}</td></tr>`).join('')}
            ${site ? `<tr><td>Website:</td><td><a href="${esc(site)}" target="_blank" rel="noopener">${esc(site.replace(/^https?:\/\//, '').slice(0, 32))}</a></td></tr>` : ''}
          </table>
          <div class="desc">${paras(s ? s.description : (D.about || ST.description))}</div>
        </div>
        ${promoS && promoFirst ? `<a class="promo" href="${pageUrl(promoS.id, promoFirst.c.id, 1)}">
          <img src="${esc(promoS.cover)}" alt="" loading="lazy">
          <span class="p-top">${others.length ? 'Want more?' : 'Start from the beginning'}</span>
          <span class="p-bot">Read ${esc(promoS.title)} &gt;</span></a>` : ''}
      </div>
      <div class="box activity">
        <h2>Recent Activity</h2>
        ${acts.length ? acts.map((a) => a.html).join('') : '<p class="act-empty">There hasn\'t been any recent activity.</p>'}
      </div>`;
  }

  // ---------- views ----------
  function render() {
    st = resolve();
    main.classList.toggle('wide', st.view === 'page' && prefs.get('wide', false));
    renderChrome();
    if (st.view === 'page') return renderReader();
    if (st.view === 'chapters') return renderChapters();
    if (st.view === 'archive') return renderArchive();
    if (st.view === 'search') return renderSearch();
    return renderComics();
  }

  function navigate(url) { setUrl(url); render(); scrollTo({ top: 0 }); }

  function setTitle(t) { document.title = t ? `${t} | ${ST.title}` : ST.title; }

  function renderComics() {
    setTitle('Comics');
    main.innerHTML = `<section class="panel">
      <h2>Comics</h2><p class="sub">${D.series.length} comic${D.series.length === 1 ? '' : 's'} from ${esc(ST.title)}</p>
      ${D.series.length ? `<div class="tile-grid">${D.series.map((s) => `
        <a class="tile" href="read.html?comic=${encodeURIComponent(s.id)}&view=chapters">
          <div class="t-img"><img src="${esc(s.cover)}" alt="" loading="lazy"><span class="stack">${s.chapters.length}<small>chapter${s.chapters.length === 1 ? '' : 's'}</small></span></div>
          <b>${esc(s.title)}</b>${s.pageCount} pages · updated ${esc(ago(s.updated))}
        </a>`).join('')}</div>` : '<p>No comics yet — add some to the comics folder and run Update Site.</p>'}
    </section>`;
  }

  function renderChapters() {
    const s = st.s;
    setTitle(`${s.title} — Chapters`);
    const pr = progress.get(s.id);
    main.innerHTML = `<section class="panel">
      <h2>${esc(s.title)}</h2><p class="sub">${s.chapters.length} chapter${s.chapters.length === 1 ? '' : 's'} · ${s.pageCount} pages</p>
      <div class="tile-grid">${s.chapters.map((c) => `
        <a class="tile${pr && pr.c === c.id ? ' on' : ''}" href="${pageUrl(s.id, c.id, 1)}">
          <div class="t-img"><img src="${esc(c.cover)}" alt="" loading="lazy"><span class="stack">${c.pages.length}<small>pages</small></span></div>
          <b>Ch. ${c.num}: ${esc(c.title)}</b>${pr && pr.c === c.id ? `<span style="color:#ffd200">You're on page ${pr.p}</span> · ` : ''}Updated ${esc(ago(c.updated))}
        </a>`).join('')}</div>
    </section>`;
  }

  function pageTiles(entries, label) {
    return `<div class="tile-grid small">${entries.map((e) => `
      <a class="tile" href="${pageUrl(e.s.id, e.c.id, e.p.n)}">
        <div class="t-img"><img src="${esc(e.p.thumb)}" alt="" loading="lazy"><em>${label(e)}</em></div>
        <b>${esc(pageName(e.p))}</b>${esc(shortDate(e.p.date))}
      </a>`).join('')}</div>`;
  }

  function renderArchive() {
    const list = st.s ? [st.s] : D.series;
    setTitle(st.s ? `${st.s.title} — All pages` : 'Archive');
    main.innerHTML = `<section class="panel">
      <h2>${st.s ? esc(st.s.title) + ' — All Pages' : 'Archive'}</h2>
      <p class="sub">Every page, in reading order.</p>
      ${list.map((s) => `
        ${st.s ? '' : `<h2 style="margin-top:26px">${esc(s.title)}</h2>`}
        ${s.chapters.map((c) => `<h3>Chapter ${c.num}: ${esc(c.title)} <span style="color:#9fc3db;font-weight:400">· ${c.pages.length} pages</span></h3>
          ${pageTiles(pagesOf(s.id).filter((e) => e.c === c), (e) => 'p' + e.p.n)}`).join('')}`).join('')
        || '<p>No pages yet.</p>'}
    </section>`;
  }

  function renderSearch() {
    const q = st.q.toLowerCase();
    setTitle(`Search: ${st.q}`);
    const hits = D.series.flatMap((s) => pagesOf(s.id)).filter((e) =>
      [e.s.title, e.c.title, e.p.title, e.p.notes, `page ${e.p.n}`, `chapter ${e.c.num}`].join(' ').toLowerCase().includes(q));
    main.innerHTML = `<section class="panel">
      <h2>Search results for “${esc(st.q)}”</h2>
      <p class="sub">${hits.length} page${hits.length === 1 ? '' : 's'} found</p>
      ${hits.length ? pageTiles(hits.slice(0, 300), (e) => `c${pad(e.c.num)}p${pad(e.p.n)}`) : '<p>Nothing matched. Try a chapter name, a word from the creator notes, or “page 5”.</p>'}
    </section>`;
  }

  // ---------- the reader ----------
  function renderReader() {
    const s = st.s;
    main.innerHTML = `
      <div class="player">
        <div class="stage${prefs.get('fit', 'w') === 'h' ? ' fit-h' : ''}" id="stage" tabindex="-1">
          <img class="page" id="pimg" alt="">
          <span class="spinner"></span>
          <span class="hint l">&#8249;</span><span class="hint r">&#8250;</span>
        </div>
        <div class="controls">
          <div class="prog"><i id="prog"></i></div>
          <button class="cbtn" id="b-first" title="First page">${ICON.first}</button>
          <button class="cbtn" id="b-prev" title="Previous (←)">${ICON.prev}<span class="lbl">Prev</span></button>
          <button class="cbtn" id="b-next" title="Next (→)"><span class="lbl">Next</span>${ICON.next}</button>
          <button class="cbtn" id="b-last" title="Latest page">${ICON.last}</button>
          <span class="csep"></span>
          <span class="ccount" id="count"></span>
          <div class="right">
            <select id="ch-select" aria-label="Chapter">${s.chapters.map((c) => `<option value="${esc(c.id)}">Ch. ${c.num}: ${esc(c.title)}</option>`).join('')}</select>
            <button class="cbtn" id="b-fit" title="Fit to screen height">${ICON.fit}</button>
            <button class="cbtn" id="b-full" title="Full screen">${ICON.full}</button>
          </div>
        </div>
        <div class="actions" id="actions">
          <button class="act" data-tab="info">&#8505; Info</button>
          <button class="act fav" id="a-fav">&#9829; Favorite</button>
          <button class="act" data-tab="share">&#10150; Share</button>
          <button class="act" data-tab="chapters">&#10010; Chapters</button>
          <a class="act" href="read.html?comic=${encodeURIComponent(s.id)}&view=archive">&#9638; All pages</a>
        </div>
        <div class="info" id="info"></div>
      </div>
      <aside class="ch-side">
        <form class="r-search" id="r-search"><input type="search" placeholder="Search this comic" aria-label="Search this comic" value="${esc(listFilter)}"><button>Search</button></form>
        <div class="r-sort" id="r-sort">
          <button data-sort="order">Reading order</button> | <button data-sort="new">Newest</button> | <button data-sort="old">Oldest</button>
        </div>
        <div class="r-list" id="r-list"></div>
      </aside>`;

    const stage = $('#stage'), img = $('#pimg');
    img.addEventListener('load', () => stage.classList.remove('loading'));
    img.addEventListener('error', () => { stage.classList.remove('loading'); toast('This page image could not be loaded.'); });

    stage.addEventListener('click', (e) => {
      const r = stage.getBoundingClientRect();
      step((e.clientX - r.left) < r.width * 0.4 ? -1 : 1);
    });
    let t0 = null;
    stage.addEventListener('touchstart', (e) => { t0 = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      if (!t0) return;
      const dx = e.changedTouches[0].clientX - t0.x, dy = e.changedTouches[0].clientY - t0.y;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { e.preventDefault(); step(dx < 0 ? 1 : -1); }
      t0 = null;
    });

    const all = pagesOf(s.id);
    $('#b-first').onclick = () => go(all[0]);
    $('#b-prev').onclick = () => step(-1);
    $('#b-next').onclick = () => step(1);
    $('#b-last').onclick = () => go(all[all.length - 1]);
    $('#ch-select').onchange = (e) => go(all.find((x) => x.c.id === e.target.value));
    $('#b-fit').onclick = () => {
      const h = !stage.classList.contains('fit-h');
      stage.classList.toggle('fit-h', h);
      prefs.set('fit', h ? 'h' : 'w');
      toast(h ? 'Fit to screen height' : 'Fit to width');
    };
    $('#b-full').onclick = () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (stage.requestFullscreen) stage.requestFullscreen().catch(() => {});
      else if (stage.webkitRequestFullscreen) stage.webkitRequestFullscreen();
      else toast('Full screen isn\'t available here — try rotating your phone.');
    };
    $('#a-fav').onclick = () => {
      const e = st.entry;
      const on = favorites.toggle(s.id, e.c.id, e.p.n);
      toast(on ? 'Added to your favorites (top right ♥ list)' : 'Removed from favorites');
      paintFav();
    };
    $$('#actions [data-tab]').forEach((b) => b.addEventListener('click', () => { infoTab = b.dataset.tab; paintInfo(); }));
    $('#r-search').addEventListener('submit', (e) => { e.preventDefault(); listFilter = $('#r-search input').value.trim(); paintList(); });
    $('#r-search input').addEventListener('input', (e) => { listFilter = e.target.value.trim(); paintList(); });
    $$('#r-sort button').forEach((b) => b.addEventListener('click', () => { listSort = b.dataset.sort; paintList(); }));
    $('#r-list').addEventListener('click', (e) => {
      const a = e.target.closest('.r-item');
      if (!a || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      go(all[Number(a.dataset.i)]);
    });

    paintList();
    show(st.entry, true);
  }

  function step(d) {
    const all = pagesOf(st.s.id);
    const target = all[st.entry.i + d];
    if (target) return go(target);
    if (d > 0) showEndcard();
  }

  function go(entry) {
    if (!entry) return;
    show(entry, false);
    const stage = $('#stage');
    if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: 'start' });
  }

  function show(entry, initial) {
    const { s, c, p } = entry;
    st.entry = entry;
    const all = pagesOf(s.id);
    const stage = $('#stage'), img = $('#pimg');
    $('.endcard')?.remove();
    if (img.getAttribute('src') !== p.img) {
      stage.classList.add('loading');
      img.src = p.img;
    }
    img.alt = `${s.title}, ${c.title}, ${pageName(p)}`;
    $('#b-first').disabled = $('#b-prev').disabled = entry.i === 0;
    $('#b-last').disabled = entry.i === all.length - 1;
    $('.hint.l').classList.toggle('off', entry.i === 0);
    $('#ch-select').value = c.id;
    $('#count').textContent = `Page ${p.n} / ${c.pages.length}`;
    $('#prog').style.width = (p.n / c.pages.length * 100) + '%';
    paintInfo();
    paintFav();
    $$('.r-item').forEach((el) => el.classList.toggle('on', Number(el.dataset.i) === entry.i));
    const cur = $('.r-item.on'), list = $('#r-list');
    if (cur) list.scrollTop = cur.offsetTop - list.offsetTop - list.clientHeight / 2 + cur.clientHeight / 2;

    const url = pageUrl(s.id, c.id, p.n);
    if (!initial) setUrl(url);
    else if (!location.search.includes('p=')) setUrl(url, true);
    setTitle(`${s.title} — ${c.title}, ${pageName(p)}`);
    progress.set(s.id, c.id, p.n);
    // keep the tab links in the channel bar pointing at this page
    const readTab = $('.ch-tab[data-view="page"]');
    if (readTab) readTab.href = url;
    // preload neighbours for instant page turns
    [all[entry.i + 1], all[entry.i - 1]].forEach((n) => { if (n) new Image().src = n.p.img; });
  }

  function showEndcard() {
    if ($('.endcard')) return;
    const s = st.s;
    const first = pagesOf(s.id)[0];
    const other = D.series.find((x) => x.id !== s.id);
    const el = document.createElement('div');
    el.className = 'endcard';
    el.innerHTML = `<b>You're all caught up!</b>That's the latest page of ${esc(s.title)}.
      <div style="margin-top:10px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
        <a class="btn-sub" href="feed.xml">Subscribe for new pages</a>
        <a class="btn-sub" href="${pageUrl(s.id, first.c.id, 1)}">Back to page 1</a>
        ${other ? `<a class="btn-sub" href="read.html?comic=${encodeURIComponent(other.id)}&view=chapters">Read ${esc(other.title)}</a>` : ''}
      </div>`;
    el.addEventListener('click', (e) => e.stopPropagation());
    $('#stage').appendChild(el);
  }

  function paintFav() {
    const e = st.entry, on = favorites.has(st.s.id, e.c.id, e.p.n);
    const a = $('#a-fav');
    a.classList.toggle('on', on);
    a.innerHTML = on ? '&#9829; Favorited' : '&#9829; Favorite';
    const lb = $('#like');
    if (lb) { lb.classList.toggle('on', on); lb.innerHTML = on ? '&#9829; Saved' : '&#9825; Save'; }
  }

  function paintInfo() {
    const { s, c, p } = st.entry;
    const all = pagesOf(s.id);
    $$('#actions [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === infoTab));
    const box = $('#info');
    if (infoTab === 'share') {
      const url = new URL(pageUrl(s.id, c.id, p.n), location.href).href;
      box.innerHTML = `<div class="info-head"><h1>Share this page</h1></div>
        <p class="meta">Send a friend straight to ${esc(c.title)}, ${esc(pageName(p))}:</p>
        <div class="r-search" style="max-width:560px"><input id="share-url" readonly value="${esc(url)}"><button id="share-btn">Copy link</button></div>
        <p class="meta" style="margin-top:14px">Or the start of the comic: <a href="${pageUrl(s.id, all[0].c.id, 1)}">${esc(s.title)} — page 1</a></p>`;
      $('#share-url').addEventListener('focus', (e) => e.target.select());
      $('#share-btn').addEventListener('click', () => share(url, `${s.title} — ${pageName(p)}`));
      return;
    }
    if (infoTab === 'chapters') {
      box.innerHTML = `<div class="info-head"><h1>${esc(s.title)} — Chapters</h1></div>
        ${s.chapters.map((x) => `<p class="meta" style="margin:0 0 6px">${x.id === c.id ? '&#9654; ' : ''}<a href="${pageUrl(s.id, x.id, 1)}" data-ch="${esc(x.id)}">Chapter ${x.num}: ${esc(x.title)}</a>
          <span style="font-weight:400;color:#9fc3db"> · ${x.pages.length} pages · ${esc(shortDate(x.date))}</span></p>`).join('')}`;
      $$('#info [data-ch]').forEach((a) => a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey) return;
        e.preventDefault();
        infoTab = 'info';
        go(all.find((x) => x.c.id === a.dataset.ch));
      }));
      return;
    }
    const notes = p.notes || (p.n === 1 ? c.description : '');
    const last = entry_is_last();
    box.innerHTML = `
      <div class="info-head">
        <h1>${esc(c.title)} / ${esc(pageName(p))}</h1>
        <div class="likebar"><button class="likebtn" id="like"></button></div>
      </div>
      <p class="meta">From: <a href="about.html">${esc(s.creator || ST.title)}</a> | ${esc(fmtDate(p.date))} | Page ${st.entry.i + 1} of ${all.length}</p>
      <div class="notes">${paras(notes) || ''}</div>
      ${last ? '<p class="notes" style="color:#ffd200;font-weight:700">This is the newest page — more coming soon!</p>' : ''}
      <a class="more-link" href="read.html?comic=${encodeURIComponent(s.id)}&view=chapters">View all chapters, pages, and more</a>`;
    $('#like').addEventListener('click', () => $('#a-fav').click());
    paintFav();
  }
  const entry_is_last = () => st.entry.i === pagesOf(st.s.id).length - 1;

  function paintList() {
    const s = st.s;
    let list = pagesOf(s.id).slice();
    if (listSort === 'new') list.sort((a, b) => b.p.date.localeCompare(a.p.date) || b.i - a.i);
    if (listSort === 'old') list.sort((a, b) => a.p.date.localeCompare(b.p.date) || a.i - b.i);
    if (listFilter) {
      const q = listFilter.toLowerCase();
      list = list.filter((e) => [e.c.title, e.p.title, e.p.notes, `page ${e.p.n}`, `chapter ${e.c.num}`].join(' ').toLowerCase().includes(q));
    }
    $$('#r-sort button').forEach((b) => b.classList.toggle('on', b.dataset.sort === listSort));
    $('#r-list').innerHTML = list.length ? list.map((e) => `
      <a class="r-item${st.entry && e.i === st.entry.i ? ' on' : ''}" data-i="${e.i}" href="${pageUrl(s.id, e.c.id, e.p.n)}">
        <span class="r-thumb"><img src="${esc(e.p.thumb)}" alt="" loading="lazy"><em>c${pad(e.c.num)}p${pad(e.p.n)}</em></span>
        <span><b>${esc(e.c.title)}: ${esc(pageName(e.p))}</b><small>${esc(shortDate(e.p.date))} - ${esc(ago(e.p.date))}</small></span>
      </a>`).join('') : '<p class="r-empty">No pages match.</p>';
    const cur = $('.r-item.on'), el = $('#r-list');
    if (cur) el.scrollTop = cur.offsetTop - el.offsetTop - el.clientHeight / 2 + cur.clientHeight / 2;
  }

  // keyboard: ← → to turn pages
  document.addEventListener('keydown', (e) => {
    if (st.view !== 'page' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });
  document.addEventListener('favorites-changed', () => { if (st.view === 'page') paintFav(); });
  addEventListener('popstate', render);

  // in-page links between views without full reloads
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="read.html"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
    e.preventDefault();
    const url = a.getAttribute('href');
    const next = new URLSearchParams(url.split('?')[1] || '');
    // same comic + page view → just turn the page
    if (st.view === 'page' && st.s && next.get('comic') === st.s.id && next.get('p') && !next.get('view')) {
      const t = pagesOf(st.s.id).find((x) => x.c.id === next.get('ch') && x.p.n === Number(next.get('p')));
      if (t) { infoTab = 'info'; return go(t); }
    }
    listFilter = '';
    navigate(url);
  });

  PA.initHeader(new URLSearchParams(location.search).get('latest') ? 'latest' : (new URLSearchParams(location.search).get('view') === 'archive' ? 'archive' : 'comics'));
  render();
})();
