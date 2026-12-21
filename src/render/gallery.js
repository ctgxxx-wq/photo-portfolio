// Gallery markup: grid, masonry, justified rows and slideshow, plus gallery cards and the
// pages for public galleries and (encrypted) private galleries.
import fs from 'node:fs'
import path from 'node:path'
import { esc, formatDate, h, raw, S, warn } from '../util.js'
import { href, picture } from './common.js'
import { lock } from '../vault.js'

export const LAYOUTS = ['grid', 'masonry', 'justified', 'slideshow']

export function gallerySizes(layout, cols) {
  if (layout === 'slideshow') return '100vw'
  if (layout === 'justified') return '(min-width: 1000px) 34vw, 60vw'
  if (cols <= 1) return '100vw'
  return `(min-width: 1100px) ${Math.round(100 / cols)}vw, 50vw`
}

/** one photo (used by every layout) */
function figure(ctx, root, it, i, o) {
  const { info } = it
  const caption = it.caption || ''
  const srcset = info.variants.map((v) => `${root}${v.url} ${v.w}w`).join(', ')
  const showBelow = o.captions === 'below' && caption
  const dl = o.photoDownloads && it.name ? raw(` data-dl="${esc(it.name)}"${it.download ? ` data-dl-url="${esc(it.download)}"` : ''}`) : ''
  return h`<figure class="ph" style="--ar:${info.ar}">
  <a class="ph-link" href="${root}${info.url}" data-lb ${dl} data-i="${i}" data-w="${info.w}" data-h="${info.h}" data-srcset="${srcset}" data-caption="${caption}" aria-label="${ctx.t('openPhoto')} ${i + 1}">
    ${raw(picture(info, root, { alt: it.alt || caption, sizes: o.sizes, priority: o.priority && i < 2 }))}
  </a>${showBelow ? h`<figcaption>${caption}</figcaption>` : ''}</figure>`
}

/**
 * items: [{ info, caption, alt }]
 * opts : { layout, columns, ratio, captions }
 */
export function galleryHtml(ctx, root, items, opts = {}) {
  const t = ctx.t
  const layout = LAYOUTS.includes(opts.layout) ? opts.layout : ctx.theme.gallery?.layout || 'grid'
  const cols = Math.min(6, Math.max(1, opts.columns || ctx.theme.gallery?.columns || 3))
  const ratio = opts.ratio || ctx.theme.gallery?.ratio || '4/3'
  const captions = opts.captions || (layout === 'slideshow' ? 'below' : 'lightbox')
  const sizes = gallerySizes(layout, cols)
  const o = { sizes, captions, priority: true, photoDownloads: !!opts.photoDownloads }

  if (layout === 'slideshow') {
    return h`<div class="gallery gallery--slideshow" data-gallery data-slideshow>
      <div class="slides" tabindex="0" role="region" aria-roledescription="carousel" aria-label="Photos">
        ${items.map((it, i) => h`<div class="slide" data-slide="${i}">${figure(ctx, root, it, i, o)}</div>`)}
      </div>
      <button class="ss-btn ss-prev" type="button" aria-label="${t('prev')}"></button>
      <button class="ss-btn ss-next" type="button" aria-label="${t('next')}"></button>
      <div class="ss-bar"><span class="ss-count" aria-live="polite">1 / ${items.length}</span></div>
      <div class="ss-thumbs">${items.map((it, i) => h`<button type="button" data-go="${i}" aria-label="${t('photo')} ${i + 1}">${raw(picture({ ...it.info, variants: [it.info.variants[0]] }, root, { sizes: '96px' }))}</button>`)}</div>
    </div>`
  }
  return h`<div class="gallery gallery--${layout}" data-gallery style="--cols:${cols};--cell:${ratio.replace('/', ' / ')}">
    ${items.map((it, i) => figure(ctx, root, it, i, o))}</div>`
}

export function photoCount(ctx, n) { return `${n} ${n === 1 ? ctx.t('photo') : ctx.t('photos')}` }

export async function cardsHtml(ctx, root, galleries, { cols = 3 } = {}) {
  const cards = await Promise.all(galleries.map(async (g) => {
    const info = g.cover ? await ctx.imgOf(`galleries/${g.dirName}/${g.cover}`) : null
    const meta = [photoCount(ctx, g.photos.length), g.location].filter(Boolean).join(' · ')
    return h`<a class="card" href="${href(root, `galleries/${g.slug}`)}">
      <span class="card-media">${info ? raw(picture(info, root, { alt: '', sizes: `(min-width: 1000px) ${Math.round(100 / cols)}vw, 100vw` })) : ''}</span>
      <span class="card-body"><span class="card-title">${g.title}</span><span class="card-meta">${meta}</span></span></a>`
  }))
  return h`<div class="cards cols-${cols}">${cards}</div>`
}

