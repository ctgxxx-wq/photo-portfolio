// About, Contact, Services, Journal, text pages, gallery index, 404.
import { formatDate, h, raw, warn } from '../util.js'
import { href, picture, socialLinks } from './common.js'
import { cardsHtml } from './gallery.js'
import { postCards } from './sections.js'

const pageHead = (title, sub) => h`<header class="page-head wrap"><h1>${title}</h1>${sub ? h`<p class="lead">${sub}</p>` : ''}</header>`

export async function galleriesIndex(ctx) {
  const root = '../'
  const { title, intro } = ctx.site.galleries
  const body = h`<div class="page page--galleries">${pageHead(title, intro)}<div class="wrap">
    ${ctx.publicGalleries.length ? await cardsHtml(ctx, root, ctx.publicGalleries, { cols: 3 }) : h`<p class="empty">No galleries yet.</p>`}</div></div>`
  return { path: 'galleries/', title, description: intro, body }
}

async function imageOf(ctx, root, ref, o) {
  if (!ref) return ''
  try { return raw(picture(await ctx.imgOf(ref), root, o)) } catch (e) { warn(e.message); return '' }
}

function contactDetails(ctx) {
  const c = ctx.site.contact
  const t = ctx.t
  const rows = []
  if (c.email) rows.push(h`<li><span>${t('email')}</span><a href="mailto:${c.email}">${c.email}</a></li>`)
  if (c.phone) rows.push(h`<li><span>${t('phone')}</span><a href="tel:${String(c.phone).replace(/[^\d+]/g, '')}">${c.phone}</a></li>`)
  if (c.location) rows.push(h`<li><span>•</span>${c.location}</li>`)
  for (const s of socialLinks(ctx)) rows.push(h`<li><span>${s.label}</span><a href="${s.url}" target="_blank" rel="me noopener">${s.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a></li>`)
  return rows.length ? h`<ul class="contact-details">${rows}</ul>` : ''
}

