// GET  /api/admin/clients — CRM list built from Stripe: every subscription, plus checkouts that
//      were started and never paid (the leads to recover). Header x-admin-key = ADMIN_KEY.
// POST /api/admin/clients — admin mutations on Stripe subscriptions + signed VIP invite generator:
//      cancel_now | cancel_at_end | resume | change_plan | set_stage | set_note |
//      grant_free_days | apply_discount | create_invite | owner_access.
//      Login (no session needed): login_options | login_key (the owner's code, ADMIN_KEY).
import { z } from 'zod'
import {
  PLANS,
  stripe,
  ensurePrice,
  ensureCoupon,
  signInviteToken,
  publicOrigin,
  periodEnd,
  json,
  route,
  readJson,
  requireAdmin,
  httpError,
  describeSubscription,
  forgetSubscription,
  checkAdminKey,
  signAdminSession
} from '../_lib/core.js'

const MAX = 500

async function paidBySubscription(s) {
  const totals = new Map()
  for await (const inv of s.invoices.list({ status: 'paid', limit: 100 })) {
    const subId = inv.parent?.subscription_details?.subscription || inv.subscription
    if (subId) totals.set(subId, (totals.get(subId) || 0) + inv.amount_paid)
    if (totals.size > MAX) break
  }
  return totals
}

function formatSubClient(sub, paidCents = 0) {
  const d = describeSubscription(sub)
  const md = sub.metadata || {}
  const autoNote = d.cancel_at_period_end ? `Cancelou — acesso até ${d.access_until?.slice(0, 10) || '?'}` : ''
  return {
    ...d,
    phone: sub.customer?.phone || '',
    amount_paid: paidCents / 100,
    payment_method: 'card',
    goal: md.q_goal || '',
    crm_stage: md.crm_stage || '',
    invite_label: md.invite_label || '',
    referrals_count: Number(md.referrals_count || 0),
    free_days_granted: Number(md.free_days_granted || 0),
    notes: md.crm_notes || autoNote
  }
}

export const GET = route(async request => {
  requireAdmin(request)
  const s = stripe()
  const clients = []
  const seenEmails = new Set()
  const paid = await paidBySubscription(s)

  for await (const sub of s.subscriptions.list({ status: 'all', limit: 100, expand: ['data.customer', 'data.discounts.coupon'] })) {
    if (!sub.metadata?.plan) continue   // only Pulse30 subscriptions (the Stripe account may hold others)
    const row = formatSubClient(sub, paid.get(sub.id) || 0)
    seenEmails.add(row.email)
    clients.push(row)
    if (clients.length >= MAX) break
  }

  // Unpaid leads: checkout sessions from the last 30 days that expired or are still open.
  const since = Math.floor(Date.now() / 1000) - 30 * 86400
  for await (const cs of s.checkout.sessions.list({ limit: 100, created: { gte: since } })) {
    if (cs.status === 'complete' || !cs.metadata?.plan) continue
    const email = (cs.customer_details?.email || cs.customer_email || '').toLowerCase()
    if (!email || seenEmails.has(email)) continue
    seenEmails.add(email)
    const plan = PLANS[cs.metadata.plan] || PLANS.annual
    clients.push({
      id: cs.id,
      lead: true,
      name: cs.metadata.name || email.split('@')[0],
      email,
      phone: '',
      status: 'unpaid',
      crm_stage: '',
      plan_type: plan.id,
      billing_interval: plan.interval,
      trial_amount: 1,
      recurring_amount: plan.amount / 100,
      amount_paid: 0,
      currency: 'EUR',
      created_at: new Date(cs.created * 1000).toISOString(),
      goal: cs.metadata.q_goal || '',
      invite_label: cs.metadata.invite_label || '',
      notes: 'Iniciou o checkout e não pagou'
    })
    if (clients.length >= MAX) break
  }

  // Pre-paywall quiz leads (captured at Email Gate before Stripe Checkout, last 30 days)
  if (clients.length < MAX) {
    for await (const cus of s.customers.list({ limit: 100, created: { gte: since } })) {
      if (cus.metadata?.lead_source !== 'quiz_pre_paywall') continue
      const email = String(cus.email || '').toLowerCase()
      if (!email || seenEmails.has(email)) continue
      seenEmails.add(email)
      const langTag = (cus.metadata?.lang || 'pt').toUpperCase()
      const branchTag = cus.metadata?.branch === 'military' ? ' · Militar' : ''
      clients.push({
        id: cus.id,
        lead: true,
        name: cus.name || cus.metadata?.name || email.split('@')[0],
        email,
        phone: cus.phone || '',
        status: 'unpaid',
        crm_stage: cus.metadata?.crm_stage || '',
        plan_type: 'quarterly',
        billing_interval: 'month',
        trial_amount: 1,
        recurring_amount: 24.9,
        amount_paid: 0,
        currency: 'EUR',
        created_at: new Date(cus.created * 1000).toISOString(),
        goal: cus.metadata?.q_goal || '',
        invite_label: `${langTag}${branchTag}`,
        notes: cus.metadata?.crm_notes || 'Preencheu o quiz (pré-paywall)'
      })
      if (clients.length >= MAX) break
    }
  }

  clients.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
  return json(200, { ok: true, clients })
})

