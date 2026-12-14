// POST /api/restore {email, lang?} — "já sou cliente": emails a sign-in link to the address on file.
// Needed because most buyers pay inside the Instagram/Facebook browser and later open the app in
// Safari/Chrome, where the access token isn't. The link only ever goes to the subscription's own
// email, and the answer is the same whether or not the email exists.
import { z } from 'zod'
import { stripe, json, route, readJson, httpError, publicOrigin, signAccessToken, hasAccess } from './_lib/core.js'

const SUPPORTED_LANGS = new Set(['pt', 'pl', 'fr', 'en', 'es'])

const Body = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  lang: z.string().max(10).optional().default('')
})

const EMAIL_COPY = {
  pt: {
    subject: 'O teu acesso ao Pulse30',
    greeting: 'Olá!',
    body: 'Carrega no botão abaixo para abrir o teu plano Pulse30 neste dispositivo:',
    cta: 'Abrir o meu plano',
    footer: 'Se não pediste este e-mail, podes ignorá-lo.'
  },
  pl: {
    subject: 'Twój dostęp do Pulse30',
    greeting: 'Cześć!',
    body: 'Kliknij przycisk poniżej, aby otworzyć swój plan Pulse30 na tym urządzeniu:',
    cta: 'Otwórz mój plan',
    footer: 'Jeśli nie prosiłeś/aś o tę wiadomość, po prostu ją zignoruj.'
  },
  fr: {
    subject: 'Ton accès à Pulse30',
    greeting: 'Bonjour !',
    body: 'Clique sur le bouton ci-dessous pour ouvrir ton programme Pulse30 sur cet appareil :',
    cta: 'Ouvrir mon programme',
    footer: 'Si tu n’as pas demandé cet e-mail, tu peux l’ignorer.'
  },
  en: {
    subject: 'Your Pulse30 access link',
    greeting: 'Hi there!',
    body: 'Tap the button below to open your Pulse30 plan on this device:',
    cta: 'Open my plan',
    footer: 'If you didn’t request this email, you can safely ignore it.'
  },
  es: {
    subject: 'Tu acceso a Pulse30',
    greeting: '¡Hola!',
    body: 'Pulsa el botón de abajo para abrir tu plan Pulse30 en este dispositivo:',
    cta: 'Abrir mi plan',
    footer: 'Si no solicitaste este correo, puedes ignorarlo.'
  }
}

function normalizeLang(raw) {
  const code = String(raw || '').trim().toLowerCase().slice(0, 2)
  return SUPPORTED_LANGS.has(code) ? code : ''
}

async function findActiveSubscription(email) {
  const s = stripe()
  const customers = await s.customers.list({ email, limit: 10 })
  for (const c of customers.data) {
    const subs = await s.subscriptions.list({ customer: c.id, status: 'all', limit: 10 })
    const sub = subs.data.find(hasAccess)
    if (sub) return { sub, customer: c }
  }
  return null
}

async function sendLink(to, link, lang = 'pt') {
  const copy = EMAIL_COPY[lang] || EMAIL_COPY.pt
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.RESEND_FROM,
      to,
      subject: copy.subject,
      html: `<p>${copy.greeting}</p><p>${copy.body}</p>
<p><a href="${link}" style="display:inline-block;padding:12px 20px;background:#059669;color:#fff;border-radius:10px;text-decoration:none;font-weight:600">${copy.cta}</a></p>
<p style="color:#64748b;font-size:13px">${copy.footer}</p>`
    })
  })
  if (!r.ok) console.error('[restore] resend', r.status, await r.text().catch(() => ''))
}

export const POST = route(async request => {
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM) throw httpError(503, 'restore_not_configured')
  const { email, lang: bodyLang } = await readJson(request, Body)
  const found = await findActiveSubscription(email)
  if (found) {
    const resolvedLang =
      normalizeLang(found.sub.metadata?.lang) ||
      normalizeLang(found.customer.metadata?.lang) ||
      normalizeLang(bodyLang) ||
      'pt'
    const token = signAccessToken({ subscriptionId: found.sub.id, customerId: found.customer.id, email })
    const link = `${publicOrigin(request)}/?acesso=${encodeURIComponent(token)}&lang=${encodeURIComponent(resolvedLang)}#/obrigado`
    await sendLink(email, link, resolvedLang)
  }
  return json(200, { ok: true })
})
