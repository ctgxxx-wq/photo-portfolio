// Studio — a tiny no-build editor. Every change is saved to your content files immediately;
// the live preview rebuilds and reloads by itself.
const $ = (s, r = document) => r.querySelector(s)

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue
    if (k === 'class') e.className = v
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
    else if (k === 'value') e.value = v
    else if (k === 'checked') e.checked = v
    else e.setAttribute(k, v === true ? '' : v)
  }
  for (const kid of kids.flat(9)) { if (kid == null || kid === false) continue; e.append(kid.nodeType ? kid : document.createTextNode(kid)) }
  return e
}

async function api(method, path, body, raw) {
  const r = await fetch(path, { method, headers: { 'x-studio': '1', ...(body && !raw ? { 'content-type': 'application/json' } : {}) }, body: raw ? body : body ? JSON.stringify(body) : undefined })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || r.statusText)
  return j
}

/** debounced saver that can be flushed before a reload */
const savers = new Set()
function saver(fn, ms = 350) {
  let t = null
  const run = async () => { clearTimeout(t); t = null; try { await fn() } catch (e) { toast(e.message, true) } }
  const f = () => { clearTimeout(t); t = setTimeout(run, ms) }
  f.flush = () => (t ? run() : Promise.resolve())
  savers.add(f)
  return f
}
const flushAll = () => Promise.all([...savers].map((s) => s.flush()))

function toast(msg, bad) {
  const t = h('div', { style: `position:fixed;bottom:18px;left:50%;transform:translateX(-50%);background:${bad ? '#b3261e' : '#1c1c1a'};color:#fff;padding:9px 16px;border-radius:10px;z-index:99;max-width:80vw` }, msg)
  document.body.append(t); setTimeout(() => t.remove(), bad ? 6000 : 2200)
}

const S = {}
let tab = 'design'
let sub = null // { kind: 'gallery'|'page'|'post', id }
const frame = $('#preview')

async function load() {
  await flushAll()
  Object.assign(S, await api('GET', '/__api/state'))
  S.site.design ||= {}
}

// ───────────────────────── tiny data helpers ───────────────────────────────
function getIn(o, path) { return path.reduce((a, k) => (a == null ? a : a[k]), o) }
function setIn(o, path, v) {
  let c = o
  path.slice(0, -1).forEach((k) => { if (c[k] == null || typeof c[k] !== 'object') c[k] = {}; c = c[k] })
  if (v === undefined) delete c[path.at(-1)]; else c[path.at(-1)] = v
}
const theme = () => S.themes.find((t) => t.id === (S.site.theme || 'atelier')) || S.themes[0]
const slugOf = (dir) => dir.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const thumb = (ref, w = 240) => `/__thumb?path=${encodeURIComponent(ref)}&w=${w}`

const saveSite = saver(() => api('PUT', '/__api/site', S.site))

// ───────────────────────── form fields ─────────────────────────────────────
const row = (label, input, hint) => h('label', { class: 'f' }, h('span', {}, label), input, hint && h('small', {}, hint))
const text = (label, get, set, o = {}) => {
  const el = o.multiline ? h('textarea', { rows: o.rows || 4, placeholder: o.placeholder }) : h('input', { type: o.type || 'text', placeholder: o.placeholder })
  el.value = get() ?? ''
  el.addEventListener('input', () => set(el.value))
  return row(label, el, o.hint)
}
const select = (label, options, get, set, hint) => {
  const el = h('select', {}, options.map(([v, l]) => h('option', { value: v }, l)))
  el.value = get() ?? options[0][0]
  el.addEventListener('change', () => set(el.value))
  return row(label, el, hint)
}
const toggle = (label, get, set) => {
  const el = h('input', { type: 'checkbox', checked: !!get() })
  el.addEventListener('change', () => set(el.checked))
  return h('label', { class: 'f check' }, el, h('span', {}, label))
}
const range = (label, o, get, set) => {
  const v = h('b', { class: 'rv' }, `${get()}${o.unit || ''}`)
  const el = h('input', { type: 'range', min: o.min, max: o.max, step: o.step || 1 })
  el.value = get()
  el.addEventListener('input', () => { v.textContent = `${el.value}${o.unit || ''}`; set(Number(el.value)) })
  return h('label', { class: 'f range' }, h('span', {}, label, v), el)
}
const color = (label, get, set) => {
  const el = h('input', { type: 'color' })
  el.value = get()
  el.addEventListener('input', () => set(el.value))
  return row(label, el)
}

/** bindings for site.yml paths */
const P = (path) => [() => getIn(S.site, path), (v) => { setIn(S.site, path, v); saveSite() }]
const T = (label, path, o) => text(label, ...P(path), o)

function imageField(label, get, set) {
  const wrap = h('div', { class: 'f' }, h('span', {}, label))
  const draw = () => {
    wrap.querySelector('.imgfield')?.remove()
    const v = get()
    wrap.append(h('div', { class: 'imgfield' },
      v ? h('div', { class: 'th' }, h('img', { src: thumb(v, 160), alt: '' })) : h('div', { class: 'empty' }, '＋'),
      h('button', { class: 'secondary', type: 'button', onclick: async () => { const r = await pickImage(v); if (r) { set(r); draw() } } }, v ? 'Change' : 'Choose image'),
      v && h('button', { class: 'link', type: 'button', onclick: () => { set(''); draw() } }, 'Remove')))
  }
  draw()
  return wrap
}

