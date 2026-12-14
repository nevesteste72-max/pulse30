// Microsoft Clarity, off until VITE_CLARITY_ID is set at build time AND the visitor accepts
// cookies (ConsentBanner). Health/biometric and PII screens carry data-clarity-mask="true".
const CLARITY_ID = (import.meta.env.VITE_CLARITY_ID || '').trim()
const CONSENT_KEY = 'pulse30_cookies' // 'ok' | 'no'

export const clarityConfigured = () => !!CLARITY_ID

function consentOk() {
  try { return localStorage.getItem(CONSENT_KEY) === 'ok' } catch { return false }
}

let loaded = false
export function loadClarity() {
  if (loaded || !CLARITY_ID || typeof window === 'undefined' || window.__semRastreio || !consentOk()) return
  loaded = true
  /* eslint-disable */
  ;(function (c, l, a, r, i, t, y) {
    c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments) }
    t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i
    y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y)
  })(window, document, 'clarity', 'script', CLARITY_ID)
  /* eslint-enable */
}

export function clarityTag(key, value) {
  if (!CLARITY_ID || typeof window === 'undefined' || window.__semRastreio || !consentOk()) return
  loadClarity()
  try {
    if (typeof window.clarity === 'function') window.clarity('set', String(key), String(value))
  } catch { /* */ }
}

if (CLARITY_ID && consentOk()) loadClarity()
