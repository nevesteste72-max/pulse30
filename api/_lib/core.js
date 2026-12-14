// Shared helpers for the Pulse30 Vercel Functions. Files under api/_lib are not routes.
//
// Stripe is the only source of truth for who paid: there is no database. The browser keeps a
// signed access token (subscription id + customer + email) and every gated call re-checks the
// subscription in Stripe, so a cancelled or unpaid subscription loses access on the next check.
import crypto from 'node:crypto'
import Stripe from 'stripe'

export const PLANS = {
  annual: { id: 'annual', amount: 3990, interval: 'year', intervalCount: 1, lookupKey: 'pulse30_annual_v1', name: 'Pulse30 — Plano Anual' },
  quarterly: { id: 'quarterly', amount: 2490, interval: 'month', intervalCount: 3, lookupKey: 'pulse30_quarterly_v1', name: 'Pulse30 — Plano Trimestral (12 Semanas)' },
  monthly: { id: 'monthly', amount: 990, interval: 'month', intervalCount: 1, lookupKey: 'pulse30_monthly_v1', name: 'Pulse30 — Plano Mensal' }
}
export const TRIAL = { days: 7, amount: 100, lookupKey: 'pulse30_trial_fee_v1', name: 'Pulse30 — Acesso 7 dias' }
export const REFERRAL = { friendTrialDays: 15, rewardCents: 500 }   // 5,00 € credit per converted friend (2 friends = 1 free month)

// past_due keeps access while Stripe retries the card; Stripe cancels it if the retries fail.
const ACCESS_STATUSES = new Set(['trialing', 'active', 'past_due'])

let stripeClient = null
export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) throw httpError(503, 'payments_not_configured')
  if (!stripeClient) stripeClient = new Stripe(key)
  return stripeClient
}

export function httpError(status, code) {
  const e = new Error(code)
  e.status = status
  return e
}

export function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers }
  })
}

// Wraps a handler so thrown httpErrors become JSON responses and anything else is a logged 500.
export function route(fn) {
  return async request => {
    try {
      return await fn(request)
    } catch (e) {
      if (e.status) return json(e.status, { error: e.message })
      if (e.type && String(e.type).startsWith('Stripe')) {
        console.error('[stripe]', e.type, e.code, e.message)
        return json(502, { error: 'payment_provider_error' })
      }
      console.error(e)
      return json(500, { error: 'internal_error' })
    }
  }
}

export async function readJson(request, schema) {
  let body
  try { body = await request.json() } catch { throw httpError(400, 'invalid_json') }
  const parsed = schema.safeParse(body)
  if (!parsed.success) throw httpError(400, 'invalid_body')
  return parsed.data
}

export function publicOrigin(request) {
  const fixed = process.env.PUBLIC_URL
  if (fixed) return fixed.replace(/\/+$/, '')
  return new URL(request.url).origin
}

/* ---------- signed tokens (access, VIP passes & invites) ---------- */

const b64u = buf => Buffer.from(buf).toString('base64url')

function tokenSecret() {
  const s = process.env.ACCESS_TOKEN_SECRET
  if (!s || s.length < 32) throw httpError(503, 'access_not_configured')
  return s
}

function signPayload(obj, domain = '') {
  const payload = b64u(JSON.stringify(obj))
  const mac = crypto.createHmac('sha256', tokenSecret()).update(domain + payload).digest('base64url')
  return `${payload}.${mac}`
}

function verifyPayload(token, domain = '') {
  if (typeof token !== 'string' || !token.includes('.')) return null
  const [payload, mac] = token.split('.')
  const expected = crypto.createHmac('sha256', tokenSecret()).update(domain + payload).digest('base64url')
  const a = Buffer.from(mac || '')
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  } catch { return null }
}

export function signAccessToken({ subscriptionId, customerId, email }) {
  return signPayload({ v: 1, s: subscriptionId, c: customerId, e: email, t: Date.now() })
}

// Signed no-card VIP pass token (works directly with /api/coach and /api/subscription until exp).
export function signVipAccessToken({ days = 30, label = 'Passe VIP', email = '', name = '' }) {
  const nowSec = Math.floor(Date.now() / 1000)
  const exp = nowSec + Math.max(1, Math.min(365, Math.round(days))) * 86400
  const id = 'vip_' + crypto.randomBytes(6).toString('hex')
  return signPayload({
    v: 1,
    kind: 'vip',
    s: id,
    e: String(email || '').slice(0, 120),
    n: String(name || '').slice(0, 80),
    l: String(label || 'Passe VIP').slice(0, 80),
    d: days,
    iat: nowSec,
    exp,
    t: Date.now()
  })
}

export function verifyAccessToken(token) {
  const data = verifyPayload(token)
  return data && data.v === 1 && data.s ? data : null
}

