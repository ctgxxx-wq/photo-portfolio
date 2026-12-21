import path from 'node:path'
import { Marked } from 'marked'
import { CONTENT, exists, esc, raw } from './util.js'

/**
 * Renders Markdown. Images are looked up relative to `dirs` (inside /content), run through the
 * image optimiser and become responsive <img>. Internal links ("contact", "galleries/x") get the right prefix.
 */
export async function renderMarkdown(src, { images, dirs = [''], root = '', picture }) {
  const found = new Map()
  const re = /!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g
  for (const m of src.matchAll(re)) {
    const href = m[1]
    if (/^(https?:)?\/\//.test(href) || href.startsWith('data:')) continue
    for (const d of dirs) {
      const ref = path.posix.normalize(path.posix.join(d, href))
      if (!ref.startsWith('..') && exists(path.join(CONTENT, ref))) { found.set(href, await images.get(ref)); break }
    }
  }
  const marked = new Marked({
    gfm: true,
    renderer: {
      image({ href, title, text }) {
        const info = found.get(href)
        if (!info) return `<img src="${esc(href)}" alt="${esc(text || '')}" loading="lazy">`
        return `<figure class="md-figure">${picture(info, root, { alt: text, sizes: '(min-width: 900px) 800px, 100vw' })}${title ? `<figcaption>${esc(title)}</figcaption>` : ''}</figure>`
      },
      link({ href, title, tokens }) {
        let url = href
        if (url && !/^([a-z][a-z0-9+.-]*:|\/\/|#|\/)/i.test(url)) url = root + (/[./]$|\.[a-z0-9]+$/i.test(url) ? url : url + '/')
        const ext = /^https?:/i.test(url) ? ' target="_blank" rel="noopener"' : ''
        return `<a href="${esc(url)}"${title ? ` title="${esc(title)}"` : ''}${ext}>${this.parser.parseInline(tokens)}</a>`
      }
    }
  })
  return raw(marked.parse(src))
}
