import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  ACCESS_TRANSLATIONS,
  SUPPORTED_ACCESS_LANGS,
  normalizeAccessLang,
  getAccessText
} from './accessTranslations.js'
import {
  startCheckout,
  requestAccessLink,
  checkoutErrorMessage
} from './billing.js'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('accessTranslations (PT / PL / FR / EN / ES)', () => {
  it('has complete key parity across all 5 languages with zero empty strings', () => {
    const baseKeys = Object.keys(ACCESS_TRANSLATIONS.pt).sort()
    expect(baseKeys.length).toBeGreaterThan(35)

    for (const lang of SUPPORTED_ACCESS_LANGS) {
      const dict = ACCESS_TRANSLATIONS[lang]
      expect(dict, `missing dictionary for ${lang}`).toBeDefined()
      expect(Object.keys(dict).sort()).toEqual(baseKeys)
      for (const key of baseKeys) {
        expect(typeof dict[key], `${lang}.${key} should be string`).toBe('string')
        expect(dict[key].trim().length, `${lang}.${key} should be non-empty`).toBeGreaterThan(0)
      }
    }
  })

  it('keeps European Portuguese (PT-PT "tu") copy free of Brazilian forms', () => {
    const ptValues = Object.values(ACCESS_TRANSLATIONS.pt).join(' ').toLowerCase()
    expect(ptValues).not.toMatch(/\bvoc[eê]\b/)
    expect(ptValues).not.toMatch(/\bcelular\b/)
    expect(ptValues).not.toMatch(/\bassinatura\b/)
    expect(ptValues).not.toMatch(/\bpular\b/)
  })

  it('interpolates positional placeholders cleanly across all 5 languages', () => {
    for (const lang of SUPPORTED_ACCESS_LANGS) {
      const sent = getAccessText(lang, 'accessSentMsg', 'marek@example.pl')
      expect(sent).toContain('marek@example.pl')
      expect(sent).not.toContain('{0}')

      const quarterly = getAccessText(lang, 'accessPlanQuarterly', '24,90 €', '8,30 €')
      expect(quarterly).toContain('24,90 €')
      expect(quarterly).toContain('8,30 €')
      expect(quarterly).not.toContain('{0}')
      expect(quarterly).not.toContain('{1}')

      const reactivate = getAccessText(lang, 'accessReactivateBtn', '1,00 €')
      expect(reactivate).toContain('1,00 €')
      expect(reactivate).not.toContain('{0}')

      const congrats = getAccessText(lang, 'welcomeCongrats', 'Ana')
      expect(congrats).toContain('Ana')
      expect(congrats).not.toContain('{0}')
    }
  })

  it('normalizes regional language tags and falls back safely to pt', () => {
    expect(normalizeAccessLang('pl-PL')).toBe('pl')
    expect(normalizeAccessLang('FR')).toBe('fr')
    expect(normalizeAccessLang('en-GB')).toBe('en')
    expect(normalizeAccessLang('es-ES')).toBe('es')
    expect(normalizeAccessLang('pt-PT')).toBe('pt')
    expect(normalizeAccessLang('de-DE')).toBe('pt')
    expect(normalizeAccessLang('')).toBe('pt')
    expect(normalizeAccessLang(null)).toBe('pt')

    expect(getAccessText('pl-PL', 'embeddedTitle')).toBe('Bezpieczna płatność')
    expect(getAccessText('fr-FR', 'embeddedTitle')).toBe('Paiement sécurisé')
    expect(getAccessText('en-US', 'embeddedTitle')).toBe('Secure Checkout')
    expect(getAccessText('es-ES', 'embeddedTitle')).toBe('Pago seguro')
    expect(getAccessText('pt-PT', 'embeddedTitle')).toBe('Checkout Seguro')
  })
})

describe('billing localization & embedded checkout contract', () => {
  it('returns localized checkoutErrorMessage across all 5 languages and error codes', () => {
    expect(checkoutErrorMessage(null, 'pl')).toBe('')

    const cases = [
      { err: Object.assign(new Error('offline'), { status: 0 }), key: 'checkoutErrOffline' },
      { err: new Error('invalid_body'), key: 'checkoutErrInvalidBody' },
      { err: new Error('payments_not_configured'), key: 'checkoutErrNotConfigured' },
      { err: new Error('payment_provider_error'), key: 'checkoutErrDefault' }
    ]

    for (const lang of SUPPORTED_ACCESS_LANGS) {
      for (const { err, key } of cases) {
        expect(checkoutErrorMessage(err, lang)).toBe(getAccessText(lang, key))
      }
    }
  })

  it('startCheckout sends embedded flag and returns { url, clientSecret, sessionId }', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({ clientSecret: 'cs_test_secret_123', sessionId: 'cs_test_123' })
    })

    const res = await startCheckout({
      email: 'marek@example.pl',
      name: 'Marek',
      plan: 'quarterly',
      lang: 'pl',
      quiz: { goal: 'burn' },
      embedded: true
    })

    expect(res).toEqual({
      url: '',
      clientSecret: 'cs_test_secret_123',
      sessionId: 'cs_test_123'
    })
    const [path, opts] = fetchMock.mock.calls[0]
    expect(path).toBe('/api/checkout')
    expect(JSON.parse(opts.body)).toMatchObject({
      email: 'marek@example.pl',
      plan: 'quarterly',
      lang: 'pl',
      embedded: true
    })
  })

  it('startCheckout supports hosted redirect fallback when embedded is false', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({ url: 'https://checkout.stripe.com/c/pay/cs_123' })
    })

    const res = await startCheckout({
      email: 'claire@example.fr',
      name: 'Claire',
      plan: 'annual',
      lang: 'fr',
      quiz: {},
      embedded: false
    })

    expect(res).toEqual({
      url: 'https://checkout.stripe.com/c/pay/cs_123',
      clientSecret: '',
      sessionId: ''
    })
    const [, opts] = fetchMock.mock.calls[0]
    expect(JSON.parse(opts.body).embedded).toBe(false)
  })

  it('requestAccessLink forwards both email and lang to /api/restore', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ok: true })
    })

    await requestAccessLink('lucia@example.es', 'es')

    const [path, opts] = fetchMock.mock.calls[0]
    expect(path).toBe('/api/restore')
    expect(opts.method).toBe('POST')
    expect(JSON.parse(opts.body)).toEqual({ email: 'lucia@example.es', lang: 'es' })
  })
})

