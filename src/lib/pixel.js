import { loadClarity } from './clarity.js'

// Meta pixel, off until VITE_META_PIXEL_ID is set at build time AND the visitor accepts cookies
// (ConsentBanner). Only funnel events are sent — never weight, BMI, injuries or conditions.
const PIXEL_ID = import.meta.env.VITE_META_PIXEL_ID || ''
const CONSENT_KEY = 'pulse30_cookies'   // 'ok' | 'no'

export const pixelConfigured = () => !!PIXEL_ID
export function consentState() {
  try { return localStorage.getItem(CONSENT_KEY) || '' } catch { return '' }
}

let loaded = false
function load() {
  if (loaded || !PIXEL_ID || typeof window === 'undefined' || window.__semRastreio) return
  loaded = true
  /* eslint-disable */
  !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js')
  /* eslint-enable */
  window.fbq('init', PIXEL_ID)
  window.fbq('track', 'PageView')
}

export function setConsent(ok) {
  try { localStorage.setItem(CONSENT_KEY, ok ? 'ok' : 'no') } catch { /* */ }
  if (ok) {
    load()
    loadClarity()
  }
}

// Standard events: ViewContent (quiz start), Lead (e-mail given), InitiateCheckout (pay button),
// Purchase (Stripe-confirmed payment, value = amount really charged), CompleteRegistration (free
// plan). Custom: TreinoConcluido. Called freely — does nothing without pixel + consent.
export function track(event, params = {}, custom = false, eventId = '') {
  if (!PIXEL_ID || consentState() !== 'ok') return
  load()
  try {
    if (eventId) window.fbq(custom ? 'trackCustom' : 'track', event, params, { eventID: eventId })
    else window.fbq(custom ? 'trackCustom' : 'track', event, params)
  } catch { /* */ }
}

if (PIXEL_ID && consentState() === 'ok') load()
