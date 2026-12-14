// frontend/src/lib/coachMemory.js
// Persistent memory engine for Pulse30 Coach & Tutor IA
// Grounded in personal-trainer-skill and fitcoach evidence-based architecture
//
// Language: the static pools below (WEEKS_STRUCTURE, DEFAULT_SHORTCUTS, AI_SUGGESTIONS_POOL,
// DEFAULT_TUTOR_SETTINGS) stay in Portuguese — they are data that gets persisted and compared —
// and are translated with tx() where they are shown. Memory facts and workout feedback are saved
// in Portuguese too (they are compared to avoid duplicates and sent to the AI as context) and are
// translated when shown: memoryFactText(). Suggested plans are translated with tx() when they are
// built, i.e. in the customer's language at that moment; see lib/app-text/coach.js.
import { tx } from './appText.js'

// tx() for text that comes from storage: a key that is not ours comes back unchanged.
const txText = s => {
  if (typeof s !== 'string' || !s) return s
  const v = tx(s)
  return typeof v === 'string' ? v : s
}

// Saved memory facts are Portuguese; these turn them into the customer's language for display.
const FACT_PATTERNS = [
  [/^Preferência do atleta: ([\s\S]+)$/, m => tx('Preferência do atleta: {0}', m[1])],
  [/^Substituição ativa: ([\s\S]+) trocado por ([\s\S]+) \(([^()]+)\)$/, m => tx('Substituição ativa: {0} trocado por {1} ({2})', m[1], m[2], txText(m[3]))],
  [/^Dia (\d+) concluído com sucesso \((\d+) exercícios, ~(\d+)min\)$/, m => tx('Dia {0} concluído com sucesso ({1} exercícios, ~{2}min)', m[1], m[2], m[3])],
  [/^Feedback do Treino \(Dia (\d+)\): Sentiu "([\s\S]*)"$/, m => tx('Feedback do Treino (Dia {0}): Sentiu "{1}"', m[1], txText(m[2]))],
  [/^Feedback do Dia (\d+): "([\s\S]*)"$/, m => tx('Feedback do Dia {0}: "{1}"', m[1], txText(m[2]))]
]

export function memoryFactText(fact) {
  if (typeof fact !== 'string' || !fact) return fact
  for (const [re, render] of FACT_PATTERNS) {
    const m = fact.match(re)
    if (m) return render(m)
  }
  return txText(fact)
}

export const MEMORY_STORAGE_KEY = 'pulse30_coach_memory_v1'

const setsReps = (sets, n) => tx('{0} séries x {1} reps', sets, n)
const setsSecs = (sets, n) => tx('{0} séries x {1}s', sets, n)

export const WEEKS_STRUCTURE = [
  {
    week: 1,
    name: 'Semana 1 (Dias 1-7)',
    focus: 'Fundação & Adaptação Neuromuscular',
    days: [1, 2, 3, 4, 5, 6, 7]
  },
  {
    week: 2,
    name: 'Semana 2 (Dias 8-14)',
    focus: 'Intensificação & Core',
    days: [8, 9, 10, 11, 12, 13, 14]
  },
  {
    week: 3,
    name: 'Semana 3 (Dias 15-21)',
    focus: 'Sobrecarga & Densidade',
    days: [15, 16, 17, 18, 19, 20, 21]
  },
  {
    week: 4,
    name: 'Semana 4 (Dias 22-28)',
    focus: 'Pico de Queima & Força',
    days: [22, 23, 24, 25, 26, 27, 28]
  },
  {
    week: 5,
    name: 'Dias 29-30',
    focus: 'Consolidação Final',
    days: [29, 30]
  }
]

/**
 * Calculates real-time progress for the 4 structured weeks + consolidation.
 */
export function getWeekProgressInfo(currentDay = 1, completedDays = []) {
  const safeDay = Math.max(1, Math.min(30, currentDay || 1))
  const completed = Array.isArray(completedDays) ? completedDays : []

  let weekObj = WEEKS_STRUCTURE.find(w => w.days.includes(safeDay))
  if (!weekObj) {
    weekObj = safeDay >= 29 ? WEEKS_STRUCTURE[4] : WEEKS_STRUCTURE[0]
  }

  const weekNumber = Math.min(4, Math.ceil(safeDay / 7))
  const weekDays = weekObj.days
  const completedInWeek = weekDays.filter(d => completed.includes(d)).length
  const totalDaysInWeek = weekDays.length
  const consistencyPct = totalDaysInWeek > 0 ? Math.round((completedInWeek / totalDaysInWeek) * 100) : 0

  return {
    weekNumber,
    isFinalConsolidation: safeDay >= 29,
    weekName: tx(weekObj.name),
    focus: tx(weekObj.focus),
    weekDays,
    completedInWeek,
    totalDaysInWeek,
    consistencyPct,
    summaryLabel: tx('Semana {0} de 4: {1}/{2} concluídos ({3}%)', weekNumber, completedInWeek, totalDaysInWeek, consistencyPct)
  }
}

/**
 * Builds a structured, personalized 4-exercise workout plan tailored to the athlete's exact request.
 */
