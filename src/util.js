import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import YAML from 'yaml'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const CONTENT = path.join(ROOT, 'content')
export const THEMES = path.join(ROOT, 'themes')

// ───────────────────────── HTML templating (auto-escaping) ─────────────────
export class Raw { constructor(s) { this.s = s } toString() { return this.s } }
export const raw = (s) => new Raw(s == null ? '' : String(s))
export function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}
function str(v) {
  if (v == null || v === false) return ''
  if (v instanceof Raw) return v.s
  if (Array.isArray(v)) return v.map(str).join('')
  return esc(v)
}
/** Tagged template: interpolated values are escaped unless wrapped in raw() or produced by h``. */
export function h(strings, ...vals) {
  let out = strings[0]
  vals.forEach((v, i) => { out += str(v) + strings[i + 1] })
  return new Raw(out)
}
export const S = str // stringify a value from h``

// ───────────────────────── files ───────────────────────────────────────────
export const exists = (p) => fs.existsSync(p)
export const readText = (p) => fs.readFileSync(p, 'utf8')
export function readYaml(p, fallback = {}) {
  if (!exists(p)) return fallback
  try {
    const v = YAML.parse(readText(p))
    return v == null ? fallback : v
  } catch (e) {
    throw new Error(`Could not read ${path.relative(ROOT, p)}: ${e.message}`)
  }
}
export function ensureDir(p) { fs.mkdirSync(p, { recursive: true }) }
export function writeFile(p, data) { ensureDir(path.dirname(p)); fs.writeFileSync(p, data) }
export const sha1 = (buf) => crypto.createHash('sha1').update(buf).digest('hex')

export const IMAGE_EXT = /\.(jpe?g|png|webp|avif|tiff?|gif)$/i
export function naturalSort(a, b) { return a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }) }

export function slugify(s) {
  return String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item'
}

/** Front matter parser:  --- yaml ---  markdown */
export function parseFrontMatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text)
  if (!m) return { data: {}, body: text }
  return { data: YAML.parse(m[1]) || {}, body: m[2] }
}
export function stringifyFrontMatter(data, body) {
  const y = YAML.stringify(data, { lineWidth: 0 }).trimEnd()
  return `---\n${y}\n---\n\n${(body || '').trim()}\n`
}

export function deepMerge(base, over) {
  if (Array.isArray(over)) return over
  if (over && typeof over === 'object' && base && typeof base === 'object' && !Array.isArray(base)) {
    const out = { ...base }
    for (const k of Object.keys(over)) out[k] = deepMerge(base[k], over[k])
    return out
  }
  return over === undefined ? base : over
}

export function formatDate(d, lang = 'en') {
  if (!d) return ''
  const date = new Date(String(d).length === 10 ? d + 'T12:00:00Z' : d)
  if (isNaN(date)) return String(d)
  return date.toLocaleDateString(lang, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
}

/** pick black or white text for a background colour */
export function contrastColor(hex) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex).trim())
  if (!m) return '#fff'
  let c = m[1]
  if (c.length === 3) c = c.split('').map((x) => x + x).join('')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return L > 0.42 ? '#111' : '#fff'
}

export function log(...a) { console.log(...a) }
export function warn(...a) {
  console.warn('⚠️ ', ...a)
  if (process.env.GITHUB_ACTIONS) console.log(`::warning::${a.join(' ')}`)
}
