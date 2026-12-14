// Pure builders for the Pulse30 30-day challenge. They used to live inside QuizFunnel, which meant
// the plan could only be created on the device that took the quiz. Payment now happens on Stripe
// and the buyer may come back in another browser, so the same answers (stored as Stripe
// metadata) must rebuild the same plan anywhere.
import { todayISO } from './format.js'
import { txFor, appLang } from './appText.js'

// Home workouts, body weight only — every id below is a "body weight" entry of the exercise
// dataset (the first version mixed in elastic-band moves). 6–8 per zone so a zone trained five
// times in 30 days doesn't repeat the same day. `avoid` marks what an injury should skip:
// k = knee, lb = lower back, sh = shoulder, wr = wrist.
export const TARGET_EXERCISES = {
  abs: [
    { id: '0003', name: 'Bicicleta no ar', time: '40s', reps: '16–20 reps', benefit: 'Trabalha o abdómen e os oblíquos ao mesmo tempo', avoid: ['lb', 'fx', 'rot', 'abd', 'sup'] },
    { id: '0006', name: 'Toque nos calcanhares', time: '40s', reps: '20 reps', benefit: 'Aperta os oblíquos e afina a cintura', avoid: ['fx', 'abd', 'sup'] },
    { id: '0276', name: 'Dead bug (braço e perna alternados)', time: '40s', reps: '12 de cada lado', benefit: 'Abdómen profundo sem forçar a lombar', avoid: ['sup'] },
    { id: '0872', name: 'Abdominal invertido', time: '40s', reps: '12–15 reps', benefit: 'Foca a parte de baixo da barriga', avoid: ['lb', 'fx', 'abd', 'sup'] },
    { id: '0001', name: 'Abdominal 3/4', time: '45s', reps: '12–15 reps', benefit: 'Tonifica a parte de cima do abdómen', avoid: ['lb', 'fx', 'abd', 'sup'] },
    { id: '0687', name: 'Rotação russa', time: '40s', reps: '20 reps', benefit: 'Cintura mais firme e oblíquos definidos', avoid: ['lb', 'fx', 'rot', 'abd'] },
    { id: '0464', sec: 30, name: 'Prancha com rotação', time: '30s', reps: '10 de cada lado', benefit: 'Core forte e estável', avoid: ['sh', 'wr', 'rot', 'iso', 'abd', 'pro'] },
    { id: '0635', name: 'Abdominal oblíquo no chão', time: '40s', reps: '12 de cada lado', benefit: 'Define os lados da cintura', avoid: ['lb', 'fx', 'rot', 'abd', 'sup'] }
  ],
  glutes: [
    { id: '3013', name: 'Ponte de glúteos', time: '45s', reps: '15 reps', benefit: 'Levanta e firma os glúteos sem impacto', avoid: ['sup'] },
    { id: '3561', name: 'Ponte de glúteos com marcha', time: '40s', reps: '10 de cada lado', benefit: 'Glúteos e estabilidade da anca', avoid: ['sup'] },
    { id: '3645', name: 'Ponte numa perna', time: '40s', reps: '10 de cada lado', benefit: 'Trabalha cada glúteo em separado', avoid: ['sup'] },
    { id: '0710', name: 'Abdução da anca deitado', time: '40s', reps: '15 de cada lado', benefit: 'Glúteo médio: anca mais definida' },
    { id: '1422', name: 'Retroversão pélvica até ponte', time: '40s', reps: '12 reps', benefit: 'Ativa os glúteos e alivia a lombar', avoid: ['sup'] },
    { id: '3769', name: 'Agachamento cruzado', time: '45s', reps: '10 de cada lado', benefit: 'Glúteos e parte de fora das coxas', avoid: ['k'] }
  ],
  legs: [
    { id: '3672', sec: 30, name: 'Passo à frente e atrás', time: '40s', reps: '30s', benefit: 'Aquece e queima sem saltos', avoid: ['k'] },
    { id: '1685', name: 'Agachamento com braços acima', time: '45s', reps: '12–15 reps', benefit: 'Coxas e glúteos com postura direita', avoid: ['k'] },
    { id: '3470', name: 'Avanço à frente', time: '45s', reps: '10 de cada lado', benefit: 'Coxas firmes e equilíbrio', avoid: ['k'] },
    { id: '2368', name: 'Agachamento dividido', time: '45s', reps: '10 de cada lado', benefit: 'Quadríceps e glúteos, uma perna de cada vez', avoid: ['k'] },
    { id: '0795', name: 'Flexão de perna em pé', time: '40s', reps: '12 de cada lado', benefit: 'Parte de trás da coxa' },
    { id: '1373', name: 'Elevação de gémeos', time: '40s', reps: '20 reps', benefit: 'Pernas e tornozelos mais fortes' },
    { id: '3220', sec: 30, name: 'Saltos abertos', time: '30s', reps: '20 reps', benefit: 'Acelera o coração e a queima', avoid: ['k', 'imp'] }
  ],
  arms: [
    { id: '0659', name: 'Flexão na parede', time: '40s', reps: '12–15 reps', benefit: 'Peito, ombros e braços — ideal para começar', avoid: ['wr'] },
    { id: '3211', name: 'Flexão de joelhos', time: '40s', reps: '8–12 reps', benefit: 'Braços e peito firmes', avoid: ['sh', 'wr', 'pro'] },
    { id: '2398', name: 'Flexão fechada de joelhos', time: '40s', reps: '8–10 reps', benefit: 'Foca o tríceps (parte de trás do braço)', avoid: ['sh', 'wr', 'pro'] },
    { id: '0815', name: 'Mergulhos de tríceps no chão', time: '40s', reps: '10–12 reps', benefit: 'Combate a flacidez dos braços', avoid: ['sh', 'wr'] },
    { id: '3239', sec: 30, name: 'Prancha de joelhos com toque no ombro', time: '30s', reps: '10 de cada lado', benefit: 'Ombros estáveis e core ativo', avoid: ['sh', 'wr', 'iso', 'pro'] },
    { id: '1772', name: 'Elevação dos cotovelos deitado', time: '30s', reps: '10–12 reps', benefit: 'Parte de trás dos ombros e postura', avoid: ['wr', 'sup'] }
  ],
  back: [
    { id: '1772', name: 'Elevação dos cotovelos deitado', time: '30s', reps: '10–12 reps', benefit: 'Costas altas e ombros para trás', avoid: ['wr', 'sup'] },
    { id: '3021', name: 'Flexão escapular', time: '30s', reps: '10–12 reps', benefit: 'Omoplatas estáveis, menos ombros caídos', avoid: ['sh', 'wr', 'pro'] },
    { id: '0493', name: 'Flexão inclinada', time: '40s', reps: '10–12 reps', benefit: 'Peito e ombros com menos carga', avoid: ['sh', 'wr'] },
    { id: '1352', name: 'Extensão lombar no chão', time: '30s', reps: '10 reps', benefit: 'Fortalece a lombar com controlo', avoid: ['lb', 'pro'] },
    { id: '1362', sec: 30, name: 'Esfinge', time: '30s', reps: '30s', benefit: 'Alonga o abdómen e alivia as costas', avoid: ['lb', 'pro'] },
    { id: '1405', sec: 30, name: 'Alongamento peito e costas', time: '30s', reps: '30s', benefit: 'Abre o peito e puxa os ombros para trás' },
    { id: '1271', sec: 30, name: 'Alongamento do peito e ombro', time: '30s', reps: '30s de cada lado', benefit: 'Contraria a postura de secretária' }
  ]
}

