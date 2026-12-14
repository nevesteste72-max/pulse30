// Client side of the Pulse30 payments (see api/*.js). The access token is the proof of purchase:
// it is issued only after Stripe confirms the checkout (or an admin VIP pass is verified), and
// the server re-checks live access every time it is presented.
import { getAccessText } from './accessTranslations.js'

const TOKEN_KEY = 'pulse30_access'
const INVITE_KEY = 'pulse30_invite_code'

// Payments switch. Off (the default) = open test mode: the quiz builds the plan for free and the
// whole app is unlocked. Build with VITE_PAYWALL=on (and set PAYWALL=on on the server) to charge
// through Stripe.
export const PAYWALL_ON = import.meta.env.VITE_PAYWALL === 'on'
export const STRIPE_PK = (import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || '').trim()
export const EMBEDDED_CHECKOUT_ON = !!STRIPE_PK

export function getAccessToken() {
  try { return localStorage.getItem(TOKEN_KEY) || '' } catch { return '' }
}
export function setAccessToken(token) {
  try { if (token) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY) } catch { /* private mode */ }
}

export function getSavedInviteCode() {
  try { return localStorage.getItem(INVITE_KEY) || '' } catch { return '' }
}
export function setSavedInviteCode(code) {
  try { if (code) localStorage.setItem(INVITE_KEY, code); else localStorage.removeItem(INVITE_KEY) } catch { /* */ }
}

async function call(path, { method = 'GET', body, auth = false } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (auth) headers.Authorization = 'Bearer ' + getAccessToken()
  let r
  try {
    r = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    const e = new Error('offline'); e.status = 0; throw e
  }
  const data = await r.json().catch(() => ({}))
  if (!r.ok) { const e = new Error(data.error || 'HTTP ' + r.status); e.status = r.status; throw e }
  return data
}

// Opens Stripe Checkout. Resolves with { url, clientSecret, sessionId }.
export async function startCheckout({
  email,
  name,
  plan,
  lang,
  quiz,
  invite,
  promoDiscountPct = 0,
  promoCode = '',
  branch = '',
  embedded = EMBEDDED_CHECKOUT_ON
}) {
  const data = await call('/api/checkout', {
    method: 'POST',
    body: {
      email,
      name,
      plan,
      lang,
      quiz,
      invite: invite || '',
      promoDiscountPct: Number(promoDiscountPct) || 0,
      promoCode: promoCode || '',
      branch: branch || '',
      embedded: !!embedded
    }
  })
  return {
    url: data.url || '',
    clientSecret: data.clientSecret || '',
    sessionId: data.sessionId || ''
  }
}

// Captures email + name pre-paywall so quiz abandoners appear in the CRM Kanban.
export const captureQuizLead = ({ email, name, lang, branch, fitnessScore, marketing, quiz }) =>
  call('/api/lead', {
    method: 'POST',
    body: { mode: 'capture', email, name, lang, branch, fitnessScore, marketing: !!marketing, quiz }
  })

// After Stripe redirects back: proves the payment and returns {token, subscription, quiz, lang}.
export const redeemCheckout = sessionId =>
  call('/api/access?session_id=' + encodeURIComponent(sessionId))

// Redeems a signed admin VIP no-card pass (?vip=<TOKEN>).
export const redeemVipPass = vipToken =>
  call('/api/access?vip=' + encodeURIComponent(vipToken))

export const fetchSubscription = () => call('/api/subscription', { auth: true }).then(r => r.subscription)

export const fetchSubscriptionDetails = () => call('/api/subscription', { auth: true })

export const changeSubscription = (action, extra = {}) =>
  call('/api/subscription', { method: 'POST', auth: true, body: { action, ...extra } }).then(r => r.subscription)

export const openBillingPortal = () =>
  call('/api/subscription', { method: 'POST', auth: true, body: { action: 'portal' } }).then(r => r.url)

// Referral & VIP invite endpoints
export const verifyInvite = code =>
  call('/api/referral?code=' + encodeURIComponent(code))

export const fetchMyReferral = () =>
  call('/api/referral', { auth: true })

// Free mode: e-mails the plan link (rebuilds the same plan on any device)
export const sendPlanEmail = ({ email, name, quiz, marketing }) =>
  call('/api/lead', { method: 'POST', body: { email, name, quiz, marketing } })
export const openPlanLink = token => call('/api/plan?t=' + encodeURIComponent(token)).then(r => r.quiz)

export const requestAccessLink = (email, lang = 'pt') =>
  call('/api/restore', { method: 'POST', body: { email, lang } })

export const askCoach = ({ profile, messages }) =>
  call('/api/coach', { method: 'POST', auth: true, body: { profile, messages } }).then(r => r.advice)

// Statuses that keep the app unlocked. Mirrors ACCESS_STATUSES on the server.
export const subscriptionGivesAccess = sub => !!sub && sub.has_access === true

// Error code → localized message shown to the buyer (PT / PL / FR / EN / ES).
export function checkoutErrorMessage(e, lang = 'pt') {
  if (!e) return ''
  if (e.status === 0) return getAccessText(lang, 'checkoutErrOffline')
  if (e.message === 'invalid_body') return getAccessText(lang, 'checkoutErrInvalidBody')
  if (e.message === 'payments_not_configured') return getAccessText(lang, 'checkoutErrNotConfigured')
  return getAccessText(lang, 'checkoutErrDefault')
}
