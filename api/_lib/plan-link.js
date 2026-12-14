// Opaque "your plan" links. The quiz answers (which include health data) travel inside the link
// AES-256-GCM encrypted, so a link in an inbox or a browser history reveals nothing, and no
// database is needed to rebuild the plan on another device.
import crypto from 'node:crypto'
import { httpError } from './core.js'

function key() {
  const s = process.env.LINK_SECRET
  if (!s || s.length < 32) throw httpError(503, 'links_not_configured')
  return crypto.createHash('sha256').update(s).digest()
}

export function sealPlan(answers) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv)
  const body = Buffer.concat([cipher.update(JSON.stringify(answers), 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url')
}

export function openPlan(token) {
  try {
    const raw = Buffer.from(String(token || ''), 'base64url')
    if (raw.length < 29) return null
    const decipher = crypto.createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12))
    decipher.setAuthTag(raw.subarray(12, 28))
    const text = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')
    return JSON.parse(text)
  } catch (e) {
    if (e.status) throw e
    return null
  }
}