// Exercises the first version of the plan used (elastic band / advanced) → body-weight swap.
// Applied to plans saved on the device (useStore.loadState) so nobody keeps a band they don't own.
export const LEGACY_EXERCISE_SWAP = {
  '1408': '3013', '0980': '0710', '0987': '3769', '0975': '2398', '0977': '1772', '0972': '0276', '3294': '3211'
}
export const swapLegacyExercise = id => LEGACY_EXERCISE_SWAP[id] || id

// Rest day: gentle mobility, all standing or seated. Stretches run on time, not reps.
const REST_DAY = ['1405', '1271', '1373', '0710']
// Warm-up first and cool-down last on every training day (trainer review, 19/10)
const WARM_UP = ['3672', '0659']      // step in place, wall push-up
const COOL_DOWN = ['1405', '1271']    // chest/back stretch, chest & shoulder stretch
const TIMED_SEC = { '1405': 30, '1271': 30, '3672': 30, '0464': 30, '3239': 30, '1362': 30, '3220': 30 }
const INJURY_TAG = { knee: 'k', lower_back: 'lb', shoulder: 'sh', wrist: 'wr' }
// Health conditions (quiz "A tua saúde") → what the plan must leave out
export const CONDITION_TAGS = {
  escoliose: ['rot', 'lb', 'imp'],
  hernia: ['lb', 'fx', 'rot', 'imp', 'pro'],
  hipertensao: ['iso', 'imp'],
  cardiaca: ['iso', 'imp'],
  gravidez: ['imp', 'sup', 'pro', 'fx', 'rot', 'iso', 'abd'],
  posparto: ['imp', 'iso', 'abd', 'fx'],
  diastase: ['abd', 'fx', 'iso', 'rot'],
  osteoporose: ['imp', 'fx', 'rot'],
  artrose: ['imp', 'k'],
  asma: ['imp'],
  diabetes: [],
  varizes: ['imp'],
  obesidade: ['imp', 'k']
}
// Conditions that need a doctor's go-ahead before the plan starts (the quiz asks for it)
export const NEEDS_DOCTOR = ['cardiaca', 'hipertensao', 'gravidez', 'posparto', 'hernia', 'osteoporose']
// Always-safe fillers (standing or seated, no impact) in order of preference
const SAFE_FILLERS = ['0710', '0795', '1373', '0659', '1405', '1271', '3013']

