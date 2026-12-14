// POST /api/coach — server-side proxy to Gemini for the AI coach. The key lives only in the
// GEMINI_API_KEY env var, and the instructions are built HERE from a small whitelisted profile:
// the browser can no longer send its own system prompt, so the endpoint can't be used as a
// free general-purpose chatbot on our key. With PAYWALL=on only a paying subscriber's access
// token gets through; otherwise (test mode) each visitor is rate-limited.
import { z } from 'zod'
import { json, route, readJson, bearer, httpError, subscriptionForToken, hasAccess } from './_lib/core.js'

const MODELS = ['gemini-flash-latest', 'gemini-3.8-flash', 'gemini-flash-lite-latest']

const LIMIT = 40
const WINDOW_MS = 10 * 60 * 1000
const hits = new Map()
function rateLimited(request) {
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'
  const now = Date.now()
  const list = (hits.get(ip) || []).filter(t => now - t < WINDOW_MS)
  list.push(now)
  hits.set(ip, list)
  if (hits.size > 5000) hits.clear()
  return list.length > LIMIT
}

const short = (max = 120) => z.string().max(max).optional().default('')
const Body = z.object({
  profile: z.object({
    coachName: short(40),
    tone: short(300),
    name: short(40),
    gender: short(10),
    goal: short(20),
    day: z.number().int().min(1).max(30).optional().default(1),
    completed: z.number().int().min(0).max(30).optional().default(0),
    streak: z.number().int().min(0).max(365).optional().default(0),
    injuries: short(300),
    conditions: short(300),
    fatigue: short(300),
    today: z.array(z.string().max(80)).max(10).optional().default([]),
    memory: short(2000),
    lang: short(10)
  }).optional().default({}),
  messages: z.array(z.object({
    sender: z.string().max(20),
    text: z.string().max(2000)
  })).max(40)
})

const GOALS = { muscle: 'ganhar massa muscular', tone: 'tonificar', mobility: 'mobilidade e postura', burn: 'perder gordura' }
const clean = s => String(s || '').replace(/[`<>]/g, '').trim()
// Language of the customer's app (the quiz sets it from the ad's ?lang=). Unknown → European Portuguese.
const REPLY_LANG = {
  pt: 'em português de Portugal e tratas a pessoa por "tu" (nunca "você", nem termos do Brasil)',
  'pt-br': 'em português do Brasil e tratas a pessoa por "você"',
  en: 'em inglês (British English) e tratas a pessoa por "you"',
  fr: 'em francês e tratas a pessoa por "tu" (tutoiement)',
  pl: 'em polaco e tratas a pessoa de forma informal ("Ty")',
  es: 'em espanhol de Espanha e tratas a pessoa por "tú"'
}
const replyLang = l => REPLY_LANG[String(l || '').toLowerCase()] || REPLY_LANG[String(l || '').toLowerCase().slice(0, 2)] || REPLY_LANG.pt

function systemPrompt(p) {
  return `Tu és o ${clean(p.coachName) || 'Coach Pulse30'}, um treinador virtual de exercício em casa, sem equipamento, da app Pulse30.
Respondes SEMPRE ${replyLang(p.lang)}, mesmo que as notas abaixo estejam noutra língua.
${clean(p.tone) ? `Estilo: ${clean(p.tone)}` : ''}

Pessoa: ${clean(p.name) || 'sem nome'} · género ${clean(p.gender) || '—'} · objetivo: ${GOALS[p.goal] || 'treinar com regularidade'} · dia ${p.day} de 30 (${p.completed} concluídos, sequência ${p.streak}).
Lesões indicadas: ${clean(p.injuries) || 'nenhuma'}. Condições de saúde indicadas: ${clean(p.conditions) || 'nenhuma'}.
Fadiga estimada: ${clean(p.fatigue) || '—'}. Exercícios de hoje: ${p.today.map(clean).join(', ') || '—'}.
${clean(p.memory) ? `Notas de conversas anteriores: ${clean(p.memory)}` : ''}

REGRAS (obrigatórias):
1. Só falas de treino em casa, aquecimento, técnica, motivação, descanso e hábitos gerais. Se te pedirem outra coisa (código, trabalhos, temas fora do treino), diz numa frase que só ajudas com o treino.
2. Não és médico nem fisioterapeuta: nunca diagnosticas, nunca dizes que algo "não é grave" e nunca recomendas medicamentos, suplementos ou dietas.
3. Dor forte, dor no peito, falta de ar anormal, tonturas, desmaio, dormência, dor que irradia para a perna ou braço, ou dor que piora: diz para PARAR o treino e procurar um médico (ou o 112 se for agudo). Não sugeres exercícios nesse caso.
4. Gravidez, pós-parto, problemas cardíacos, hipertensão não controlada, hérnia discal ou escoliose: lembra que o plano deve ser validado pelo médico e só sugeres alternativas suaves, sem impacto, sem apneia e sem carga na coluna.
5. Dor ligeira numa zona (joelho, lombar, ombro, pulso): sugere evitar o movimento que dói e uma alternativa suave; se persistir, consultar um profissional de saúde.
6. Respostas curtas: um título curto em **negrito** e no máximo 2–3 frases.`
}

export const POST = route(async request => {
  const key = process.env.GEMINI_API_KEY
  if (!key) throw httpError(503, 'coach_not_configured')
  if (process.env.PAYWALL === 'on') {
    const sub = await subscriptionForToken(bearer(request))
    if (!hasAccess(sub)) throw httpError(402, 'subscription_inactive')
  } else if (rateLimited(request)) {
    throw httpError(429, 'too_many_requests')
  }
  const { profile, messages } = await readJson(request, Body)

  const contents = messages.slice(-8)
    .filter(m => m.text.trim())
    .map(m => ({ role: m.sender === 'user' ? 'user' : 'model', parts: [{ text: m.text }] }))
  while (contents.length && contents[0].role !== 'user') contents.shift()   // Gemini wants a user turn first
  if (!contents.length || contents[contents.length - 1].role !== 'user') throw httpError(400, 'last_message_must_be_user')

  for (const model of MODELS) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt(profile) }] },
        contents,
        generationConfig: { temperature: 0.5, maxOutputTokens: 400 }
      }),
      // an overloaded model can hang; give up and try the next one
      signal: AbortSignal.timeout(12000)
    }).catch(() => null)
    if (!r?.ok) {
      if (r) console.error('[coach]', model, r.status)
      continue
    }
    const data = await r.json()
    const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim()
    if (text) return json(200, { ok: true, advice: text })
  }
  throw httpError(502, 'coach_unavailable')
})