export async function publicGalleryPage(ctx, g, index) {
  const root = '../../'
  const t = ctx.t
  const items = await Promise.all(g.photos.map(async (p) => ({ info: await ctx.imgOf(p.ref), caption: p.caption, alt: p.alt, name: p.name, download: p.download })))
  const list = ctx.publicGalleries
  const prev = list[(index - 1 + list.length) % list.length]
  const next = list[(index + 1) % list.length]
  const meta = [g.date && formatDate(g.date, ctx.site.language), g.location, photoCount(ctx, items.length)].filter(Boolean).join(' · ')
  const layout = g.layout || ctx.theme.gallery?.layout
  const prose = g.description ? await ctx.md(g.description, root) : ''
  const body = h`<article class="gallery-page gallery-page--${layout}">
    <header class="page-head wrap"><h1>${g.title}</h1><p class="meta">${meta}</p>${g.description ? h`<div class="prose lead">${prose}</div>` : ''}</header>
    <div class="gallery-wrap">${items.length ? galleryHtml(ctx, root, items, { layout: g.layout, columns: g.columns, ratio: g.ratio, captions: g.captions, photoDownloads: g.photo_downloads }) : h`<p class="wrap empty">No photos yet.</p>`}</div>
    ${list.length > 1 ? h`<nav class="wrap gallery-nav" aria-label="Galleries">
      <a class="prev" href="${href(root, `galleries/${prev.slug}`)}"><small>${t('prevGallery')}</small><span>${prev.title}</span></a>
      <a class="all" href="${href(root, 'galleries')}">${t('allGalleries')}</a>
      <a class="next" href="${href(root, `galleries/${next.slug}`)}"><small>${t('nextGallery')}</small><span>${next.title}</span></a></nav>` : ''}
  </article>`
  const ogRel = g.cover ? await ctx.images.og(`galleries/${g.dirName}/${g.cover}`) : null
  const url = ctx.siteUrl ? `${ctx.siteUrl}galleries/${g.slug}/` : ''
  return {
    path: `galleries/${g.slug}/`, title: g.title, description: g.description ? g.description.replace(/\s+/g, ' ').slice(0, 200) : `${g.title} — ${meta}`,
    image: ogRel, type: 'article', body,
    jsonld: [{
      '@context': 'https://schema.org', '@type': 'ImageGallery', name: g.title, description: g.description || undefined, url: url || undefined,
      image: ctx.siteUrl ? items.slice(0, 20).map((it) => ({ '@type': 'ImageObject', contentUrl: ctx.siteUrl + it.info.url, caption: it.caption || undefined, width: it.info.variants.at(-1).w, height: it.info.variants.at(-1).h })) : undefined
    }]
  }
}

// ───────────────────────── private (encrypted) galleries ───────────────────
export async function privateGalleryPage(ctx, g, outDir) {
  const t = ctx.t
  const password = g.password
  if (!password) throw new Error(`Private gallery "${g.dirName}" has no password. Add  password: ...  to content/galleries/${g.dirName}/gallery.yml`)
  if (password.trim().length < 8) warn(`Private gallery "${g.dirName}": the password is short. Anyone can try passwords offline against the published file — use 12+ characters (a few random words are ideal).`)
  if (!g.photos.length) warn(`Private gallery "${g.dirName}" has no photos.`)

  // preview sizes only — never the originals
  const widths = [960, 1800]
  const infos = await Promise.all(g.photos.map((p) => ctx.images.get(p.ref, { widths, emit: false })))
  const files = []
  infos.forEach((info, i) => {
    const small = info.variants[0]
    const large = info.variants.at(-1)
    files.push({ id: `${i}s`, data: fs.readFileSync(small.file) })
    files.push({ id: `${i}l`, data: fs.readFileSync(large.file) })
  })
  const layout = g.layout || ctx.theme.gallery?.layout || 'masonry'
  const { vault, files: enc } = lock({
    password,
    files,
    manifest: (names) => ({
      title: g.title, message: g.message, date: g.date, location: g.location,
      layout, columns: g.columns || ctx.theme.gallery?.columns || 3, ratio: g.ratio || ctx.theme.gallery?.ratio || '4/3',
      captions: g.captions || 'lightbox',
      photoDownloads: g.photo_downloads,
      download: g.download ? { url: g.download, label: g.download_label || t('download') } : null,
      photos: g.photos.map((p, i) => ({ w: infos[i].w, h: infos[i].h, lqip: infos[i].lqip, s: names[`${i}s`], l: names[`${i}l`], caption: p.caption, alt: p.alt || p.caption, n: p.name, dl: p.download || undefined }))
    })
  })
  const dir = path.join(outDir, 'client', g.slug)
  fs.mkdirSync(dir, { recursive: true })
  for (const f of enc) fs.writeFileSync(path.join(dir, f.name), f.data)

  const labels = Object.fromEntries(['photos', 'photo', 'download', 'downloadHint', 'unlock', 'unlocking', 'wrongPassword', 'needsHttps', 'prev', 'next', 'close', 'openPhoto'].map((k) => [k, t(k)]))
  const body = h`<section class="vault wrap" data-vault="${JSON.stringify({ ...vault, slug: g.slug, labels })}">
    <div class="vault-lock">
      ${g.show_title ? h`<p class="eyebrow">${t('privateGallery')}</p><h1>${g.title}</h1>` : h`<h1>${t('privateGallery')}</h1>`}
      <p class="lead">${t('enterPassword')}</p>
      <form class="vault-form" autocomplete="off">
        <label class="sr-only" for="vault-pw">${t('password')}</label>
        <input id="vault-pw" type="password" name="password" placeholder="${t('password')}" autocomplete="current-password" required>
        <button class="btn" type="submit">${t('unlock')}</button>
        <p class="vault-error" role="alert" hidden></p>
      </form>
      <noscript><p>${t('needsJs')}</p></noscript>
    </div>
    <div class="vault-content" hidden></div>
  </section>`
  return { path: `client/${g.slug}/`, title: g.show_title ? g.title : t('privateGallery'), description: '', noindex: true, image: null, body, bodyClass: 'is-vault', scripts: ['assets/vault.js'] }
}
