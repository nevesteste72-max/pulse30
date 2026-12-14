import { describe, it, expect, beforeEach } from 'vitest'
import {
  signAccessToken,
  verifyAccessToken,
  signVipAccessToken,
  signInviteToken,
  verifyInviteToken,
  vipPassAsSubscription,
  describeSubscription,
  hasAccess,
  requireAdmin
} from './core.js'

beforeEach(() => {
  process.env.ACCESS_TOKEN_SECRET = 'x'.repeat(40)
  process.env.ADMIN_KEY = 'segredo-admin'
})

describe('access tokens', () => {
  it('round-trips the subscription it was signed for', () => {
    const t = signAccessToken({ subscriptionId: 'sub_1', customerId: 'cus_1', email: 'a@b.pt' })
    expect(verifyAccessToken(t)).toMatchObject({ s: 'sub_1', c: 'cus_1', e: 'a@b.pt' })
  })

  it('rejects a token whose payload was edited', () => {
    const t = signAccessToken({ subscriptionId: 'sub_1', customerId: 'cus_1', email: 'a@b.pt' })
    const [, mac] = t.split('.')
    const forged = Buffer.from(JSON.stringify({ v: 1, s: 'sub_OTHER' })).toString('base64url') + '.' + mac
    expect(verifyAccessToken(forged)).toBeNull()
  })

  it('rejects a token signed with another secret', () => {
    const t = signAccessToken({ subscriptionId: 'sub_1', customerId: 'cus_1', email: '' })
    process.env.ACCESS_TOKEN_SECRET = 'y'.repeat(40)
    expect(verifyAccessToken(t)).toBeNull()
  })

  it('rejects garbage', () => {
    expect(verifyAccessToken('')).toBeNull()
    expect(verifyAccessToken('abc')).toBeNull()
    expect(verifyAccessToken(undefined)).toBeNull()
  })

  it('refuses to sign without a strong secret', () => {
    process.env.ACCESS_TOKEN_SECRET = 'curto'
    expect(() => signAccessToken({ subscriptionId: 'sub_1' })).toThrow('access_not_configured')
  })
})

const sub = over => ({
  id: 'sub_1', status: 'trialing', cancel_at_period_end: false, created: 1760000000,
  trial_start: 1760000000, trial_end: 1760604800, canceled_at: null, ended_at: null,
  metadata: { plan: 'annual', name: 'Ana', email: 'ana@x.pt' },
  customer: { id: 'cus_1', email: 'ana@x.pt', name: 'Ana Silva' },
  items: { data: [{ current_period_end: 1760604800, price: { unit_amount: 3990, currency: 'eur', recurring: { interval: 'year' } } }] },
  ...over
})

describe('describeSubscription', () => {
  it('maps a trial to trial_active with access and the next charge date', () => {
    const d = describeSubscription(sub())
    expect(d).toMatchObject({ status: 'trial_active', has_access: true, plan_type: 'annual', recurring_amount: 39.9, currency: 'EUR', email: 'ana@x.pt' })
    expect(d.next_billing_date).toBe(new Date(1760604800 * 1000).toISOString())
  })

  it('a cancelled-at-period-end trial keeps access but has no next charge', () => {
    const d = describeSubscription(sub({ cancel_at_period_end: true }))
    expect(d.has_access).toBe(true)
    expect(d.next_billing_date).toBeNull()
    expect(d.access_until).toBe(new Date(1760604800 * 1000).toISOString())
  })

  it('canceled and unpaid subscriptions have no access', () => {
    expect(describeSubscription(sub({ status: 'canceled' }))).toMatchObject({ status: 'cancelled', has_access: false })
    expect(describeSubscription(sub({ status: 'unpaid' }))).toMatchObject({ status: 'unpaid', has_access: false })
    expect(describeSubscription(sub({ status: 'incomplete_expired' })).has_access).toBe(false)
  })

  it('past_due keeps access while Stripe retries the card', () => {
    expect(hasAccess(sub({ status: 'past_due' }))).toBe(true)
  })

  it('reads the plan from the price interval when metadata is missing', () => {
    const d = describeSubscription(sub({ metadata: {}, items: { data: [{ price: { unit_amount: 990, currency: 'eur', recurring: { interval: 'month' } } }] } }))
    expect(d).toMatchObject({ plan_type: 'monthly', billing_interval: 'month', recurring_amount: 9.9 })
  })
})

describe('requireAdmin', () => {
  const req = key => new Request('https://x/api/admin/clients', { headers: key ? { 'x-admin-key': key } : {} })
  it('accepts the right key and refuses the rest', () => {
    expect(() => requireAdmin(req('segredo-admin'))).not.toThrow()
    expect(() => requireAdmin(req('errada'))).toThrow('admin_required')
    expect(() => requireAdmin(req(''))).toThrow('admin_required')
  })
  it('is closed when ADMIN_KEY is not set', () => {
    delete process.env.ADMIN_KEY
    expect(() => requireAdmin(req('qualquer'))).toThrow('admin_not_configured')
  })
})

describe('invite tokens & VIP passes', () => {
  it('round-trips a friend referral invite token and rejects tampering', () => {
    const token = signInviteToken({
      kind: 'referral',
      trialDays: 15,
      discountPct: 0,
      inviterName: 'Ana',
      referrerSubId: 'sub_abc',
      referrerCustomerId: 'cus_abc',
      referrerEmail: 'ana@x.pt'
    })
    const parsed = verifyInviteToken(token)
    expect(parsed).toMatchObject({
      kind: 'referral',
      trialDays: 15,
      discountPct: 0,
      inviterName: 'Ana',
      referrerSubId: 'sub_abc',
      referrerCustomerId: 'cus_abc'
    })
    expect(verifyInviteToken(token + 'x')).toBeNull()
    expect(verifyAccessToken(token)).toBeNull()   // domain separation prevents invite token being used as access token
  })

  it('round-trips an admin VIP checkout invite with 30 free days + 50% discount', () => {
    const token = signInviteToken({
      kind: 'admin_checkout',
      trialDays: 30,
      discountPct: 50,
      duration: 'forever',
      label: 'Influencer VIP'
    })
    expect(verifyInviteToken(token)).toMatchObject({
      kind: 'admin_checkout',
      trialDays: 30,
      discountPct: 50,
      duration: 'forever',
      label: 'Influencer VIP'
    })
  })

  it('issues and describes a valid no-card VIP pass access token', () => {
    const token = signVipAccessToken({ days: 30, label: 'Passe VIP 30d' })
    const data = verifyAccessToken(token)
    expect(data).toMatchObject({ kind: 'vip', l: 'Passe VIP 30d' })
    const sub = vipPassAsSubscription(data)
    const described = describeSubscription(sub)
    expect(described.has_access).toBe(true)
    expect(described.is_vip_pass).toBe(true)
    expect(described.next_billing_date).toBeNull()
  })
})
