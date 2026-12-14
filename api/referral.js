// GET /api/referral?code=<TOKEN> — public verification of a friend or admin VIP invite link.
// GET /api/referral (Bearer access token) — returns the signed-in subscriber's personal
//     "Convida & Ganha" referral link + live Stripe credit & referral count.
import {
  REFERRAL,
  stripe,
  json,
  route,
  bearer,
  httpError,
  publicOrigin,
  subscriptionForToken,
  hasAccess,
  signInviteToken,
  verifyInviteToken
} from './_lib/core.js'

export const GET = route(async request => {
  const url = new URL(request.url)
  const code = (url.searchParams.get('code') || '').trim()

  // Public invite verification for quiz & paywall banner
  if (code) {
    const inv = verifyInviteToken(code)
    if (!inv) return json(200, { valid: false })
    return json(200, {
      valid: true,
      kind: inv.kind,
      trialDays: inv.trialDays,
      discountPct: inv.discountPct,
      duration: inv.duration,
      inviterName: inv.inviterName,
      label: inv.label
    })
  }

  // Authenticated subscriber referral dashboard ("Convida & Ganha")
  const sub = await subscriptionForToken(bearer(request), { fresh: true })
  if (!hasAccess(sub)) throw httpError(402, 'subscription_inactive')

  const customer = typeof sub.customer === 'object' ? sub.customer : null
  const customerId = customer?.id || (typeof sub.customer === 'string' ? sub.customer : '')
  const inviterName = (customer?.name || sub.metadata?.name || '').split(' ')[0] || 'um amigo'
  const email = (customer?.email || sub.metadata?.email || '').toLowerCase()

  // VIP no-card passes can still share a 15-day friend invite; paying subscribers also earn 5€ balance credits
  const token = signInviteToken({
    kind: 'referral',
    trialDays: REFERRAL.friendTrialDays,
    discountPct: 0,
    inviterName,
    label: `Convite de ${inviterName}`,
    referrerSubId: sub.is_vip_pass ? '' : sub.id,
    referrerCustomerId: sub.is_vip_pass ? '' : customerId,
    referrerEmail: email,
    expiresInDays: 180
  })

  let balanceCreditEur = 0
  if (!sub.is_vip_pass && customerId) {
    try {
      const freshCus = customer?.balance !== undefined ? customer : await stripe().customers.retrieve(customerId)
      // Negative Stripe customer balance = credit applied to future invoices
      if (freshCus && typeof freshCus.balance === 'number' && freshCus.balance < 0) {
        balanceCreditEur = +(Math.abs(freshCus.balance) / 100).toFixed(2)
      }
    } catch { /* non-blocking */ }
  }

  const referralsCount = Number(sub.metadata?.referrals_count || 0)
  const totalEarnedEur = +((Number(sub.metadata?.referral_credits_cents || 0)) / 100).toFixed(2)
  const origin = publicOrigin(request)
  const shareUrl = `${origin}/?convite=${encodeURIComponent(token)}#/quiz`

  return json(200, {
    ok: true,
    shareUrl,
    inviterName,
    friendTrialDays: REFERRAL.friendTrialDays,
    rewardPerFriendEur: REFERRAL.rewardCents / 100,
    referralsCount,
    totalEarnedEur,
    balanceCreditEur,
    isVipPass: !!sub.is_vip_pass
  })
})
