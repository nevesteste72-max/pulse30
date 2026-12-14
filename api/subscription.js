// GET  /api/subscription — live status of the caller's subscription (Bearer access token).
// POST /api/subscription {action: 'cancel' | 'resume' | 'change_plan' | 'portal', plan?}
//   - cancel / resume: toggle cancel_at_period_end (never cuts access already paid for).
//   - change_plan: self-service upgrade/downgrade between monthly (9,90 €/mês) and annual (39,90 €/ano).
//   - portal: opens Stripe's hosted Billing Portal for invoices and card updates.
import { z } from 'zod'
import { PLANS, stripe, ensurePrice, json, route, readJson, bearer, httpError, subscriptionForToken, forgetSubscription, describeSubscription, publicOrigin } from './_lib/core.js'

function quizFromMetadata(md = {}) {
  const quiz = {}
  for (const [k, v] of Object.entries(md || {})) if (k.startsWith('q_')) quiz[k.slice(2)] = v
  return Object.keys(quiz).length ? quiz : null
}

export const GET = route(async request => {
  const sub = await subscriptionForToken(bearer(request), { fresh: true })
  return json(200, {
    subscription: describeSubscription(sub),
    quiz: quizFromMetadata(sub.metadata),
    lang: sub.metadata?.lang || 'pt'
  })
})

const Body = z.object({
  action: z.enum(['cancel', 'resume', 'change_plan', 'portal']),
  plan: z.enum(['annual', 'quarterly', 'monthly']).optional()
})

export const POST = route(async request => {
  const { action, plan } = await readJson(request, Body)
  const current = await subscriptionForToken(bearer(request), { fresh: true })
  if (current.is_vip_pass) throw httpError(409, 'vip_pass_no_billing')
  const s = stripe()

  if (action === 'portal') {
    const customerId = typeof current.customer === 'object' ? current.customer?.id : current.customer
    if (!customerId) throw httpError(400, 'missing_customer')
    try {
      const session = await s.billingPortal.sessions.create({
        customer: customerId,
        return_url: `${publicOrigin(request)}/#/more`
      })
      return json(200, { url: session.url })
    } catch (e) {
      if (e?.code === 'billing_portal_configuration_inactive' || /portal/i.test(e?.message || '')) {
        throw httpError(503, 'portal_not_configured')
      }
      throw e
    }
  }

  if (current.status === 'canceled') throw httpError(409, 'already_cancelled')

  if (action === 'change_plan') {
    if (!plan) throw httpError(400, 'plan_required')
    const item = current.items?.data?.[0]
    if (!item) throw httpError(409, 'subscription_item_missing')
    const cfg = PLANS[plan]
    const price = await ensurePrice({ lookupKey: cfg.lookupKey, name: cfg.name, amount: cfg.amount, interval: cfg.interval, intervalCount: cfg.intervalCount || 1 })
    // During the €1 7-day trial (or downgrading to monthly), switch the recurring price cleanly
    // without immediate proration surprises; upgrading an already-active monthly plan credits unused days.
    const isActiveUpgrade = current.status === 'active' && plan === 'annual'
    const updated = await s.subscriptions.update(current.id, {
      items: [{ id: item.id, price }],
      metadata: { ...(current.metadata || {}), plan },
      cancel_at_period_end: false,
      proration_behavior: isActiveUpgrade ? 'create_prorations' : 'none',
      expand: ['customer']
    })
    forgetSubscription(current.id)
    return json(200, { subscription: describeSubscription(updated) })
  }

  const updated = await s.subscriptions.update(current.id, {
    cancel_at_period_end: action === 'cancel',
    expand: ['customer']
  })
  forgetSubscription(current.id)
  return json(200, { subscription: describeSubscription(updated) })
})