/** list of images (hero, featured …) */
function imageList(arr, save) {
  const box = h('div')
  const draw = () => {
    box.replaceChildren(
      h('div', { class: 'thumbs' }, arr.map((e, i) => {
        const ref = typeof e === 'string' ? e : e.image
        return h('div', { class: 'th', title: ref },
          h('img', { src: thumb(ref, 200), alt: '' }),
          h('button', { class: 'x', type: 'button', title: 'Remove', onclick: () => { arr.splice(i, 1); save(); draw() } }, '×'),
          i > 0 && h('button', { class: 'x', type: 'button', style: 'right:auto;left:3px', title: 'Move earlier', onclick: () => { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); save(); draw() } }, '‹'))
      })),
      h('p', {}, h('button', { class: 'secondary', type: 'button', onclick: async () => { const r = await pickImage(); if (r) { arr.push(r); save(); draw() } } }, '＋ Add image')))
  }
  draw()
  return box
}

async function pickImage(current) {
  return new Promise((resolve) => {
    const modal = $('#modal')
    const done = (v) => { modal.hidden = true; modal.replaceChildren(); resolve(v) }
    let filter = 'all'
    const body = h('div', { class: 'body' })
    const sel = h('select', { onchange: () => { filter = sel.value; draw() } },
      h('option', { value: 'all' }, 'All images'), h('option', { value: 'media' }, 'Media library'),
      ...S.galleries.map((g) => h('option', { value: `galleries/${g.dirName}/` }, `Gallery: ${g.config.title || g.dirName}`)))
    const draw = () => {
      const list = S.images.filter((r) => filter === 'all' || (filter === 'media' ? r.startsWith('media/') : r.startsWith(filter)))
      body.replaceChildren(h('div', { class: 'thumbs' }, list.map((r) => h('div', { class: `th${r === current ? ' sel' : ''}`, title: r, onclick: () => done(r) }, h('img', { src: thumb(r, 280), loading: 'lazy', alt: '' })))),
        !list.length && h('p', { class: 'hint' }, 'No images here yet. Upload one with the button above.'))
    }
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
      const f = file.files[0]; if (!f) return
      await upload('media', [f]); await load(); filter = 'media'; sel.value = 'media'; draw()
    } })
    modal.replaceChildren(h('div', { class: 'box' },
      h('header', {}, h('strong', {}, 'Choose an image'), sel, file, h('button', { class: 'secondary', onclick: () => file.click() }, 'Upload new…'), h('button', { class: 'secondary', onclick: () => done(null) }, 'Cancel')), body))
    modal.hidden = false
    modal.onclick = (e) => { if (e.target === modal) done(null) }
    draw()
  })
}

