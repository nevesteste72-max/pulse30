// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  detectInstallPlatform,
  buildBrowserHandoffUrl,
  initPwaInstall,
  getPwaInstallSnapshot,
  triggerNativeInstall,
  __resetPwaInstallForTests
} from './pwaInstall.js'

describe('detectInstallPlatform', () => {
  it('detects iPhone Safari as mobile iOS needing install guidance', () => {
    const res = detectInstallPlatform({
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
      maxTouchPoints: 5,
      displayModeStandalone: false,
      navigatorStandalone: false
    })
    expect(res.isIOS).toBe(true)
    expect(res.isAndroid).toBe(false)
    expect(res.isMobile).toBe(true)
    expect(res.isStandalone).toBe(false)
    expect(res.isInAppBrowser).toBe(false)
    expect(res.iosBrowser).toBe('safari')
    expect(res.recommendedTab).toBe('ios')
    expect(res.shouldPromptMobileInstall).toBe(true)
  })

  it('detects iPhone Instagram in-app browser accurately', () => {
    const res = detectInstallPlatform({
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21G80 Instagram 345.0.0.28.90 (iPhone15,2; iOS 17_6)',
      maxTouchPoints: 5
    })
    expect(res.isIOS).toBe(true)
    expect(res.isInAppBrowser).toBe(true)
    expect(res.inAppBrowser).toBe('Instagram')
    expect(res.iosBrowser).toBe('inapp')
    expect(res.shouldPromptMobileInstall).toBe(true)
  })

  it('detects Facebook Android in-app browser', () => {
    const res = detectInstallPlatform({
      ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/128.0.0.0 Mobile Safari/537.36 [FBAN/FB4A;FBAV/477.0.0.0]',
      maxTouchPoints: 5
    })
    expect(res.isAndroid).toBe(true)
    expect(res.isInAppBrowser).toBe(true)
    expect(res.inAppBrowser).toBe('Facebook')
    expect(res.recommendedTab).toBe('android')
    expect(res.shouldPromptMobileInstall).toBe(true)
  })

  it('detects iOS Chrome separately from Safari', () => {
    const res = detectInstallPlatform({
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/129.0.6668.46 Mobile/15E148 Safari/604.1',
      maxTouchPoints: 5
    })
    expect(res.isIOS).toBe(true)
    expect(res.iosBrowser).toBe('chrome')
    expect(res.isInAppBrowser).toBe(false)
  })

  it('detects iPadOS desktop-mode UA via touch points', () => {
    const res = detectInstallPlatform({
      ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      maxTouchPoints: 5
    })
    expect(res.isIOS).toBe(true)
    expect(res.isMobile).toBe(true)
    expect(res.shouldPromptMobileInstall).toBe(true)
  })

  it('does not trigger mobile install prompt on desktop or already-installed standalone PWA', () => {
    const desktop = detectInstallPlatform({
      ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36',
      maxTouchPoints: 0
    })
    expect(desktop.isMobile).toBe(false)
    expect(desktop.shouldPromptMobileInstall).toBe(false)

    const installedIos = detectInstallPlatform({
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
      maxTouchPoints: 5,
      navigatorStandalone: true
    })
    expect(installedIos.isStandalone).toBe(true)
    expect(installedIos.shouldPromptMobileInstall).toBe(false)

    const installedAndroid = detectInstallPlatform({
      ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/129.0.0.0 Mobile Safari/537.36',
      maxTouchPoints: 5,
      displayModeStandalone: true
    })
    expect(installedAndroid.isStandalone).toBe(true)
    expect(installedAndroid.shouldPromptMobileInstall).toBe(false)
  })
})

describe('buildBrowserHandoffUrl', () => {
  it('embeds encoded access token when present and falls back to clean root otherwise', () => {
    expect(buildBrowserHandoffUrl('https://pulse30.lusora.store/', 'tok_123+abc'))
      .toBe('https://pulse30.lusora.store/?acesso=tok_123%2Babc')
    expect(buildBrowserHandoffUrl('https://pulse30.lusora.store', ''))
      .toBe('https://pulse30.lusora.store/')
  })
})

describe('beforeinstallprompt and appinstalled lifecycle', () => {
  beforeEach(() => {
    __resetPwaInstallForTests()
  })

  afterEach(() => {
    __resetPwaInstallForTests()
    vi.restoreAllMocks()
  })

  it('captures single-use beforeinstallprompt, prompts cleanly, and updates installed state', async () => {
    initPwaInstall()
    expect(getPwaInstallSnapshot().canNativeInstall).toBe(false)

    const promptSpy = vi.fn().mockResolvedValue(undefined)
    const preventDefault = vi.fn()
    const evt = new Event('beforeinstallprompt')
    evt.preventDefault = preventDefault
    evt.prompt = promptSpy
    evt.userChoice = Promise.resolve({ outcome: 'accepted' })

    window.dispatchEvent(evt)
    expect(preventDefault).toHaveBeenCalledTimes(1)
    expect(getPwaInstallSnapshot().canNativeInstall).toBe(true)

    const result = await triggerNativeInstall()
    expect(promptSpy).toHaveBeenCalledTimes(1)
    expect(result.outcome).toBe('accepted')
    expect(getPwaInstallSnapshot().installed).toBe(true)
    expect(getPwaInstallSnapshot().canNativeInstall).toBe(false)
  })

  it('discards single-use beforeinstallprompt on dismiss and stays unavailable until browser re-emits', async () => {
    initPwaInstall()
    const evt = new Event('beforeinstallprompt')
    evt.preventDefault = vi.fn()
    evt.prompt = vi.fn().mockResolvedValue(undefined)
    evt.userChoice = Promise.resolve({ outcome: 'dismissed' })

    window.dispatchEvent(evt)
    const result = await triggerNativeInstall()
    expect(result.outcome).toBe('dismissed')
    expect(getPwaInstallSnapshot().installed).toBe(false)
    expect(getPwaInstallSnapshot().canNativeInstall).toBe(false)
  })

  it('marks app installed when browser fires appinstalled event', () => {
    initPwaInstall()
    window.dispatchEvent(new Event('appinstalled'))
    expect(getPwaInstallSnapshot().installed).toBe(true)
    expect(getPwaInstallSnapshot().canNativeInstall).toBe(false)
  })
})
