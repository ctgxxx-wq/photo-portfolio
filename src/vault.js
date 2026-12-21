// Real protection for private client galleries on a static host.
//
//  password ──PBKDF2-SHA256 (600 000 rounds, random salt)──▶ key-encryption key
//  random 256-bit content key ──wrapped with──▶ that key           (in the page)
//  gallery data (title, captions, Google-Drive link, file list) ──AES-256-GCM──▶ (in the page)
//  every preview image ──AES-256-GCM──▶ client/<slug>/<hash>.bin    (unreadable without the key)
//
// Nothing readable (no photo, no caption, no download link) is published.
// The browser decrypts everything locally with the Web Crypto API (see src/client/vault.js).
import crypto from 'node:crypto'

export const ITERATIONS = 600_000
const b64 = (buf) => Buffer.from(buf).toString('base64')

function gcm(key, plain) {
  const iv = crypto.randomBytes(12)
  const c = crypto.createCipheriv('aes-256-gcm', key, iv)
  const ct = Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]) // WebCrypto expects tag appended
  return { iv, ct }
}

export function normalizePassword(pw) { return String(pw).trim().normalize('NFC') }

/**
 * @param password  plain password (only used here, never published)
 * @param manifest  JSON-serialisable object (becomes encrypted)
 * @param files     [{ id, data: Buffer }]  → returns encrypted files named by content hash
 */
export function lock({ password, manifest, files }) {
  const salt = crypto.randomBytes(16)
  const kek = crypto.pbkdf2Sync(normalizePassword(password), salt, ITERATIONS, 32, 'sha256')
  const contentKey = crypto.randomBytes(32)
  const wrap = gcm(kek, contentKey)

  const encFiles = {}
  for (const f of files) {
    const { iv, ct } = gcm(contentKey, f.data)
    const out = Buffer.concat([iv, ct])
    const name = crypto.createHash('sha256').update(out).digest('hex').slice(0, 20) + '.bin'
    encFiles[f.id] = { name, data: out }
  }
  const finalManifest = manifest(Object.fromEntries(Object.entries(encFiles).map(([id, f]) => [id, f.name])))
  const m = gcm(contentKey, Buffer.from(JSON.stringify(finalManifest), 'utf8'))
  return {
    vault: { v: 1, iter: ITERATIONS, salt: b64(salt), wrap: { iv: b64(wrap.iv), ct: b64(wrap.ct) }, data: { iv: b64(m.iv), ct: b64(m.ct) } },
    files: Object.values(encFiles)
  }
}
