// Reads everything in /content and /themes and turns it into plain objects.
import fs from 'node:fs'
import path from 'node:path'
import { CONTENT, THEMES, IMAGE_EXT, deepMerge, exists, naturalSort, parseFrontMatter, readText, readYaml, slugify, warn } from './util.js'

export const SITE_DEFAULTS = {
  title: 'My Portfolio',
  tagline: '',
  description: '',
  language: 'en',
  url: '',
  theme: 'atelier',
  design: {},
  logo: { text: '', image: '' },
  nav: [
    { label: 'Home', link: '' },
    { label: 'Portfolio', link: 'galleries' },
    { label: 'About', link: 'about' },
    { label: 'Contact', link: 'contact' }
  ],
  social: {},
  contact: { email: '', phone: '', location: '', whatsapp: '', form: 'mailto', form_endpoint: '', form_hidden: {}, topics: [], show_date: true, show_phone: false },
  home: { sections: [] },
  galleries: { title: 'Portfolio', intro: '' },
  footer: { text: '© {year} {title}' },
  seo: { image: '', twitter: '', noindex: false },
  images: { quality: 78, widths: [480, 960, 1600, 2400] },
  labels: {}
}

export function loadSite() {
  const raw = readYaml(path.join(CONTENT, 'site.yml'), null)
  if (!raw) throw new Error('content/site.yml not found. Is this the right folder?')
  const site = deepMerge(SITE_DEFAULTS, raw)
  if (!Array.isArray(site.nav)) site.nav = []
  if (!Array.isArray(site.home?.sections)) site.home = { ...site.home, sections: [] }
  return site
}

// ───────────────────────── themes ──────────────────────────────────────────
export function listThemes() {
  return fs.readdirSync(THEMES, { withFileTypes: true })
    .filter((d) => d.isDirectory() && exists(path.join(THEMES, d.name, 'theme.json')))
    .map((d) => loadTheme(d.name))
}

export function loadTheme(id) {
  const dir = path.join(THEMES, id)
  if (!exists(path.join(dir, 'theme.json'))) {
    const all = fs.readdirSync(THEMES, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
    throw new Error(`Unknown theme "${id}". Available themes: ${all.join(', ')}`)
  }
  const meta = JSON.parse(readText(path.join(dir, 'theme.json')))
  return { ...meta, id, dir, css: readText(path.join(dir, 'style.css')) }
}

/** theme defaults + the visitor's overrides for THIS theme (overrides of other themes are kept untouched) */
export function resolveDesign(site, theme) {
  const o = site.design?.[theme.id] || {}
  const options = {}
  for (const opt of theme.options || []) options[opt.key] = o.options?.[opt.key] ?? opt.default
  return {
    colors: { ...theme.defaults.colors, ...(o.colors || {}) },
    fonts: { ...theme.defaults.fonts, ...(o.fonts || {}) },
    options
  }
}

// ───────────────────────── galleries ───────────────────────────────────────
export function loadGalleries() {
  const root = path.join(CONTENT, 'galleries')
  if (!exists(root)) return []
  const out = []
  for (const d of fs.readdirSync(root, { withFileTypes: true })) {
    if (!d.isDirectory() || d.name.startsWith('.') || d.name.startsWith('_')) continue
    const dir = path.join(root, d.name)
    const cfg = readYaml(path.join(dir, 'gallery.yml'), {})
    const slug = slugify(d.name)
    const files = fs.readdirSync(dir).filter((f) => IMAGE_EXT.test(f) && !f.startsWith('.')).sort(naturalSort)

    // photos: the order/captions listed in gallery.yml first, then any new files (alphabetical)
    const listed = []
    for (const p of cfg.photos || []) {
      const e = typeof p === 'string' ? { file: p } : p
      if (!e?.file) continue
      if (!files.includes(e.file)) { warn(`gallery "${d.name}": ${e.file} is listed in gallery.yml but the file does not exist`); continue }
      listed.push(e)
    }
    const seen = new Set(listed.map((e) => e.file))
    for (const f of files) if (!seen.has(f)) listed.push({ file: f })
    const photos = listed.filter((e) => !e.hidden).map((e) => ({
      file: e.file, ref: `galleries/${d.name}/${e.file}`, caption: e.caption || '', alt: e.alt || e.caption || '',
      name: e.file.replace(/\.[^.]+$/, ''),                                          // file name without extension (used for the saved file)
      download: /^https?:\/\//i.test(String(e.download || '')) ? String(e.download) : '' // optional own link (e.g. Google Drive) for this photo
    }))

    const isPrivate = cfg.visibility === 'private' || cfg.private === true
    out.push({
      slug, dirName: d.name,
      title: cfg.title || d.name.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      description: cfg.description || '',
      date: cfg.date ? String(cfg.date).slice(0, 10) : '',
      location: cfg.location || '',
      layout: cfg.layout || '',               // empty → theme default
      columns: Number(cfg.columns) || 0,
      ratio: cfg.grid_ratio || '',
      captions: cfg.captions || '',           // lightbox | below | none
      cover: cfg.cover && files.includes(cfg.cover) ? cfg.cover : photos[0]?.file || '',
      order: cfg.order == null ? null : Number(cfg.order),
      featured: cfg.featured !== false,
      private: isPrivate,
      photo_downloads: cfg.photo_downloads === true,  // show a download button for single photos in the lightbox
      show_title: cfg.show_title === true,    // private galleries: show the real title on the password page (default: hidden until unlocked)
      password: cfg.password ? String(cfg.password) : '',
      download: cfg.download || '',
      download_label: cfg.download_label || '',
      message: cfg.message || '',
      photos
    })
  }
  // order: explicit `order` first (ascending), others newest date first, then by title
  out.sort((a, b) => {
    if (a.order != null && b.order != null) return a.order - b.order
    if (a.order != null) return -1
    if (b.order != null) return 1
    return (b.date || '').localeCompare(a.date || '') || naturalSort(a.title, b.title)
  })
  return out
}

// ───────────────────────── pages & journal ─────────────────────────────────
export function loadPages() {
  const dir = path.join(CONTENT, 'pages')
  if (!exists(dir)) return []
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort().map((f) => {
    const slug = slugify(f.replace(/\.md$/, ''))
    const { data, body } = parseFrontMatter(readText(path.join(dir, f)))
    return { slug, file: f, title: data.title || slug, type: data.type || 'text', description: data.description || '', image: data.image || '', front: data, body }
  })
}

export function loadPosts() {
  const dir = path.join(CONTENT, 'journal')
  if (!exists(dir)) return []
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md') && !f.startsWith('_')).map((f) => {
    const slug = slugify(f.replace(/\.md$/, ''))
    const { data, body } = parseFrontMatter(readText(path.join(dir, f)))
    return { slug, file: f, title: data.title || slug, date: data.date ? String(data.date).slice(0, 10) : '', cover: data.cover || '', excerpt: data.excerpt || '', draft: !!data.draft, body }
  }).filter((p) => !p.draft).sort((a, b) => b.date.localeCompare(a.date))
}