export function buildClientPersonalizedPlan({
  currentDay = 1,
  weekNumber = null,
  goal = 'burn',
  level = 'intermediate',
  injuryOrPain = [],
  message = ''
}) {
  const day = Math.max(1, Math.min(30, currentDay || 1))
  const week = weekNumber || Math.min(4, Math.ceil(day / 7))
  const msgLower = (message || '').toLowerCase()

  const injuryList = Array.isArray(injuryOrPain)
    ? injuryOrPain
    : typeof injuryOrPain === 'string'
      ? [injuryOrPain]
      : []

  // 1. Joint Protection & Pain Detection
  const hasKnee = /joelho|patela|menisco|knee/i.test(msgLower) || injuryList.includes('knee')
  const hasBack = /lombar|coluna|ci[aá]tico|disco|h[eé]rnia|costas baixa/i.test(msgLower) || injuryList.includes('lower_back')
  const hasShoulder = /ombro|manguito|clav[ií]cula|shoulder/i.test(msgLower) || injuryList.includes('shoulder')
  const hasWrist = /pulso|punho|carpo|wrist/i.test(msgLower) || injuryList.includes('wrist')

  // 2. Specific Target Muscle Groups & Requests
  const wantsGlutes = /gl[uú]teo|bumbum|quadril|posterior coxa|glute/i.test(msgLower)
  const wantsLegs = /perna|coxa|celulite|quadr[ií]ceps|panturrilha|leg/i.test(msgLower)
  const wantsAbs = /abd[oô]m|barriga|secar barriga|core|cintura|oblique|prancha/i.test(msgLower)
  const wantsArms = /bra[çc]o|b[ií]cep|tr[ií]cep|peit|flex[ãa]o|arm|chest/i.test(msgLower)
  const wantsBackPosture = /costas|postura|dorsal|trap[eé]zio|alinhamento/i.test(msgLower)
  const wantsHiit = /hiit|cardio|queima r[aá]pida|suar|aer[oó]bico|calorias|secar gordura/i.test(msgLower)
  const wantsMobility = /alongar|alongamento|mobilidade|relax|recupera|suave|leve/i.test(msgLower)
  const wantsMuscle = /hipertrofia|massa|m[uú]sculo|volume|for[çc]a|ganhar peso/i.test(msgLower) || goal === 'muscle'

  // 3. Duration calibration
  let customDuration = '25 min'
  let customCalories = '~260 kcal'
  if (/10|15\s*min/i.test(msgLower)) {
    customDuration = '15 min'
    customCalories = '~170 kcal'
  } else if (/30|35|40\s*min/i.test(msgLower)) {
    customDuration = '35 min'
    customCalories = '~360 kcal'
  } else if (/20\s*min/i.test(msgLower)) {
    customDuration = '20 min'
    customCalories = '~220 kcal'
  }

  // 4. Feedback-driven intensity calibration
  const latestFeedback = getLatestWorkoutFeedback()
  let feedbackCalibration = ''
  if (latestFeedback && latestFeedback.day) {
    if (latestFeedback.rating === 'heavy') {
      feedbackCalibration = ' • ' + tx('Ajustado pelo teu feedback do Dia {0} (intensidade suave e ritmo recuperativo).', latestFeedback.day)
    } else if (latestFeedback.rating === 'light') {
      feedbackCalibration = ' • ' + tx('Ajustado pelo teu feedback do Dia {0} (progressão acelerada para máximo estímulo).', latestFeedback.day)
    } else if (latestFeedback.rating === 'pain') {
      feedbackCalibration = ' • ' + tx('Ajustado pelo teu feedback do Dia {0} (proteção articular total).', latestFeedback.day)
    }
  }

  // A. Knee Protection
  if (hasKnee) {
    return {
      id: `ai_plan_knee_d${day}_${Date.now()}`,
      day,
      week,
      title: tx('Plano Adaptado: Foco Abdómen & Tronco Sem Impacto'),
      target: tx('Tronco, Abdómen & Glúteo Sem Impacto'),
      duration: customDuration,
      calories: customCalories,
      reason: tx('Zero impacto no joelho com alta queima calórica e proteção articular total.') + feedbackCalibration,
      exercises: [
        { id: '3013', name: tx('Ponte de glúteos'), sets: setsReps(3, 15), target: tx('Glúteos & Isquiotibiais') },
        { id: '0003', name: tx('Bicicleta no Ar Controlada (Air Bike)'), sets: setsSecs(3, 45), target: tx('Core & Abdómen') },
        { id: '1405', name: tx('Alongamento peito e costas'), sets: setsReps(3, 12), target: tx('Postura & Costas') },
        { id: '0276', name: tx('Dead bug (core sem carga na lombar)'), sets: setsSecs(3, 35), target: tx('Estabilização Lombar') }
      ],
      exerciseIds: ['3013', '0003', '1405', '0276']
    }
  }

  // B. Lower back protection
  if (hasBack) {
    return {
      id: `ai_plan_back_d${day}_${Date.now()}`,
      day,
      week,
      title: tx('Plano Protetor: Descompressão Lombar & Core Profundo'),
      target: tx('Core Profundo, Glúteos & Postura Alinhada'),
      duration: customDuration,
      calories: customCalories,
      reason: tx('Zero flexão repetida da coluna; alívio dos discos vertebrais e ativação do transverso.'),
      exercises: [
        { id: '3013', name: tx('Ponte de glúteos'), sets: setsSecs(3, 30), target: tx('Glúteos & Estabilização') },
        { id: '0276', name: tx('Dead bug (core sem carga na lombar)'), sets: setsSecs(3, 30), target: tx('Core Neutro') },
        { id: '1405', name: tx('Alongamento peito e costas'), sets: setsReps(3, 12), target: tx('Postura Dorsal') },
        { id: '0006', name: tx('Toque nos Calcanhares Suave'), sets: setsReps(3, 20), target: tx('Oblíquos Sem Carga') }
      ],
      exerciseIds: ['3013', '0276', '1405', '0006']
    }
  }

  // C. Shoulder protection
  if (hasShoulder) {
    return {
      id: `ai_plan_shoulder_d${day}_${Date.now()}`,
      day,
      week,
      title: tx('Plano Adaptado: Membros Inferiores & Core (Ombro Livre)'),
      target: tx('Pernas, Glúteos & Abdómen'),
      duration: customDuration,
      calories: customCalories,
      reason: tx('Elimina compressão e elevações no manguito rotador mantendo alta intensidade.'),
      exercises: [
        { id: '0710', name: tx('Abdução da anca deitado'), sets: setsReps(3, 15), target: tx('Glúteos & Posteriores') },
        { id: '0003', name: tx('Bicicleta no Ar Controlada'), sets: setsSecs(3, 45), target: tx('Core & Abdómen') },
        { id: '3013', name: tx('Ponte de glúteos'), sets: setsReps(3, 15), target: tx('Quadril & Glúteos') },
        { id: '0276', name: tx('Dead bug (core sem carga na lombar)'), sets: setsSecs(3, 30), target: tx('Estabilização de Core') }
      ],
      exerciseIds: ['0710', '0003', '3013', '0276']
    }
  }

  // D. Wrist protection
  if (hasWrist) {
    return {
      id: `ai_plan_wrist_d${day}_${Date.now()}`,
      day,
      week,
      title: tx('Plano Adaptado: Queima & Core com Antebraços Apoiados'),
      target: tx('Abdómen, Pernas & Glúteos Sem Pressão nos Punhos'),
      duration: customDuration,
      calories: customCalories,
      reason: tx('Elimina hiperextensão e carga nos punhos, substituindo apoios por antebraços e solo.'),
      exercises: [
        { id: '0003', name: tx('Bicicleta no Ar Controlada'), sets: setsSecs(3, 45), target: tx('Abdómen & Cardio') },
        { id: '3013', name: tx('Ponte de glúteos'), sets: setsReps(3, 15), target: tx('Glúteos & Posterior') },
        { id: '0710', name: tx('Abdução da anca deitado'), sets: setsReps(3, 12), target: tx('Glúteo & Core') },
        { id: '0276', name: tx('Dead bug (core sem carga na lombar)'), sets: setsSecs(3, 35), target: tx('Estabilização de Core') }
      ],
      exerciseIds: ['0003', '3013', '0710', '0276']
    }
  }

  // E. User wants Glutes / Bumbum
  if (wantsGlutes) {
    return {
      id: `ai_plan_glutes_d${day}_${Date.now()}`,
      day,
      week,
      title: tx('Plano Especial: Foco Glúteos Firmes & Elevação'),
      target: tx('Glúteos, Isquiotibiais & Posterior'),
      duration: customDuration,
      calories: customCalories,
      reason: tx('Foco exclusivo em isolamento e hipertrofia de glúteos com alta densidade e elevação pélvica.'),
      exercises: [
        { id: '3013', name: tx('Ponte de glúteos'), sets: setsReps(3, 15), target: tx('Glúteo Máximo & Posterior') },
        { id: '0710', name: tx('Abdução da anca deitado'), sets: setsReps(3, 15), target: tx('Glúteo & Firmeza') },
        { id: '0795', name: tx('Flexão de perna em pé'), sets: setsReps(3, 12), target: tx('Glúteos & Adutores') },
        { id: '3645', name: tx('Ponte numa perna'), sets: setsSecs(3, 30), target: tx('Isolamento & Resistência') }
      ],
      exerciseIds: ['3013', '0710', '0795', '3645']
    }
  }

  // F. User wants Legs / Pernas / Celulite
  if (wantsLegs) {
    return {
      id: `ai_plan_legs_d${day}_${Date.now()}`,
      day,
      week,
      title: tx('Plano Esculpido: Pernas Firmes & Sem Celulite'),
      target: tx('Quadríceps, Isquiotibiais & Pernas'),
      duration: customDuration,
      calories: customCalories,
      reason: tx('Fortalecimento completo de pernas para combater a flacidez e tonificar a musculatura profunda.'),
      exercises: [
        { id: '0795', name: tx('Flexão de perna em pé'), sets: setsReps(3, 12), target: tx('Quadríceps & Glúteos') },
        { id: '3013', name: tx('Ponte de glúteos'), sets: setsReps(3, 15), target: tx('Posterior de Coxa') },
        { id: '0710', name: tx('Abdução da anca deitado'), sets: setsReps(3, 15), target: tx('Posterior & Firmeza') },
        { id: '0276', name: tx('Dead bug (core sem carga na lombar)'), sets: setsSecs(3, 35), target: tx('Estabilidade & Pernas') }
      ],
      exerciseIds: ['0795', '3013', '0710', '0276']
    }
  }

  // G. User wants Abs / Barriga / Core
  if (wantsAbs) {
    return {
      id: `ai_plan_abs_d${day}_${Date.now()}`,
      day,
      week,
      title: tx('Plano Definição: Abdómen Trincado & Cintura Fina'),
      target: tx('Core, Reto Abdominal & Oblíquos'),
      duration: customDuration,
      calories: customCalories,
      reason: tx('Ativação do transverso e oblíquos para diminuir a circunferência abdominal e queimar gordura visceral.'),
      exercises: [
        { id: '0003', name: tx('Bicicleta no Ar Controlada'), sets: setsSecs(3, 45), target: tx('Oblíquos & Queima') },
        { id: '0276', name: tx('Dead bug (core sem carga na lombar)'), sets: setsSecs(3, 40), target: tx('Core Profundo & Postura') },
        { id: '0006', name: tx('Toque nos Calcanhares Dinâmico'), sets: setsReps(3, 20), target: tx('Linha de Cintura') },
        { id: '3013', name: tx('Ponte de glúteos'), sets: setsReps(3, 15), target: tx('Estabilização Pélvica') }
      ],
      exerciseIds: ['0003', '0276', '0006', '3013']
    }
  }

  // H. User wants Arms / Braços / Peitoral
  if (wantsArms) {
    return {
      id: `ai_plan_arms_d${day}_${Date.now()}`,
      day,
      week,
      title: tx('Plano Superior: Braços Firmes, Peitoral & Tônus'),
      target: tx('Bíceps, Tríceps, Peitoral & Deltoides'),
      duration: customDuration,
      calories: customCalories,
      reason: tx('Combate à flacidez do tríceps ("adeus"), fortalecimento peitoral e definição dos ombros.'),
      exercises: [
        { id: '0659', name: tx('Flexão na parede'), sets: setsReps(3, 10), target: tx('Peitoral & Tríceps') },
        { id: '0815', name: tx('Mergulhos de tríceps no chão'), sets: setsReps(3, 12), target: tx('Tríceps & Firmeza') },
        { id: '1405', name: tx('Alongamento peito e costas'), sets: setsReps(3, 12), target: tx('Postura & Costas') },
        { id: '3239', name: tx('Prancha de joelhos com toque no ombro'), sets: setsSecs(3, 35), target: tx('Ombros & Core') }
      ],
      exerciseIds: ['0659', '0815', '1405', '0006']
    }
  }

  // I. User wants Back / Costas / Postura
  if (wantsBackPosture) {
    return {
      id: `ai_plan_back_posture_d${day}_${Date.now()}`,
      day,
      week,
      title: tx('Plano Postura Elegante: Costas Firmes & Alinhamento'),
      target: tx('Dorsais, Trapézio & Alinhamento Escapular'),
      duration: customDuration,
      calories: customCalories,
      reason: tx('Correção de ombros caídos e alívio de tensões nas costas com sustentação escapular.'),
      exercises: [
        { id: '1405', name: tx('Alongamento peito e costas'), sets: setsReps(3, 12), target: tx('Dorsais & Trapézio') },
        { id: '3013', name: tx('Ponte de glúteos'), sets: setsReps(3, 15), target: tx('Cadeia Posterior') },
        { id: '0276', name: tx('Dead bug (core sem carga na lombar)'), sets: setsSecs(3, 35), target: tx('Estabilização da Coluna') },
        { id: '0006', name: tx('Toque nos Calcanhares Suave'), sets: setsReps(3, 20), target: tx('Mobilidade Dorsal') }
      ],
      exerciseIds: ['1405', '3013', '0276', '0006']
    }
  }

  // J. User wants HIIT / Cardio / Queima Rápida
  if (wantsHiit) {
    return {
      id: `ai_plan_hiit_d${day}_${Date.now()}`,
      day,
      week,
      title: tx('Plano HIIT Turbo: Queima Calórica Acelerada'),
      target: tx('Cardio de Alto Gasto Calórico & Resistência'),
      duration: customDuration === '25 min' ? '20 min' : customDuration,
      calories: '~340 kcal',
      reason: tx('Estímulo intervalado de alta densidade para acelerar o metabolismo e manter a queima por horas.'),
      exercises: [
        { id: '0003', name: tx('Bicicleta no Ar Acelerada'), sets: setsSecs(3, 45), target: tx('Cardio & Abdómen') },
        { id: '0795', name: tx('Flexão de perna em pé'), sets: setsReps(3, 15), target: tx('Pernas & Queima') },
        { id: '3013', name: tx('Ponte de glúteos'), sets: setsReps(3, 15), target: tx('Glúteos & Cardio') },
        { id: '0276', name: tx('Dead bug (core sem carga na lombar)'), sets: setsSecs(3, 35), target: tx('Core & Foco') }
      ],
      exerciseIds: ['0003', '0795', '3013', '0276']
    }
  }

  // K. User wants Mobility / Alongamento / Recuperação
  if (wantsMobility) {
    return {
      id: `ai_plan_mobility_d${day}_${Date.now()}`,
      day,
      week,
      title: tx('Plano Recuperação Ativa & Mobilidade Suave'),
      target: tx('Descompressão Articular & Flexibilidade'),
      duration: '15 min',
      calories: '~120 kcal',
      reason: tx('Relaxamento muscular profundo, circulação sanguínea e alívio de nós de tensão nas articulações.'),
      exercises: [
        { id: '1405', name: tx('Alongamento peito e costas'), sets: setsReps(3, 12), target: tx('Postura & Peito') },
        { id: '3013', name: tx('Ponte de glúteos'), sets: setsReps(3, 12), target: tx('Lombar & Quadril') },
        { id: '0276', name: tx('Dead bug (core sem carga na lombar)'), sets: setsSecs(3, 25), target: tx('Core Leve') },
        { id: '0003', name: tx('Bicicleta no Ar Lenta e Respiração'), sets: setsSecs(3, 30), target: tx('Mobilidade Pélvica') }
      ],
      exerciseIds: ['1405', '3013', '0276', '0003']
    }
  }

  // L. Muscle hypertrophy / Força
  if (wantsMuscle) {
    return {
      id: `ai_plan_muscle_d${day}_${Date.now()}`,
      day,
      week,
      title: tx('Plano Hipertrofia & Força: Semana {0} • Dia {1}', week, day),
      target: tx('Hipertrofia, Densidade & Volume Muscular'),
      duration: customDuration,
      calories: customCalories,
      reason: tx('Cadência controlada sob tensão para recrutar o máximo de fibras musculares.'),
      exercises: [
        { id: '0795', name: tx('Flexão de perna em pé'), sets: setsReps(3, 12), target: tx('Quadríceps & Glúteos') },
        { id: '0659', name: tx('Flexão na parede'), sets: setsReps(3, 10), target: tx('Peitoral & Tríceps') },
        { id: '3013', name: tx('Ponte de glúteos'), sets: setsReps(3, 12), target: tx('Glúteos & Isquiotibiais') },
        { id: '0276', name: tx('Dead bug (core sem carga na lombar)'), sets: setsSecs(3, 45), target: tx('Core & Densidade') }
      ],
      exerciseIds: ['0795', '0659', '3013', '0276']
    }
  }

  // M. General Progressive Calibrated Plan
  const focus = tx(WEEKS_STRUCTURE.find(w => w.week === week)?.focus || 'Desenvolvimento Geral')
  return {
    id: `ai_plan_custom_d${day}_${Date.now()}`,
    day,
    week,
    title: tx('Plano Personalizado: Semana {0} • Dia {1}', week, day),
    target: tx('Queima Intensa, Tônus & Definição Total'),
    duration: customDuration,
    calories: customCalories,
    // the level id is shown as-is in Portuguese (e.g. «nível intermediate»); other languages get a word
    reason: tx('Calibrado para o teu nível {0} e progressão da Semana {1} ({2}).', tx(level), week, focus),
    exercises: [
      { id: '0003', name: tx('Bicicleta no Ar Dinâmica'), sets: setsSecs(3, 45), target: tx('Abdómen & Cardio') },
      { id: '3013', name: tx('Ponte de glúteos'), sets: setsReps(3, 15), target: tx('Glúteos & Isquiotibiais') },
      { id: '0710', name: tx('Abdução da anca deitado'), sets: setsReps(3, 15), target: tx('Glúteos & Postura') },
      { id: '0276', name: tx('Dead bug (core sem carga na lombar)'), sets: setsSecs(3, 40), target: tx('Estabilização de Core') }
    ],
    exerciseIds: ['0003', '3013', '0710', '0276']
  }
}

