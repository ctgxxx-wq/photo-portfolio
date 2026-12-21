// Shared HTML pieces: responsive <img>, links, the page shell (head, header, nav, footer).
import { esc, h, raw, S, contrastColor } from '../util.js'
import { fontStack } from '../fonts.js'

export const LABELS = {
  menu: 'Menu', skip: 'Skip to content', photos: 'photos', photo: 'photo', viewGallery: 'View gallery',
  prev: 'Previous', next: 'Next', close: 'Close', openPhoto: 'Open photo',
  prevGallery: 'Previous gallery', nextGallery: 'Next gallery', allGalleries: 'All galleries',
  readMore: 'Read more', back: 'Back', journal: 'Journal', noPosts: 'No posts yet.', from: 'from',
  name: 'Your name', email: 'Email', phone: 'Phone', message: 'Your message', send: 'Send message',
  eventDate: 'Event / project date', interestedIn: "I'm interested in", chooseTopic: 'Choose…',
  formNote: 'This opens your email app with your message ready to send.', formSent: 'Thank you! Your message was sent.',
  privateGallery: 'Private gallery', enterPassword: 'This gallery is private. Please enter the password you received.',
  password: 'Password', unlock: 'View gallery', wrongPassword: 'That password is not correct.',
  unlocking: 'Unlocking…', download: 'Download all photos', downloadHint: 'Full-resolution files',
  needsHttps: 'Your browser blocked decryption. Please open this page over https://.', needsJs: 'JavaScript is required to open this gallery.',
  follow: 'Follow', page: 'Page', of: 'of',
  downloadPhoto: 'Download photo',
  galleryCode: 'Gallery code', openGallery: 'Open gallery',
  galleryNotFound: "We couldn't find that gallery. Please check the code you received.", clientsNeedJs: 'JavaScript is required to open a gallery by code.'
}

export function makeT(site) {
  const L = { ...LABELS, ...(site.labels || {}) }
  return (k) => L[k] ?? k
}

/** Relative URL from a page at `root` to a site-internal link. */
export function href(root, link) {
  if (link == null) return '#'
  link = String(link).trim()
  if (/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(link)) return link
  link = link.replace(/^\/+/, '')
  if (link === '' || link === 'home') return root || './'
  return root + (/\/$|\.[a-z0-9]+$/i.test(link) ? link : link + '/')
}

/** <img> with srcset, intrinsic size (no layout shift) and blurred placeholder */
export function picture(info, root, o = {}) {
  const srcset = info.variants.map((v) => `${root}${v.url} ${v.w}w`).join(', ')
  const mid = info.variants.reduce((a, b) => (Math.abs(b.w - 960) < Math.abs(a.w - 960) ? b : a))
  const attrs = o.priority ? 'fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"'
  return `<img src="${esc(root + mid.url)}" srcset="${esc(srcset)}" sizes="${esc(o.sizes || '100vw')}" width="${info.w}" height="${info.h}" alt="${esc(o.alt || '')}" ${attrs}${o.cls ? ` class="${esc(o.cls)}"` : ''} style="background-image:url(${info.lqip});background-size:cover">`
}

export const SOCIAL = {
  instagram: 'Instagram', facebook: 'Facebook', pinterest: 'Pinterest', youtube: 'YouTube', vimeo: 'Vimeo',
  tiktok: 'TikTok', x: 'X', threads: 'Threads', linkedin: 'LinkedIn', behance: 'Behance', flickr: 'Flickr', '500px': '500px'
}

export function socialLinks(ctx) {
  const out = []
  for (const [k, label] of Object.entries(SOCIAL)) {
    const v = ctx.site.social?.[k]
    if (v) out.push({ key: k, label, url: String(v).startsWith('http') ? v : `https://${v}` })
  }
  const wa = String(ctx.site.contact?.whatsapp || '').replace(/[^\d]/g, '')
  if (wa) out.push({ key: 'whatsapp', label: 'WhatsApp', url: `https://wa.me/${wa}` })
  return out
}

function navHtml(ctx, root, current) {
  const t = ctx.t
  const isActive = (link) => {
    const target = href('', link)
    if (/^https?:/.test(target)) return false
    const tp = target === './' ? '' : target
    return tp === current || (tp !== '' && current.startsWith(tp))
  }
  const item = (n) => {
    let kids = n.children
    if (kids === 'auto' || kids === true) kids = ctx.publicGalleries.map((g) => ({ label: g.title, link: `galleries/${g.slug}` }))
    const ext = /^https?:/i.test(n.link || '')
    const a = h`<a href="${href(root, n.link)}"${ext ? raw(' target="_blank" rel="noopener"') : ''}${isActive(n.link) ? raw(' aria-current="page"') : ''}>${n.label}</a>`
    if (Array.isArray(kids) && kids.length) {
      return h`<li class="has-sub">${a}<button class="sub-toggle" type="button" aria-expanded="false" aria-label="${n.label}: ${t('menu')}"></button><ul class="sub">${kids.map(item)}</ul></li>`
    }
    return h`<li>${a}</li>`
  }
  return h`<ul>${(ctx.site.nav || []).map(item)}</ul>`
}

