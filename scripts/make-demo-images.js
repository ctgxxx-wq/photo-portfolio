// Generates the abstract placeholder "photos" that ship with the template.
// They are created from scratch (no stock photos, no licences, no people),
// so you can delete the whole demo content and replace it with your own.
//
//   npm run demo-images
//
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const PALETTES = {
  dusk:   ['#2b1b3d', '#a24a6b', '#f2a65a', '#ffe1a8'],
  ocean:  ['#0b2a3d', '#2f6f8f', '#9ccbd6', '#f4efe6'],
  desert: ['#5b2c1a', '#c1673a', '#efb27a', '#fbe6c4'],
  forest: ['#0f2a22', '#2c5d49', '#8fb59a', '#e7efd9'],
  rose:   ['#3a1f2a', '#b5667a', '#f1b7b0', '#fff0e6'],
  mist:   ['#26303a', '#6b7f8f', '#b9c6cf', '#f1f3f2'],
  gold:   ['#2a2012', '#8c6a2f', '#e0b866', '#fff3d1']
}

function mountains(r, W, H, pal) {
  let s = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${pal[0]}"/><stop offset=".55" stop-color="${pal[1]}"/>
    <stop offset=".85" stop-color="${pal[2]}"/><stop offset="1" stop-color="${pal[3]}"/></linearGradient>
    <filter id="b"><feGaussianBlur stdDeviation="${W / 160}"/></filter></defs>
    <rect width="${W}" height="${H}" fill="url(#sky)"/>
    <circle cx="${W * (0.3 + r() * 0.4)}" cy="${H * 0.52}" r="${W * 0.09}" fill="${pal[3]}" opacity=".9" filter="url(#b)"/>`
  for (let layer = 0; layer < 4; layer++) {
    const base = H * (0.58 + layer * 0.11)
    const amp = H * (0.2 - layer * 0.035)
    let d = `M0 ${H} L0 ${base}`
    let x = 0
    while (x < W) {
      x += W / (7 + r() * 6)
      d += ` L${Math.min(x, W)} ${base - r() * amp}`
    }
    d += ` L${W} ${H} Z`
    const t = layer / 3
    s += `<path d="${d}" fill="${pal[0]}" opacity="${0.35 + t * 0.65}" ${layer < 2 ? 'filter="url(#b)"' : ''}/>`
  }
  return s
}

function dunes(r, W, H, pal) {
  let s = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal[2]}"/><stop offset="1" stop-color="${pal[3]}"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#sky)"/>`
  for (let i = 0; i < 6; i++) {
    const y = H * (0.35 + i * 0.12)
    const k = r() * 0.15 + 0.08
    let d = `M0 ${H} L0 ${y}`
    for (let x = 0; x <= W; x += W / 12) d += ` Q${x + W / 24} ${y - H * k * (r() + 0.3)} ${x + W / 12} ${y + H * 0.02 * (r() - 0.5)}`
    d += ` L${W} ${H} Z`
    const tone = i / 5
    s += `<path d="${d}" fill="${i % 2 ? pal[1] : pal[0]}" opacity="${0.3 + tone * 0.7}"/>`
  }
  return s
}

function sea(r, W, H, pal) {
  const hz = H * (0.5 + r() * 0.1)
  let s = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal[0]}"/><stop offset="1" stop-color="${pal[3]}"/></linearGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal[2]}"/><stop offset="1" stop-color="${pal[0]}"/></linearGradient></defs>
    <rect width="${W}" height="${hz}" fill="url(#sky)"/><rect y="${hz}" width="${W}" height="${H - hz}" fill="url(#sea)"/>`
  for (let i = 0; i < 38; i++) {
    const y = hz + (H - hz) * Math.pow(r(), 1.6)
    const w = W * (0.05 + r() * 0.3) * (0.4 + (y - hz) / (H - hz))
    s += `<rect x="${r() * W - w / 2}" y="${y}" width="${w}" height="${1 + (y - hz) / 60}" fill="${pal[3]}" opacity="${0.1 + r() * 0.35}"/>`
  }
  return s
}

function bokeh(r, W, H, pal) {
  let s = `<defs><radialGradient id="bg" cx=".5" cy=".4" r=".9"><stop offset="0" stop-color="${pal[1]}"/><stop offset="1" stop-color="${pal[0]}"/></radialGradient>
    <filter id="b"><feGaussianBlur stdDeviation="${W / 300}"/></filter></defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>`
  for (let i = 0; i < 46; i++) {
    const rad = W * (0.02 + r() * 0.07)
    s += `<circle cx="${r() * W}" cy="${r() * H}" r="${rad}" fill="${pal[2 + (i % 2)]}" opacity="${0.12 + r() * 0.35}" filter="url(#b)"/>`
  }
  return s
}

function trees(r, W, H, pal) {
  let s = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal[3]}"/><stop offset="1" stop-color="${pal[2]}"/></linearGradient>
    <filter id="b"><feGaussianBlur stdDeviation="${W / 220}"/></filter></defs>
    <rect width="${W}" height="${H}" fill="url(#sky)"/>`
  for (let layer = 0; layer < 3; layer++) {
    const n = 10 + layer * 9
    for (let i = 0; i < n; i++) {
      const x = r() * W
      const w = W * (0.012 + r() * 0.025) * (1 + (2 - layer) * 0.6)
      const top = r() * H * 0.25
      s += `<rect x="${x}" y="${top}" width="${w}" height="${H}" fill="${pal[layer === 0 ? 1 : 0]}" opacity="${0.25 + layer * 0.3}" ${layer === 0 ? 'filter="url(#b)"' : ''}/>`
    }
  }
  return s
}

