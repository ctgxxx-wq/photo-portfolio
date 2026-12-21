// npm run fresh   →  removes the demo photos, demo galleries and sample journal post, so you can start with your own work.
// Only files listed in content/.demo-content.json are deleted; anything you added yourself is never touched.
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline/promises'
import { CONTENT, readYaml } from '../src/util.js'
import { saveYaml } from '../src/yamlsave.js'

const marker = path.join(CONTENT, '.demo-content.json')
if (!fs.existsSync(marker)) {
  console.log('\n✔ Nothing to do — the demo content is already gone.\n')
  process.exit(0)
}
const demo = JSON.parse(fs.readFileSync(marker, 'utf8'))
const targets = [
  ...(demo.galleries || []).map((g) => path.join('galleries', g)),
  ...(demo.media || []).map((m) => path.join('media', m)),
  ...(demo.journal || []).map((j) => path.join('journal', j))
].filter((t) => fs.existsSync(path.join(CONTENT, t)))

console.log('\nThis removes the demo content, so you can start with your own photos:\n')
for (const t of targets) console.log('  • content/' + t)
console.log('\nand clears the demo pictures/testimonials from the home page and About page.')
console.log('(Your site title, menu, colours and template stay as they are.)\n')

if (!process.argv.includes('--yes')) {
  if (!process.stdin.isTTY) { console.error('Run this in a terminal, or add --yes to skip the question.'); process.exit(1) }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  const answer = (await rl.question('Type "yes" to continue: ')).trim().toLowerCase()
  rl.close()
  if (answer !== 'yes') { console.log('\nCancelled. Nothing was changed.\n'); process.exit(0) }
}

for (const t of targets) fs.rmSync(path.join(CONTENT, t), { recursive: true, force: true })

// home page: keep hero, gallery cards, intro text and call-to-action — without demo pictures or made-up testimonials
const siteFile = path.join(CONTENT, 'site.yml')
const site = readYaml(siteFile) || {}
const keep = (site.home?.sections || []).filter((s) => ['hero', 'galleries', 'text', 'cta'].includes(s.type))
for (const s of keep) {
  if (s.type === 'hero') s.images = []
  if (s.type === 'text') delete s.image
}
if (site.home) saveYaml(siteFile, { ...site, home: { ...site.home, sections: keep } })

// About page: drop the demo portrait
const about = path.join(CONTENT, 'pages', 'about.md')
if (fs.existsSync(about)) {
  fs.writeFileSync(about, fs.readFileSync(about, 'utf8').replace(/^image:.*\n/m, '# image: media/portrait.jpg   # your portrait: put it in content/media/ and remove the first #\n'))
}

// a first, empty gallery to drop photos into
const first = path.join(CONTENT, 'galleries', 'my-first-gallery')
if (!fs.existsSync(first)) {
  fs.mkdirSync(first, { recursive: true })
  fs.writeFileSync(path.join(first, 'gallery.yml'), 'title: "My first gallery"\n# description: ""\n# layout: masonry      # grid | masonry | justified | slideshow\n')
}
fs.rmSync(marker)

console.log('\n✔ Done. Next steps:')
console.log('  1. Copy your best photos into content/galleries/my-first-gallery/ (or use Studio → Galleries).')
console.log('  2. Add 1–3 big pictures to the home page: Studio → Home → Hero (or content/media/ + site.yml).')
console.log('  3. Replace "YOUR NAME", your email and social links in content/site.yml (Studio → Site).')
console.log('  Preview any time with  npm start\n')
