#!/usr/bin/env node
// Piedmontave Studios site builder.
// Reads the input folders (comics/, news/, banners/, settings.txt, about.txt)
// and writes a finished, upload-ready website into site/.
// No packages needed — plain Node.js.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ENGINE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(ENGINE, '..');
const IN = {
  comics: path.join(ROOT, 'comics'),
  news: path.join(ROOT, 'news'),
  banners: path.join(ROOT, 'banners'),
  settings: path.join(ROOT, 'settings.txt'),
  about: path.join(ROOT, 'about.txt'),
};
const OUT = path.join(ROOT, 'site');
const MEDIA = path.join(OUT, 'media');
const DATES_FILE = path.join(ENGINE, 'page-dates.json');
const IMG_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.svg']);
const THUMBABLE = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const TODAY = new Date().toISOString().slice(0, 10);

const warnings = [];
const keep = new Set(); // every media file written this build
const stats = { copied: 0, thumbs: 0 };

// ---------- helpers ----------
const readText = (f) =>
  fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/^﻿/, '').replace(/\r\n?/g, '\n') : null;

// A text file is: optional "key: value" lines, a blank line, then free text.
function parseMeta(text) {
  const meta = {};
  if (text == null) return { meta, body: '' };
  const lines = text.split('\n');
  let i = 0;
  for (; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) { i++; break; }
    const m = line.match(/^\s*([A-Za-z][\w -]{0,30}?)\s*:\s*(.*)$/);
    if (!m || m[2].startsWith('//')) break;
    const k = m[1].toLowerCase().replace(/[\s_]+/g, '-');
    const v = m[2].trim();
    meta[k] = k in meta ? [].concat(meta[k], v) : v;
  }
  return { meta, body: lines.slice(i).join('\n').trim() };
}

const naturalSort = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
const slugify = (s) =>
  s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item';
const titleCase = (s) =>
  s.replace(/[-_.]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/\b([a-z])/g, (c) => c.toUpperCase());
const isHidden = (name) => name.startsWith('.') || name.startsWith('_');
const isImage = (name) => IMG_EXT.has(path.extname(name).toLowerCase());
const validDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d));
const first = (v) => (Array.isArray(v) ? v[0] : v);
const toUrl = (abs) => path.relative(OUT, abs).split(path.sep).map(encodeURIComponent).join('/');
const ls = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : [])
  .filter((d) => !isHidden(d.name)).sort((a, b) => naturalSort(a.name, b.name));

function cleanDate(v, where) {
  v = first(v);
  if (!v) return null;
  if (validDate(v)) return v;
  warnings.push(`${where}: date "${v}" should look like 2026-12-04 — ignored`);
  return null;
}

