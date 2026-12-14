// GET /api/cron/renewal-reminders — daily Vercel Cron (vercel.json). E-mails every Pulse30
// subscriber before money is taken:
//   - trial: 2 days before the €1 trial turns into the first full charge;
//   - annual: 15 days before each yearly renewal (Spain's Ley 10/2025 requires ≥15 days' notice);
//   - monthly: 3 days before each renewal.
// A metadata stamp (reminded_for = the charge timestamp) makes it send once per charge even if
// the cron runs twice. Vercel calls it with "Authorization: Bearer $CRON_SECRET".
import { stripe, json, route, httpError, publicOrigin } from '../_lib/core.js'

const DAY = 86400
const LEAD_DAYS = { trial: 2, year: 15, month: 3 }

const eur = cents => (cents / 100).toFixed(2).replace('.', ',') + ' €'
const date = sec => new Date(sec * 1000).toLocaleDateString('pt-PT', { day: '2-digit', month: 'long', year: 'numeric' })

function nextCharge(sub) {
  if (sub.status === 'trialing') return { at: sub.trial_end, kind: 'trial' }
  const item = sub.items?.data?.[0]
  return { at: item?.current_period_end, kind: item?.price?.recurring?.interval === 'year' ? 'year' : 'month' }
}

function message(sub, charge, appUrl) {
  const price = sub.items.data[0].price
  const amount = eur(price.unit_amount)
  const period = price.recurring.interval === 'year' ? 'ano' : 'mês'
  const lead = charge.kind === 'trial'
    ? `O teu período de teste do Pulse30 termina a <strong>${date(charge.at)}</strong>.`
    : `A tua subscrição do Pulse30 renova a <strong>${date(charge.at)}</strong>.`
  return {
    subject: charge.kind === 'trial' ? 'O teu teste Pulse30 está a terminar' : 'A tua subscrição Pulse30 vai renovar',
    html: `<p>Olá${sub.customer?.name ? ' ' + sub.customer.name.split(' ')[0] : ''}!</p>
<p>${lead} Nessa data vamos cobrar <strong>${amount}</strong> (plano de 1 ${period}) no cartão que usaste.</p>
<p>Não precisas de fazer nada para continuar. Se preferires não renovar, podes cancelar na app em
Mais › Gerir subscrição antes dessa data.</p>
<p><a href="${appUrl}" style="display:inline-block;padding:12px 20px;background:#059669;color:#fff;border-radius:10px;text-decoration:none;font-weight:600">Abrir o Pulse30</a></p>`
  }
}

async function send(to, { subject, html }) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.RESEND_FROM, to, subject, html })
  })
  if (!r.ok) throw new Error(`resend ${r.status} ${await r.text().catch(() => '')}`)
}

export const GET = route(async request => {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) throw httpError(401, 'unauthorized')
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM) throw httpError(503, 'email_not_configured')

  const s = stripe()
  const now = Math.floor(Date.now() / 1000)
  const appUrl = publicOrigin(request) + '/#/challenge'
  let sent = 0, failed = 0

  for (const status of ['trialing', 'active']) {
    for await (const sub of s.subscriptions.list({ status, limit: 100, expand: ['data.customer'] })) {
      if (!sub.metadata?.plan || sub.cancel_at_period_end) continue   // not Pulse30, or not renewing
      const charge = nextCharge(sub)
      if (!charge.at) continue
      const due = charge.at - LEAD_DAYS[charge.kind] * DAY
      if (now < due || now >= charge.at) continue
      if (sub.metadata.reminded_for === String(charge.at)) continue
      const to = sub.customer?.email
      if (!to) continue
      try {
        await send(to, message(sub, charge, appUrl))
        await s.subscriptions.update(sub.id, { metadata: { reminded_for: String(charge.at) } })
        sent++
      } catch (e) {
        failed++
        console.error('[reminders]', sub.id, e.message)
      }
    }
  }
  return json(200, { ok: true, sent, failed })
})
