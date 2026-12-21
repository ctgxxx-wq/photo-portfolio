// Local-only live preview + visual editor ("Studio").  npm start
//  • builds the site into .dev/ and serves it with auto-reload
//  • serves the editor UI at /__studio/ and a small JSON API that edits the files in /content
//  • "Publish" = git add / commit / push  (your own git, nothing leaves your computer otherwise)
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'
import crypto from 'node:crypto'
import YAML from 'yaml'
import sharp from 'sharp'
import { build } from './build.js'
import { saveYaml } from './yamlsave.js'
import { SITE_DEFAULTS, listThemes } from './config.js'
import { FONTS } from './fonts.js'
import { SECTION_TYPES } from './render/sections.js'
import { CONTENT, IMAGE_EXT, ROOT, THEMES, ensureDir, exists, parseFrontMatter, readText, readYaml, sha1, slugify, stringifyFrontMatter } from './util.js'

const DEV = path.join(ROOT, '.dev')
const NEXT = path.join(ROOT, '.dev-next')
const OLD = path.join(ROOT, '.dev-old')
const STUDIO = path.join(ROOT, 'studio')
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.bin': 'application/octet-stream'
}

const clients = new Set()
const broadcast = (o) => { for (const c of clients) c.write(`data: ${JSON.stringify(o)}\n\n`) }
let status = { type: 'building' }

// ───────────────────────── build loop ──────────────────────────────────────
let building = false, queued = false
async function rebuild() {
  if (building) { queued = true; return }
  building = true
  status = { type: 'building' }; broadcast(status)
  try {
    fs.rmSync(NEXT, { recursive: true, force: true })
    await build({ outDir: NEXT, dev: true })
    fs.rmSync(OLD, { recursive: true, force: true })
    if (exists(DEV)) fs.renameSync(DEV, OLD)
    fs.renameSync(NEXT, DEV)
    fs.rmSync(OLD, { recursive: true, force: true })
    status = { type: 'reload' }
  } catch (e) {
    console.error('✖', e.message)
    status = { type: 'error', message: e.message }
  }
  building = false
  broadcast(status)
  if (queued) { queued = false; rebuild() }
}
let timer
const scheduleRebuild = () => { clearTimeout(timer); timer = setTimeout(rebuild, 250) }

function watch() {
  for (const dir of [CONTENT, THEMES, path.join(ROOT, 'src/client')]) {
    try { fs.watch(dir, { recursive: true }, (_, f) => { if (f && !/(^|\/)\.|\.tmp$/.test(f)) scheduleRebuild() }) } catch (e) { console.warn('Cannot watch', dir, e.message) }
  }
}

// ───────────────────────── helpers ─────────────────────────────────────────
const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)) }
const fail = (res, code, msg) => json(res, code, { error: msg })
function readBody(req, limit = 200 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0
    req.on('data', (c) => { n += c.length; if (n > limit) { reject(new Error('Upload too large')); req.destroy() } else chunks.push(c) })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}
const readJson = async (req) => JSON.parse((await readBody(req, 5 * 1024 * 1024)).toString('utf8') || '{}')

function inContent(rel) {
  const abs = path.resolve(CONTENT, rel)
  if (abs !== CONTENT && !abs.startsWith(CONTENT + path.sep)) throw new Error('Invalid path')
  return abs
}
const safeName = (n) => path.basename(String(n)).replace(/[^\w.\- ()]/g, '_')

function listImages() {
  const out = []
  const walk = (dir, rel) => {
    if (!exists(dir)) return
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
      if (d.name.startsWith('.')) continue
      if (d.isDirectory()) walk(path.join(dir, d.name), `${rel}/${d.name}`)
      else if (IMAGE_EXT.test(d.name)) out.push(`${rel}/${d.name}`)
    }
  }
  walk(path.join(CONTENT, 'media'), 'media')
  walk(path.join(CONTENT, 'galleries'), 'galleries')
  return out
}

function readDocs(kind) {
  const dir = path.join(CONTENT, kind)
  if (!exists(dir)) return []
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort().map((f) => {
    const { data, body } = parseFrontMatter(readText(path.join(dir, f)))
    return { slug: f.replace(/\.md$/, ''), front: data, body }
  })
}