// Signed invite / referral token (tamper-proof, carried in ?convite= or ?vip= URLs).
// kind: 'referral' (subscriber -> friend: 15d free + 5€ credit) | 'admin_checkout' (CRM invite w/ Stripe) | 'vip_pass' (CRM direct no-card pass)
export function signInviteToken({
  kind = 'admin_checkout',
  trialDays = 15,
  discountPct = 0,
  duration = 'once',
  label = '',
  inviterName = '',
  referrerSubId = '',
  referrerCustomerId = '',
  referrerEmail = '',
  expiresInDays = 60
}) {
  const exp = Math.floor(Date.now() / 1000) + Math.max(1, Math.min(365, expiresInDays)) * 86400
  return signPayload({
    v: 2,
    k: kind,
    d: Math.max(1, Math.min(365, Math.round(trialDays))),
    p: Math.max(0, Math.min(100, Math.round(discountPct))),
    dur: duration === 'forever' ? 'forever' : 'once',
    l: String(label || '').slice(0, 80),
    in: String(inviterName || '').slice(0, 60),
    rs: String(referrerSubId || '').slice(0, 80),
    rc: String(referrerCustomerId || '').slice(0, 80),
    re: String(referrerEmail || '').toLowerCase().slice(0, 120),
    exp
  }, 'inv:')
}

export function verifyInviteToken(token) {
  const data = verifyPayload(token, 'inv:')
  if (!data || data.v !== 2 || !data.k) return null
  if (data.exp && Math.floor(Date.now() / 1000) > data.exp) return null
  return {
    kind: data.k,
    trialDays: Number(data.d) || 15,
    discountPct: Number(data.p) || 0,
    duration: data.dur === 'forever' ? 'forever' : 'once',
    label: data.l || '',
    inviterName: data.in || '',
    referrerSubId: data.rs || '',
    referrerCustomerId: data.rc || '',
    referrerEmail: data.re || '',
    exp: data.exp
  }
}

export function bearer(request) {
  const h = request.headers.get('authorization') || ''
  return h.startsWith('Bearer ') ? h.slice(7).trim() : ''
}

/* ---------- subscriptions ---------- */

// Since API version 2025-03-31 the billing period lives on the subscription item.
export const periodEnd = sub => sub.items?.data?.[0]?.current_period_end || sub.current_period_end || null
const iso = sec => (sec ? new Date(sec * 1000).toISOString() : null)

export function hasAccess(sub) {
  return !!sub && ACCESS_STATUSES.has(sub.status)
}

export function vipPassAsSubscription(data) {
  const active = Math.floor(Date.now() / 1000) < (data.exp || 0)
  return {
    id: data.s,
    status: active ? 'trialing' : 'canceled',
    is_vip_pass: true,
    cancel_at_period_end: true,
    trial_start: data.iat || Math.floor((data.t || Date.now()) / 1000),
    trial_end: data.exp,
    ended_at: active ? null : data.exp,
    created: data.iat || Math.floor((data.t || Date.now()) / 1000),
    metadata: { plan: 'annual', vip_label: data.l || 'Passe VIP', email: data.e || '', name: data.n || '' },
    customer: { email: data.e || '', name: data.n || '' },
    items: { data: [{ current_period_end: data.exp, price: { unit_amount: 0, currency: 'eur', recurring: { interval: 'month' } } }] }
  }
}

// Extracts active Stripe coupon info from subscription (supports both Stripe v19 discounts array & legacy discount).
export function extractDiscount(sub) {
  const raw = sub.discounts?.[0]?.coupon || sub.discount?.coupon
  if (!raw || typeof raw !== 'object') return null
  return {
    id: raw.id,
    percent_off: raw.percent_off || null,
    amount_off: raw.amount_off ? raw.amount_off / 100 : null,
    duration: raw.duration || 'once',
    name: raw.name || (raw.percent_off ? `${raw.percent_off}% OFF` : 'Desconto')
  }
}

// The shape the app's store keeps in S.subscription. Statuses match the ones the UI already
// knows: trial_active | subscribed | cancelled | unpaid.
export function describeSubscription(sub) {
  const price = sub.items?.data?.[0]?.price
  const interval = price?.recurring?.interval || 'year'
  const intervalCount = price?.recurring?.interval_count || 1
  const planType = sub.metadata?.plan || (interval === 'month' ? (intervalCount === 3 ? 'quarterly' : 'monthly') : 'annual')
  const status = sub.status === 'trialing' ? 'trial_active'
    : sub.status === 'active' || sub.status === 'past_due' ? 'subscribed'
    : sub.status === 'canceled' ? 'cancelled'
    : 'unpaid'
  const customer = typeof sub.customer === 'object' ? sub.customer : null
  const isVip = !!sub.is_vip_pass
  return {
    id: sub.id,
    status,
    stripe_status: sub.status,
    is_vip_pass: isVip,
    vip_label: sub.metadata?.vip_label || '',
    has_access: hasAccess(sub),
    cancel_at_period_end: !!sub.cancel_at_period_end,
    plan_type: planType,
    billing_interval: interval,
    trial_amount: isVip ? 0 : TRIAL.amount / 100,
    recurring_amount: isVip ? 0 : (price?.unit_amount ?? PLANS[planType]?.amount ?? 0) / 100,
    currency: (price?.currency || 'eur').toUpperCase(),
    trial_starts_at: iso(sub.trial_start),
    trial_ends_at: iso(sub.trial_end),
    next_billing_date: isVip || sub.cancel_at_period_end || sub.status === 'canceled' ? null : iso(periodEnd(sub)),
    access_until: iso(sub.ended_at || periodEnd(sub) || sub.trial_end),
    cancelled_at: iso(sub.canceled_at),
    created_at: iso(sub.created),
    email: customer?.email || sub.metadata?.email || '',
    name: customer?.name || sub.metadata?.name || '',
    discount: extractDiscount(sub)
  }
}

