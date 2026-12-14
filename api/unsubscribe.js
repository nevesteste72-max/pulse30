// GET /api/unsubscribe?t=… — "Deixar de receber": cancels the reminders still scheduled for
// that address and shows a plain confirmation page.
import { openPlan } from './_lib/plan-link.js'
import { cancelReminders } from './_lib/reminders.js'

const page = (title, text) => new Response(
  `<!doctype html><html lang="pt-PT"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><body style="font-family:system-ui,sans-serif;max-width:420px;margin:15vh auto;padding:0 16px;color:#0f172a">
<h1 style="font-size:22px">${title}</h1><p style="color:#475569;line-height:1.5">${text}</p></body></html>`,
  { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
)

export async function GET(request) {
  try {
    const data = openPlan(new URL(request.url).searchParams.get('t'))
    const email = String(data?.e || '').toLowerCase()
    if (!email.includes('@')) return page('Link inválido', 'Este link não é válido. Responde a qualquer email nosso a pedir para deixares de receber.')
    await cancelReminders(email)
    return page('Pronto', 'Deixaste de receber os lembretes do Pulse30. O teu plano continua disponível na app.')
  } catch (e) {
    console.error('[unsubscribe]', e)
    return page('Não foi possível concluir', 'Tenta outra vez daqui a pouco, ou responde a qualquer email nosso a pedir para deixares de receber.')
  }
}