function arch(r, W, H, pal) {
  const aw = W * 0.5, ax = W * 0.25, top = H * 0.2
  return `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${pal[3]}"/><stop offset="1" stop-color="${pal[2]}"/></linearGradient>
    <linearGradient id="in" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal[1]}"/><stop offset="1" stop-color="${pal[0]}"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <path d="M${ax} ${H} V${top + aw / 2} A${aw / 2} ${aw / 2} 0 0 1 ${ax + aw} ${top + aw / 2} V${H} Z" fill="url(#in)"/>
    <rect y="${H * 0.86}" width="${W}" height="${H * 0.14}" fill="${pal[0]}" opacity=".35"/>`
}

const SCENES = { mountains, dunes, sea, bokeh, trees, arch }

async function make(file, scene, palName, W, H, seed) {
  const r = rng(seed)
  const body = SCENES[scene](r, W, H, PALETTES[palName])
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`
  const grain = await sharp({ create: { width: W, height: H, channels: 3, background: '#808080', noise: { type: 'gaussian', mean: 128, sigma: 28 } } })
    .ensureAlpha(0.1).png().toBuffer()
  fs.mkdirSync(path.dirname(file), { recursive: true })
  await sharp(Buffer.from(svg)).composite([{ input: grain, blend: 'overlay' }]).jpeg({ quality: 82, mozjpeg: true }).toFile(file)
}

// [file, scene, palette, w, h]
const SETS = {
  'galleries/golden-hour-weddings': [
    ['01-first-light', 'mountains', 'dusk', 1800, 1200], ['02-the-vows', 'bokeh', 'rose', 1200, 1800],
    ['03-the-aisle', 'arch', 'rose', 1200, 1500], ['04-confetti', 'bokeh', 'gold', 1800, 1200],
    ['05-lakeside', 'sea', 'mist', 1800, 1200], ['06-evening-dance', 'bokeh', 'dusk', 1500, 1500],
    ['07-bridal-portrait', 'arch', 'gold', 1200, 1800], ['08-rings', 'bokeh', 'rose', 1800, 1200],
    ['09-last-song', 'mountains', 'rose', 1800, 1000], ['10-sparklers', 'bokeh', 'dusk', 1200, 1800]
  ],
  'galleries/travel-stories': [
    ['01-dunes', 'dunes', 'desert', 1800, 1200], ['02-fjord', 'sea', 'ocean', 1800, 1000],
    ['03-pine-forest', 'trees', 'forest', 1200, 1800], ['04-high-pass', 'mountains', 'mist', 1800, 1200],
    ['05-salt-flats', 'dunes', 'gold', 1800, 1200], ['06-morning-mist', 'trees', 'mist', 1500, 1500],
    ['07-coast-road', 'sea', 'dusk', 1800, 1200], ['08-red-canyon', 'dunes', 'dusk', 1200, 1800],
    ['09-island-light', 'sea', 'rose', 1800, 1200], ['10-summit', 'mountains', 'ocean', 1800, 1200],
    ['11-old-town', 'arch', 'desert', 1200, 1500], ['12-aurora-night', 'mountains', 'forest', 1800, 1000]
  ],
  'galleries/portraits': [
    ['01', 'arch', 'mist', 1200, 1600], ['02', 'bokeh', 'gold', 1200, 1600], ['03', 'arch', 'forest', 1200, 1600],
    ['04', 'bokeh', 'rose', 1200, 1600], ['05', 'arch', 'rose', 1200, 1600], ['06', 'bokeh', 'mist', 1200, 1600]
  ],
  'galleries/client-demo-k7x2': [
    ['01', 'mountains', 'gold', 1800, 1200], ['02', 'bokeh', 'rose', 1200, 1800], ['03', 'arch', 'gold', 1200, 1500],
    ['04', 'sea', 'rose', 1800, 1200], ['05', 'bokeh', 'dusk', 1800, 1200], ['06', 'mountains', 'dusk', 1800, 1200],
    ['07', 'arch', 'rose', 1200, 1800], ['08', 'bokeh', 'gold', 1500, 1500]
  ],
  media: [
    ['hero-1', 'mountains', 'dusk', 2400, 1400], ['hero-2', 'sea', 'ocean', 2400, 1400], ['hero-3', 'dunes', 'desert', 2400, 1400],
    ['about', 'arch', 'rose', 1200, 1500]
  ]
}

let seed = 11
for (const [dir, items] of Object.entries(SETS)) {
  for (const [name, scene, pal, w, h] of items) {
    await make(path.join(ROOT, 'content', dir, name + '.jpg'), scene, pal, w, h, (seed += 7919))
    process.stdout.write('.')
  }
}
console.log('\nDemo images written to content/')