/**
 * Standard alias/wrapper for building personalized plans.
 */
export function buildPersonalizedPlan(args = {}) {
  return buildClientPersonalizedPlan({
    currentDay: args.day || args.currentDay || 1,
    weekNumber: args.week || args.weekNumber || null,
    goal: args.goal || 'burn',
    level: args.level || 'intermediate',
    injuryOrPain: args.injuries || args.injuryOrPain || args.painReport || [],
    message: args.message || args.painReport || ''
  })
}

const DEFAULT_MEMORY = {
  athleteProfile: {
    name: '',
    gender: 'female',
    goal: 'burn',
    level: 'intermediate',
    injuries: [],
    notes: []
  },
  exercisePreferences: {
    avoided: [],
    preferred: [],
    substitutionsHistory: []
  },
  sessionHistory: [],
  conversationHistory: [],
  memoryFacts: []
}

/**
 * Loads current memory from localStorage, falling back to clean defaults.
 */
export function loadCoachMemory() {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return JSON.parse(JSON.stringify(DEFAULT_MEMORY))
  }
  try {
    const raw = localStorage.getItem(MEMORY_STORAGE_KEY)
    if (!raw) return JSON.parse(JSON.stringify(DEFAULT_MEMORY))
    const parsed = JSON.parse(raw)
    return {
      athleteProfile: { ...DEFAULT_MEMORY.athleteProfile, ...(parsed.athleteProfile || {}) },
      exercisePreferences: { ...DEFAULT_MEMORY.exercisePreferences, ...(parsed.exercisePreferences || {}) },
      sessionHistory: Array.isArray(parsed.sessionHistory) ? parsed.sessionHistory : [],
      conversationHistory: Array.isArray(parsed.conversationHistory) ? parsed.conversationHistory : [],
      memoryFacts: Array.isArray(parsed.memoryFacts) ? parsed.memoryFacts : []
    }
  } catch (err) {
    console.warn('Failed to load coach memory, resetting:', err)
    return JSON.parse(JSON.stringify(DEFAULT_MEMORY))
  }
}