const ZONES = Object.keys(TARGET_EXERCISES)
const GOALS = ['burn', 'muscle', 'tone', 'mobility']

export function computeHealthMetrics({ height, currentWeight, targetWeight, gender, age, dailyTime }) {
  const hMeters = height / 100
  const imc = +(currentWeight / (hMeters * hMeters)).toFixed(1)
  const targetImc = +(targetWeight / (hMeters * hMeters)).toFixed(1)
  const weightDiff = +(Math.abs(currentWeight - targetWeight)).toFixed(1)
  const bmr = gender === 'female'
    ? Math.round(655.1 + (9.563 * currentWeight) + (1.850 * height) - (4.676 * age))
    : Math.round(66.5 + (13.75 * currentWeight) + (5.003 * height) - (6.75 * age))

  let imcCategory = 'Peso normal'
  let imcColor = '#10B981'
  if (imc >= 30) { imcCategory = 'Acima do intervalo de referência'; imcColor = '#F59E0B' }
  else if (imc >= 25) { imcCategory = 'Ligeiramente acima da referência'; imcColor = '#F59E0B' }
  else if (imc < 18.5) { imcCategory = 'Abaixo do peso'; imcColor = '#FBBF24' }

  return {
    imc, targetImc, weightDiff, bmr, imcCategory, imcColor,
    // what 30 days can honestly do: ~0.5–1 kg a week, never more than the goal itself
    realistic30: Math.min(weightDiff, 4),
    // MET ≈ 4.5 for moderate body-weight circuits: kcal = MET × kg × hours (≈105 kcal for 70 kg, 20 min)
    calBurnPerWorkout: Math.round(4.5 * currentWeight * (dailyTime / 60))
  }
}