async function upload(dir, files, onProgress) {
  let n = 0
  for (const f of files) {
    if (!/^image\//.test(f.type) && !/\.(jpe?g|png|webp|avif|tiff?|gif)$/i.test(f.name)) { toast(`${f.name}: not an image`, true); continue }
    onProgress?.(++n, files.length, f.name)
    await api('POST', `/__api/upload?dir=${encodeURIComponent(dir)}&name=${encodeURIComponent(f.name)}`, f, true)
  }
}

// ───────────────────────── list editor (menu items, sections …) ────────────
function reorder(arr, i, d, after) {
  const j = i + d
  if (j < 0 || j >= arr.length) return
  arr.splice(j, 0, arr.splice(i, 1)[0]); after()
}

// ───────────────────────── panels ──────────────────────────────────────────
const TABS = [['design', 'Design'], ['site', 'Site'], ['menu', 'Menu'], ['home', 'Home'], ['pages', 'Pages'], ['galleries', 'Galleries'], ['publish', 'Publish']]

function renderTabs() {
  $('#tabs').replaceChildren(...TABS.map(([id, label]) => h('button', { class: tab === id ? 'on' : '', onclick: () => { tab = id; sub = null; render() } }, label)))
}

function render() {
  renderTabs()
  const panel = $('#panel')
  const scroll = panel.scrollTop
  panel.replaceChildren(({ design, site: sitePanel, menu, home, pages, galleries, publish }[tab])())
  panel.scrollTop = scroll
}

// ── Design
function design() {
  const th = theme()
  const dpath = ['design', th.id]
  const cur = (p, fallback) => getIn(S.site, [...dpath, ...p]) ?? fallback
  const setD = (p) => (v) => { setIn(S.site, [...dpath, ...p], v); saveSite() }
  setPreview('/')
  const palettes = h('div', { class: 'palettes' }, th.palettes.map((p) => h('button', { class: 'pal', title: p.name, onclick: () => { setIn(S.site, [...dpath, 'colors'], { ...p.colors }); saveSite(); render() } },
    h('span', {}, Object.values(p.colors).map((c) => h('i', { style: `background:${c}` }))), h('small', {}, p.name))))
  const fonts = (kind) => S.fonts.filter((f) => f.kind === kind).map((f) => [f.id, f.label])
  const fontOpts = [...fonts('serif').map(([v, l]) => [v, `${l} (serif)`]), ...fonts('sans').map(([v, l]) => [v, `${l} (sans)`])]
  return h('div', {},
    h('h2', {}, 'Template'),
    h('div', { class: 'themes' }, S.themes.map((t) => h('button', { class: `theme${t.id === th.id ? ' on' : ''}`, onclick: () => { S.site.theme = t.id; saveSite(); render() } },
      h('div', { class: 'sw' }, Object.values(t.defaults.colors).map((c) => h('i', { style: `background:${c}` }))), h('b', {}, t.name), h('small', {}, t.description)))),
    h('p', { class: 'hint' }, 'Switching template keeps all your photos, texts and pages. Colours and fonts are remembered for each template.'),
    h('h3', {}, 'Colour palettes'), palettes,
    h('h3', {}, 'Colours'),
    h('div', { class: 'colors' },
      color('Background', () => cur(['colors', 'bg'], th.defaults.colors.bg), setD(['colors', 'bg'])),
      color('Text', () => cur(['colors', 'fg'], th.defaults.colors.fg), setD(['colors', 'fg'])),
      color('Accent', () => cur(['colors', 'accent'], th.defaults.colors.accent), setD(['colors', 'accent']))),
    h('h3', {}, 'Fonts'),
    select('Headings', fontOpts, () => cur(['fonts', 'heading'], th.defaults.fonts.heading), setD(['fonts', 'heading'])),
    select('Text', fontOpts, () => cur(['fonts', 'body'], th.defaults.fonts.body), setD(['fonts', 'body'])),
    h('h3', {}, `${th.name} options`),
    th.options.map((o) => o.type === 'range'
      ? range(o.label, o, () => cur(['options', o.key], o.default), setD(['options', o.key]))
      : select(o.label, o.choices, () => cur(['options', o.key], o.default), setD(['options', o.key]))),
    h('p', {}, h('button', { class: 'secondary', onclick: () => { if (confirm('Reset colours, fonts and options of this template to its defaults?')) { setIn(S.site, dpath, {}); saveSite(); render() } } }, 'Reset this template to defaults')))
}

// ── Site
function sitePanel() {
  setPreview('/')
  const langs = [['en', 'English'], ['de', 'Deutsch'], ['fr', 'Français'], ['es', 'Español'], ['it', 'Italiano'], ['nl', 'Nederlands'], ['pt', 'Português'], ['pl', 'Polski'], ['sv', 'Svenska'], ['da', 'Dansk']]
  const social = ['instagram', 'facebook', 'pinterest', 'youtube', 'vimeo', 'tiktok', 'linkedin', 'behance']
  return h('div', {},
    h('h2', {}, 'Your site'),
    T('Site title', ['title'], { hint: 'Browser tab, Google results and share previews' }),
    T('Tagline', ['tagline']),
    T('Description (for Google & sharing)', ['description'], { multiline: true, rows: 3 }),
    select('Language', langs, ...P(['language'])),
    h('h3', {}, 'Logo'),
    T('Logo text', ['logo', 'text'], { hint: 'Shown when there is no logo image' }),
    imageField('Logo image (optional, SVG or PNG works best)', ...P(['logo', 'image'])),
    h('h3', {}, 'Social links'),
    social.map((s) => T(s[0].toUpperCase() + s.slice(1), ['social', s], { placeholder: 'https://…' })),
    h('h3', {}, 'Contact'),
    T('Email', ['contact', 'email']), T('Phone', ['contact', 'phone']), T('WhatsApp number', ['contact', 'whatsapp'], { placeholder: '+49…' }),
    T('Location line', ['contact', 'location']),
    select('Contact form sends via', [['mailto', "Visitor's email app (free, no service)"], ['endpoint', 'Form service (Web3Forms, Formspree…)']], ...P(['contact', 'form'])),
    T('Form service address', ['contact', 'form_endpoint'], { placeholder: 'https://api.web3forms.com/submit' }),
    text('Topics in the form (comma separated)', () => (S.site.contact?.topics || []).join(', '), (v) => { setIn(S.site, ['contact', 'topics'], v.split(',').map((x) => x.trim()).filter(Boolean)); saveSite() }),
    h('h3', {}, 'Footer & sharing'),
    T('Footer text', ['footer', 'text'], { hint: '{year} and {title} are replaced automatically' }),
    imageField('Share-preview image', ...P(['seo', 'image'])),
    T('Own domain (optional)', ['url'], { placeholder: 'https://www.yourname.com', hint: 'Leave empty on github.io — detected automatically' }))
}

// ── Menu
function knownLinks() {
  return [['', 'Home'], ['galleries', 'Portfolio overview'], ...S.pages.map((p) => [p.slug, p.front.title || p.slug]),
    ...S.galleries.filter((g) => g.config.visibility !== 'private').map((g) => [`galleries/${g.slug}`, `Gallery: ${g.config.title || g.dirName}`])]
}
function menu() {
  setPreview('/')
  const nav = (S.site.nav ||= [])
  const links = knownLinks()
  const dl = h('datalist', { id: 'links' }, links.map(([v, l]) => h('option', { value: v }, l)))
  return h('div', {}, h('h2', {}, 'Menu'), h('p', { class: 'hint' }, 'The order here is the order on your site. For "Link" pick a page or paste a full https:// address.'), dl,
    nav.map((n, i) => h('div', { class: 'card' },
      h('header', {}, h('strong', {}, n.label || 'Item'), h('button', { class: 'mini', onclick: () => reorder(nav, i, -1, () => { saveSite(); render() }) }, '↑'), h('button', { class: 'mini', onclick: () => reorder(nav, i, 1, () => { saveSite(); render() }) }, '↓'),
        h('button', { class: 'mini danger', onclick: () => { nav.splice(i, 1); saveSite(); render() } }, '×')),
      h('div', { class: 'row' },
        text('Label', () => n.label, (v) => { n.label = v; saveSite() }),
        (() => { const el = text('Link', () => n.link ?? '', (v) => { n.link = v; saveSite() }); el.querySelector('input').setAttribute('list', 'links'); return el })()),
      toggle('Drop-down listing all public galleries', () => n.children === 'auto', (v) => { if (v) n.children = 'auto'; else delete n.children; saveSite() }))),
    h('button', { class: 'secondary', onclick: () => { nav.push({ label: 'New item', link: '' }); saveSite(); render() } }, '＋ Add menu item'))
}

// ── Home sections
const SECTION_LABEL = { hero: 'Hero (big picture)', galleries: 'Gallery cards', featured: 'Featured photos', text: 'Text + picture', testimonials: 'Testimonials', cta: 'Call to action', journal: 'Latest journal posts' }
function buttonFields(obj, key = 'button') {
  return h('div', { class: 'row' },
    text('Button text', () => obj[key]?.label ?? '', (v) => { (obj[key] ||= {}).label = v; saveSite() }),
    (() => { const el = text('Button link', () => obj[key]?.link ?? '', (v) => { (obj[key] ||= {}).link = v; saveSite() }); el.querySelector('input').setAttribute('list', 'links'); return el })())
}
function sectionBody(s) {
  const f = (label, key, o) => text(label, () => s[key] ?? '', (v) => { s[key] = v; saveSite() }, o)
  const opt = (label, key, options, d) => select(label, options, () => s[key] ?? d, (v) => { s[key] = v; saveSite() })
  switch (s.type) {
    case 'hero': {
      s.images ||= [].concat(s.image || []); delete s.image
      return [h('span', { class: 'hint' }, 'One image, or several for a slow cross-fade.'), imageList(s.images, saveSite), f('Headline', 'title'), f('Subtitle', 'subtitle'), buttonFields(s), opt('Height', 'height', [['full', 'Full screen'], ['tall', 'Tall'], ['medium', 'Medium']], 'full')]
    }
    case 'galleries': {
      const pub = S.galleries.filter((g) => g.config.visibility !== 'private')
      return [f('Title', 'title'), f('Intro', 'intro'), opt('Columns', 'columns', [[2, '2'], [3, '3'], [4, '4']], 3),
        toggle('Only show chosen galleries (otherwise all "featured" ones)', () => Array.isArray(s.galleries), (v) => { if (v) s.galleries = pub.map((g) => g.dirName); else delete s.galleries; saveSite(); render() }),
        Array.isArray(s.galleries) && pub.map((g) => toggle(g.config.title || g.dirName, () => s.galleries.includes(g.dirName) || s.galleries.includes(g.slug), (v) => {
          s.galleries = s.galleries.filter((x) => x !== g.dirName && x !== g.slug); if (v) s.galleries.push(g.dirName)
          s.galleries = pub.map((x) => x.dirName).filter((d) => s.galleries.includes(d)); saveSite()
        }))]
    }
    case 'featured':
      s.images ||= []
      return [f('Title', 'title'), opt('Layout', 'layout', [['masonry', 'Masonry'], ['grid', 'Grid'], ['justified', 'Justified rows'], ['slideshow', 'Slideshow']], 'masonry'), opt('Columns', 'columns', [[2, '2'], [3, '3'], [4, '4'], [5, '5']], 3), imageList(s.images, saveSite)]
    case 'text':
      return [f('Title', 'title'), f('Text', 'body', { multiline: true, rows: 6, hint: 'Markdown: **bold**, *italic*, [link](contact)' }), imageField('Picture (optional)', () => s.image || '', (v) => { s.image = v; saveSite() }), opt('Picture side', 'image_side', [['left', 'Left'], ['right', 'Right']], 'left'), buttonFields(s)]
    case 'testimonials':
      s.items ||= []
      return [f('Title', 'title'), s.items.map((q, i) => h('div', { class: 'card' },
        text('Quote', () => q.quote, (v) => { q.quote = v; saveSite() }, { multiline: true, rows: 3 }), text('Name', () => q.author, (v) => { q.author = v; saveSite() }),
        h('button', { class: 'secondary danger', onclick: () => { s.items.splice(i, 1); saveSite(); render() } }, 'Remove'))),
      h('button', { class: 'secondary', onclick: () => { s.items.push({ quote: '', author: '' }); saveSite(); render() } }, '＋ Add testimonial')]
    case 'cta': return [f('Title', 'title'), f('Text', 'text', { multiline: true, rows: 2 }), buttonFields(s)]
    case 'journal': return [f('Title', 'title'), opt('How many', 'count', [[2, '2'], [3, '3'], [6, '6']], 3), buttonFields(s)]
    default: return h('p', { class: 'hint' }, 'Unknown section type.')
  }
}
const collapsed = new WeakSet()
function home() {
  setPreview('/')
  const secs = (S.site.home ||= {}).sections ||= []
  const dl = h('datalist', { id: 'links' }, knownLinks().map(([v, l]) => h('option', { value: v }, l)))
  const add = h('select', {}, S.sectionTypes.map((t) => h('option', { value: t }, SECTION_LABEL[t] || t)))
  return h('div', {}, h('h2', {}, 'Home page'), h('p', { class: 'hint' }, 'A stack of sections, top to bottom. Re-order them with the arrows.'), dl,
    secs.map((s, i) => h('div', { class: `card${collapsed.has(s) ? ' collapsed' : ''}` },
      h('header', {}, h('strong', { style: 'cursor:pointer', onclick: () => { collapsed.has(s) ? collapsed.delete(s) : collapsed.add(s); render() } }, `${collapsed.has(s) ? '▸' : '▾'} ${SECTION_LABEL[s.type] || s.type}`),
        h('button', { class: 'mini', onclick: () => reorder(secs, i, -1, () => { saveSite(); render() }) }, '↑'), h('button', { class: 'mini', onclick: () => reorder(secs, i, 1, () => { saveSite(); render() }) }, '↓'),
        h('button', { class: 'mini danger', onclick: () => { if (confirm('Remove this section from the home page?')) { secs.splice(i, 1); saveSite(); render() } } }, '×')),
      sectionBody(s))),
    h('div', { class: 'inline' }, add, h('button', { class: 'secondary', onclick: () => { secs.push({ type: add.value }); saveSite(); render() } }, '＋ Add section')))
}

// ── Pages & journal
const PAGE_TYPES = [['text', 'Text page'], ['about', 'About (picture + text)'], ['contact', 'Contact (form)'], ['services', 'Services (price cards)'], ['journal', 'Journal (list of posts)'], ['clients', 'Client login (gallery code)']]
function docSaver(kind, d) { return (d._save ||= saver(() => api('PUT', `/__api/doc/${kind}/${d.slug}`, { front: d.front, body: d.body }))) }

function pages() {
  if (sub?.kind === 'page' || sub?.kind === 'post') return docEditor()
  setPreview('/')
  const mk = (kind, items, label) => [h('h3', {}, label), items.map((d) => h('div', { class: 'list-item', onclick: () => { sub = { kind: kind === 'pages' ? 'page' : 'post', id: d.slug }; render() } },
    h('div', {}, h('b', {}, d.front.title || d.slug), h('small', {}, kind === 'pages' ? (PAGE_TYPES.find((t) => t[0] === d.front.type)?.[1] || d.front.type) : d.front.date || '')))),
  newDoc(kind)]
  return h('div', {}, h('h2', {}, 'Pages'), mk('pages', S.pages, 'Pages'), mk('journal', S.posts, 'Journal posts'))
}
function newDoc(kind) {
  const title = h('input', { type: 'text', placeholder: kind === 'pages' ? 'New page title' : 'New post title' })
  const type = kind === 'pages' ? h('select', {}, PAGE_TYPES.map(([v, l]) => h('option', { value: v }, l))) : null
  return h('div', { class: 'inline' }, title, type, h('button', { class: 'secondary', onclick: async () => {
    if (!title.value.trim()) return title.focus()
    await flushAll()
    const r = await api('POST', '/__api/doc', { kind, title: title.value.trim(), type: type?.value })
    await load(); sub = { kind: kind === 'pages' ? 'page' : 'post', id: r.slug }; render()
  } }, '＋ Create'))
}
function docEditor() {
  const kind = sub.kind === 'page' ? 'pages' : 'journal'
  const d = (kind === 'pages' ? S.pages : S.posts).find((x) => x.slug === sub.id)
  if (!d) { sub = null; return pages() }
  const save = docSaver(kind, d)
  const F = (label, key, o) => text(label, () => d.front[key] ?? '', (v) => { d.front[key] = v; save() }, o)
  setPreview(kind === 'pages' ? `/${d.slug}/` : `/journal/${d.slug}/`)
  const type = d.front.type
  return h('div', {},
    h('button', { class: 'link back', onclick: () => { sub = null; render() } }, '← All pages'),
    h('h2', {}, d.front.title || d.slug),
    F('Title', 'title'),
    kind === 'pages' && select('Page type', PAGE_TYPES, () => type || 'text', (v) => { d.front.type = v; save(); render() }),
    kind === 'pages' && F('Subtitle', 'subtitle'),
    kind === 'journal' && F('Date', 'date', { type: 'date' }),
    kind === 'journal' && imageField('Cover image', () => d.front.cover || '', (v) => { d.front.cover = v; save() }),
    kind === 'journal' && F('Short summary', 'excerpt', { multiline: true, rows: 2 }),
    type === 'about' && imageField('Portrait / picture', () => d.front.image || '', (v) => { d.front.image = v; save() }),
    text('Text (Markdown)', () => d.body, (v) => { d.body = v; save() }, { multiline: true, rows: 14, hint: '## Heading · **bold** · *italic* · [link](contact) · ![caption](galleries/my-gallery/photo.jpg)' }),
    F('Search-engine description', 'description', { multiline: true, rows: 2 }),
    type === 'services' && packagesEditor(d, save),
    h('p', {}, h('button', { class: 'secondary danger', onclick: async () => {
      if (!confirm(`Delete "${d.front.title}"? (It is moved to the .trash folder.)`)) return
      await flushAll(); await api('DELETE', `/__api/doc/${kind}/${d.slug}`); sub = null; await load(); render()
    } }, 'Delete this page')))
}
function packagesEditor(d, save) {
  const pk = (d.front.packages ||= [])
  return h('div', {}, h('h3', {}, 'Price cards'), pk.map((p, i) => h('div', { class: 'card' },
    h('header', {}, h('strong', {}, p.name || 'Package'), h('button', { class: 'mini', onclick: () => reorder(pk, i, -1, () => { save(); render() }) }, '↑'), h('button', { class: 'mini', onclick: () => reorder(pk, i, 1, () => { save(); render() }) }, '↓'), h('button', { class: 'mini danger', onclick: () => { pk.splice(i, 1); save(); render() } }, '×')),
    h('div', { class: 'row' }, text('Name', () => p.name, (v) => { p.name = v; save() }), text('Price', () => p.price, (v) => { p.price = v; save() })),
    text('Short text', () => p.description, (v) => { p.description = v; save() }),
    text('Included (one per line)', () => (p.features || []).join('\n'), (v) => { p.features = v.split('\n').map((x) => x.trim()).filter(Boolean); save() }, { multiline: true, rows: 4 }),
    toggle('Highlight this card', () => p.highlight, (v) => { p.highlight = v; save() }))),
  h('button', { class: 'secondary', onclick: () => { pk.push({ name: 'New package', price: '' }); save(); render() } }, '＋ Add card'))
}

// ── Galleries
const genPass = () => {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789'
  const b = crypto.getRandomValues(new Uint8Array(15))
  return [0, 5, 10].map((o) => [...b.slice(o, o + 5)].map((x) => a[x % a.length]).join('')).join('-')
}
function effPhotos(g) {
  const files = new Set(g.files)
  const listed = (g.config.photos || []).map((p) => (typeof p === 'string' ? { file: p } : { ...p })).filter((p) => files.has(p.file))
  const seen = new Set(listed.map((p) => p.file))
  for (const f of g.files) if (!seen.has(f)) listed.push({ file: f })
  return listed
}
const gallerySaver = (g) => (g._save ||= saver(() => api('PUT', `/__api/gallery/${encodeURIComponent(g.dirName)}`, g.config)))
const isPrivate = (g) => g.config.visibility === 'private'

function galleries() {
  if (sub?.kind === 'gallery') return galleryEditor()
  setPreview('/galleries/')
  const title = h('input', { type: 'text', placeholder: 'New gallery title' })
  const priv = h('input', { type: 'checkbox' })
  return h('div', {}, h('h2', {}, 'Galleries'),
    S.galleries.map((g) => {
      const cover = g.config.cover || g.files[0]
      return h('div', { class: 'list-item', onclick: () => { sub = { kind: 'gallery', id: g.dirName }; render() } },
        h('div', { class: 'th' }, cover && h('img', { src: thumb(`galleries/${g.dirName}/${cover}`, 120), alt: '' })),
        h('div', {}, h('b', {}, g.config.title || g.dirName, ' ', isPrivate(g) && h('span', { class: 'badge lock' }, '🔒 private')), h('small', {}, `${g.files.length} photos · ${g.config.layout || 'template default layout'}`)))
    }),
    h('h3', {}, 'New gallery'),
    h('div', { class: 'inline' }, title, h('label', { class: 'inline', style: 'margin:0;white-space:nowrap' }, priv, 'Private'),
      h('button', { class: 'secondary', onclick: async () => {
        if (!title.value.trim()) return title.focus()
        await flushAll()
        const r = await api('POST', '/__api/gallery', { title: title.value.trim(), visibility: priv.checked ? 'private' : 'public' })
        await load(); sub = { kind: 'gallery', id: r.dirName }; render()
      } }, '＋ Create')))
}

function galleryEditor() {
  const g = S.galleries.find((x) => x.dirName === sub.id)
  if (!g) { sub = null; return galleries() }
  const save = gallerySaver(g)
  const c = g.config
  const priv = isPrivate(g)
  setPreview(priv ? `/client/${g.slug}/` : `/galleries/${g.slug}/`)
  const set = (k) => (v) => { if (v === '' || v == null) delete c[k]; else c[k] = v; save() }
  const F = (label, k, o) => text(label, () => c[k] ?? '', set(k), o)
  const photos = effPhotos(g)
  const commit = () => { c.photos = photos.map((p) => { const o = { file: p.file }; if (p.caption) o.caption = p.caption; if (p.alt) o.alt = p.alt; if (p.download) o.download = p.download; return o }); save() }
  const grid = h('div', { class: 'photos' })
  let dragIdx = null
  const drawPhotos = () => grid.replaceChildren(...photos.map((p, i) => {
    const isCover = (c.cover || photos[0]?.file) === p.file
    const card = h('div', { class: 'photo', draggable: 'true' },
      h('img', { src: thumb(`galleries/${g.dirName}/${p.file}`, 300), alt: '', loading: 'lazy' }),
      h('div', { class: 'tools' },
        h('button', { class: isCover ? 'on' : '', title: 'Use as cover picture', onclick: () => { c.cover = p.file; save(); drawPhotos() } }, '★'),
        c.photo_downloads && h('button', { class: p.download ? 'on' : '', title: p.download ? `Own download link: ${p.download}` : 'Optional: your own download link for this photo (e.g. Google Drive). Without it, visitors get the preview as JPEG.', onclick: () => {
          const v = prompt('Download link for this photo (e.g. a Google Drive link).\nLeave empty to let visitors save the preview as a JPEG.', p.download || '')
          if (v === null) return
          p.download = v.trim(); commit(); drawPhotos()
        } }, '⤓'),
        h('button', { title: 'Delete photo', onclick: async () => {
          if (!confirm(`Delete ${p.file}? (It is moved to the .trash folder.)`)) return
          await flushAll(); await api('DELETE', `/__api/file?path=${encodeURIComponent(`galleries/${g.dirName}/${p.file}`)}`)
          photos.splice(i, 1); commit(); await save.flush(); await load(); render()
        } }, '×')),
      h('input', { type: 'text', placeholder: 'Caption…', value: p.caption || '', oninput: (e) => { p.caption = e.target.value; commit() } }))
    card.addEventListener('dragstart', () => { dragIdx = i; card.classList.add('drag') })
    card.addEventListener('dragend', () => { card.classList.remove('drag'); grid.querySelectorAll('.over').forEach((x) => x.classList.remove('over')) })
    card.addEventListener('dragover', (e) => { e.preventDefault(); card.classList.add('over') })
    card.addEventListener('dragleave', () => card.classList.remove('over'))
    card.addEventListener('drop', (e) => { e.preventDefault(); if (dragIdx == null || dragIdx === i) return; photos.splice(i, 0, photos.splice(dragIdx, 1)[0]); dragIdx = null; commit(); drawPhotos() })
    return card
  }))
  drawPhotos()

  const status = h('p', { class: 'hint' })
  const doUpload = async (files) => {
    files = [...files]
    if (!files.length) return
    await flushAll()
    try { await upload(`galleries/${g.dirName}`, files, (n, t, name) => { status.textContent = `Uploading ${n} / ${t}: ${name}` }) } catch (e) { toast(e.message, true) }
    status.textContent = 'Done — optimising for the preview…'
    await load(); render()
  }
  const input = h('input', { type: 'file', multiple: true, accept: 'image/*', hidden: true, onchange: () => doUpload(input.files) })
  const drop = h('div', { class: 'drop', onclick: () => input.click() }, '⬆ Drop photos here or click to choose', h('br'), h('small', {}, 'JPG / PNG / WebP — any size, they are resized automatically'))
  drop.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); drop.classList.add('over') } })
  drop.addEventListener('dragleave', () => drop.classList.remove('over'))
  drop.addEventListener('drop', (e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); drop.classList.remove('over'); doUpload(e.dataTransfer.files) })

  return h('div', {},
    h('button', { class: 'link back', onclick: () => { sub = null; render() } }, '← All galleries'),
    h('h2', {}, c.title || g.dirName, ' ', priv && h('span', { class: 'badge lock' }, '🔒 private')),
    F('Title', 'title'), F('Description', 'description', { multiline: true, rows: 3 }),
    h('div', { class: 'row' }, F('Date', 'date', { type: 'date' }), F('Location', 'location')),
    h('div', { class: 'row' },
      select('Layout', [['', 'Template default'], ['grid', 'Grid'], ['masonry', 'Masonry'], ['justified', 'Justified rows'], ['slideshow', 'Slideshow']], () => c.layout ?? '', set('layout')),
      select('Columns', [[0, 'Auto'], [2, '2'], [3, '3'], [4, '4'], [5, '5']], () => c.columns ?? 0, (v) => set('columns')(Number(v) || ''))),
    select('Captions', [['', 'Automatic'], ['lightbox', 'Only when a photo is opened'], ['below', 'Below every photo'], ['none', 'Hidden']], () => c.captions ?? '', set('captions')),
    toggle('Let visitors download single photos (button in the photo viewer)', () => !!c.photo_downloads, (v) => { if (v) c.photo_downloads = true; else delete c.photo_downloads; save(); render() }),
    c.photo_downloads && h('p', { class: 'hint' }, priv ? 'Clients can save each preview as a JPEG, or you can attach your own link per photo with the ⤓ button.' : 'Anyone can save these photos — only switch this on if you want that. With the ⤓ button you can send visitors to your own link instead (e.g. a Google Drive file).'),
    priv && toggle('Show the title (e.g. client names) already on the password page', () => !!c.show_title, (v) => { if (v) c.show_title = true; else delete c.show_title; save() }),
    !priv && toggle('Show on the home page', () => c.featured !== false, (v) => { if (v) delete c.featured; else c.featured = false; save() }),
    toggle('Private client gallery (password protected)', () => priv, (v) => {
      if (v) { c.visibility = 'private'; c.password ||= genPass() } else delete c.visibility
      save(); render()
    }),
    priv && h('div', { class: 'card' },
      h('div', { class: 'notice' }, 'Photos, captions and the download link are ', h('b', {}, 'encrypted'), ' on the published site. Send your client the link and the password separately.'),
      h('div', { class: 'row', style: 'align-items:end' }, F('Password', 'password', { hint: '12+ characters recommended' }), h('div', { class: 'f' }, h('button', { class: 'secondary', onclick: () => { c.password = genPass(); save(); render() } }, '🎲 Generate'))),
      F('Google Drive download link', 'download', { placeholder: 'https://drive.google.com/file/d/…/view?usp=sharing', hint: 'In Drive: Share → "Anyone with the link" → Copy link' }),
      F('Download button text', 'download_label', { placeholder: 'Download all photos' }),
      F('Welcome message', 'message', { multiline: true, rows: 3 }),
      h('p', { class: 'hint' }, 'Client link: ', h('code', {}, `/client/${g.slug}/`), ' (appended to your site address)')),
    h('h3', {}, `Photos (${photos.length})`), drop, input, status, grid,
    photos.length > 1 && h('p', { class: 'hint' }, 'Drag photos to re-order · ★ picks the cover · type a caption under any photo.'))
}