function brandHtml(ctx, root) {
  const { site } = ctx
  const text = site.logo?.text || site.title
  if (ctx.logoFile) {
    const hgt = Number(site.logo?.height) || 44
    return h`<a class="brand brand--image" href="${root || './'}"><img src="${root}${ctx.logoFile}" alt="${text}" style="height:${hgt}px;width:auto"></a>`
  }
  return h`<a class="brand" href="${root || './'}">${text}</a>`
}

export function footerHtml(ctx, root) {
  const { site } = ctx
  const txt = String(site.footer?.text ?? '').replace('{year}', ctx.year).replace('{title}', site.title)
  return h`<footer class="site-footer"><div class="wrap">
    ${socialLinks(ctx).length ? h`<ul class="social">${socialLinks(ctx).map((s) => h`<li><a href="${s.url}" target="_blank" rel="me noopener">${s.label}</a></li>`)}</ul>` : ''}
    <p class="copy">${txt}</p></div></footer>`
}

/** Full HTML document. page = { path, title, description, image, type, noindex, jsonld, bodyClass, scripts } */
export function renderShell(ctx, page, body) {
  const { site, theme, design, t } = ctx
  const depth = page.path ? page.path.split('/').filter(Boolean).length : 0
  const root = page.root ?? '../'.repeat(depth)
  const title = page.path === '' && !page.title ? (site.tagline ? `${site.title} — ${site.tagline}` : site.title) : `${page.title} — ${site.title}`
  const desc = page.description || site.description || site.tagline || ''
  const abs = (rel) => (ctx.siteUrl ? ctx.siteUrl + rel : null)
  const canonical = abs(page.path)
  const ogImg = page.image || ctx.defaultOg
  const social = socialLinks(ctx)
  const optAttrs = Object.entries(design.options).map(([k, v]) => `data-o-${k.toLowerCase()}="${esc(v)}"`).join(' ')
  const noindex = page.noindex || site.seo?.noindex

  const ld = (page.jsonld || []).map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n')

  const head = h`<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
${desc ? h`<meta name="description" content="${desc}">` : ''}
${noindex ? raw('<meta name="robots" content="noindex, nofollow">') : raw('<meta name="robots" content="index, follow, max-image-preview:large">')}
<meta name="theme-color" content="${design.colors.bg}">
${canonical && !page.noindex ? h`<link rel="canonical" href="${canonical}">` : ''}
<link rel="icon" href="${root}${ctx.faviconFile}">
<link rel="apple-touch-icon" href="${root}apple-touch-icon.png">
<meta property="og:site_name" content="${site.title}">
<meta property="og:type" content="${page.type || 'website'}">
<meta property="og:title" content="${page.path === '' ? site.title : page.title}">
${desc ? h`<meta property="og:description" content="${desc}">` : ''}
${canonical ? h`<meta property="og:url" content="${canonical}">` : ''}
${ogImg && abs(ogImg) ? h`<meta property="og:image" content="${abs(ogImg)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` : ''}
<meta name="twitter:card" content="${ogImg && abs(ogImg) ? 'summary_large_image' : 'summary'}">
${site.seo?.twitter ? h`<meta name="twitter:site" content="${site.seo.twitter}">` : ''}
${ogImg && abs(ogImg) ? h`<meta name="twitter:image" content="${abs(ogImg)}">` : ''}
<link rel="preload" href="${root}${ctx.cssFile}" as="style">
${ctx.preloadFonts.map((f) => h`<link rel="preload" href="${root}${f}" as="font" type="font/woff2" crossorigin>`)}
<link rel="stylesheet" href="${root}${ctx.cssFile}">
${raw(ld)}
${ctx.dev ? raw('<script src="/__reload.js"></script>') : ''}`

  const header = h`<header class="site-header"><div class="header-inner">
  ${brandHtml(ctx, root)}
  <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav"><span class="sr-only">${t('menu')}</span><i></i><i></i></button>
  <nav id="site-nav" class="site-nav" aria-label="Main">${navHtml(ctx, root, page.path)}
    ${social.length ? h`<ul class="social social--nav">${social.map((s) => h`<li><a href="${s.url}" target="_blank" rel="me noopener">${s.label}</a></li>`)}</ul>` : ''}
  </nav></div></header>`

  const scripts = [`${root}assets/site.js`, ...(page.scripts || []).map((s) => root + s)]
  return '<!doctype html>\n' + S(h`<html lang="${site.language}" data-theme="${theme.id}" ${raw(optAttrs)}>
<head>${head}</head>
<body class="${page.bodyClass || ''}" data-labels="${JSON.stringify({ prev: t('prev'), next: t('next'), close: t('close'), openPhoto: t('openPhoto'), downloadPhoto: t('downloadPhoto') })}">
<a class="skip" href="#main">${t('skip')}</a>
${header}
<main id="main">${body}</main>
${footerHtml(ctx, root)}
${scripts.map((s) => h`<script src="${s}" defer></script>`)}
</body></html>`)
}

/** All CSS variables for the chosen colours/fonts/options */
export function cssVars(ctx) {
  const { colors, fonts, options } = ctx.design
  let v = `:root{--bg:${colors.bg};--fg:${colors.fg};--accent:${colors.accent};--on-accent:${contrastColor(colors.accent)};` +
    `--font-heading:${fontStack(fonts.heading)};--font-body:${fontStack(fonts.body)};`
  for (const o of ctx.theme.options || []) {
    const val = options[o.key]
    if (o.type === 'range') v += `--o-${o.key}:${val}${o.unit || ''};`
  }
  return v + '}\n'
}
