/* News + About pages. */
(function () {
  const { D, $, esc, paras, fmtDate } = PA;
  const params = new URLSearchParams(location.search);

  if ($('#news-list')) {
    PA.initHeader('news');
    const list = $('#news-list');
    const postId = params.get('post');
    const post = postId && D.news.find((n) => n.id === postId);
    const render = (n, full) => `<article class="post">
        <time>${esc(fmtDate(n.date))}</time>
        <h2>${full ? esc(n.title) : `<a href="news.html?post=${encodeURIComponent(n.id)}">${esc(n.title)}</a>`}</h2>
        ${n.image ? `<img src="${esc(n.image)}" alt="">` : ''}
        ${paras(n.body)}
      </article>`;
    if (post) {
      document.title = `${post.title} — ${D.settings.title}`;
      $('#news-title').textContent = post.title;
      $('#news-sub').textContent = fmtDate(post.date);
      list.innerHTML = render(post, true).replace(/<time>.*?<\/time>\s*<h2>.*?<\/h2>/s, '') +
        '<p><a class="btn-plain" href="news.html">&lsaquo; All news</a></p>';
    } else {
      list.innerHTML = D.news.length ? D.news.map((n) => render(n, false)).join('') : '<p>No news yet.</p>';
    }
  }

  if ($('#about-text')) {
    PA.initHeader('about');
    $('#about-text').innerHTML = paras(D.about) || '<p>Add your story to about.txt.</p>';
    const s = D.settings;
    $('#about-side').innerHTML = `
      <h3>The comics</h3>
      ${D.series.map((x) => `<a href="read.html?comic=${encodeURIComponent(x.id)}&view=chapters">${esc(x.title)}</a>`).join('') || '<p>Coming soon.</p>'}
      ${s.links && s.links.length ? `<h3 style="margin-top:18px">Find us</h3>${s.links.map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('')}` : ''}
      <h3 style="margin-top:18px">Follow</h3><a href="feed.xml">RSS feed</a>`;
  }
})();