/**
 * Persists coach memory to localStorage safely.
 */
export function saveCoachMemory(memory) {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(memory))
  } catch (err) {
    console.warn('Failed to persist coach memory:', err)
  }
}

function internalAddFact(mem, factText) {
  if (!factText || typeof factText !== 'string') return
  const clean = factText.trim()
  if (!clean) return
  if (!Array.isArray(mem.memoryFacts)) mem.memoryFacts = []
  const exists = mem.memoryFacts.some(f => f.toLowerCase() === clean.toLowerCase())
  if (!exists) {
    mem.memoryFacts.unshift(clean)
    if (mem.memoryFacts.length > 40) {
      mem.memoryFacts = mem.memoryFacts.slice(0, 40)
    }
  }
}

/**
 * Adds an atomic memory fact (deduplicating and capping at 40 facts).
 */
export function recordMemoryFact(factText) {
  if (!factText || typeof factText !== 'string') return
  const mem = loadCoachMemory()
  internalAddFact(mem, factText)
  saveCoachMemory(mem)
  return mem
}

/**
 * Saves a user-specific preference note (e.g. "prefere treinar de manhã").
 */
export function recordUserNote(noteText) {
  if (!noteText || typeof noteText !== 'string') return
  const clean = noteText.trim()
  if (!clean) return

  const mem = loadCoachMemory()
  if (!mem.athleteProfile.notes.includes(clean)) {
    mem.athleteProfile.notes.unshift(clean)
    if (mem.athleteProfile.notes.length > 20) {
      mem.athleteProfile.notes = mem.athleteProfile.notes.slice(0, 20)
    }
    internalAddFact(mem, `Preferência do atleta: ${clean}`)
    saveCoachMemory(mem)
  }
  return mem
}