const Body = z.object({
  id: z.string().regex(/^sub_[A-Za-z0-9]+$/).optional(),
  action: z.enum([
    'cancel_now',
    'cancel_at_end',
    'resume',
    'change_plan',
    'set_stage',
    'set_note',
    'grant_free_days',
    'apply_discount',
    'create_invite',
    'owner_access',
    'login_options',
    'login_key'
  ]),
  plan: z.enum(['annual', 'quarterly', 'monthly']).optional(),
  stage: z.enum(['', 'contacted']).optional(),
  note: z.string().max(400).optional(),
  days: z.number().int().min(1).max(365).optional(),
  discountPct: z.number().int().min(0).max(100).optional(),
  duration: z.enum(['once', 'forever']).optional(),
  mode: z.enum(['checkout', 'vip_pass']).optional(),
  label: z.string().max(80).optional(),
  key: z.string().max(300).optional()
})

const LOGIN_ACTIONS = new Set(['login_options', 'login_key'])

async function handleLogin({ action, key }) {
  if (action === 'login_options') return json(200, { ok: true, key: !!process.env.ADMIN_KEY })
  if (!process.env.ADMIN_KEY) throw httpError(503, 'admin_not_configured')
  if (!checkAdminKey((key || '').trim())) {
    await new Promise(r => setTimeout(r, 1500))   // slows down guessing
    throw httpError(401, 'wrong_key')
  }
  return json(200, { ok: true, ...signAdminSession() })
}

