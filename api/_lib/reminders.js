// Day 1 / 3 / 7 reminder e-mails, scheduled in Resend at sign-up (no database needed).
// They are only scheduled when RESEND_MANAGE_KEY (a full-access Resend key) is set, because
// that key is what lets /api/unsubscribe cancel them — a reminder must never be sent after the
// person asked to stop.
import { sealPlan } from './plan-link.js'

const DAY = 86400000
const button = (href, label) =>
  `<p><a href="${href}" style="display:inline-block;padding:12px 20px;background:#047857;color:#fff;border-radius:10px;text-decoration:none;font-weight:600">${label}</a></p>`

const MESSAGES = [
  { days: 1, subject: 'O teu Dia 1 tem só 10 minutos',
    body: first => `<p>Olá${first}! O primeiro treino do teu desafio é curto de propósito: 10 minutos, em casa, sem material.</p>` },
  { days: 3, subject: 'Dia 3: como está a correr?',
    body: first => `<p>Olá${first}! Se já fizeste os primeiros treinos, estás a criar o hábito — é a parte mais difícil. Se falhaste um dia, não faz mal: continua a partir de hoje.</p>` },
  { days: 7, subject: 'Uma semana de Pulse30',
    body: first => `<p>Olá${first}! Faz hoje 7 dias que começaste. Abre a app, regista o teu peso e vê a semana 2, que sobe um pouco a intensidade.</p>` }
]

export async function scheduleReminders({ email, name, planLink, origin }) {
  if (!process.env.RESEND_MANAGE_KEY) return { scheduled: 0 }
  const first = name ? ' ' + name.split(/\s+/)[0] : ''
  const unsubscribe = `${origin}/api/unsubscribe?t=${sealPlan({ e: email })}`
  let scheduled = 0
  for (const m of MESSAGES) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.RESEND_FROM,
        to: email,
        ...(process.env.RESEND_REPLY_TO ? { reply_to: process.env.RESEND_REPLY_TO } : {}),
        subject: m.subject,
        scheduled_at: new Date(Date.now() + m.days * DAY).toISOString(),
        headers: { 'List-Unsubscribe': `<${unsubscribe}>` },
        html: `${m.body(first)}${button(planLink, 'Abrir o meu plano')}
<p style="color:#64748b;font-size:12px">Recebes este email porque pediste lembretes do Pulse30. <a href="${unsubscribe}">Deixar de receber</a>.</p>`
      })
    }).catch(() => null)
    if (r?.ok) scheduled++
    else console.error('[reminders] schedule', m.days, r?.status)
  }
  return { scheduled }
}

// Cancels every still-scheduled e-mail to this address (needs the full-access key).
export async function cancelReminders(email) {
  const key = process.env.RESEND_MANAGE_KEY
  if (!key) return 0
  const auth = { Authorization: `Bearer ${key}` }
  let after = ''
  let cancelled = 0
  for (let page = 0; page < 10; page++) {
    const r = await fetch(`https://api.resend.com/emails?limit=100${after ? `&after=${after}` : ''}`, { headers: auth })
    if (!r.ok) break
    const { data = [], has_more } = await r.json()
    for (const e of data) {
      const to = (Array.isArray(e.to) ? e.to : [e.to]).map(x => String(x).toLowerCase())
      if (e.last_event === 'scheduled' && to.includes(email)) {
        const c = await fetch(`https://api.resend.com/emails/${e.id}/cancel`, { method: 'POST', headers: auth })
        if (c.ok) cancelled++
      }
    }
    if (!has_more || !data.length) break
    after = data[data.length - 1].id
  }
  return cancelled
}