/**
 * Records an exercise swap in memory to never recommend the problematic exercise again.
 */
export function recordSubstitution({ fromId, fromName, toId, toName, reason }) {
  const mem = loadCoachMemory()
  if (!fromId || !toId) return mem

  const entry = {
    fromId,
    fromName: fromName || fromId,
    toId,
    toName: toName || toId,
    reason: reason || 'Adaptação biomecânica / proteção articular',
    timestamp: Date.now()
  }

  // Avoid duplicates
  const alreadySubbed = mem.exercisePreferences.substitutionsHistory.some(
    s => s.fromId === fromId && s.toId === toId
  )
  if (!alreadySubbed) {
    mem.exercisePreferences.substitutionsHistory.unshift(entry)
  }

  if (!mem.exercisePreferences.avoided.includes(fromId)) {
    mem.exercisePreferences.avoided.push(fromId)
  }
  if (!mem.exercisePreferences.preferred.includes(toId)) {
    mem.exercisePreferences.preferred.push(toId)
  }

  const fact = `Substituição ativa: ${entry.fromName} trocado por ${entry.toName} (${entry.reason})`
  internalAddFact(mem, fact)

  saveCoachMemory(mem)
  return mem
}

/**
 * Records completed training session in the append-only log.
 */
export function recordSessionCompleted({ day, durationMinutes = 30, completedCount = 0, feedback = '' }) {
  const mem = loadCoachMemory()
  const session = {
    day,
    durationMinutes,
    completedCount,
    feedback,
    timestamp: Date.now()
  }
  mem.sessionHistory.unshift(session)
  if (mem.sessionHistory.length > 50) {
    mem.sessionHistory = mem.sessionHistory.slice(0, 50)
  }

  internalAddFact(mem, `Dia ${day} concluído com sucesso (${completedCount} exercícios, ~${durationMinutes}min)`)
  if (feedback) {
    internalAddFact(mem, `Feedback do Dia ${day}: "${feedback}"`)
  }

  saveCoachMemory(mem)
  return mem
}

