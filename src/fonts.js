// Self-hosted fonts (SIL Open Font License). No requests to Google at runtime —
// good for privacy/GDPR and for speed. Files live in /fonts and are vendored.
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, ensureDir, exists } from './util.js'

const SERIF = 'Georgia, "Times New Roman", serif'
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'

export const FONTS = {
  'cormorant-garamond': { label: 'Cormorant Garamond', kind: 'serif', stack: `"Cormorant Garamond", ${SERIF}` },
  'playfair-display': { label: 'Playfair Display', kind: 'serif', stack: `"Playfair Display", ${SERIF}` },
  'bodoni-moda': { label: 'Bodoni Moda', kind: 'serif', stack: `"Bodoni Moda", ${SERIF}` },
  'dm-serif-display': { label: 'DM Serif Display', kind: 'serif', stack: `"DM Serif Display", ${SERIF}` },
  lora: { label: 'Lora', kind: 'serif', stack: `"Lora", ${SERIF}` },
  'libre-baskerville': { label: 'Libre Baskerville', kind: 'serif', stack: `"Libre Baskerville", ${SERIF}` },
  inter: { label: 'Inter', kind: 'sans', stack: `"Inter", ${SANS}` },
  jost: { label: 'Jost', kind: 'sans', stack: `"Jost", ${SANS}` },
  montserrat: { label: 'Montserrat', kind: 'sans', stack: `"Montserrat", ${SANS}` },
  'dm-sans': { label: 'DM Sans', kind: 'sans', stack: `"DM Sans", ${SANS}` },
  'work-sans': { label: 'Work Sans', kind: 'sans', stack: `"Work Sans", ${SANS}` },
  manrope: { label: 'Manrope', kind: 'sans', stack: `"Manrope", ${SANS}` },
  'system-sans': { label: 'System sans-serif', kind: 'sans', stack: SANS, system: true },
  'system-serif': { label: 'System serif', kind: 'serif', stack: SERIF, system: true }
}

const RANGES = {
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  'latin-ext': 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF'
}

export function fontStack(id) { return (FONTS[id] || FONTS['system-sans']).stack }

/** Copies the needed font files to outDir/fonts and returns @font-face CSS (paths relative to assets/style.css). */
export function fontFaces(ids, outDir) {
  let css = ''
  for (const id of [...new Set(ids)]) {
    const f = FONTS[id]
    if (!f || f.system) continue
    const dir = path.join(ROOT, 'fonts', id)
    if (!exists(dir)) continue
    ensureDir(path.join(outDir, 'fonts', id))
    for (const [subset, range] of Object.entries(RANGES)) {
      for (const [style, weights] of [['normal', [300, 400, 500, 600]], ['italic', [400]]]) {
        for (const w of weights) {
          const file = `${id}-${subset}-${w}-${style}.woff2`
          if (!exists(path.join(dir, file))) continue
          fs.copyFileSync(path.join(dir, file), path.join(outDir, 'fonts', id, file))
          css += `@font-face{font-family:"${f.label}";font-style:${style};font-weight:${w};font-display:swap;src:url(../fonts/${id}/${file}) format("woff2");unicode-range:${range}}\n`
        }
      }
    }
  }
  return css
}