function syncFile(src, dest) {
  keep.add(dest);
  const s = fs.statSync(src);
  if (fs.existsSync(dest)) {
    const d = fs.statSync(dest);
    if (d.size === s.size && d.mtimeMs >= s.mtimeMs) return;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  stats.copied++;
}

let canThumb = process.platform === 'darwin';
function makeThumb(src, dest) {
  if (fs.existsSync(dest) && fs.statSync(dest).mtimeMs >= fs.statSync(src).mtimeMs) {
    keep.add(dest);
    return true;
  }
  if (!canThumb || !THUMBABLE.has(path.extname(src).toLowerCase())) return false;
  try {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    execFileSync('sips', ['-Z', '640', '-s', 'format', 'jpeg', '-s', 'formatOptions', '78', src, '--out', dest], { stdio: 'ignore' });
    keep.add(dest);
    stats.thumbs++;
    return true;
  } catch {
    canThumb = false;
    return false;
  }
}

// Copies an image into site/media and returns {img, thumb} URLs.
function publishImage(src, relDir, baseName) {
  const ext = path.extname(src).toLowerCase();
  const file = slugify(baseName) + ext;
  const dest = path.join(MEDIA, relDir, file);
  syncFile(src, dest);
  const thumbDest = path.join(MEDIA, 'thumbs', relDir, slugify(baseName) + '.jpg');
  const hasThumb = makeThumb(src, thumbDest);
  return { img: toUrl(dest), thumb: hasThumb ? toUrl(thumbDest) : toUrl(dest) };
}

function findImage(dir, base) {
  for (const ext of IMG_EXT) {
    for (const name of [base + ext, base.toUpperCase() + ext.toUpperCase()]) {
      const p = path.join(dir, name);
      if (fs.existsSync(p)) return p;
    }
  }
  return null;
}

// ---------- settings ----------
const settingsRaw = parseMeta(readText(IN.settings)).meta;
const S = (k, d = '') => first(settingsRaw[k]) ?? d;
const settings = {
  name1: S('logo-first-word', 'PIEDMONTAVE'),
  name2: S('logo-second-word', 'STUDIOS'),
  title: S('site-title', 'Piedmontave Studios'),
  tagline: S('logo-tagline', ''),
  description: S('site-description', ''),
  announcement: S('announcement', ''),
  announcementLink: S('announcement-link', ''),
  creator: S('creator-name', ''),
  url: S('website-address', '').replace(/\/+$/, ''),
  footer: S('footer-text', ''),
  links: [].concat(settingsRaw['link'] || []).map((l) => {
    const [label, href] = l.split('|').map((x) => x.trim());
    return href ? { label, href } : null;
  }).filter(Boolean),
};
if (!fs.existsSync(IN.settings)) warnings.push('settings.txt is missing — using defaults');
const about = parseMeta(readText(IN.about)).body;

// ---------- page dates (remembered between builds) ----------
let knownDates = {};
try { knownDates = JSON.parse(readText(DATES_FILE) || '{}'); } catch { knownDates = {}; }
const seenDates = {};
function rememberDate(key) {
  const d = validDate(knownDates[key]) ? knownDates[key] : TODAY;
  seenDates[key] = d;
  return d;
}

// ---------- comics ----------
function chapterLabel(folder, index) {
  const numMatch = folder.match(/\d+/);
  const num = numMatch ? parseInt(numMatch[0], 10) : index + 1;
  const rest = folder.replace(/^(chapter|chap|ch|part|episode|ep|issue)?[\s._-]*\d+[\s._-]*/i, '');
  return { num, title: rest ? titleCase(rest) : `Chapter ${num}` };
}

function readPages(dir, seriesId, chapterId, keyPrefix) {
  const files = ls(dir).filter((d) => d.isFile() && isImage(d.name)
    && !/^(cover|banner|thumb)\./i.test(d.name));
  return files.map((f, i) => {
    const src = path.join(dir, f.name);
    const base = path.parse(f.name).name;
    const { meta, body } = parseMeta(readText(path.join(dir, base + '.txt')));
    const key = `${keyPrefix}/${f.name}`;
    const remembered = rememberDate(key);
    const date = cleanDate(meta.date, `${keyPrefix}/${base}.txt`) || remembered;
    const { img, thumb } = publishImage(src, `comics/${seriesId}/${chapterId}`, String(i + 1).padStart(3, '0') + '-' + base);
    return { n: i + 1, img, thumb, title: first(meta.title) || '', date, notes: body };
  });
}

const usedIds = new Set();
const series = [];
for (const d of ls(IN.comics).filter((d) => d.isDirectory())) {
  const dir = path.join(IN.comics, d.name);
  let id = slugify(d.name);
  while (usedIds.has(id)) id += '-2';
  usedIds.add(id);

  const { meta, body } = parseMeta(readText(path.join(dir, 'info.txt')));
  const s = {
    id,
    title: first(meta.title) || titleCase(d.name),
    short: first(meta['short-name']) || '',
    creator: first(meta.creator) || settings.creator,
    status: first(meta.status) || 'Ongoing',
    started: cleanDate(meta.started, `${d.name}/info.txt`),
    website: first(meta.website) || '',
    genre: first(meta.genre) || '',
    description: body,
    cover: null,
    banner: null,
    chapters: [],
  };
  const coverFile = findImage(dir, 'cover');
  if (coverFile) s.cover = publishImage(coverFile, `comics/${id}`, 'cover').thumb;
  const bannerFile = findImage(dir, 'banner');
  if (bannerFile) s.banner = publishImage(bannerFile, `comics/${id}`, 'banner').img;

  const chapterDirs = ls(dir).filter((c) => c.isDirectory());
  const looseImages = readPages(dir, id, 'chapter-1', d.name);
  if (looseImages.length && chapterDirs.length)
    warnings.push(`${d.name}: has page images AND chapter folders — loose pages were put in "Chapter 1"; consider moving them into a folder`);
  if (looseImages.length) {
    s.chapters.push({ id: 'chapter-1', num: 1, title: 'Chapter 1', description: '', pages: looseImages });
  }
  chapterDirs.forEach((c, i) => {
    const cdir = path.join(dir, c.name);
    let cid = slugify(c.name);
    if (s.chapters.some((x) => x.id === cid)) cid += '-' + (i + 2);
    const label = chapterLabel(c.name, i);
    const cm = parseMeta(readText(path.join(cdir, 'chapter.txt')));
    const pages = readPages(cdir, id, cid, `${d.name}/${c.name}`);
    if (!pages.length) { warnings.push(`${d.name}/${c.name}: no images found — chapter skipped`); return; }
    s.chapters.push({
      id: cid,
      num: label.num,
      title: first(cm.meta.title) || label.title,
      description: cm.body,
      pages,
    });
  });

  for (const ch of s.chapters) {
    const dates = ch.pages.map((p) => p.date).sort();
    ch.date = dates[0];
    ch.updated = dates[dates.length - 1];
    ch.cover = ch.pages[0].thumb;
  }
  s.pageCount = s.chapters.reduce((n, c) => n + c.pages.length, 0);
  if (!s.pageCount) { warnings.push(`${d.name}: no pages yet — comic hidden until you add some`); continue; }
  const all = s.chapters.flatMap((c) => c.pages.map((p) => p.date)).sort();
  s.started = s.started || all[0];
  s.updated = all[all.length - 1];
  s.cover = s.cover || s.chapters[0].cover;
  series.push(s);
}
// Most recently updated comic first
series.sort((a, b) => (b.updated || '').localeCompare(a.updated || '') || naturalSort(a.title, b.title));

// ---------- news ----------
const news = [];
for (const f of ls(IN.news).filter((f) => f.isFile() && /\.(txt|md)$/i.test(f.name))) {
  const base = path.parse(f.name).name;
  const { meta, body } = parseMeta(readText(path.join(IN.news, f.name)));
  const fileDate = (base.match(/^(\d{4}-\d{2}-\d{2})/) || [])[1];
  const date = cleanDate(meta.date, `news/${f.name}`) || (validDate(fileDate) ? fileDate : TODAY);
  let text = body;
  let title = first(meta.title);
  if (!title) {
    const [line, ...rest] = body.split('\n');
    title = line.replace(/^#+\s*/, '').trim() || titleCase(base.replace(/^\d{4}-\d{2}-\d{2}-?/, ''));
    text = rest.join('\n').trim();
  }
  let image = null;
  const imgName = first(meta.image);
  if (imgName) {
    const p = path.join(IN.news, imgName);
    if (fs.existsSync(p)) image = publishImage(p, 'news', path.parse(imgName).name).img;
    else warnings.push(`news/${f.name}: image "${imgName}" not found in the news folder`);
  }
  news.push({ id: slugify(base), title, date, body: text, image });
}
news.sort((a, b) => b.date.localeCompare(a.date));

// ---------- homepage banners ----------
const banners = [];
for (const f of ls(IN.banners).filter((f) => f.isFile() && isImage(f.name))) {
  const base = path.parse(f.name).name;
  const { meta } = parseMeta(readText(path.join(IN.banners, base + '.txt')));
  banners.push({
    image: publishImage(path.join(IN.banners, f.name), 'banners', base).img,
    title: first(meta.title) || '',
    button: first(meta.button) || 'READ NOW',
    link: first(meta.link) || '',
  });
}

// ---------- write the site ----------
// 1. Fresh copy of the engine's pages, css and js (media/ is kept and synced).
fs.mkdirSync(OUT, { recursive: true });
for (const entry of fs.readdirSync(OUT)) {
  if (entry !== 'media') fs.rmSync(path.join(OUT, entry), { recursive: true, force: true });
}
const version = Date.now().toString(36);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const partials = {
  header: readText(path.join(ENGINE, 'partials', 'header.html')),
  footer: readText(path.join(ENGINE, 'partials', 'footer.html')),
};
const vars = {
  name1: esc(settings.name1),
  name2: esc(settings.name2),
  'site-title': esc(settings.title),
  'site-description': esc(settings.description),
  tagline: settings.tagline ? `<span class="logo-tag">${esc(settings.tagline)}</span>` : '',
  year: String(new Date().getFullYear()),
  footer: esc(settings.footer || `© ${new Date().getFullYear()} ${settings.title}. All rights reserved.`),
  'footer-links': settings.links.map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join(''),
  v: version,
};
const fill = (html) => html
  .replace(/\{\{header\}\}/g, partials.header)
  .replace(/\{\{footer\}\}/g, partials.footer)
  .replace(/\{\{([\w-]+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));

(function copyPublic(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const s = path.join(src, e.name), t = path.join(dest, e.name);
    if (e.isDirectory()) copyPublic(s, t);
    else if (e.name.endsWith('.html')) fs.writeFileSync(t, fill(readText(s)));
    else fs.copyFileSync(s, t);
  }
})(path.join(ENGINE, 'public'), OUT);

// 2. The data every page reads.
const data = { settings, about, series, news, banners, built: new Date().toISOString() };
fs.mkdirSync(path.join(OUT, 'data'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'data', 'site-data.js'),
  '// Generated by engine/build.mjs — do not edit, it is rewritten on every build.\nwindow.SITE_DATA = ' + JSON.stringify(data) + ';\n');

// 3. RSS feed (the "Subscribe" button).
const abs = (u) => (settings.url ? `${settings.url}/${u}` : u);
const xml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const feedItems = [
  ...series.flatMap((s) => s.chapters.flatMap((c) => c.pages.map((p) => ({
    title: `${s.title} — ${c.title}, ${p.title || 'Page ' + p.n}`,
    link: abs(`read.html?comic=${s.id}&ch=${c.id}&p=${p.n}`),
    date: p.date, desc: p.notes,
  })))),
  ...news.map((n) => ({ title: n.title, link: abs(`news.html?post=${n.id}`), date: n.date, desc: n.body })),
].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40);
fs.writeFileSync(path.join(OUT, 'feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${xml(settings.title)}</title>
<link>${xml(settings.url || '')}</link>
<description>${xml(settings.description || settings.title)}</description>
${feedItems.map((i) => `<item><title>${xml(i.title)}</title><link>${xml(i.link)}</link><guid>${xml(i.link)}</guid><pubDate>${new Date(i.date + 'T12:00:00Z').toUTCString()}</pubDate><description>${xml(i.desc || '')}</description></item>`).join('\n')}
</channel></rss>
`);

// 4. Remove media for images you deleted from the input folders.
(function prune(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      prune(p);
      if (!fs.readdirSync(p).length) fs.rmdirSync(p);
    } else if (!keep.has(p)) fs.rmSync(p);
  }
})(MEDIA);

fs.writeFileSync(DATES_FILE, JSON.stringify(seenDates, null, 1) + '\n');

// ---------- report ----------
const pages = series.reduce((n, s) => n + s.pageCount, 0);
const chapters = series.reduce((n, s) => n + s.chapters.length, 0);
console.log(`\n  ✓ Site built into the "site" folder`);
console.log(`    ${series.length} comic${series.length === 1 ? '' : 's'}, ${chapters} chapter${chapters === 1 ? '' : 's'}, ${pages} page${pages === 1 ? '' : 's'}, ${news.length} news post${news.length === 1 ? '' : 's'}, ${banners.length} banner${banners.length === 1 ? '' : 's'}`);
console.log(`    ${stats.copied} image${stats.copied === 1 ? '' : 's'} copied, ${stats.thumbs} thumbnail${stats.thumbs === 1 ? '' : 's'} made`);
if (!canThumb && process.platform === 'darwin') console.log('    (thumbnails could not be made — full images are used instead)');
if (warnings.length) {
  console.log(`\n  Heads up:`);
  for (const w of warnings) console.log(`    • ${w}`);
}
console.log('');