describe('api/checkout.js & api/restore.js contracts', () => {
  it('api/checkout.js creates embedded session without success_url/cancel_url and hosted session with them', async () => {
    vi.resetModules()
    const createSession = vi.fn(async params => (
      params.ui_mode === 'embedded'
        ? { id: 'cs_emb_1', client_secret: 'cs_emb_1_secret_xyz' }
        : { id: 'cs_host_1', url: 'https://checkout.stripe.com/pay/cs_host_1' }
    ))

    vi.doMock('../../api/_lib/core.js', async () => {
      const actual = await vi.importActual('../../api/_lib/core.js')
      return {
        ...actual,
        stripe: () => ({ checkout: { sessions: { create: createSession } } }),
        ensurePrice: vi.fn(async ({ lookupKey }) => `price_${lookupKey}`),
        ensureCoupon: vi.fn(async () => 'coupon_30')
      }
    })

    const { POST } = await import('../../api/checkout.js')

    const embReq = new Request('https://pulse30.app/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'marek@example.pl',
        name: 'Marek',
        plan: 'quarterly',
        lang: 'pl',
        embedded: true
      })
    })
    const embRes = await POST(embReq)
    expect(embRes.status).toBe(200)
    expect(await embRes.json()).toEqual({ clientSecret: 'cs_emb_1_secret_xyz', sessionId: 'cs_emb_1' })

    const embArgs = createSession.mock.calls[0][0]
    expect(embArgs.ui_mode).toBe('embedded')
    expect(embArgs.return_url).toBe('https://pulse30.app/?session_id={CHECKOUT_SESSION_ID}&lang=pl#/obrigado')
    expect(embArgs).not.toHaveProperty('success_url')
    expect(embArgs).not.toHaveProperty('cancel_url')
    expect(embArgs.locale).toBe('pl')

    const hostReq = new Request('https://pulse30.app/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'claire@example.fr',
        name: 'Claire',
        plan: 'annual',
        lang: 'fr',
        embedded: false
      })
    })
    const hostRes = await POST(hostReq)
    expect(hostRes.status).toBe(200)
    expect(await hostRes.json()).toEqual({ url: 'https://checkout.stripe.com/pay/cs_host_1' })

    const hostArgs = createSession.mock.calls[1][0]
    expect(hostArgs).not.toHaveProperty('ui_mode')
    expect(hostArgs).not.toHaveProperty('return_url')
    expect(hostArgs.success_url).toBe('https://pulse30.app/?session_id={CHECKOUT_SESSION_ID}&lang=fr#/obrigado')
    expect(hostArgs.cancel_url).toBe('https://pulse30.app/?checkout=cancelado&lang=fr#/quiz')
    vi.doUnmock('../../api/_lib/core.js')
  })

  it('api/restore.js sends localized magic link emails with &lang= in URL', async () => {
    vi.resetModules()
    process.env.RESEND_API_KEY = 're_test_key'
    process.env.RESEND_FROM = 'Pulse30 <noreply@pulse30.app>'
    process.env.ACCESS_TOKEN_SECRET = 'z'.repeat(40)

    const subsList = vi.fn()
    const customersList = vi.fn()

    vi.doMock('../../api/_lib/core.js', async () => {
      const actual = await vi.importActual('../../api/_lib/core.js')
      return {
        ...actual,
        stripe: () => ({
          customers: { list: customersList },
          subscriptions: { list: subsList }
        })
      }
    })

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, text: async () => '' })
    const { POST } = await import('../../api/restore.js')

    // Case 1: subscription metadata lang wins over body lang
    customersList.mockResolvedValueOnce({ data: [{ id: 'cus_pl', metadata: {} }] })
    subsList.mockResolvedValueOnce({ data: [{ id: 'sub_pl', status: 'active', metadata: { lang: 'pl' } }] })

    const r1 = await POST(new Request('https://pulse30.app/api/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'marek@example.pl', lang: 'en' })
    }))
    expect(r1.status).toBe(200)
    const mail1 = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(mail1.subject).toBe('Twój dostęp do Pulse30')
    expect(mail1.html).toContain('&lang=pl#/obrigado')
    expect(mail1.html).toContain('Otwórz mój plan')

    // Case 2: falls back to request body lang when Stripe metadata has no lang
    customersList.mockResolvedValueOnce({ data: [{ id: 'cus_fr', metadata: {} }] })
    subsList.mockResolvedValueOnce({ data: [{ id: 'sub_fr', status: 'trialing', metadata: {} }] })

    const r2 = await POST(new Request('https://pulse30.app/api/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'claire@example.fr', lang: 'fr' })
    }))
    expect(r2.status).toBe(200)
    const mail2 = JSON.parse(fetchMock.mock.calls[1][1].body)
    expect(mail2.subject).toBe('Ton accès à Pulse30')
    expect(mail2.html).toContain('&lang=fr#/obrigado')
    expect(mail2.html).toContain('Ouvrir mon programme')

    vi.doUnmock('../../api/_lib/core.js')
  })
})
