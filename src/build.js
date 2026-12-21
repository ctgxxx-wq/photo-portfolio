// The site generator. `npm run build` → dist/   (the Studio calls build() too, for the live preview)
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { CONTENT, ROOT, ensureDir, exists, log, slugify, warn, writeFile, sha1, h, S } from './util.js'
import { loadSite, loadTheme, resolveDesign, loadGalleries, loadPages, loadPosts } from './config.js'
import { createImages } from './images.js'
import { fontFaces, FONTS } from './fonts.js'
import { renderMarkdown } from './markdown.js'
import { renderShell, cssVars, makeT, picture, socialLinks } from './render/common.js'
import { renderSections } from './render/sections.js'
import { publicGalleryPage, privateGalleryPage } from './render/gallery.js'
import { galleriesIndex, renderPage, renderPost, notFound } from './render/pages.js'

function detectUrl(site) {
  if (site.url) return String(site.url).replace(/\/*$/, '/')
  const cname = path.join(CONTENT, 'CNAME')
  if (exists(cname)) return `https://${fs.readFileSync(cname, 'utf8').trim()}/`
  const repo = process.env.GITHUB_REPOSITORY
  if (repo) {
    const [owner, name] = repo.split('/')
    return name.toLowerCase() === `${owner}.github.io`.toLowerCase() ? `https://${owner}.github.io/` : `https://${owner}.github.io/${name}/`
  }
  return ''
}

const minifyCss = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, ' ').replace(/\s*([{};])\s*/g, '$1').replace(/\s{2,}/g, ' ')

export async function build({ outDir = path.join(ROOT, 'dist'), dev = false } = {}) {
  const t0 = Date.now()
  const site = loadSite()
  const theme = loadTheme(site.theme)
  const design = resolveDesign(site, theme)
  const all = loadGalleries()
  const publicGalleries = all.filter((g) => !g.private)
  const privateGalleries = all.filter((g) => g.private)
  const pages = loadPages()
  const posts = loadPosts()
  const siteUrl = detectUrl(site)
  const basePath = siteUrl ? new URL(siteUrl).pathname : '/'

  // clean output (dev keeps the content-addressed img/ and fonts/ folders for speed)
  ensureDir(outDir)
  for (const f of fs.readdirSync(outDir)) {
    if (dev && (f === 'img' || f === 'fonts')) continue
    fs.rmSync(path.join(outDir, f), { recursive: true, force: true })
  }

  const images = createImages({ outDir, quality: site.images.quality, widths: site.images.widths })
  const ctx = {
    site, theme, design, siteUrl, basePath, dev, images, year: new Date().getFullYear(),
    galleries: all, publicGalleries, privateGalleries, pages, posts, t: makeT(site),
    imgOf: (ref) => images.get(ref),
    md: (src, root, dirs = []) => renderMarkdown(src, { images, dirs: [...dirs, ''], root, picture }),
    preloadFonts: []
  }

  // ── logo, favicon
  const logoRef = site.logo?.image
  if (logoRef && exists(path.join(CONTENT, logoRef))) {
    ctx.logoFile = `assets/logo${path.extname(logoRef).toLowerCase()}`
    ensureDir(path.join(outDir, 'assets'))
    fs.copyFileSync(path.join(CONTENT, logoRef), path.join(outDir, ctx.logoFile))
  } else if (logoRef) warn(`logo.image "${logoRef}" not found in content/`)
  await makeIcons(ctx, outDir)

  // ── css + js
  const usedFonts = [design.fonts.heading, design.fonts.body]
  const css = minifyCss(fontFaces(usedFonts, outDir) + cssVars(ctx) + fs.readFileSync(path.join(ROOT, 'src/client/base.css'), 'utf8') + '\n' + theme.css)
  ctx.cssFile = `assets/style.${sha1(css).slice(0, 8)}.css`
  writeFile(path.join(outDir, ctx.cssFile), css)
  for (const f of ['site.js', 'vault.js']) fs.copyFileSync(path.join(ROOT, 'src/client', f), path.join(outDir, 'assets', f))
  ctx.preloadFonts = usedFonts.map((id) => `fonts/${id}/${id}-latin-400-normal.woff2`).filter((f, i, a) => a.indexOf(f) === i && exists(path.join(outDir, f)))

  // ── default social-share image
  const homeSections = site.home.sections.length ? site.home.sections : defaultHome(publicGalleries)
  const heroRef = [].concat(homeSections.find((s) => s.type === 'hero')?.images || homeSections.find((s) => s.type === 'hero')?.image || [])[0]
  const ogRef = site.seo.image || heroRef || (publicGalleries[0] && publicGalleries[0].cover && `galleries/${publicGalleries[0].dirName}/${publicGalleries[0].cover}`)
  ctx.defaultOg = ogRef && exists(path.join(CONTENT, ogRef)) ? await images.og(ogRef) : null

  // ── pages
  const written = []
  const emit = (page, extra = {}) => {
    const html = renderShell(ctx, { ...page, ...extra }, page.body)
    const file = page.file || path.posix.join(page.path, 'index.html')
    writeFile(path.join(outDir, file), html)
    written.push(page)
  }

  // home
  const sections = await renderSections(ctx, '', homeSections)
  const firstHero = homeSections[0]?.type === 'hero' && homeSections[0].title
  const sameAsUrls = socialLinks(ctx).map((s) => s.url)
  emit({
    path: '', title: '', description: site.description || site.tagline, image: ctx.defaultOg, bodyClass: homeSections[0]?.type === 'hero' ? 'is-home has-hero' : 'is-home',
    body: h`${firstHero ? '' : h`<h1 class="sr-only">${site.title}</h1>`}${sections}`,
    jsonld: [{ '@context': 'https://schema.org', '@type': 'Organization', name: site.title, url: siteUrl || undefined, description: site.description || undefined, email: site.contact.email || undefined, sameAs: sameAsUrls.length ? sameAsUrls : undefined, logo: ctx.logoFile && siteUrl ? siteUrl + ctx.logoFile : undefined }]
  })

  emit(await galleriesIndex(ctx))
  for (const [i, g] of publicGalleries.entries()) emit(await publicGalleryPage(ctx, g, i))
  for (const p of pages) emit(await renderPage(ctx, p))
  for (const post of posts) emit(await renderPost(ctx, post))
  for (const g of privateGalleries) {
    const page = await privateGalleryPage(ctx, g, outDir)
    emit(page)
    written.pop() // private pages never go into the sitemap
  }
  const nf = notFound(ctx)
  writeFile(path.join(outDir, '404.html'), renderShell(ctx, { ...nf, root: basePath }, nf.body))

  // ── seo files, github pages helpers
  const today = new Date().toISOString().slice(0, 10)
  if (siteUrl) {
    const urls = written.map((p) => `  <url><loc>${siteUrl}${p.path}</loc><lastmod>${today}</lastmod></url>`).join('\n')
    writeFile(path.join(outDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`)
  }
  writeFile(path.join(outDir, 'robots.txt'), `User-agent: *\n${site.seo.noindex ? 'Disallow: /' : 'Allow: /'}\n${siteUrl ? `\nSitemap: ${siteUrl}sitemap.xml\n` : ''}`)
  writeFile(path.join(outDir, '.nojekyll'), '')
  if (exists(path.join(CONTENT, 'CNAME'))) fs.copyFileSync(path.join(CONTENT, 'CNAME'), path.join(outDir, 'CNAME'))

  // ── navigation sanity check
  const known = new Set(['', ...written.map((p) => p.path.replace(/\/$/, ''))])
  const checkNav = (items = []) => items.forEach((n) => {
    const l = String(n.link ?? '').replace(/^\/+|\/+$/g, '')
    if (!/^([a-z][a-z0-9+.-]*:|#)/i.test(l) && l !== 'home' && !known.has(l)) warn(`Menu item "${n.label}" links to "${n.link}" but there is no such page. (Pages: ${[...known].filter(Boolean).slice(0, 8).join(', ')}…)`)
    if (Array.isArray(n.children)) checkNav(n.children)
  })
  checkNav(site.nav)

  // ── hosting-safety reminder
  let demoNames = []
  try { demoNames = JSON.parse(fs.readFileSync(path.join(CONTENT, '.demo-content.json'), 'utf8')).galleries || [] } catch { /* no demo marker: fine */ }
  const realPrivate = privateGalleries.filter((g) => !demoNames.includes(g.dirName))
  if (privateGalleries.length && !realPrivate.length && process.env.REPO_IS_PRIVATE === 'false') {
    log('ℹ️  The demo client gallery is still included (its password is public in this template). Fine for trying things out — remove it with  npm run fresh  before you create real client galleries.')
  } else if (privateGalleries.length && process.env.REPO_IS_PRIVATE === 'false') {
    warn('This repository is PUBLIC but contains private client galleries. The published site is encrypted, but anyone can read the original photos, passwords and Drive links in the repository itself. Make the repository private (see README → "Private client galleries").')
  }

  log(`✔ Built ${written.length} pages, ${all.reduce((n, g) => n + g.photos.length, 0)} photos (${privateGalleries.length} private galleries) in ${((Date.now() - t0) / 1000).toFixed(1)}s → ${path.relative(ROOT, outDir) || '.'}`)
  return { pages: written.length, ctx }
}

function defaultHome(galleries) {
  const g = galleries[0]
  return [
    ...(g?.cover ? [{ type: 'hero', images: [`galleries/${g.dirName}/${g.cover}`], title: '', height: 'tall' }] : []),
    { type: 'galleries', title: 'Portfolio' }
  ]
}

async function makeIcons(ctx, outDir) {
  const { site, design } = ctx
  const custom = ['favicon.svg', 'favicon.png', 'favicon.ico'].map((f) => path.join(CONTENT, 'media', f)).find(exists)
  let svg = null
  if (custom) {
    ctx.faviconFile = 'favicon' + path.extname(custom)
    fs.copyFileSync(custom, path.join(outDir, ctx.faviconFile))
  } else {
    const letters = (site.logo?.text || site.title || '•').replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '•'
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${design.colors.accent}"/><text x="32" y="43" text-anchor="middle" font-family="Georgia,serif" font-size="${letters.length > 1 ? 28 : 34}" font-weight="600" fill="${design.colors.bg}">${letters}</text></svg>`
    ctx.faviconFile = 'favicon.svg'
    fs.writeFileSync(path.join(outDir, 'favicon.svg'), svg)
  }
  try {
    const src = custom && !custom.endsWith('.ico') ? custom : svg ? Buffer.from(svg) : null
    if (src) await sharp(src, { density: 300 }).resize(180, 180, { fit: 'contain', background: design.colors.bg }).png().toFile(path.join(outDir, 'apple-touch-icon.png'))
    else fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), '')
  } catch (e) { warn(`Could not create apple-touch-icon: ${e.message}`) }
}
