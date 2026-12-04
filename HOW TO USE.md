# Piedmontave Studios website — how to use it

## The folders

| Folder / file | What it's for | Do you edit it? |
|---|---|---|
| `comics/` | Your comic pages | ✅ Yes, this is where your pages go |
| `news/` | News posts (plain text files) | ✅ Yes |
| `banners/` | Optional big homepage slideshow images | ✅ Yes |
| `settings.txt` | Site name, announcement strip, links | ✅ Yes |
| `about.txt` | Text for the About page | ✅ Yes |
| `Update Site.command` | Double-click after any change | — |
| `site/` | **The finished website. Upload this folder.** | ❌ No, it's rebuilt each time |
| `engine/` | The code that builds the site | Only to restyle it |

## Adding a comic page (the normal routine)

1. Put the image in the right chapter folder, for example `comics/my-comic/03-the-chase/007.png`
2. Double-click **Update Site.command**. It rebuilds the site and opens a preview in your browser.
3. Upload the `site` folder (see "Putting it online" below).

Pages are ordered by file name, so number them: `001.png`, `002.png`… (PNG, JPG, WEBP and GIF all work.)

## How a comic folder is laid out

```
comics/
  my-comic/                  ← one folder per comic (folder name becomes the web address)
    info.txt                 ← title, creator, description (optional but recommended)
    cover.png                ← optional: cover art (otherwise page 1 is used)
    banner.png               ← optional: wide banner for the reader page, about 950×105
    01-the-beginning/        ← chapter folders: the number sets the order, the words become the title
      chapter.txt            ← optional: title/date/description for the chapter
      001.png
      001.txt                ← optional: notes for that page (same name as the image)
      002.png
    02-into-the-avenue/
      001.png
```

A comic with no chapter folders also works: put the pages straight into `my-comic/` and they become "Chapter 1".

### The little .txt files

They all work the same way: a few `name: value` lines, then a blank line, then any text you like.

**info.txt** (for a comic)
```
title: My Comic
creator: Piedmontave
status: Ongoing
genre: Adventure
started: 2026-01-15

Description of the comic goes here. It shows on the comic's profile.
```

**001.txt** (for a page, all optional)
```
title: The Big Reveal
date: 2026-12-04

Creator's notes go here, under the page in the reader.
```

If you don't give a page a date, it gets the date of the first build that saw it, so "posted" dates stay correct.

## News posts

Make a text file in `news/` whose name starts with the date: `2026-12-04-new-chapter.txt`
```
title: Chapter 3 starts Friday!
image: chapter3-teaser.png     ← optional, put the image in the news folder too

Write the post here.
```

## Homepage slideshow

Leave `banners/` empty and the slideshow is made from your comics automatically.
For custom slides, add wide images (about 1225×380) to `banners/`, plus an optional matching text file:
`banners/summer.png` + `banners/summer.txt`:
```
title: IT'S A PIEDMONTAVE SUMMER
button: READ NOW
link: read.html?comic=my-comic
```
Leave `title:` out if the words are already in your image.

## Putting it online (free)

**Easiest: Netlify Drop**
1. Go to https://app.netlify.com/drop and make a free account.
2. Drag the `site` folder onto the page. You get an address like `something.netlify.app`.
3. To update later: open your site in Netlify, go to **Deploys**, and drag the new `site` folder onto it.
4. Put your real address in `settings.txt` → `website-address:` so the Subscribe/RSS button works.

Any other static host works too (GitHub Pages, Cloudflare Pages, Neocities): just upload what's inside `site/`.

## Removing the samples

Delete `comics/example-comic`, `comics/sketchbook` and `news/2026-12-04-welcome.txt`, add your own, then run **Update Site**.

## Restyling

- Colors: top of `engine/public/css/site.css` (homepage) and `engine/public/css/reader.css` (reader).
- Logo icon: `engine/public/img/icon.svg` (white lines on transparent). Logo words: `settings.txt`.
- Logo font: **Besley**, a free Clarendon-style serif. If you own the exact font from your reference, tell me and I'll swap it in.

## What readers can do

- Read with the Next/Prev buttons, the ← → keys, by tapping the left or right side of the page, or by swiping on a phone
- Jump between chapters, see every page in the Archive, and search pages and notes
- ♥ Favorite pages, and the site remembers where they left off. Both are saved on the reader's own device (no accounts needed)
- Share links straight to any page, and Subscribe through the RSS feed

## Hosting from GitHub (automatic updates)

This project is on GitHub, so Netlify can publish it automatically:
1. In Netlify choose **Add new site → Import an existing project → GitHub**, and pick this repository.
2. The settings fill in from `netlify.toml` (build: `node engine/build.mjs`, publish: `site`). Click Deploy.
3. From then on, every time you push changes to GitHub the site updates by itself.

Tip: still run **Update Site.command** on your Mac before pushing. It makes the small thumbnail images and records page dates, which Netlify's servers can't do.