export const POST = route(async request => {
  const body = await readJson(request, Body)
  if (LOGIN_ACTIONS.has(body.action)) return handleLogin(body)
  requireAdmin(request)
  const { id, action, plan, stage, note, days, discountPct, duration, mode, label } = body

  // The owner's own free access: a one-year no-card pass, redeemable for 24 hours.
  if (action === 'owner_access') {
    const token = signInviteToken({ kind: 'vip_pass', trialDays: 365, label: 'Acesso do dono', expiresInDays: 1 })
    return json(200, { ok: true, url: `${publicOrigin(request)}/?vip=${encodeURIComponent(token)}#/acesso` })
  }

  // Generate a signed VIP invite link (no subscription id required)
  if (action === 'create_invite') {
    const trialDays = days || 15
    const pct = discountPct || 0
    const dur = duration || 'once'
    const isPass = mode === 'vip_pass'
    const cleanLabel = (label || '').trim() || (
      isPass
        ? `Passe VIP (${trialDays} dias grátis)`
        : pct > 0
          ? `Convite VIP (${trialDays}d grátis + ${pct}% OFF)`
          : `Convite VIP (${trialDays} dias grátis)`
    )
    const token = signInviteToken({
      kind: isPass ? 'vip_pass' : 'admin_checkout',
      trialDays,
      discountPct: isPass ? 0 : pct,
      duration: dur,
      label: cleanLabel,
      expiresInDays: 60
    })
    const origin = publicOrigin(request)
    const url = isPass
      ? `${origin}/?vip=${encodeURIComponent(token)}#/acesso`
      : `${origin}/?convite=${encodeURIComponent(token)}#/quiz`
    return json(200, {
      ok: true,
      invite: {
        url,
        mode: isPass ? 'vip_pass' : 'checkout',
        trialDays,
        discountPct: isPass ? 0 : pct,
        duration: dur,
        label: cleanLabel,
        createdAt: new Date().toISOString()
      }
    })
  }

  if (!id) throw httpError(400, 'subscription_id_required')
  const s = stripe()
  let sub

  if (action === 'cancel_now') {
    sub = await s.subscriptions.cancel(id)
  } else if (action === 'cancel_at_end' || action === 'resume') {
    const current = await s.subscriptions.retrieve(id)
    sub = await s.subscriptions.update(id, {
      cancel_at_period_end: action === 'cancel_at_end',
      metadata: { ...current.metadata, crm_stage: '' }
    })
  } else if (action === 'set_stage') {
    const current = await s.subscriptions.retrieve(id)
    sub = await s.subscriptions.update(id, {
      metadata: { ...current.metadata, crm_stage: stage || '' }
    })
  } else if (action === 'set_note') {
    const current = await s.subscriptions.retrieve(id)
    sub = await s.subscriptions.update(id, {
      metadata: { ...current.metadata, crm_notes: (note || '').trim().slice(0, 400) }
    })
  } else if (action === 'grant_free_days') {
    const addDays = days || 30
    const current = await s.subscriptions.retrieve(id)
    if (current.status === 'canceled') throw httpError(409, 'already_cancelled')
    const nowSec = Math.floor(Date.now() / 1000)
    const baseEnd = Math.max(nowSec, periodEnd(current) || 0, current.trial_end || 0)
    const newTrialEnd = baseEnd + addDays * 86400
    const prevGranted = Number(current.metadata?.free_days_granted || 0)
    sub = await s.subscriptions.update(id, {
      trial_end: newTrialEnd,
      proration_behavior: 'none',
      metadata: { ...current.metadata, free_days_granted: String(prevGranted + addDays) }
    })
  } else if (action === 'apply_discount') {
    const pct = discountPct ?? 0
    const current = await s.subscriptions.retrieve(id)
    if (current.status === 'canceled') throw httpError(409, 'already_cancelled')
    if (pct <= 0) {
      sub = await s.subscriptions.update(id, { discounts: [] })
    } else {
      const couponId = await ensureCoupon({ pct, duration: duration || 'once' })
      sub = await s.subscriptions.update(id, { discounts: [{ coupon: couponId }] })
    }
  } else {
    if (!plan) throw httpError(400, 'plan_required')
    const current = await s.subscriptions.retrieve(id)
    const cfg = PLANS[plan]
    const price = await ensurePrice({ lookupKey: cfg.lookupKey, name: cfg.name, amount: cfg.amount, interval: cfg.interval })
    sub = await s.subscriptions.update(id, {
      items: [{ id: current.items.data[0].id, price }],
      metadata: { ...current.metadata, plan },
      proration_behavior: 'none'
    })
  }

  forgetSubscription(id)
  sub = await s.subscriptions.retrieve(sub.id, { expand: ['customer', 'discounts.coupon'] })
  const paid = await paidBySubscription(s)
  return json(200, { ok: true, client: formatSubClient(sub, paid.get(sub.id) || 0) })
})
