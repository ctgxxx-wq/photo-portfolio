// npm run new-gallery "Anna & Tom — Wedding"          → public gallery
// npm run new-gallery "Anna & Tom — Wedding" --private → private client gallery with a random password
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { CONTENT, slugify } from '../src/util.js'

const args = process.argv.slice(2)
const isPrivate = args.includes('--private')
const title = args.filter((a) => !a.startsWith('--')).join(' ').trim()
if (!title) {
  console.log('Usage:  npm run new-gallery "Gallery title" [-- --private]')
  process.exit(1)
}
const rand = (n, alphabet = 'abcdefghjkmnpqrstuvwxyz23456789') => Array.from(crypto.randomBytes(n), (b) => alphabet[b % alphabet.length]).join('')
const name = slugify(title) + (isPrivate ? '-' + rand(4) : '')
const dir = path.join(CONTENT, 'galleries', name)
if (fs.existsSync(dir)) { console.error(`Folder already exists: content/galleries/${name}`); process.exit(1) }
fs.mkdirSync(dir, { recursive: true })

let yml = `title: ${JSON.stringify(title)}\n# description: ""\n# date: ${new Date().toISOString().slice(0, 10)}\n# location: ""\n# layout: masonry      # grid | masonry | justified | slideshow\n# photo_downloads: true # adds a download button for single photos to the viewer\n`
let password = ''
if (isPrivate) {
  password = `${rand(5)}-${rand(5)}-${rand(5)}`
  yml += `visibility: private\npassword: ${password}\ndownload: ""            # paste your Google Drive share link here\n# show_title: true       # show the title (e.g. client names) already on the password page. Default: hidden until unlocked\n# message: "Hi! Here is your preview gallery."\n`
}
fs.writeFileSync(path.join(dir, 'gallery.yml'), yml)

console.log(`\n✔ Created content/galleries/${name}/`)
console.log('  → Copy your photos into that folder, then publish.')
if (isPrivate) {
  console.log(`\n  Private link : <your-site>/client/${name}/`)
  console.log(`  Password     : ${password}   (stored in gallery.yml; change it any time)`)
  console.log('  Don\'t forget to paste the Google Drive link into gallery.yml → download:')
}
console.log()
