// GET /api/access?session_id=cs_... — called when Stripe sends the buyer back. Confirms the
// session was really paid (never trusts the redirect alone), credits any verified referrer
// automatically (idempotently), and hands out the signed access token.
// GET /api/access?vip=<TOKEN> — redeems a signed admin VIP no-card pass (15/30 days free).
import {
  REFERRAL,
  stripe,
  json,
  route,
  httpError,
  signAccessToken,
  signVipAccessToken,
  verifyAccessToken,
  verifyInviteToken,
  vipPassAsSubscription,
  describeSubscription,
  hasAccess,
  forgetSubscription
} from './_lib/core.js'

// Rebuilds the quiz answers from the q_* metadata keys written by /api/checkout.
function quizFromMetadata(md = {}) {
  const quiz = {}
  for (const [k, v] of Object.entries(md)) if (k.startsWith('q_')) quiz[k.slice(2)] = v
  return quiz
}

// Credits the referring subscriber's Stripe Customer Balance (-5,00 € = ~15 days / 2 friends = 1 free month).
// Strictly idempotent via sub.metadata.referral_rewarded === '1' and blocks self-referrals.
async function creditReferrerIfEligible(sub, buyerEmail) {
  const md = sub.metadata || {}
  if (!md.referred_by_sub || !md.referred_by_cus || md.referral_rewarded === '1') return
  if (md.referred_by_email && buyerEmail && md.referred_by_email.toLowerCase() === buyerEmail.toLowerCase()) return
  try {
    const s = stripe()
    const refSub = await s.subscriptions.retrieve(md.referred_by_sub)
    if (!refSub || !hasAccess(refSub)) return
    const prevCount = Number(refSub.metadata?.referrals_count || 0)
    const prevCents = Number(refSub.metadata?.referral_credits_cents || 0)
    await s.customers.createBalanceTransaction(md.referred_by_cus, {
      amount: -REFERRAL.rewardCents,
      currency: 'eur',
      description: `Crédito Convida & Ganha Pulse30 (${buyerEmail || 'amigo convidado'})`
    })
    await s.subscriptions.update(refSub.id, {
      metadata: {
        ...(refSub.metadata || {}),
        referrals_count: String(prevCount + 1),
        referral_credits_cents: String(prevCents + REFERRAL.rewardCents)
      }
    })
    await s.subscriptions.update(sub.id, {
      metadata: { ...md, referral_rewarded: '1' }
    })
    forgetSubscription(refSub.id)
  } catch (e) {
    console.error('[referral-credit]', e?.message || e)
  }
}

export const GET = route(async request => {
  const sp = new URL(request.url).searchParams
  const vipCode = (sp.get('vip') || '').trim()

  if (vipCode) {
    const inv = verifyInviteToken(vipCode)
    if (!inv || inv.kind !== 'vip_pass') throw httpError(400, 'invalid_vip_invite')
    const token = signVipAccessToken({
      days: inv.trialDays,
      label: inv.label || `Passe VIP (${inv.trialDays} dias grátis)`,
      name: inv.inviterName || ''
    })
    const sub = vipPassAsSubscription(verifyAccessToken(token))
    return json(200, {
      token,
      subscription: describeSubscription(sub),
      quiz: null,
      lang: 'pt'
    })
  }

  const id = sp.get('session_id') || ''
  if (!/^cs_[A-Za-z0-9_]+$/.test(id)) throw httpError(400, 'invalid_session')

  const session = await stripe().checkout.sessions.retrieve(id, {
    expand: ['subscription', 'subscription.customer', 'subscription.discounts.coupon']
  })
  const sub = session.subscription
  if (session.status !== 'complete' || !sub || typeof sub !== 'object') throw httpError(402, 'not_paid')
  if (!hasAccess(sub)) throw httpError(402, 'subscription_inactive')

  const customerId = typeof sub.customer === 'object' ? sub.customer.id : sub.customer
  const email = session.customer_details?.email || session.customer_email || ''
  await creditReferrerIfEligible(sub, email)

  return json(200, {
    token: signAccessToken({ subscriptionId: sub.id, customerId, email }),
    subscription: describeSubscription(sub),
    quiz: quizFromMetadata(sub.metadata),
    lang: sub.metadata?.lang || 'pt',
    // for the Meta Purchase event: what was really charged today and the checkout id (dedup)
    paid: { amount: (session.amount_total || 0) / 100, currency: (session.currency || 'eur').toUpperCase(), id: session.id }
  })
})
