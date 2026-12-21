/* Opens a password-protected gallery. Everything is decrypted locally in the browser
   with the Web Crypto API (PBKDF2 → AES-256-GCM). The password never leaves the page. */
(() => {
  const root = document.querySelector('[data-vault]')
  if (!root) return
  const V = JSON.parse(root.dataset.vault)
  const L = V.labels
  const lockBox = root.querySelector('.vault-lock')
  const content = root.querySelector('.vault-content')
  const form = root.querySelector('.vault-form')
  const input = form.querySelector('input')
  const errEl = form.querySelector('.vault-error')
  const submit = form.querySelector('button')
  const storeKey = 'pf-vault-' + V.slug

  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
  const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
  const subtle = window.crypto && window.crypto.subtle
  const showError = (m) => { errEl.textContent = m; errEl.hidden = !m }
  if (!subtle) { showError(L.needsHttps); submit.disabled = true }

  async function keyFromPassword(pw) {
    const base = await subtle.importKey('raw', new TextEncoder().encode(pw.trim().normalize('NFC')), 'PBKDF2', false, ['deriveKey'])
    const kek = await subtle.deriveKey({ name: 'PBKDF2', salt: b64(V.salt), iterations: V.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt'])
    return subtle.decrypt({ name: 'AES-GCM', iv: b64(V.wrap.iv) }, kek, b64(V.wrap.ct)) // throws when the password is wrong
  }

  async function openWith(rawKey) {
    const key = await subtle.importKey('raw', rawKey, 'AES-GCM', false, ['decrypt'])
    const m = JSON.parse(new TextDecoder().decode(await subtle.decrypt({ name: 'AES-GCM', iv: b64(V.data.iv) }, key, b64(V.data.ct))))
    render(m, key)
    try { sessionStorage.setItem(storeKey, toB64(rawKey)) } catch { /* private mode */ }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    showError('')
    submit.disabled = true
    const old = submit.textContent
    submit.textContent = L.unlocking
    await new Promise((r) => setTimeout(r, 30)) // let the button repaint before the heavy key derivation
    try { await openWith(await keyFromPassword(input.value)) } catch { showError(L.wrongPassword); input.select() }
    submit.disabled = false
    submit.textContent = old
  })

  // same browser session: skip the password after a reload
  try {
    const saved = sessionStorage.getItem(storeKey)
    if (saved && subtle) openWith(b64(saved).buffer).catch(() => sessionStorage.removeItem(storeKey))
  } catch { /* ignore */ }

  // ── rendering ──────────────────────────────────────────────────────────────
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n }

  function render(m, key) {
    const cache = new Map()
    const blobUrl = (name) => {
      if (!cache.has(name)) {
        cache.set(name, fetch(name).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer() }).then(async (buf) => {
          const iv = buf.slice(0, 12)
          const plain = await subtle.decrypt({ name: 'AES-GCM', iv }, key, buf.slice(12))
          return URL.createObjectURL(new Blob([plain], { type: 'image/webp' }))
        }))
      }
      return cache.get(name)
    }

    content.textContent = ''
    const head = el('header', 'page-head')
    head.append(el('h1', null, m.title))
    const meta = [m.date && new Date(m.date + 'T12:00:00Z').toLocaleDateString(document.documentElement.lang, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }), m.location, `${m.photos.length} ${m.photos.length === 1 ? L.photo : L.photos}`].filter(Boolean).join(' · ')
    head.append(el('p', 'meta', meta))
    if (m.message) head.append(el('p', 'lead vault-message', m.message))
    if (m.download && /^https?:\/\//i.test(m.download.url)) {
      const box = el('div', 'vault-download')
      const a = el('a', 'btn', m.download.label)
      a.href = m.download.url; a.target = '_blank'; a.rel = 'noopener noreferrer'
      box.append(a, el('span', 'hint', L.downloadHint))
      head.append(box)
    }
    content.append(head)

    const layout = ['grid', 'masonry', 'justified', 'slideshow'].includes(m.layout) ? m.layout : 'masonry'
    const g = el('div', `gallery gallery--${layout}`)
    g.dataset.gallery = ''
    g.style.setProperty('--cols', m.columns)
    g.style.setProperty('--cell', String(m.ratio).replace('/', ' / '))
    const lbItems = []
    const imgs = []
    const showBelow = (m.captions === 'below' || layout === 'slideshow') && m.captions !== 'none'

    const makeFigure = (p, i) => {
      const fig = el('figure', 'ph')
      fig.style.setProperty('--ar', (p.w / p.h).toFixed(4))
      const a = el('a', 'ph-link'); a.href = '#'; a.setAttribute('aria-label', `${L.openPhoto} ${i + 1}`)
      const img = new Image()
      img.width = p.w; img.height = p.h; img.alt = p.alt || ''
      img.style.backgroundImage = `url(${p.lqip})`; img.style.backgroundSize = 'cover'
      img.dataset.name = layout === 'slideshow' ? p.l : p.s
      imgs.push(img)
      a.append(img)
      a.addEventListener('click', (e) => { e.preventDefault(); window.PF.lightbox(lbItems, i) })
      fig.append(a)
      if (showBelow && p.caption) fig.append(el('figcaption', null, p.caption))
      lbItems.push({ caption: p.caption, alt: p.alt, load: () => blobUrl(p.l), dl: m.photoDownloads ? { name: p.n || `photo-${i + 1}`, url: /^https?:\/\//i.test(p.dl || '') ? p.dl : '' } : null })
      return fig
    }

    let ss
    if (layout === 'slideshow') {
      g.dataset.slideshow = ''
      const slides = el('div', 'slides'); slides.tabIndex = 0
      m.photos.forEach((p, i) => { const s = el('div', 'slide'); s.append(makeFigure(p, i)); slides.append(s) })
      const prev = el('button', 'ss-btn ss-prev'); prev.type = 'button'; prev.setAttribute('aria-label', L.prev)
      const next = el('button', 'ss-btn ss-next'); next.type = 'button'; next.setAttribute('aria-label', L.next)
      const bar = el('div', 'ss-bar'); bar.append(el('span', 'ss-count', `1 / ${m.photos.length}`))
      const th = el('div', 'ss-thumbs')
      m.photos.forEach((p, i) => {
        const b = el('button'); b.type = 'button'
        const t = new Image(); t.alt = ''; t.dataset.name = p.s; t.style.backgroundImage = `url(${p.lqip})`; t.style.backgroundSize = 'cover'
        imgs.push(t); b.append(t); th.append(b)
      })
      g.append(slides, prev, next, bar, th)
      ss = g
    } else {
      m.photos.forEach((p, i) => g.append(makeFigure(p, i)))
    }
    const wrap = el('div', 'gallery-wrap'); wrap.append(g)
    content.append(wrap)
    lockBox.hidden = true
    content.hidden = false
    if (ss) window.PF.initSlideshow(ss)
    if (layout === 'masonry') window.PF.masonry(g)
    window.scrollTo(0, 0)

    // decrypt images lazily, shortly before they scroll into view
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue
        io.unobserve(en.target)
        blobUrl(en.target.dataset.name).then((u) => { en.target.src = u }).catch(() => {})
      }
    }, { rootMargin: '900px 400px' })
    imgs.forEach((i) => io.observe(i))
  }
})()