function git(args) {
  return new Promise((resolve) => execFile('git', args, { cwd: ROOT, timeout: 120000 }, (err, stdout, stderr) => resolve({ ok: !err, out: (stdout || '') + (stderr || '') })))
}
async function gitState() {
  const inside = await git(['rev-parse', '--is-inside-work-tree'])
  if (!inside.ok) return { isRepo: false }
  const remote = await git(['remote', 'get-url', 'origin'])
  const st = await git(['status', '--porcelain'])
  return { isRepo: true, remote: remote.ok ? remote.out.trim() : '', changes: st.out.split('\n').filter(Boolean).length }
}

function state() {
  const galleries = []
  const gdir = path.join(CONTENT, 'galleries')
  if (exists(gdir)) {
    for (const d of fs.readdirSync(gdir, { withFileTypes: true })) {
      if (!d.isDirectory() || d.name.startsWith('.')) continue
      const dir = path.join(gdir, d.name)
      galleries.push({
        dirName: d.name, slug: slugify(d.name), config: readYaml(path.join(dir, 'gallery.yml'), {}),
        files: fs.readdirSync(dir).filter((f) => IMAGE_EXT.test(f) && !f.startsWith('.')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
      })
    }
  }
  return {
    site: readYaml(path.join(CONTENT, 'site.yml'), {}), defaults: SITE_DEFAULTS,
    themes: listThemes().map(({ css, dir, ...t }) => t),
    fonts: Object.entries(FONTS).map(([id, f]) => ({ id, label: f.label, kind: f.kind })),
    sectionTypes: SECTION_TYPES,
    galleries, pages: readDocs('pages'), posts: readDocs('journal'), images: listImages(), status
  }
}

// ───────────────────────── API ─────────────────────────────────────────────
async function api(req, res, url) {
  const p = url.pathname.replace('/__api', '')
  const m = req.method
  try {
    if (m === 'GET' && p === '/state') return json(res, 200, { ...state(), git: await gitState() })

    if (m === 'PUT' && p === '/site') { saveYaml(path.join(CONTENT, 'site.yml'), await readJson(req)); return json(res, 200, { ok: true }) }

    let g
    if ((g = /^\/gallery\/([^/]+)$/.exec(p))) {
      const dir = inContent(`galleries/${g[1]}`)
      if (m === 'PUT') { saveYaml(path.join(dir, 'gallery.yml'), await readJson(req)); return json(res, 200, { ok: true }) }
      if (m === 'DELETE') {
        // moved out of the way instead of erased; git history keeps everything else
        const trash = path.join(ROOT, '.trash'); ensureDir(trash)
        fs.renameSync(dir, path.join(trash, `${g[1]}-${Date.now()}`))
        return json(res, 200, { ok: true })
      }
    }
    if (m === 'POST' && p === '/gallery') {
      const { title, visibility } = await readJson(req)
      let name = slugify(title || 'new-gallery'); let i = 2
      while (exists(path.join(CONTENT, 'galleries', name))) name = `${slugify(title)}-${i++}`
      if (visibility === 'private') name += '-' + Math.random().toString(36).slice(2, 6)
      const cfg = { title: title || 'New gallery' }
      if (visibility === 'private') {
        const a = 'abcdefghjkmnpqrstuvwxyz23456789'
        const r = (n) => Array.from(crypto.randomBytes(n), (b) => a[b % a.length]).join('')
        Object.assign(cfg, { visibility: 'private', password: `${r(5)}-${r(5)}-${r(5)}`, download: '' })
      }
      ensureDir(path.join(CONTENT, 'galleries', name))
      saveYaml(path.join(CONTENT, 'galleries', name, 'gallery.yml'), cfg)
      return json(res, 200, { dirName: name })
    }

    let d
    if ((d = /^\/doc\/(pages|journal)\/([^/]+)$/.exec(p))) {
      const file = inContent(`${d[1]}/${safeName(d[2])}.md`)
      if (m === 'PUT') { const { front, body } = await readJson(req); ensureDir(path.dirname(file)); fs.writeFileSync(file, stringifyFrontMatter(front, body)); return json(res, 200, { ok: true }) }
      if (m === 'DELETE') { const trash = path.join(ROOT, '.trash'); ensureDir(trash); fs.renameSync(file, path.join(trash, `${d[1]}-${d[2]}-${Date.now()}.md`)); return json(res, 200, { ok: true }) }
    }
    if (m === 'POST' && p === '/doc') {
      const { kind, title, type } = await readJson(req)
      if (!['pages', 'journal'].includes(kind)) return fail(res, 400, 'bad kind')
      let slug = slugify(title || 'untitled'); let i = 2
      while (exists(path.join(CONTENT, kind, slug + '.md'))) slug = `${slugify(title)}-${i++}`
      const front = kind === 'pages' ? { title, type: type || 'text' } : { title, date: new Date().toISOString().slice(0, 10) }
      ensureDir(path.join(CONTENT, kind))
      fs.writeFileSync(path.join(CONTENT, kind, slug + '.md'), stringifyFrontMatter(front, 'Write here…'))
      return json(res, 200, { slug })
    }

    if (m === 'POST' && p === '/upload') {
      const dir = url.searchParams.get('dir') || ''
      if (!/^(media|galleries\/[^/]+)$/.test(dir)) return fail(res, 400, 'Uploads go to media/ or a gallery folder')
      const name = safeName(url.searchParams.get('name'))
      if (!IMAGE_EXT.test(name)) return fail(res, 400, `${name}: only JPG, PNG, WebP, AVIF, TIFF or GIF images`)
      const target = inContent(`${dir}/${name}`)
      ensureDir(path.dirname(target))
      fs.writeFileSync(target, await readBody(req))
      return json(res, 200, { ref: `${dir}/${name}`, name })
    }
    if (m === 'DELETE' && p === '/file') {
      const ref = url.searchParams.get('path') || ''
      if (!IMAGE_EXT.test(ref)) return fail(res, 400, 'Only images can be removed here')
      const abs = inContent(ref)
      const trash = path.join(ROOT, '.trash'); ensureDir(trash)
      if (exists(abs)) fs.renameSync(abs, path.join(trash, `${Date.now()}-${path.basename(abs)}`))
      return json(res, 200, { ok: true })
    }

    if (m === 'POST' && p === '/publish') {
      const st = await gitState()
      if (!st.isRepo) return json(res, 200, { ok: false, log: 'This folder is not a git repository yet. Follow the README section "Put your site online" first.' })
      if (!st.remote) return json(res, 200, { ok: false, log: 'No GitHub remote ("origin") is set. See the README: git remote add origin …' })
      let log = ''
      const add = await git(['add', '-A']); log += add.out
      if (!(await gitState()).changes) return json(res, 200, { ok: true, log: 'Nothing new to publish — your site is up to date.' })
      const commit = await git(['commit', '-m', 'Update portfolio']); log += commit.out
      if (!commit.ok) return json(res, 200, { ok: false, log: log + '\nCommit failed. If git asks who you are: git config --global user.name "Your Name" and git config --global user.email "you@example.com"' })
      let push = await git(['push']); log += push.out
      if (!push.ok) { push = await git(['push', '-u', 'origin', 'HEAD']); log += push.out }
      return json(res, 200, { ok: push.ok, log: push.ok ? log + '\n✔ Pushed. GitHub is building your site — it is live in about a minute.' : log })
    }
    return fail(res, 404, 'Unknown API route')
  } catch (e) {
    console.error('API error', e)
    return fail(res, 500, e.message)
  }
}

// ───────────────────────── http server ─────────────────────────────────────
const RELOAD_JS = `(()=>{const es=new EventSource('/__events');let bar;
const show=(m)=>{if(!bar){bar=document.createElement('div');bar.style.cssText='position:fixed;z-index:99999;left:0;right:0;top:0;background:#b3261e;color:#fff;font:14px/1.4 system-ui;padding:10px 16px;white-space:pre-wrap';document.body.appendChild(bar)}bar.textContent='⚠ '+m;bar.hidden=false};
es.onmessage=(e)=>{const m=JSON.parse(e.data);if(m.type==='reload')location.reload();else if(m.type==='error')show(m.message);else if(m.type==='building'&&bar)bar.hidden=true}})()`

function serveFile(res, file, extra = {}) {
  const ext = path.extname(file).toLowerCase()
  res.writeHead(extra.status || 200, { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': 'no-store', ...extra.headers })
  fs.createReadStream(file).pipe(res)
}

// Inside GitHub Codespaces the port is reachable at https://<codespace>-<port>.<domain> (private to the owner by default).
// That one exact address is accepted in addition to localhost.
const IN_CODESPACE = process.env.CODESPACES === 'true'
const forwardedHost = (port) => (IN_CODESPACE && process.env.CODESPACE_NAME && process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN
  ? `${process.env.CODESPACE_NAME}-${port}.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}` : null)

export async function startStudio({ port = 4321, open = true } = {}) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost')
    // only this computer, only our own pages (blocks DNS-rebinding and cross-site requests)
    const fwd = forwardedHost(actual)
    const hostOk = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '') || (!!fwd && req.headers.host === fwd)
    if (!hostOk) { res.writeHead(403); return res.end('Forbidden') }
    const originOk = (o) => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o) || (!!fwd && o === `https://${fwd}`)
    if (req.method !== 'GET' && (req.headers['x-studio'] !== '1' || (req.headers.origin && !originOk(req.headers.origin)))) { res.writeHead(403); return res.end('Forbidden') }

    // easy to type: /studio opens the editor. In Codespaces the plain address opens the editor too
    // (the preview inside the editor and the "Open site" link use ?site so they still show the website).
    if (url.pathname === '/studio' || url.pathname === '/studio/' ||
        (IN_CODESPACE && url.pathname === '/' && !url.searchParams.has('site') && req.headers['sec-fetch-dest'] === 'document')) {
      res.writeHead(302, { location: '/__studio/' }); return res.end()
    }

    if (url.pathname === '/__events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' })
      res.write(`data: ${JSON.stringify(status.type === 'reload' ? { type: 'ok' } : status)}\n\n`) // never replay 'reload' (would loop)
      clients.add(res); req.on('close', () => clients.delete(res)); return
    }
    if (url.pathname === '/__reload.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end(RELOAD_JS) }
    if (url.pathname.startsWith('/__api/')) return api(req, res, url)

    if (url.pathname === '/__thumb') {
      try {
        const ref = url.searchParams.get('path') || ''
        const w = Math.min(1200, Number(url.searchParams.get('w')) || 360)
        const abs = inContent(ref)
        if (!IMAGE_EXT.test(abs) || !exists(abs)) { res.writeHead(404); return res.end() }
        const st = fs.statSync(abs)
        const cache = path.join(ROOT, '.cache', 'thumbs'); ensureDir(cache)
        const f = path.join(cache, sha1(`${ref}|${st.mtimeMs}|${st.size}|${w}`) + '.webp')
        if (!exists(f)) await sharp(abs, { failOn: 'none' }).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 70 }).toFile(f)
        return serveFile(res, f, { headers: { 'cache-control': 'max-age=3600' } })
      } catch { res.writeHead(404); return res.end() }
    }

    if (url.pathname.startsWith('/__studio')) {
      let rel = url.pathname.replace(/^\/__studio\/?/, '') || 'index.html'
      const abs = path.resolve(STUDIO, rel)
      if (!abs.startsWith(STUDIO) || !exists(abs)) { res.writeHead(404); return res.end('Not found') }
      return serveFile(res, abs)
    }
    if (url.pathname === '/__studio') { res.writeHead(302, { location: '/__studio/' }); return res.end() }

    // the preview site
    let rel = decodeURIComponent(url.pathname)
    let abs = path.resolve(DEV, '.' + rel)
    if (!abs.startsWith(DEV)) { res.writeHead(403); return res.end() }
    if (exists(abs) && fs.statSync(abs).isDirectory()) abs = path.join(abs, 'index.html')
    if (!exists(abs)) { const nf = path.join(DEV, '404.html'); return exists(nf) ? serveFile(res, nf, { status: 404 }) : (res.writeHead(404), res.end('Building…')) }
    return serveFile(res, abs)
  })

  const listen = (p) => new Promise((resolve, reject) => { server.once('error', reject); server.listen(p, '127.0.0.1', () => resolve(p)) })
  let actual = port
  for (let i = 0; i < 10; i++) {
    try { await listen(actual); break } catch (e) { if (e.code !== 'EADDRINUSE') throw e; actual++; server.removeAllListeners('error') }
  }
  watch()
  await rebuild()
  const fwdNow = forwardedHost(actual)
  const studioUrl = fwdNow ? `https://${fwdNow}/__studio/` : `http://localhost:${actual}/__studio/`
  console.log(`\n  Studio is running:  ${studioUrl}\n  Live site preview:  ${studioUrl.replace('__studio/', '')}\n  (press Ctrl+C to stop)\n`)
  if (IN_CODESPACE && process.env.BROWSER) execFile(process.env.BROWSER, [studioUrl], () => {}) // opens a tab in your own browser
  if (open && !IN_CODESPACE) {
    const cmd = process.platform === 'darwin' ? ['open', [studioUrl]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', studioUrl]] : ['xdg-open', [studioUrl]]
    execFile(cmd[0], cmd[1], () => {})
  }
  return server
}