/**
 * Appends a message to persistent chat history (keeping the last 30 turns).
 */
export function recordChatTurn(sender, text, meta = {}) {
  if (!text) return
  const mem = loadCoachMemory()
  const msgObj = {
    id: meta.id || ('msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
    sender: sender === 'user' ? 'user' : 'ai',
    text: text.trim(),
    timestamp: Date.now(),
    ...meta
  }
  mem.conversationHistory.push(msgObj)

  if (mem.conversationHistory.length > 30) {
    mem.conversationHistory = mem.conversationHistory.slice(-30)
  }

  // Automatically extract insights from user messages
  if (sender === 'user') {
    extractAutoFacts(text, mem)
  }

  saveCoachMemory(mem)

  if (sender === 'ai' && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('pulse30_coach_message', { detail: { text, meta } }))
  }

  return mem
}

export function broadcastCoachMessage(text, meta = {}) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('pulse30_coach_message', { detail: { text, meta } }))
  }
}

/**
 * Updates a specific message in conversationHistory (e.g. marking applied: true).
 */
export function updateChatMessage(messageId, updates = {}) {
  if (!messageId) return loadCoachMemory()
  const mem = loadCoachMemory()
  const msg = mem.conversationHistory.find(m => m.id === messageId)
  if (msg) {
    Object.assign(msg, updates)
    saveCoachMemory(mem)
  }
  return mem
}