// Small per-instance cache so the coach doesn't hit Stripe on every message.
const subCache = new Map()
export async function subscriptionForToken(token, { fresh = false } = {}) {
  const data = verifyAccessToken(token)
  if (!data) throw httpError(401, 'invalid_token')
  if (data.kind === 'vip') return vipPassAsSubscription(data)
  const hit = subCache.get(data.s)
  if (!fresh && hit && Date.now() - hit.at < 5 * 60 * 1000) return hit.sub
  const sub = await stripe().subscriptions.retrieve(data.s, { expand: ['customer', 'discounts.coupon'] })
  subCache.set(data.s, { sub, at: Date.now() })
  return sub
}
export function forgetSubscription(id) { subCache.delete(id) }

// Prices are found by lookup_key and created on first use, so a fresh Stripe account (test or
// live) needs no manual product setup.
const priceCache = new Map()
export async function ensurePrice({ lookupKey, name, amount, interval, intervalCount = 1 }) {
  if (priceCache.has(lookupKey)) return priceCache.get(lookupKey)
  const s = stripe()
  const found = await s.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 })
  let price = found.data[0]
  if (!price) {
    price = await s.prices.create({
      currency: 'eur',
      unit_amount: amount,
      lookup_key: lookupKey,
      product_data: { name },
      ...(interval ? { recurring: { interval, ...(intervalCount > 1 ? { interval_count: intervalCount } : {}) } } : {})
    })
  }
  priceCache.set(lookupKey, price.id)
  return price.id
}

// Deterministic Stripe Coupon creation/reuse (e.g. p30_disc_50_once, p30_disc_30_forever).
const couponCache = new Map()
export async function ensureCoupon({ pct, duration = 'once' }) {
  const cleanPct = Math.max(1, Math.min(100, Math.round(pct)))
  const cleanDur = duration === 'forever' ? 'forever' : 'once'
  const id = `p30_disc_${cleanPct}_${cleanDur}`
  if (couponCache.has(id)) return couponCache.get(id)
  const s = stripe()
  try {
    const existing = await s.coupons.retrieve(id)
    if (existing && existing.valid) {
      couponCache.set(id, existing.id)
      return existing.id
    }
  } catch { /* not found yet — create below */ }
  const created = await s.coupons.create({
    id,
    percent_off: cleanPct,
    duration: cleanDur,
    name: `Pulse30 ${cleanPct}% OFF (${cleanDur === 'forever' ? 'Vitalício' : '1.ª Fatura'})`
  })
  couponCache.set(id, created.id)
  return created.id
}

/* ---------- CRM owner login ---------- */
// The CRM is for the owner only and opens with one code: ADMIN_KEY on Vercel, chosen by the owner.
// Typing it once gives a signed 7-day session that the CRM sends as "Authorization: Bearer".
// Every session carries a fingerprint of the current ADMIN_KEY, so changing the code on Vercel
// signs every device out at once. No e-mail login: an e-mail account is easier to steal than a code.
const ADMIN_SESSION_DAYS = 7
const nowSec = () => Math.floor(Date.now() / 1000)
const keyPrint = () => crypto.createHash('sha256').update('pulse30-admin:' + (process.env.ADMIN_KEY || '')).digest('base64url').slice(0, 16)

export function checkAdminKey(got) {
  const key = process.env.ADMIN_KEY
  if (!key || typeof got !== 'string' || !got) return false
  const a = crypto.createHash('sha256').update(got).digest()
  const b = crypto.createHash('sha256').update(key).digest()
  return crypto.timingSafeEqual(a, b)
}

export function signAdminSession() {
  const iat = nowSec()
  return { token: signPayload({ v: 1, k: 'adm', kp: keyPrint(), iat, exp: iat + ADMIN_SESSION_DAYS * 86400 }, 'adm:'), exp: iat + ADMIN_SESSION_DAYS * 86400 }
}

export function verifyAdminSession(token) {
  const d = verifyPayload(token, 'adm:')
  return process.env.ADMIN_KEY && d && d.v === 1 && d.k === 'adm' && d.kp === keyPrint() && nowSec() < (d.exp || 0) ? d : null
}

export function requireAdmin(request) {
  const session = bearer(request)
  if (session && verifyAdminSession(session)) return
  if (!process.env.ADMIN_KEY) throw httpError(503, 'admin_not_configured')
  if (!checkAdminKey(request.headers.get('x-admin-key') || '')) throw httpError(401, 'admin_required')
}
