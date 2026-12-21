// Home page building blocks. The order and settings come from content/site.yml → home.sections
import { formatDate, h, raw, warn } from '../util.js'
import { href, picture } from './common.js'
import { cardsHtml, galleryHtml } from './gallery.js'

const button = (root, b, cls = '') => (b?.label ? h`<a class="btn ${cls}" href="${href(root, b.link)}">${b.label}</a>` : '')
const head = (s) => (s.title || s.intro ? h`<header class="section-head">${s.title ? h`<h2>${s.title}</h2>` : ''}${s.intro ? h`<p>${s.intro}</p>` : ''}</header>` : '')

const SECTIONS = {
  async hero(ctx, root, s) {
    const refs = [].concat(s.images || s.image || []).filter(Boolean)
    const infos = []
    for (const r of refs) { try { infos.push(await ctx.imgOf(r)) } catch (e) { warn(e.message) } }
    const multi = infos.length > 1
    return h`<section class="hero hero--${s.height || 'full'}" ${multi ? raw(`data-hero-slides data-interval="${Number(s.interval) || 6}"`) : ''}>
      <div class="hero-media">${infos.map((info, i) => h`<div class="hero-slide${i === 0 ? ' on' : ''}">${raw(picture(info, root, { alt: '', sizes: '100vw', priority: i === 0 }))}</div>`)}</div>
      <div class="hero-inner">
        ${s.title ? h`<h1>${s.title}</h1>` : ''}${s.subtitle ? h`<p class="hero-sub">${s.subtitle}</p>` : ''}
        ${button(root, s.button)}
      </div></section>`
  },

  async galleries(ctx, root, s) {
    let list = ctx.publicGalleries
    if (Array.isArray(s.galleries)) list = s.galleries.map((slug) => list.find((g) => g.slug === slug || g.dirName === slug)).filter(Boolean)
    else list = list.filter((g) => g.featured)
    if (s.limit) list = list.slice(0, Number(s.limit))
    if (!list.length) return ''
    return h`<section class="section section--galleries"><div class="wrap">${head(s)}${await cardsHtml(ctx, root, list, { cols: Number(s.columns) || 3 })}
      ${s.button ? h`<p class="section-cta">${button(root, s.button, 'btn--ghost')}</p>` : ''}</div></section>`
  },

  async featured(ctx, root, s) {
    const items = []
    for (const e of s.images || []) {
      const ref = typeof e === 'string' ? e : e.image
      try { items.push({ info: await ctx.imgOf(ref), caption: typeof e === 'string' ? '' : e.caption || '', alt: typeof e === 'string' ? '' : e.alt || e.caption || '' }) } catch (err) { warn(err.message) }
    }
    if (!items.length) return ''
    return h`<section class="section section--featured"><div class="wrap">${head(s)}</div>
      <div class="featured-wrap">${galleryHtml(ctx, root, items, { layout: s.layout || 'masonry', columns: Number(s.columns) || 3, captions: s.captions })}</div>
      ${s.button ? h`<div class="wrap"><p class="section-cta">${button(root, s.button, 'btn--ghost')}</p></div>` : ''}</section>`
  },

  async text(ctx, root, s) {
    const body = s.body ? await ctx.md(s.body, root) : ''
    let img = ''
    if (s.image) { try { img = raw(picture(await ctx.imgOf(s.image), root, { alt: s.alt || '', sizes: '(min-width: 900px) 45vw, 100vw' })) } catch (e) { warn(e.message) } }
    return h`<section class="section section--text${img ? ' has-image' : ''} align-${s.align || 'center'}${s.image_side === 'right' ? ' image-right' : ''}"><div class="wrap">
      ${img ? h`<div class="text-media">${img}</div>` : ''}
      <div class="text-body">${head({ title: s.title })}<div class="prose">${body}</div>${button(root, s.button, 'btn--ghost')}</div></div></section>`
  },

  async testimonials(ctx, root, s) {
    const items = s.items || []
    if (!items.length) return ''
    return h`<section class="section section--testimonials"><div class="wrap">${head(s)}
      <div class="quotes">${items.map((q) => h`<blockquote><p>${q.quote}</p>${q.author ? h`<footer>${q.author}</footer>` : ''}</blockquote>`)}</div></div></section>`
  },

  async cta(ctx, root, s) {
    return h`<section class="section section--cta"><div class="wrap">${head({ title: s.title })}${s.text ? h`<p class="cta-text">${s.text}</p>` : ''}${button(root, s.button)}</div></section>`
  },

  async journal(ctx, root, s) {
    const posts = ctx.posts.slice(0, Number(s.count) || 3)
    if (!posts.length) return ''
    return h`<section class="section section--journal"><div class="wrap">${head(s)}${await postCards(ctx, root, posts)}
      ${s.button ? h`<p class="section-cta">${button(root, s.button, 'btn--ghost')}</p>` : ''}</div></section>`
  }
}

export async function postCards(ctx, root, posts) {
  const cards = await Promise.all(posts.map(async (p) => {
    let img = ''
    if (p.cover) { try { img = raw(picture(await ctx.imgOf(p.cover), root, { sizes: '(min-width: 900px) 33vw, 100vw' })) } catch (e) { warn(e.message) } }
    return h`<a class="card card--post" href="${href(root, `journal/${p.slug}`)}">
      <span class="card-media">${img}</span>
      <span class="card-body"><span class="card-meta">${formatDate(p.date, ctx.site.language)}</span><span class="card-title">${p.title}</span>${p.excerpt ? h`<span class="card-excerpt">${p.excerpt}</span>` : ''}</span></a>`
  }))
  return h`<div class="cards cols-3">${cards}</div>`
}

export async function renderSections(ctx, root, sections) {
  const out = []
  for (const s of sections || []) {
    const fn = SECTIONS[s?.type]
    if (!fn) { warn(`Unknown home section type "${s?.type}". Available: ${Object.keys(SECTIONS).join(', ')}`); continue }
    out.push(await fn(ctx, root, s))
  }
  return out
}
export const SECTION_TYPES = Object.keys(SECTIONS)