/**
 * Scans text for injuries, preferences, and physiological signals to auto-memorize.
 */
export function extractAutoFacts(text, existingMem = null) {
  if (!text || typeof text !== 'string') return
  const lower = text.toLowerCase()
  const mem = existingMem || loadCoachMemory()
  let changed = false

  // Injury detection
  if (/joelho|patela|menisco/i.test(lower)) {
    const fact = 'Atleta mencionou sensibilidade/dor no joelho'
    if (!mem.memoryFacts.includes(fact)) {
      mem.memoryFacts.unshift(fact)
      if (!mem.athleteProfile.injuries.includes('knee')) {
        mem.athleteProfile.injuries.push('knee')
      }
      changed = true
    }
  }
  if (/lombar|coluna|ci[aá]tico/i.test(lower)) {
    const fact = 'Atleta mencionou desconforto ou dor na lombar'
    if (!mem.memoryFacts.includes(fact)) {
      mem.memoryFacts.unshift(fact)
      if (!mem.athleteProfile.injuries.includes('lower_back')) {
        mem.athleteProfile.injuries.push('lower_back')
      }
      changed = true
    }
  }
  if (/ombro|manguito|clav[ií]cula/i.test(lower)) {
    const fact = 'Atleta mencionou dor ou limitação no ombro'
    if (!mem.memoryFacts.includes(fact)) {
      mem.memoryFacts.unshift(fact)
      if (!mem.athleteProfile.injuries.includes('shoulder')) {
        mem.athleteProfile.injuries.push('shoulder')
      }
      changed = true
    }
  }
  if (/pulso|punho|carpo/i.test(lower)) {
    const fact = 'Atleta mencionou dor ou pressão excessiva nos punhos'
    if (!mem.memoryFacts.includes(fact)) {
      mem.memoryFacts.unshift(fact)
      if (!mem.athleteProfile.injuries.includes('wrist')) {
        mem.athleteProfile.injuries.push('wrist')
      }
      changed = true
    }
  }

  // Timing preferences
  if (/trein(o|ar) de manh[aã]|cedo/i.test(lower)) {
    const fact = 'Preferência de horário: Treina habitualmente de manhã'
    if (!mem.memoryFacts.includes(fact)) {
      mem.memoryFacts.unshift(fact)
      changed = true
    }
  }
  if (/trein(o|ar) [aà] noite|depois do trabalho/i.test(lower)) {
    const fact = 'Preferência de horário: Treina habitualmente à noite'
    if (!mem.memoryFacts.includes(fact)) {
      mem.memoryFacts.unshift(fact)
      changed = true
    }
  }

  // Fatigue & Recovery feedback
  if (/muito cansado|sem energia|exaust[oa]|dormi mal/i.test(lower)) {
    const fact = 'Estado recente: Fadiga elevada ou sono insuficiente'
    if (!mem.memoryFacts.includes(fact)) {
      mem.memoryFacts.unshift(fact)
      changed = true
    }
  }

  if (changed) {
    if (mem.memoryFacts.length > 40) mem.memoryFacts = mem.memoryFacts.slice(0, 40)
    saveCoachMemory(mem)
  }
  return mem
}

/**
 * Resets memory to fresh state.
 */
export function clearCoachMemory() {
  const fresh = JSON.parse(JSON.stringify(DEFAULT_MEMORY))
  saveCoachMemory(fresh)
  return fresh
}

/**
 * Builds a structured Markdown prompt block with accumulated memory facts.
 */
export function formatMemoryPrompt(mem = null) {
  const m = mem || loadCoachMemory()
  const parts = []

  if (m.memoryFacts && m.memoryFacts.length > 0) {
    parts.push('FATOS MEMORIZADOS SOBRE O ATLETA:')
    m.memoryFacts.slice(0, 8).forEach(f => parts.push(`• ${f}`))
  }

  if (m.exercisePreferences?.substitutionsHistory?.length > 0) {
    parts.push('SUBSTITUIÇÕES DE EXERCÍCIOS JÁ EFETUADAS:')
    m.exercisePreferences.substitutionsHistory.slice(0, 5).forEach(s => {
      parts.push(`• ${s.fromName} ➔ ${s.toName} (${s.reason})`)
    })
  }

  if (m.athleteProfile?.notes?.length > 0) {
    parts.push('NOTAS & PREFERÊNCIAS PARTICULARES:')
    m.athleteProfile.notes.slice(0, 5).forEach(n => parts.push(`• ${n}`))
  }

  if (m.sessionHistory && m.sessionHistory.length > 0) {
    const last = m.sessionHistory[0]
    parts.push(`ÚLTIMA SESSÃO CONCLUÍDA: Dia ${last.day} (${last.completedCount} exercícios, ~${last.durationMinutes}min)`)
  }

  return parts.length > 0 ? parts.join('\n') : 'Nenhuma memória preexistente gravada ainda.'
}

