// POST /api/checkout — opens a Stripe Checkout session.
// Standard: €1 / 7-day trial -> chosen plan (39,90 €/ano, 24,90 €/3 meses, or 9,90 €/mês).
// Scratch Card welcome promo: optional 30% OFF real Stripe Coupon on first renewal cycle.
// With a verified friend/VIP invite (?convite=): €0 today for 7/15/30 free days + optional Stripe Coupon.
import { z } from 'zod'
import { PLANS, TRIAL, stripe, ensurePrice, ensureCoupon, verifyInviteToken, json, readJson, route, publicOrigin } from './_lib/core.js'

const STRIPE_LOCALES = { pt: 'pt', es: 'es', en: 'en', fr: 'fr', pl: 'pl', de: 'de', it: 'it' }

const Body = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  name: z.string().trim().max(80).optional().default(''),
  plan: z.enum(['annual', 'quarterly', 'monthly']),
  lang: z.string().max(10).optional().default('pt'),
  invite: z.string().max(800).optional().default(''),
  promoDiscountPct: z.number().int().min(0).max(50).optional().default(0),
  promoCode: z.string().max(40).optional().default(''),
  branch: z.string().max(40).optional().default(''),
  quiz: z.record(z.string(), z.union([z.string(), z.number(), z.array(z.string())])).optional().default({}),
  embedded: z.boolean().optional().default(false)
})

// Stripe metadata: ≤50 keys, string values ≤500 chars.
function quizMetadata(quiz) {
  const out = {}
  for (const [k, v] of Object.entries(quiz).slice(0, 24)) {
    const key = 'q_' + k.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 30)
    out[key] = (Array.isArray(v) ? v.join(',') : String(v)).slice(0, 450)
  }
  return out
}

export const POST = route(async request => {
  const { email, name, plan, lang, invite, promoDiscountPct, promoCode, branch, quiz, embedded } = await readJson(request, Body)
  const cfg = PLANS[plan]
  const inv = invite ? verifyInviteToken(invite) : null
  const useInvite = !!inv && inv.kind !== 'vip_pass'
  // Allow controlled 30% welcome scratch-card discount when no invite overrides it.
  const scratchPct = !useInvite && promoDiscountPct === 30 ? 30 : 0

  const [recurringPrice, trialPrice, couponId] = await Promise.all([
    ensurePrice({ lookupKey: cfg.lookupKey, name: cfg.name, amount: cfg.amount, interval: cfg.interval, intervalCount: cfg.intervalCount || 1 }),
    useInvite ? Promise.resolve(null) : ensurePrice({ lookupKey: TRIAL.lookupKey, name: TRIAL.name, amount: TRIAL.amount }),
    useInvite && inv.discountPct > 0
      ? ensureCoupon({ pct: inv.discountPct, duration: inv.duration })
      : (scratchPct > 0 ? ensureCoupon({ pct: scratchPct, duration: 'once' }) : Promise.resolve(null))
  ])

  const origin = publicOrigin(request)
  const trialDays = useInvite ? inv.trialDays : TRIAL.days
  const metadata = {
    plan,
    name,
    email,
    lang,
    ...(branch ? { branch } : {}),
    ...(scratchPct > 0 ? { promo_code: promoCode || 'pulse_30d', promo_pct: String(scratchPct) } : {}),
    ...(useInvite ? {
      invite_kind: inv.kind,
      invite_label: inv.label || (inv.inviterName ? `Convite de ${inv.inviterName}` : `Convite ${trialDays}d grátis`),
      ...(inv.referrerSubId ? { referred_by_sub: inv.referrerSubId } : {}),
      ...(inv.referrerCustomerId ? { referred_by_cus: inv.referrerCustomerId } : {}),
      ...(inv.referrerEmail ? { referred_by_email: inv.referrerEmail } : {}),
      ...(inv.inviterName ? { referred_by_name: inv.inviterName } : {})
    } : {}),
    ...quizMetadata(quiz)
  }

  const lineItems = [{ price: recurringPrice, quantity: 1 }]
  if (trialPrice) lineItems.push({ price: trialPrice, quantity: 1 })

  const langCode = (lang || 'pt').slice(0, 2).toLowerCase()
  const sessionParams = {
    mode: 'subscription',
    customer_email: email,
    line_items: lineItems,
    subscription_data: { trial_period_days: trialDays, metadata },
    metadata,
    // Stripe forbids setting both discounts[] and allow_promotion_codes: true simultaneously.
    ...(couponId ? { discounts: [{ coupon: couponId }] } : { allow_promotion_codes: true }),
    billing_address_collection: 'auto',
    locale: STRIPE_LOCALES[langCode] || 'auto'
  }

  if (embedded) {
    const session = await stripe().checkout.sessions.create({
      ...sessionParams,
      ui_mode: 'embedded',
      // The app uses a HashRouter, so session_id and lang go in the query string, before the hash.
      return_url: `${origin}/?session_id={CHECKOUT_SESSION_ID}&lang=${encodeURIComponent(langCode)}#/obrigado`
    })
    return json(200, { clientSecret: session.client_secret, sessionId: session.id })
  }

  const session = await stripe().checkout.sessions.create({
    ...sessionParams,
    // The app uses a HashRouter, so the session id goes in the query string, before the hash.
    success_url: `${origin}/?session_id={CHECKOUT_SESSION_ID}&lang=${encodeURIComponent(langCode)}#/obrigado`,
    cancel_url: `${origin}/?checkout=cancelado&lang=${encodeURIComponent(langCode)}#/quiz`
  })
  return json(200, { url: session.url })
})