// ── Publish
function publish() {
  setPreview('/')
  const gi = S.git || {}
  const log = h('div', { class: 'log', hidden: true })
  const btn = h('button', { class: 'primary', onclick: async () => {
    btn.disabled = true; btn.textContent = 'Publishing…'; log.hidden = false; log.textContent = ''
    try { await flushAll(); const r = await api('POST', '/__api/publish'); log.textContent = r.log; log.style.color = r.ok ? '#b6f0c4' : '#ffb4ab' } catch (e) { log.textContent = e.message }
    btn.disabled = false; btn.textContent = 'Publish to GitHub'
    S.git = (await api('GET', '/__api/state')).git; render(); $('#panel .log')?.removeAttribute('hidden')
  } }, 'Publish to GitHub')
  return h('div', {}, h('h2', {}, 'Publish'),
    !gi.isRepo ? h('div', { class: 'notice' }, 'This folder is not connected to GitHub yet. Follow “Put your site online” in the README, then come back.')
      : !gi.remote ? h('div', { class: 'notice' }, 'No GitHub repository linked yet (git remote “origin”). See the README.')
        : h('div', { class: `notice${gi.changes ? '' : ' ok'}` }, gi.changes ? `${gi.changes} changed file(s) not yet published.` : 'Everything is published.', h('br'), h('small', {}, gi.remote)),
    h('p', { class: 'hint' }, 'Publishing saves your changes with git and uploads them to GitHub. GitHub then rebuilds your site automatically — usually live within a minute or two.'),
    btn, log)
}

// ───────────────────────── preview + chrome ────────────────────────────────
function setPreview(path) {
  const cur = frame.contentWindow?.location?.pathname
  if (cur !== path && !(path === '/' && cur === '/')) frame.src = path
}
document.querySelectorAll('.devices button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.devices button').forEach((x) => x.classList.toggle('on', x === b))
  $('#frameWrap').style.width = b.dataset.w
}))
$('#publish-top').addEventListener('click', () => { tab = 'publish'; sub = null; render() })

const pill = $('#status')
const es = new EventSource('/__events')
es.onmessage = (e) => {
  const m = JSON.parse(e.data)
  if (m.type === 'building') { pill.dataset.s = 'building'; pill.textContent = 'Updating preview…'; pill.title = '' }
  else if (m.type === 'reload' || m.type === 'ok') { pill.dataset.s = 'ok'; pill.textContent = 'Preview up to date'; pill.title = '' }
  else if (m.type === 'error') { pill.dataset.s = 'error'; pill.textContent = 'Error — see preview'; pill.title = m.message }
}

window.addEventListener('beforeunload', () => { savers.forEach((s) => s.flush()) })
await load()
render()