export function buildPlanDays({ goal, targetZones, injuries = [], conditions = [], impactPreference = 'low_impact', dailyTime }) {
  const zoneNames = {
    abs: goal === 'muscle' ? 'Core & Abdómen Forte' : 'Queima & Definição do Abdómen',
    glutes: goal === 'muscle' ? 'Glúteos Fortes & Volume' : 'Glúteos Firmes & Tonificados',
    legs: goal === 'muscle' ? 'Pernas & Coxas Fortes' : 'Pernas Firmes & Sem Celulite',
    arms: goal === 'muscle' ? 'Braços, Peito & Ombros' : 'Braços Definidos & Firmes',
    back: goal === 'muscle' ? 'Costas Fortes & Postura' : 'Postura Direita & Costas Firmes'
  }
  const availableZones = targetZones.length > 0 ? targetZones : ['abs', 'glutes']
  const banned = new Set([
    ...injuries.map(i => INJURY_TAG[i]).filter(Boolean),
    ...conditions.flatMap(c => CONDITION_TAGS[c] || []),
    ...(impactPreference === 'high_impact' ? [] : ['imp'])
  ])
  const allowed = id => {
    const e = Object.values(TARGET_EXERCISES).flat().find(x => x.id === id)
    return !(e?.avoid || []).some(tag => banned.has(tag))
  }
  // more minutes → more exercises in the day
  const perDay = dailyTime <= 15 ? 4 : dailyTime <= 20 ? 5 : 6
  const seen = {}   // times each zone came up, so its days rotate through the pool
  const days = []

  for (let i = 1; i <= 30; i++) {
    const isRest = i % 7 === 0
    let focusName
    let exIds
    let activeZone = 'abs'

    if (isRest) {
      focusName = 'Recuperação Ativa, Mobilidade & Alongamento'
      exIds = REST_DAY.filter(allowed)
    } else {
      activeZone = availableZones[(i - 1) % availableZones.length] || 'abs'
      focusName = zoneNames[activeZone] || 'Treino Completo'
      const pool = (TARGET_EXERCISES[activeZone] || TARGET_EXERCISES.abs)
        .filter(e => !(e.avoid || []).some(tag => banned.has(tag)))
        .map(e => e.id)
      const turn = seen[activeZone] = (seen[activeZone] || 0) + 1
      // each repeat of the zone starts further along the pool: day 1 abs ≠ day 6 abs
      const start = pool.length ? ((turn - 1) * 2) % pool.length : 0
      exIds = []
      for (let k = 0; k < pool.length && exIds.length < perDay; k++) {
        const id = pool[(start + k) % pool.length]
        if (!exIds.includes(id)) exIds.push(id)
      }
      // Day 1 is short on purpose: three moves, so the first session is easy to finish
      if (i === 1) exIds = exIds.slice(0, 3)
      for (const pad of SAFE_FILLERS) if (exIds.length < Math.min(i === 1 ? 3 : perDay, 4) && !exIds.includes(pad) && allowed(pad)) exIds.push(pad)
      const warm = WARM_UP.filter(id => allowed(id) && !exIds.includes(id)).slice(0, 1)
      const cool = COOL_DOWN.filter(id => allowed(id) && !exIds.includes(id)).slice(0, 1)
      exIds = [...warm, ...exIds, ...cool]    }

    days.push({
      day: i,
      week: Math.ceil(i / 7),
      title: `Dia ${i}: ${focusName}`,
      isRest,
      duration: isRest ? '10 min' : i === 1 ? '10 min' : `${dailyTime} min`,
      exercisesCount: exIds.length,
      exerciseIds: exIds,
      target: isRest ? 'Recuperação' : activeZone
    })
  }
  return days
}

const num = (v, lo, hi, fallback) => {
  const n = Number(v)
  return Number.isFinite(n) && n >= lo && n <= hi ? n : fallback
}
const list = (v, allowed) => (Array.isArray(v) ? v : String(v || '').split(','))
  .map(x => String(x).trim()).filter(x => !allowed || allowed.includes(x))

// Normalises answers coming from the quiz state or back from Stripe metadata (all strings).
export function normalizeAnswers(raw = {}) {
  const goal = GOALS.includes(raw.goal) ? raw.goal : 'burn'
  const injuries = list(raw.injuries).filter(Boolean)
  return {
    name: String(raw.name || '').trim().replace(/\s+/g, ' ').slice(0, 40),
    goal,
    level: ['sedentary', 'light', 'active'].includes(raw.level) ? raw.level : 'sedentary',
    gender: raw.gender === 'male' ? 'male' : 'female',
    age: num(raw.age, 18, 99, 30),
    height: num(raw.height, 120, 230, 165),
    currentWeight: num(raw.currentWeight, 30, 300, 70),
    targetWeight: num(raw.targetWeight, 30, 300, 62),
    targetZones: list(raw.targetZones, ZONES),
    dailyTime: num(raw.dailyTime, 5, 90, 20),
    injuries,
    conditions: list(raw.conditions, Object.keys(CONDITION_TAGS)),
    impactPreference: injuries.length > 0 || raw.impactPreference !== 'high_impact' ? 'low_impact' : 'high_impact'
  }
}