function contactForm(ctx) {
  const c = ctx.site.contact
  const t = ctx.t
  const endpoint = c.form === 'endpoint' && c.form_endpoint
  if (!endpoint && !c.email) return h`<p class="empty">Set <code>contact.email</code> in content/site.yml to enable the contact form.</p>`
  const hidden = Object.entries(c.form_hidden || {}).map(([k, v]) => h`<input type="hidden" name="${k}" value="${v}">`)
  return h`<form class="contact-form" ${endpoint
    ? raw(`action="${String(c.form_endpoint).replace(/"/g, '&quot;')}" method="post" data-mode="endpoint"`)
    : raw(`action="mailto:${String(c.email).replace(/"/g, '')}" method="post" enctype="text/plain" data-mode="mailto" data-email="${String(c.email).replace(/"/g, '')}"`)}>
    ${hidden}
    <div class="field"><label for="f-name">${t('name')}</label><input id="f-name" name="name" required autocomplete="name"></div>
    <div class="field"><label for="f-email">${t('email')}</label><input id="f-email" name="email" type="email" required autocomplete="email"></div>
    ${c.show_phone ? h`<div class="field"><label for="f-phone">${t('phone')}</label><input id="f-phone" name="phone" type="tel" autocomplete="tel"></div>` : ''}
    ${(c.topics || []).length ? h`<div class="field"><label for="f-topic">${t('interestedIn')}</label><select id="f-topic" name="topic"><option value="">${t('chooseTopic')}</option>${c.topics.map((x) => h`<option>${x}</option>`)}</select></div>` : ''}
    ${c.show_date ? h`<div class="field"><label for="f-date">${t('eventDate')}</label><input id="f-date" name="date" type="date"></div>` : ''}
    <div class="field field--wide"><label for="f-msg">${t('message')}</label><textarea id="f-msg" name="message" rows="6" required></textarea></div>
    <div class="hp" aria-hidden="true"><label>Leave empty <input name="_gotcha" tabindex="-1" autocomplete="off"></label></div>
    <div class="field field--wide"><button class="btn" type="submit">${t('send')}</button>
    ${endpoint ? '' : h`<p class="form-note">${t('formNote')}</p>`}<p class="form-status" role="status" hidden>${t('formSent')}</p></div>
  </form>`
}

export async function renderPage(ctx, p) {
  const root = '../'
  const prose = p.body.trim() ? await ctx.md(p.body, root, ['pages']) : ''
  const title = p.title
  let body
  if (p.type === 'about') {
    const img = await imageOf(ctx, root, p.image, { alt: p.front.image_alt || title, sizes: '(min-width: 900px) 45vw, 100vw', priority: true })
    body = h`<div class="page page--about">${pageHead(title, p.front.subtitle)}<div class="wrap about-grid${img ? '' : ' no-image'}">
      ${img ? h`<div class="about-media">${img}</div>` : ''}<div class="about-text prose">${prose}
      ${p.front.button ? h`<p><a class="btn btn--ghost" href="${href(root, p.front.button.link)}">${p.front.button.label}</a></p>` : ''}</div></div></div>`
  } else if (p.type === 'contact') {
    body = h`<div class="page page--contact">${pageHead(title, p.front.subtitle)}<div class="wrap contact-grid">
      <div class="contact-info"><div class="prose">${prose}</div>${contactDetails(ctx)}</div><div class="contact-formwrap">${contactForm(ctx)}</div></div></div>`
  } else if (p.type === 'services') {
    const pk = p.front.packages || []
    body = h`<div class="page page--services">${pageHead(title, p.front.subtitle)}
      ${prose ? h`<div class="wrap narrow prose">${prose}</div>` : ''}
      <div class="wrap"><div class="packages">${pk.map((x) => h`<article class="package${x.highlight ? ' is-highlight' : ''}">
        <h2>${x.name}</h2>${x.price ? h`<p class="price"><small>${ctx.t('from')}</small> ${x.price}</p>` : ''}
        ${x.description ? h`<p>${x.description}</p>` : ''}
        ${(x.features || []).length ? h`<ul>${x.features.map((f) => h`<li>${f}</li>`)}</ul>` : ''}
        ${x.button !== false ? h`<a class="btn btn--ghost" href="${href(root, x.link || 'contact')}">${x.button_label || ctx.t('send')}</a>` : ''}</article>`)}</div></div></div>`
  } else if (p.type === 'clients') {
    // "Client login": the visitor types the gallery code (= the private gallery's folder name) and is sent to it.
    body = h`<div class="page page--clients">${pageHead(title, p.front.subtitle)}<div class="wrap narrow">
      ${prose ? h`<div class="prose">${prose}</div>` : ''}
      <form class="client-form" data-client-form data-base="${root}client/" novalidate>
        <div class="field"><label for="c-code">${ctx.t('galleryCode')}</label><input id="c-code" name="code" required autocomplete="off" autocapitalize="none" spellcheck="false"></div>
        <div><button class="btn" type="submit">${ctx.t('openGallery')}</button></div>
        <p class="form-status client-error" role="alert" hidden>${ctx.t('galleryNotFound')}</p>
      </form><noscript><p class="form-note">${ctx.t('clientsNeedJs')}</p></noscript></div></div>`
  } else if (p.type === 'journal') {
    body = h`<div class="page page--journal">${pageHead(title, p.front.subtitle)}<div class="wrap">${ctx.posts.length ? await postCards(ctx, root, ctx.posts) : h`<p class="empty">${ctx.t('noPosts')}</p>`}</div></div>`
  } else {
    body = h`<div class="page page--text">${pageHead(title, p.front.subtitle)}<div class="wrap narrow prose">${prose}</div></div>`
  }
  const ogRel = p.image ? await ctx.images.og(p.image).catch(() => null) : null
  return { path: `${p.slug}/`, title, description: p.description || p.front.subtitle || '', body, image: ogRel }
}

export async function renderPost(ctx, post) {
  const root = '../../'
  const prose = await ctx.md(post.body, root, ['journal'])
  const cover = await imageOf(ctx, root, post.cover, { alt: post.title, sizes: '100vw', priority: true })
  const ogRel = post.cover ? await ctx.images.og(post.cover).catch(() => null) : null
  const body = h`<article class="page page--post"><header class="page-head wrap"><p class="meta">${formatDate(post.date, ctx.site.language)}</p><h1>${post.title}</h1></header>
    ${cover ? h`<div class="post-cover">${cover}</div>` : ''}<div class="wrap narrow prose">${prose}</div>
    <p class="wrap narrow back"><a href="${href(root, 'journal')}">← ${ctx.t('journal')}</a></p></article>`
  return {
    path: `journal/${post.slug}/`, title: post.title, description: post.excerpt, body, image: ogRel, type: 'article',
    jsonld: [{ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title, datePublished: post.date || undefined, description: post.excerpt || undefined, image: ogRel && ctx.siteUrl ? ctx.siteUrl + ogRel : undefined }]
  }
}

export function notFound(ctx) {
  return { path: '', file: '404.html', title: 'Page not found', noindex: true, body: h`<div class="page page--404"><div class="wrap narrow"><h1>404</h1><p class="lead">This page does not exist.</p><p><a class="btn" href="${ctx.basePath}">Home</a></p></div></div>` }
}
