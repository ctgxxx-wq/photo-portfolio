// Automatic image optimisation: every photo you add is resized to several
// widths and converted to WebP. EXIF data (incl. GPS location!) is stripped,
// orientation is applied, colours are converted to sRGB.
// Results are cached in .cache/images (content-addressed), so rebuilds are fast.
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { CONTENT, ROOT, ensureDir, exists, sha1, slugify } from './util.js'

sharp.cache(false)
const CACHE = path.join(ROOT, '.cache', 'images')

function limiter(n) {
  let active = 0
  const q = []
  const next = () => {
    if (active >= n || !q.length) return
    active++
    const { fn, res, rej } = q.shift()
    fn().then(res, rej).finally(() => { active--; next() })
  }
  return (fn) => new Promise((res, rej) => { q.push({ fn, res, rej }); next() })
}

export function createImages({ outDir, quality = 78, widths = [480, 960, 1600, 2400] }) {
  ensureDir(CACHE)
  const limit = limiter(4)
  const memo = new Map()
  const usedNames = new Map() // outRel -> key

  function groupOf(ref) {
    const parts = ref.split('/')
    if (parts[0] === 'galleries' && parts.length > 2) return slugify(parts[1])
    return slugify(parts.slice(0, -1).join('-') || 'media')
  }

  function link(src, dest) {
    ensureDir(path.dirname(dest))
    if (exists(dest)) {
      try { if (fs.statSync(dest).ino === fs.statSync(src).ino) return } catch { /* fallthrough */ }
      fs.unlinkSync(dest)
    }
    try { fs.linkSync(src, dest) } catch { fs.copyFileSync(src, dest) }
  }

  /**
   * @param ref  path relative to /content, e.g. "galleries/wedding/001.jpg"
   * @param opts {widths, emit}  emit=false → files are NOT written to the site (used for encrypted galleries)
   */
  function get(ref, opts = {}) {
    const ws = opts.widths || widths
    const emit = opts.emit !== false
    const mk = `${ref}|${ws.join(',')}|${emit}`
    if (!memo.has(mk)) memo.set(mk, limit(() => build(ref, ws, emit)))
    return memo.get(mk)
  }

  async function build(ref, ws, emit) {
    const abs = path.join(CONTENT, ref)
    if (!exists(abs)) throw new Error(`Image not found: content/${ref}`)
    const buf = fs.readFileSync(abs)
    const key = sha1(buf).slice(0, 16)
    const metaFile = path.join(CACHE, `${key}.json`)
    let meta
    if (exists(metaFile)) meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'))
    else {
      let m
      try { m = await sharp(buf, { failOn: 'none' }).metadata() } catch (e) { throw new Error(`Cannot read image content/${ref}: ${e.message}`) }
      const swap = (m.orientation || 1) >= 5
      const w = swap ? m.height : m.width
      const h = swap ? m.width : m.height
      const tiny = await sharp(buf, { failOn: 'none' }).rotate().resize(20).webp({ quality: 30 }).toBuffer()
      meta = { w, h, lqip: `data:image/webp;base64,${tiny.toString('base64')}` }
      fs.writeFileSync(metaFile, JSON.stringify(meta))
    }
    // which widths to make: all that are <= original; plus the original width if it lies between sizes
    const maxReq = Math.max(...ws)
    let list = ws.filter((x) => x <= meta.w)
    if (!list.length) list = [meta.w]
    else if (meta.w < maxReq && !list.includes(meta.w) && meta.w > Math.max(...list) * 1.15) list.push(meta.w)
    list = [...new Set(list)].sort((a, b) => a - b)

    const group = groupOf(ref)
    const base = slugify(path.basename(ref, path.extname(ref)))
    const variants = []
    for (const tw of list) {
      const cacheFile = path.join(CACHE, `${key}-q${quality}-${tw}.webp`)
      if (!exists(cacheFile)) {
        await sharp(buf, { failOn: 'none' }).rotate().resize({ width: tw, withoutEnlargement: true })
          .webp({ quality, effort: 4 }).toFile(cacheFile + '.tmp')
        fs.renameSync(cacheFile + '.tmp', cacheFile)
      }
      const v = { w: tw, h: Math.round((tw * meta.h) / meta.w), file: cacheFile }
      if (emit) {
        let rel = `img/${group}/${base}-${tw}.webp`
        if (usedNames.has(rel) && usedNames.get(rel) !== key) rel = `img/${group}/${base}-${key.slice(0, 6)}-${tw}.webp`
        usedNames.set(rel, key)
        link(cacheFile, path.join(outDir, rel))
        v.url = rel
      }
      variants.push(v)
    }
    return { ref, key, w: meta.w, h: meta.h, ar: +(meta.w / meta.h).toFixed(4), lqip: meta.lqip, variants, url: emit ? variants.at(-1).url : null, group, base }
  }

  /** 1200×630 JPEG for social-share previews (Facebook, WhatsApp, iMessage, LinkedIn…) */
  async function og(ref) {
    const abs = path.join(CONTENT, ref)
    if (!exists(abs)) return null
    const buf = fs.readFileSync(abs)
    const key = sha1(buf).slice(0, 16)
    const cacheFile = path.join(CACHE, `${key}-og.jpg`)
    if (!exists(cacheFile)) {
      await limit(() => sharp(buf, { failOn: 'none' }).rotate().resize(1200, 630, { fit: 'cover', position: 'attention' }).jpeg({ quality: 82, mozjpeg: true }).toFile(cacheFile))
    }
    const rel = `img/og/${slugify(path.basename(ref, path.extname(ref)))}-${key.slice(0, 6)}.jpg`
    link(cacheFile, path.join(outDir, rel))
    return rel
  }

  return { get, og }
}
