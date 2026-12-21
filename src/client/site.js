/* Portfolio runtime — menu, lightbox, slideshow, hero, contact form. No dependencies. */
(() => {
  const $ = (s, r = document) => r.querySelector(s)
  const $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const html = document.documentElement
  let L = {}
  try { L = JSON.parse(document.body.dataset.labels || '{}') } catch { /* ignore */ }
  const label = (k, d) => L[k] || d

  // ── mobile menu ────────────────────────────────────────────────────────────
  const toggle = $('.nav-toggle')
  toggle?.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true'
    toggle.setAttribute('aria-expanded', String(open))
    html.classList.toggle('nav-open', open)
  })
  $$('.sub-toggle').forEach((b) => b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') !== 'true'
    b.setAttribute('aria-expanded', String(open))
    b.closest('li').classList.toggle('open', open)
  }))
  $$('.site-nav a').forEach((a) => a.addEventListener('click', () => { if (html.classList.contains('nav-open')) toggle.click() }))

  // ── hero cross-fade ────────────────────────────────────────────────────────
  $$('[data-hero-slides]').forEach((hero) => {
    const slides = $$('.hero-slide', hero)
    if (slides.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let i = 0
    setInterval(() => {
      slides[i].classList.remove('on')
      i = (i + 1) % slides.length
      slides[i].classList.add('on')
    }, (Number(hero.dataset.interval) || 6) * 1000)
  })

  // ── lightbox ───────────────────────────────────────────────────────────────
  // items: [{ href, srcset, caption, alt, load?: () => Promise<url>, dl?: { name, url? } }]
  const Lightbox = (() => {
    let el, stage, img, cap, count, dlBtn, items = [], idx = 0, opener = null, token = 0
    const open_ = () => el && !el.hidden

    function build() {
      el = document.createElement('div')
      el.className = 'lb'
      el.hidden = true
      el.setAttribute('role', 'dialog')
      el.setAttribute('aria-modal', 'true')
      el.setAttribute('aria-label', label('openPhoto', 'Photo viewer'))
      el.innerHTML = '<div class="lb-stage"><img class="lb-img" alt=""></div><p class="lb-cap"></p><span class="lb-count"></span>' +
        '<button class="lb-btn lb-close" type="button"></button><button class="lb-btn lb-dl" type="button" hidden></button><button class="lb-btn lb-prev" type="button"></button><button class="lb-btn lb-next" type="button"></button>'
      document.body.appendChild(el)
      stage = $('.lb-stage', el); img = $('.lb-img', el); cap = $('.lb-cap', el); count = $('.lb-count', el)
      $('.lb-close', el).setAttribute('aria-label', label('close', 'Close'))
      $('.lb-prev', el).setAttribute('aria-label', label('prev', 'Previous'))
      $('.lb-next', el).setAttribute('aria-label', label('next', 'Next'))
      $('.lb-close', el).onclick = close
      dlBtn = $('.lb-dl', el)
      dlBtn.setAttribute('aria-label', label('downloadPhoto', 'Download photo'))
      dlBtn.title = label('downloadPhoto', 'Download photo')
      dlBtn.onclick = download
      $('.lb-prev', el).onclick = () => show(idx - 1)
      $('.lb-next', el).onclick = () => show(idx + 1)
      el.addEventListener('click', (e) => { if (e.target === el || e.target === stage) close() })
      // swipe
      let sx = 0, sy = 0, tracking = false
      stage.addEventListener('pointerdown', (e) => { tracking = true; sx = e.clientX; sy = e.clientY })
      stage.addEventListener('pointerup', (e) => {
        if (!tracking) return
        tracking = false
        const dx = e.clientX - sx, dy = e.clientY - sy
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(idx + (dx < 0 ? 1 : -1))
        else if (dy > 110 && Math.abs(dy) > Math.abs(dx)) close()
      })
      stage.addEventListener('pointercancel', () => { tracking = false })
      document.addEventListener('keydown', (e) => {
        if (!open_()) return
        if (e.key === 'Escape') close()
        else if (e.key === 'ArrowRight') show(idx + 1)
        else if (e.key === 'ArrowLeft') show(idx - 1)
        else if (e.key === 'Tab') {
          const f = $$('button', el)
          const first = f[0], last = f.at(-1)
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
        }
      })
      window.addEventListener('popstate', () => { if (open_()) hide() })
    }

    async function show(i) {
      idx = (i + items.length) % items.length
      const it = items[idx], my = ++token
      count.textContent = items.length > 1 ? `${idx + 1} / ${items.length}` : ''
      dlBtn.hidden = !it.dl
      cap.textContent = it.caption || ''
      cap.hidden = !it.caption
      img.alt = it.alt || it.caption || ''
      stage.classList.add('is-loading')
      img.onload = () => { if (my === token) stage.classList.remove('is-loading') }
      if (it.load) {
        try { const url = await it.load(); if (my !== token) return; img.removeAttribute('srcset'); img.src = url } catch { /* ignore */ }
      } else {
        img.sizes = '100vw'
        if (it.srcset) img.srcset = it.srcset; else img.removeAttribute('srcset')
        img.src = it.href
      }
      // preload neighbours
      for (const n of [idx + 1, idx - 1]) {
        const nb = items[(n + items.length) % items.length]
        if (!nb || nb === it) continue
        if (nb.load) nb.load().catch(() => {})
        else { const p = new Image(); p.sizes = '100vw'; if (nb.srcset) p.srcset = nb.srcset; p.src = nb.href }
      }
    }

    // Download the photo that is open: an own link (e.g. Google Drive) if the photographer set one,
    // otherwise the largest preview, saved as a JPEG with its original file name.
    async function download() {
      const it = items[idx], d = it?.dl
      if (!d) return
      if (d.url) { window.open(d.url, '_blank', 'noopener'); return }
      try {
        let src = it.href
        if (it.load) src = await it.load()
        else if (it.srcset) src = it.srcset.split(',').map((s) => s.trim().split(/\s+/)).sort((a, b) => parseInt(b[1]) - parseInt(a[1]))[0][0]
        const im = await new Promise((ok, fail) => { const x = new Image(); x.onload = () => ok(x); x.onerror = fail; x.src = src })
        const c = document.createElement('canvas')
        c.width = im.naturalWidth; c.height = im.naturalHeight
        const g = c.getContext('2d')
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
        g.drawImage(im, 0, 0)
        c.toBlob((b) => {
          if (!b) return
          const u = URL.createObjectURL(b)
          const a = Object.assign(document.createElement('a'), { href: u, download: (d.name || 'photo') + '.jpg' })
          document.body.appendChild(a); a.click(); a.remove()
          setTimeout(() => URL.revokeObjectURL(u), 5000)
        }, 'image/jpeg', 0.92)
      } catch { /* ignore */ }
    }

    function openAt(list, i) {
      if (!el) build()
      items = list
      opener = document.activeElement
      el.hidden = false
      html.classList.add('lb-open')
      history.pushState({ lb: 1 }, '')
      el.classList.toggle('is-single', items.length < 2)
      $('.lb-close', el).focus()
      show(i)
    }
    function hide() {
      el.hidden = true
      img.removeAttribute('src'); img.removeAttribute('srcset')
      html.classList.remove('lb-open')
      opener?.focus?.()
    }
    function close() { if (history.state?.lb) history.back(); else hide() }
    return { open: openAt }
  })()

  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[data-lb]')
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return
    const g = a.closest('[data-gallery]')
    if (!g) return
    e.preventDefault()
    const links = $$('a[data-lb]', g).sort((x, y) => x.dataset.i - y.dataset.i) // masonry may reorder the DOM
    Lightbox.open(links.map((l) => ({ href: l.href, srcset: l.dataset.srcset, caption: l.dataset.caption, alt: l.querySelector('img')?.alt, dl: l.dataset.dl != null ? { name: l.dataset.dl, url: l.dataset.dlUrl || '' } : null })), links.indexOf(a))
  })

  // ── slideshow layout (native scroll-snap + buttons + thumbnails) ──────────
  function initSlideshow(ss) {
    const slides = $('.slides', ss), n = slides.children.length
    const countEl = $('.ss-count', ss), thumbs = $$('.ss-thumbs button', ss), strip = $('.ss-thumbs', ss)
    let cur = 0
    const go = (i) => slides.scrollTo({ left: Math.max(0, Math.min(n - 1, i)) * slides.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    const update = () => {
      cur = Math.round(slides.scrollLeft / (slides.clientWidth || 1))
      if (countEl) countEl.textContent = `${cur + 1} / ${n}`
      thumbs.forEach((b, k) => b.classList.toggle('on', k === cur))
      const t = thumbs[cur]
      if (t && strip) strip.scrollTo({ left: t.offsetLeft - strip.clientWidth / 2 + t.clientWidth / 2, behavior: 'smooth' })
    }
    let raf
    slides.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update) }, { passive: true })
    $('.ss-prev', ss)?.addEventListener('click', () => go(cur - 1))
    $('.ss-next', ss)?.addEventListener('click', () => go(cur + 1))
    thumbs.forEach((b, k) => b.addEventListener('click', () => go(k)))
    slides.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1) }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1) }
    })
    addEventListener('resize', () => slides.scrollTo({ left: cur * slides.clientWidth }))
    update()
  }
  $$('[data-slideshow]').forEach(initSlideshow)

  // ── client login: gallery code -> private gallery page ─────────────────────
  $$('[data-client-form]').forEach((form) => {
    const err = $('.client-error', form)
    form.addEventListener('submit', async (e) => {
      e.preventDefault()
      err.hidden = true
      const code = form.elements.code.value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
      if (code) {
        const url = form.dataset.base + code + '/'
        try {
          const r = await fetch(url, { cache: 'no-store' })
          if (r.ok) { location.href = url; return }
        } catch { /* fall through to the error message */ }
      }
      err.hidden = false
    })
  })

  // ── contact form (works without any server) ───────────────────────────────
  $$('.contact-form').forEach((form) => {
    const status = $('.form-status', form)
    form.addEventListener('submit', async (e) => {
      const data = new FormData(form)
      if (data.get('_gotcha')) { e.preventDefault(); return }
      if (form.dataset.mode === 'mailto') {
        e.preventDefault()
        const lines = []
        for (const [k, v] of data) if (v && k !== '_gotcha' && k !== 'message') lines.push(`${k[0].toUpperCase() + k.slice(1)}: ${v}`)
        const subject = data.get('topic') ? `${data.get('topic')} — ${data.get('name')}` : `Message from ${data.get('name')}`
        const body = `${data.get('message')}\n\n—\n${lines.join('\n')}`
        location.href = `mailto:${form.dataset.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
      } else if (form.dataset.mode === 'endpoint') {
        e.preventDefault()
        try {
          const r = await fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
          if (!r.ok) throw new Error(r.status)
          form.reset()
          if (status) status.hidden = false
        } catch { form.submit() } // fall back to a normal form post
      }
    })
  })

  // ── masonry: photos run left-to-right (plain CSS columns would run top-to-bottom) ──
  // Each photo goes into the currently shortest column. Without JS the CSS-columns fallback still works.
  function initMasonry(g) {
    const figs = $$('.ph', g)
    let current = 0
    const colCount = () => {
      const want = parseInt(g.style.getPropertyValue('--cols')) || 3
      const w = innerWidth
      return w <= 700 ? (want === 1 ? 1 : 2) : w <= 1000 ? Math.min(want, 3) : want
    }
    const layout = () => {
      const n = colCount()
      if (n === current) return
      current = n
      const cols = Array.from({ length: n }, () => Object.assign(document.createElement('div'), { className: 'mcol' }))
      const heights = new Array(n).fill(0)
      for (const f of figs) {
        const ar = parseFloat(f.style.getPropertyValue('--ar')) || 1.5
        let k = 0
        for (let j = 1; j < n; j++) if (heights[j] < heights[k] - 1e-6) k = j
        cols[k].append(f)
        heights[k] += 1 / ar + (f.querySelector('figcaption') ? 0.1 : 0)
      }
      g.replaceChildren(...cols)
    }
    g.classList.add('is-js')
    layout()
    let t
    addEventListener('resize', () => { clearTimeout(t); t = setTimeout(layout, 120) })
  }
  $$('.gallery--masonry[data-gallery]').forEach(initMasonry)

  window.PF = { lightbox: Lightbox.open, initSlideshow, masonry: initMasonry }
})()