export const SHORTCUTS_STORAGE_KEY = 'pulse30_custom_shortcuts_v1'
export const TUTOR_SETTINGS_KEY = 'pulse30_tutor_settings_v1'

export const DEFAULT_SHORTCUTS = [
  {
    id: 'knee',
    label: 'Proteger joelho',
    icon: 'Shield',
    prompt: 'Sinto desconforto no joelho, como posso proteger a articulação ou substituir o exercício de hoje?'
  },
  {
    id: 'lower_back',
    label: 'Proteger lombar',
    icon: 'ShieldAlert',
    prompt: 'Sinto tensão na lombar, recomende uma adaptação segura para proteger a coluna hoje.'
  },
  {
    id: 'shoulder',
    label: 'Ombros',
    icon: 'Dumbbell',
    prompt: 'Sinto dor ou estalo no ombro ao elevar os braços, o que devo evitar e como adaptar?'
  }
]

export const DEFAULT_TUTOR_SETTINGS = {
  name: 'Pulse30 Coach',
  subtitle: 'Tutor de treino',
  avatar: 'bot', // 'bot' | custom image
  tone: 'balanced' // 'balanced', 'energetic', 'rehab', 'technical'
}

export const AI_SUGGESTIONS_POOL = [
  {
    id: 'sug_wrists',
    label: 'Aliviar punhos',
    icon: 'Shield',
    prompt: 'Sinto pressão excessiva nos punhos nas pranchas e flexões, que apoios alternativos posso usar?'
  },
  {
    id: 'sug_core_breath',
    label: 'Respiração & Core',
    icon: 'HeartPulse',
    prompt: 'Qual é o padrão correto de respiração para ativar o abdómen e proteger a coluna durante as repetições?'
  },
  {
    id: 'sug_low_energy',
    label: 'Pouca energia',
    icon: 'Flame',
    prompt: 'Dormi pouco e sinto-me com pouca energia hoje. Como ajustamos a intensidade para manter o hábito sem sobrecarga?'
  },
  {
    id: 'sug_no_jumps',
    label: 'Sem impacto',
    icon: 'Activity',
    prompt: 'Preciso de um treino sem qualquer impacto ou saltos hoje. Que adaptações seguras me recomendas?'
  },
  {
    id: 'sug_posture',
    label: 'Técnica da prancha',
    icon: 'Sparkles',
    prompt: 'Como garanto que a minha postura na prancha está correta sem sobrecarregar o pescoço e a lombar?'
  }
]

export function loadCustomShortcuts() {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return JSON.parse(JSON.stringify(DEFAULT_SHORTCUTS))
  }
  try {
    const raw = localStorage.getItem(SHORTCUTS_STORAGE_KEY)
    if (!raw) return JSON.parse(JSON.stringify(DEFAULT_SHORTCUTS))
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed) && parsed.length > 0) return parsed
    return JSON.parse(JSON.stringify(DEFAULT_SHORTCUTS))
  } catch (e) {
    return JSON.parse(JSON.stringify(DEFAULT_SHORTCUTS))
  }
}

export function saveCustomShortcuts(shortcuts) {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(shortcuts))
  } catch (e) {
    console.warn('Failed to save shortcuts:', e)
  }
}

export function loadTutorSettings() {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return { ...DEFAULT_TUTOR_SETTINGS }
  }
  try {
    const raw = localStorage.getItem(TUTOR_SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_TUTOR_SETTINGS }
    const parsed = JSON.parse(raw)
    return { ...DEFAULT_TUTOR_SETTINGS, ...(parsed || {}) }
  } catch (e) {
    return { ...DEFAULT_TUTOR_SETTINGS }
  }
}

export function saveTutorSettings(settings) {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(TUTOR_SETTINGS_KEY, JSON.stringify(settings))
  } catch (e) {
    console.warn('Failed to save tutor settings:', e)
  }
}

export const FEEDBACK_STORAGE_KEY = 'pulse30_coach_feedback_v1'

export function saveWorkoutFeedback({ day, rating, label, notes }) {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY)
    const list = raw ? JSON.parse(raw) : []
    const entry = {
      id: 'fb_' + Date.now(),
      day: Number(day) || 1,
      rating, // 'light' | 'perfect' | 'heavy' | 'pain'
      label: label || (rating === 'light' ? 'Muito Leve' : rating === 'heavy' ? 'Muito Puxado' : rating === 'pain' ? 'Dor Articular' : 'Na Medida Certa'),
      notes: notes || '',
      date: new Date().toISOString()
    }
    const updated = [entry, ...list].slice(0, 50)
    localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(updated))

    // Also record in coach memory facts so the tutor knows (Portuguese; shown via memoryFactText)
    const mem = loadCoachMemory()
    internalAddFact(mem, `Feedback do Treino (Dia ${entry.day}): Sentiu "${entry.label}"`)
    saveCoachMemory(mem)

    return entry
  } catch (e) {
    console.warn('Failed to save workout feedback:', e)
    return null
  }
}

export function getLatestWorkoutFeedback() {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY)
    if (!raw) return null
    const list = JSON.parse(raw)
    return Array.isArray(list) && list.length > 0 ? list[0] : null
  } catch {
    return null
  }
}

export function getAllWorkoutFeedback() {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

