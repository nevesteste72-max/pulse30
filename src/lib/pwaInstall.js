// Mobile PWA installation detection, native Web Install API (navigator.install),
// beforeinstallprompt capture, and seamless in-app browser handoff helpers.
import { useEffect, useState } from 'react'
import { tx } from './appText.js'

let deferredPrompt = null
let installedFlag = false
let initialized = false
const listeners = new Set()

function emit() {
  for (const fn of listeners) {
    try { fn() } catch { /* ignore subscriber errors */ }
  }
}

export function supportsWebInstallApi(nav = typeof Navigator !== 'undefined' ? Navigator : undefined) {
  return Boolean(nav && typeof nav.prototype?.install === 'function')
}

export function detectInstallPlatform({
  ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '',
  maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0,
  displayModeStandalone = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(display-mode: standalone)').matches
    : false,
  navigatorStandalone = typeof navigator !== 'undefined' ? navigator.standalone === true : false
} = {}) {
  const s = String(ua || '')
  const isIOS = /iPhone|iPad|iPod/i.test(s) || (/Macintosh/i.test(s) && Number(maxTouchPoints) > 1)
  const isAndroid = /Android/i.test(s)
  const isMobile = isIOS || isAndroid || /Mobile|IEMobile|Opera Mini/i.test(s)
  const isStandalone = Boolean(displayModeStandalone || navigatorStandalone)

  let inAppBrowser = ''
  if (/Instagram/i.test(s)) inAppBrowser = 'Instagram'
  else if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i.test(s)) inAppBrowser = 'Facebook'
  else if (/BytedanceWebview|musical_ly|TikTok/i.test(s)) inAppBrowser = 'TikTok'
  else if (/LinkedInApp/i.test(s)) inAppBrowser = 'LinkedIn'
  else if (/Line\//i.test(s)) inAppBrowser = 'LINE'

  let iosBrowser = 'other'
  if (isIOS) {
    if (inAppBrowser) iosBrowser = 'inapp'
    else if (/CriOS/i.test(s)) iosBrowser = 'chrome'
    else if (/FxiOS/i.test(s)) iosBrowser = 'firefox'
    else if (/EdgiOS/i.test(s)) iosBrowser = 'edge'
    else if (/Safari/i.test(s)) iosBrowser = 'safari'
  }

  return {
    isIOS,
    isAndroid,
    isMobile,
    isStandalone,
    inAppBrowser,
    isInAppBrowser: Boolean(inAppBrowser),
    iosBrowser,
    recommendedTab: isIOS ? 'ios' : 'android',
    shouldPromptMobileInstall: isMobile && !isStandalone
  }
}

export function initPwaInstall() {
  if (initialized || typeof window === 'undefined') return
  initialized = true

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    deferredPrompt = event
    emit()
  })

  window.addEventListener('appinstalled', () => {
    installedFlag = true
    deferredPrompt = null
    emit()
  })
}

export function subscribePwaInstall(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getPwaInstallSnapshot() {
  const platform = detectInstallPlatform()
  const supportsWebInstall = supportsWebInstallApi()
  const hasDeferredPrompt = Boolean(deferredPrompt)
  return {
    ...platform,
    supportsWebInstall,
    hasDeferredPrompt,
    canNativeInstall: !platform.isStandalone && !installedFlag && (supportsWebInstall || hasDeferredPrompt),
    installed: installedFlag || platform.isStandalone
  }
}

// Triggers the browser-controlled install consent dialog directly inside a user click handler
// so transient user activation is preserved. Prefers navigator.install() when available, and
// falls back to the single-use captured beforeinstallprompt event.
export async function triggerNativeInstall() {
  if (supportsWebInstallApi()) {
    try {
      await navigator.install()
      installedFlag = true
      deferredPrompt = null
      emit()
      return { outcome: 'accepted', message: tx('App Pulse30 instalada ou aberta com sucesso.') }
    } catch (error) {
      if (error?.name === 'AbortError') {
        return { outcome: 'aborted', message: tx('Instalação cancelada. Podes tentar novamente quando quiseres.') }
      }
      console.error('[pwa-install]', error)
      return { outcome: 'error', message: tx('Não foi possível iniciar a instalação automática. Segue os passos abaixo.') }
    }
  }

  if (deferredPrompt) {
    // Discard the single-use event before awaiting userChoice.
    const promptEvent = deferredPrompt
    deferredPrompt = null
    emit()
    try {
      await promptEvent.prompt()
      const choice = await promptEvent.userChoice
      if (choice?.outcome === 'accepted') {
        installedFlag = true
        emit()
        return { outcome: 'accepted', message: tx('App Pulse30 instalada no teu ecrã inicial!') }
      }
      return { outcome: 'dismissed', message: tx('Instalação cancelada. Podes usar os passos abaixo quando quiseres.') }
    } catch (error) {
      console.error('[pwa-install]', error)
      return { outcome: 'error', message: tx('Não foi possível abrir o pedido de instalação. Segue os passos abaixo.') }
    }
  }

  return { outcome: 'unavailable', message: tx('Segue os passos abaixo para adicionar ao ecrã inicial.') }
}

// Builds a direct-access URL so buyers opening from Instagram/Facebook in-app browsers into
// Safari or Chrome land with their paid account and 30-day plan already unlocked.
export function buildBrowserHandoffUrl(origin, accessToken = '') {
  const cleanOrigin = String(origin || '').replace(/\/+$/, '')
  if (!cleanOrigin) return ''
  const token = String(accessToken || '').trim()
  return token ? `${cleanOrigin}/?acesso=${encodeURIComponent(token)}` : `${cleanOrigin}/`
}

export function usePwaInstall() {
  const [snap, setSnap] = useState(() => getPwaInstallSnapshot())
  useEffect(() => {
    initPwaInstall()
    setSnap(getPwaInstallSnapshot())
    return subscribePwaInstall(() => setSnap(getPwaInstallSnapshot()))
  }, [])
  return snap
}

// Test helper for isolated unit tests
export function __resetPwaInstallForTests() {
  deferredPrompt = null
  installedFlag = false
  initialized = false
  listeners.clear()
}
