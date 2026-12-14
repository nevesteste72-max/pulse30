// POST /api/lead — two modes:
//   1. mode='capture': pre-paywall lead capture (Email + Name) stored in Stripe Customer metadata
//      so quiz finishers who drop off at the paywall appear automatically in the CRM Kanban.
//   2. mode='plan_email' (default): sends "o teu plano" e-mail with a link that rebuilds the plan
//      on any device; optional marketing reminders (day 1/3/7) only with explicit consent.
import { z } from 'zod'
import { json, route, readJson, httpError, publicOrigin, stripe } from './_lib/core.js'
import { sealPlan } from './_lib/plan-link.js'
import { scheduleReminders } from './_lib/reminders.js'

const Body = z.object({
  mode: z.enum(['plan_email', 'capture']).optional().default('plan_email'),
  email: z.string().trim().toLowerCase().email().max(200),
  name: z.string().trim().max(80).optional().default(''),
  lang: z.string().max(10).optional().default('pt'),
  branch: z.string().max(40).optional().default(''),
  fitnessScore: z.number().int().min(0).max(100).optional(),
  marketing: z.boolean().optional().default(false),
  quiz: z.record(z.string(), z.union([z.string(), z.number(), z.array(z.string())])).optional().default({})
})

const hits = new Map()
function rateLimited(request, limit = 5) {
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'
  const now = Date.now()
  const list = (hits.get(ip) || []).filter(t => now - t < 60 * 60 * 1000)
  list.push(now)
  hits.set(ip, list)
  if (hits.size > 5000) hits.clear()
  return list.length > limit
}

const resend = (path, body) => fetch(`https://api.resend.com${path}`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body)
})

export const POST = route(async request => {
  const { mode, email, name, lang, branch, fitnessScore, marketing, quiz } = await readJson(request, Body)

  // Pre-paywall CRM lead capture (stored as Stripe Customer metadata — zero extra DB needed)
  if (mode === 'capture') {
    if (rateLimited(request, 20)) throw httpError(429, 'too_many_requests')
    if (!process.env.STRIPE_SECRET_KEY) return json(200, { ok: true, captured: false })
    try {
      const s = stripe()
      const existing = await s.customers.list({ email, limit: 1 })
      const md = {
        lead_source: 'quiz_pre_paywall',
        name: name || '',
        lang: lang || 'pt',
        branch: branch || 'default',
        q_goal: String(quiz?.goal || ''),
        q_age: String(quiz?.age || ''),
        marketing_ok: marketing ? '1' : '0',
        ...(fitnessScore != null ? { fitness_score: String(fitnessScore) } : {})
      }
      if (existing.data[0]) {
        const cur = existing.data[0]
        await s.customers.update(cur.id, {
          name: name || cur.name || undefined,
          metadata: { ...(cur.metadata || {}), ...md }
        })
      } else {
        await s.customers.create({ email, name: name || undefined, metadata: md })
      }
      return json(200, { ok: true, captured: true })
    } catch (e) {
      console.error('[lead-capture]', e?.message || e)
      return json(200, { ok: true, captured: false })
    }
  }

  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM) throw httpError(503, 'email_not_configured')
  if (rateLimited(request, 5)) throw httpError(429, 'too_many_requests')
  const first = name.split(/\s+/)[0] || ''
  const origin = publicOrigin(request)
  const link = `${origin}/?plano=${sealPlan({ ...quiz, name })}#/challenge`

  const r = await resend('/emails', {
    from: process.env.RESEND_FROM,
    to: email,
    ...(process.env.RESEND_REPLY_TO ? { reply_to: process.env.RESEND_REPLY_TO } : {}),
    subject: 'O teu plano Pulse30 de 30 dias',
    html: `<p>Olá${first ? ' ' + first : ''}!</p>
<p>O teu plano de 30 dias está pronto. Guarda este email: o botão abre o teu plano em qualquer telemóvel ou computador.</p>
<p><a href="${link}" style="display:inline-block;padding:12px 20px;background:#047857;color:#fff;border-radius:10px;text-decoration:none;font-weight:600">Abrir o meu plano</a></p>
<p>O primeiro treino tem só 10 minutos. Bom treino!</p>
<p style="color:#64748b;font-size:12px">O Pulse30 não substitui aconselhamento médico. Para de treinar se sentires dor, tonturas ou falta de ar.</p>`
  })
  if (!r.ok) {
    console.error('[lead] resend', r.status, await r.text().catch(() => ''))
    throw httpError(502, 'email_failed')
  }
  const { scheduled } = marketing ? await scheduleReminders({ email, name, planLink: link, origin }) : { scheduled: 0 }
  return json(200, { ok: true, reminders: scheduled })
})