// Answers → what the store needs: the challenge, its 30 routines and the first weigh-in.
export function buildChallenge(rawAnswers) {
  const a = normalizeAnswers(rawAnswers)
  // obesity (BMI ≥ 35) is computed, not asked
  const bmi = a.currentWeight / ((a.height / 100) ** 2)
  if (bmi >= 35 && !a.conditions.includes('obesidade')) a.conditions = [...a.conditions, 'obesidade']
  const days = buildPlanDays(a)
  // regular exercisers start a step up: 3 sets from week 1, +3 reps, +10 s on timed moves
  const regular = a.level === 'active'
  const baseReps = (a.goal === 'muscle' ? 10 : 12) + (regular ? 3 : 0)
  // Progression: week 1 = 2 sets; then 3 sets and +2 reps (+5 s on timed moves) each week
  const dose = (id, week) => {
    const sets = week === 1 && !regular ? 2 : 3
    if (TIMED_SEC[id]) return { id, sets, mode: 'time', sec: TIMED_SEC[id] + (week - 1) * 5 + (regular ? 10 : 0), weight: 0, restSec: 30 }
    return { id, sets, mode: 'reps', reps: baseReps + (week - 1) * 2, weight: 0, restSec: 30 }
  }
  const routines = days.map(d => ({
    id: `chal_d${d.day}`,
    name: d.title,
    emoji: d.isRest ? 'moon' : (d.day % 2 === 1 ? 'abs' : 'legs'),
    ex: d.exerciseIds.map(id => (d.isRest ? { id, sets: 1, mode: 'time', sec: 40, weight: 0, restSec: 15 } : dose(id, d.week)))
  }))
  const challenge = {
    programId: 'desafio_30d_personalizado',
    programTitle: `Pulse30 — ${{ muscle: 'Hipertrofia & Volume', tone: 'Tonificação & Firmeza', mobility: 'Mobilidade & Postura', burn: 'Secar Gordura & Definir' }[a.goal]}`,
    ...a,
    healthMetrics: computeHealthMetrics(a),
    startDate: todayISO(),
    currentDay: 1,
    completedDays: [],
    streak: 0,
    days
  }
  return { challenge, routines, bodyweight: { d: todayISO(), w: a.currentWeight } }
}

// Plans saved before the PT-PT pass keep Brazilian titles in localStorage; fix them on display.
const LEGACY_TITLES = [
  ['Tonificação de Glúteos & Bumbum', 'Glúteos Firmes & Tonificados'],
  ['Definição de Braços & Tchauzinho', 'Braços Definidos & Firmes'],
  ['Celulite Off', 'Sem Celulite'],
  ['Abdômen', 'Abdómen']
]
export function ptTitle(text = '') {
  let out = String(text)
  for (const [from, to] of LEGACY_TITLES) out = out.split(from).join(to)
  return out
}

// buildChallenge() saves its texts in Portuguese ("Dia 3: Glúteos Firmes & Tonificados",
// "Pulse30 — Tonificação & Firmeza", "12–15 reps") and they live on in localStorage, so they
// are translated when shown, never when created: old plans and a later language switch both
// keep working. Text that is not one of the plan's own (a routine the customer named, an AI
// plan title) comes back unchanged.
export function planText(text = '', lang = appLang()) {
  const s = String(text || '')
  const day = s.match(/^Dia (\d+): (.+)$/)
  if (day) return txFor(lang, 'Dia {0}: {1}', day[1], txFor(lang, ptTitle(day[2])))
  const program = s.match(/^Pulse30 — (.+)$/)
  if (program) return 'Pulse30 — ' + txFor(lang, program[1])
  return txFor(lang, s)
}

// Same, without the "Dia N:" prefix (for places that show the day number on their own).
export function planFocusText(text = '', lang = appLang()) {
  return txFor(lang, ptTitle(String(text || '').replace(/^Dia\s*\d+\s*:\s*/i, '').trim()))
}

// '12–15 reps' / '10 de cada lado' / '30s de cada lado' from TARGET_EXERCISES.
export function planRepsText(reps = '', lang = appLang()) {
  const s = String(reps || '')
  const r = s.match(/^(.+) reps$/)
  if (r) return txFor(lang, '{0} reps', r[1])
  const side = s.match(/^(.+) de cada lado$/)
  if (side) return txFor(lang, '{0} de cada lado', side[1])
  return s
}
