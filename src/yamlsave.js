import fs from 'node:fs'
import path from 'node:path'
import YAML from 'yaml'
import { ensureDir, exists, readText } from './util.js'

const isPlain = (v) => v && typeof v === 'object' && !Array.isArray(v)
/** update a YAML node in place so comments and formatting you wrote survive */
function mergeInto(doc, parent, key, value) {
  const node = parent.get(key, true)
  if (YAML.isMap(node) && isPlain(value)) {
    for (const k of Object.keys(value)) mergeInto(doc, node, k, value[k])
    for (const item of [...node.items]) { const k = YAML.isScalar(item.key) ? item.key.value : item.key; if (!(k in value)) node.delete(k) }
    return
  }
  if (YAML.isScalar(node) && (value === null || typeof value !== 'object')) { if (node.value !== value) node.value = value; return }
  if (node && JSON.stringify(node.toJSON()) === JSON.stringify(value)) return
  const created = doc.createNode(value)
  if (YAML.isSeq(created)) for (const it of created.items) if (YAML.isMap(it) && it.items.length <= 4 && it.items.every((p) => YAML.isScalar(p.value))) it.flow = true // compact one-line items
  if (node && typeof node === 'object') { created.comment = node.comment; created.commentBefore = node.commentBefore }
  parent.set(key, created)
}
export function saveYaml(file, obj) {
  const doc = exists(file) ? YAML.parseDocument(readText(file)) : new YAML.Document({})
  if (!YAML.isMap(doc.contents)) doc.contents = doc.createNode({})
  for (const k of Object.keys(obj)) mergeInto(doc, doc.contents, k, obj[k])
  for (const item of [...doc.contents.items]) { const k = YAML.isScalar(item.key) ? item.key.value : item.key; if (!(k in obj)) doc.contents.delete(k) }
  ensureDir(path.dirname(file))
  // The YAML library can attach a trailing comment to the end of the previous list and indent it; section dividers (# ─── …) always belong at the left edge.
  const text = doc.toString({ lineWidth: 0 }).replace(/^[ \t]+(# ─── )/gm, '$1')
  fs.writeFileSync(file, text)
}

