import { useState, useMemo, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ChevronLeft,
  Settings as SettingsIcon,
  Clock,
  Dumbbell,
  Play,
  Check,
  X,
  Lock,
  Sparkles,
  Calendar,
  Layers,
  Shuffle,
  Plus,
  RotateCcw,
  Activity,
  CheckCircle2,
  ChevronRight,
  Bot
} from 'lucide-react'
import { useStore } from '../store/useStore.js'
import { uid, todayISO } from '../lib/format.js'
import { getQuizText } from '../lib/quizTranslations.js'
import { exerciseNameFor, t } from '../lib/i18n.js'
import { tx } from '../lib/appText.js'
import { exOr } from '../lib/exercises.js'
import { loadOf } from '../lib/muscles.js'
import { exercisePicker } from '../sheets.jsx'
import { saveWorkoutFeedback, recordChatTurn, loadCoachMemory } from '../lib/coachMemory.js'
import AICoachModal from '../components/AICoachModal.jsx'
import SubscriptionModal from '../components/SubscriptionModal.jsx'
import { MOBILE } from '../lib/mobile.js'
import { planText, planFocusText } from '../lib/challengePlan.js'
import { DEMO } from '../lib/demo.js'
import { PAYWALL_ON } from '../lib/billing.js'
import BodyMap from '../components/BodyMap.jsx'
import PreWorkoutCountdownModal from '../components/PreWorkoutCountdownModal.jsx'
import WorkoutSummaryModal from '../components/WorkoutSummaryModal.jsx'
import AdjustPlanModal from '../components/AdjustPlanModal.jsx'
import QI from '../components/QuizIcons.jsx'
import Icon from '../components/Icon.jsx'
import { Eyebrow, Sec, Tile, Pill, Stat, Bar, Ring, Sparkle } from '../components/P30.jsx'
import '../styles/screen-today.css'

function normalizeText(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/**
 * Formats a clean, readable preview of a coach message for the speech bubble
 */
export function formatBubblePreview(text) {
  if (!text) return ''
  const clean = text
    .replace(/^\*\*(.*?)\*\*\s*/s, '$1: ')
    .replace(/[*_#`~]/g, '')
    .replace(/\n+/g, ' ')
    .trim()
  if (clean.length <= 80) return clean
  const truncated = clean.slice(0, 77)
  const lastSpace = truncated.lastIndexOf(' ')
  return (lastSpace > 40 ? truncated.slice(0, lastSpace) : truncated) + '...'
}

/**
 * Returns the hero avatar image corresponding to gender and muscle focus
 */
export function getHeroImageForDay(gender, dayObj) {
  const isFemale = gender === 'female'
  const prefix = isFemale ? 'mulher' : 'homem'

  if (dayObj?.isRest) {
    return `/gyn/descanso_${prefix}.webp`
  }

  const titleText = normalizeText(dayObj?.title || '')

  if (titleText.includes('costas') || titleText.includes('postura') || titleText.includes('dorsal') || titleText.includes('back')) {
    return `/gyn/costas_${prefix}.webp`
  }
  if (titleText.includes('glute') || titleText.includes('bumbum')) {
    return `/gyn/gluteo_${prefix}.webp`
  }
  if (titleText.includes('perna') || titleText.includes('coxa') || titleText.includes('celulite') || titleText.includes('leg')) {
    return `/gyn/pernas_${prefix}.webp`
  }
  if (
    titleText.includes('brac') || titleText.includes('bicep') ||
    titleText.includes('tricep') || titleText.includes('peit') ||
    titleText.includes('muscul') || titleText.includes('ombro') ||
    titleText.includes('arm')
  ) {
    return isFemale ? '/gyn/biceps_mulher.webp' : '/gyn/musculo_homem.webp'
  }
  if (titleText.includes('abdom') || titleText.includes('barriga') || titleText.includes('core')) {
    return `/gyn/abdomem_${prefix}.webp`
  }
  if (titleText.includes('descanso') || titleText.includes('along') || titleText.includes('recupera') || titleText.includes('mobilidade')) {
    return `/gyn/descanso_${prefix}.webp`
  }

  // Fallback check target
  const targetText = normalizeText(dayObj?.target || '')
  if (targetText.includes('costas') || targetText.includes('postura')) {
    return `/gyn/costas_${prefix}.webp`
  }
  if (targetText.includes('glute') || targetText.includes('bumbum')) {
    return `/gyn/gluteo_${prefix}.webp`
  }
  if (targetText.includes('perna') || targetText.includes('coxa')) {
    return `/gyn/pernas_${prefix}.webp`
  }
  if (targetText.includes('brac') || targetText.includes('peit') || targetText.includes('muscul')) {
    return isFemale ? '/gyn/biceps_mulher.webp' : '/gyn/musculo_homem.webp'
  }
  if (targetText.includes('abdom') || targetText.includes('barriga')) {
    return `/gyn/abdomem_${prefix}.webp`
  }

  // Fallback by day index modulo 5
  const dayNum = dayObj?.day || 1
  const modulo = (dayNum - 1) % 5
  switch (modulo) {
    case 0:
      return `/gyn/costas_${prefix}.webp`
    case 1:
      return `/gyn/abdomem_${prefix}.webp`
    case 2:
      return `/gyn/gluteo_${prefix}.webp`
    case 3:
      return `/gyn/pernas_${prefix}.webp`
    case 4:
    default:
      return isFemale ? '/gyn/biceps_mulher.webp' : '/gyn/musculo_homem.webp'
  }
}

/**
 * Returns muscle groups tags for display in the bottom card (Portuguese source; tx() when shown)
 */
export function getMuscleChipsForDay(dayObj) {
  if (dayObj?.isRest) {
    return ['Recuperação Ativa', 'Alongamento', 'Mobilidade Articular']
  }
  const titleText = normalizeText(dayObj?.title || '')
  if (titleText.includes('costas') || titleText.includes('postura') || titleText.includes('dorsal') || titleText.includes('back')) {
    return ['Costas Superior', 'Dorsal', 'Trapézio', 'Alinhamento Postural']
  }
  if (titleText.includes('glute') || titleText.includes('bumbum')) {
    return ['Glúteo Máximo', 'Glúteo Médio', 'Isquiotibiais', 'Firmeza']
  }
  if (titleText.includes('perna') || titleText.includes('coxa') || titleText.includes('celulite') || titleText.includes('leg')) {
    return ['Quadríceps', 'Posterior de Coxa', 'Gémeos', 'Tonificação']
  }
  if (
    titleText.includes('brac') || titleText.includes('bicep') ||
    titleText.includes('tricep') || titleText.includes('peit') ||
    titleText.includes('muscul') || titleText.includes('ombro') ||
    titleText.includes('arm')
  ) {
    return ['Bíceps', 'Tríceps', 'Peitoral', 'Deltoides']
  }
  if (titleText.includes('abdom') || titleText.includes('barriga') || titleText.includes('core')) {
    return ['Abdómen Superior', 'Oblíquos', 'Core Profundo', 'Definição']
  }

  const targetText = normalizeText(dayObj?.target || '')
  if (targetText.includes('costas') || targetText.includes('postura')) {
    return ['Costas Superior', 'Dorsal', 'Trapézio', 'Alinhamento Postural']
  }
  if (targetText.includes('glute') || targetText.includes('bumbum')) {
    return ['Glúteo Máximo', 'Glúteo Médio', 'Isquiotibiais', 'Firmeza']
  }
  if (targetText.includes('perna') || targetText.includes('coxa')) {
    return ['Quadríceps', 'Posterior de Coxa', 'Gémeos', 'Tonificação']
  }
  if (targetText.includes('brac') || targetText.includes('peit')) {
    return ['Bíceps', 'Tríceps', 'Peitoral', 'Deltoides']
  }
  if (targetText.includes('abdom') || targetText.includes('barriga')) {
    return ['Abdómen Superior', 'Oblíquos', 'Core Profundo', 'Definição']
  }

  const dayNum = dayObj?.day || 1
  const modulo = (dayNum - 1) % 5
  switch (modulo) {
    case 0:
      return ['Costas Superior', 'Dorsal', 'Trapézio', 'Postura']
    case 1:
      return ['Abdómen Superior', 'Oblíquos', 'Core Profundo']
    case 2:
      return ['Glúteo Máximo', 'Glúteo Médio', 'Isquiotibiais']
    case 3:
      return ['Quadríceps', 'Posterior de Coxa', 'Gémeos']
    case 4:
    default:
      return ['Bíceps', 'Tríceps', 'Peitoral', 'Ombros']
  }
}

/**
 * Calculates targeted muscles load for the BodyMap
 */
export function getTodayMusclesLoad(dayObj) {
  if (!dayObj || dayObj.isRest) {
    return {}
  }

  const load = {}
  const exIds = dayObj.exerciseIds || []

  if (exIds.length > 0) {
    const items = exIds.map(id => ({ id, sets: 3 }))
    const calculated = loadOf(items)
    Object.assign(load, calculated)
  }

  const titleText = normalizeText(dayObj.title || '')
  if (titleText.includes('costas') || titleText.includes('postura') || titleText.includes('dorsal') || titleText.includes('back')) {
    load['upper-back'] = Math.max(load['upper-back'] || 0, 20)
    load.trapezius = Math.max(load.trapezius || 0, 16)
    load['lower-back'] = Math.max(load['lower-back'] || 0, 14)
    load.deltoids = Math.max(load.deltoids || 0, 10)
  } else if (titleText.includes('glute') || titleText.includes('bumbum')) {
    load.gluteal = Math.max(load.gluteal || 0, 20)
    load.hamstring = Math.max(load.hamstring || 0, 14)
    load.quadriceps = Math.max(load.quadriceps || 0, 12)
  } else if (titleText.includes('perna') || titleText.includes('coxa') || titleText.includes('celulite') || titleText.includes('leg')) {
    load.quadriceps = Math.max(load.quadriceps || 0, 20)
    load.hamstring = Math.max(load.hamstring || 0, 16)
    load.calves = Math.max(load.calves || 0, 14)
    load.gluteal = Math.max(load.gluteal || 0, 10)
  } else if (
    titleText.includes('brac') || titleText.includes('bicep') ||
    titleText.includes('tricep') || titleText.includes('peit') ||
    titleText.includes('muscul') || titleText.includes('ombro') ||
    titleText.includes('arm')
  ) {
    load.biceps = Math.max(load.biceps || 0, 20)
    load.triceps = Math.max(load.triceps || 0, 16)
    load.chest = Math.max(load.chest || 0, 14)
    load.deltoids = Math.max(load.deltoids || 0, 12)
  } else if (titleText.includes('abdom') || titleText.includes('barriga') || titleText.includes('core')) {
    load.abs = Math.max(load.abs || 0, 20)
    load.obliques = Math.max(load.obliques || 0, 16)
    load['hip-flexors'] = Math.max(load['hip-flexors'] || 0, 12)
  }

  // Fallback defaults if no muscles detected
  if (Object.keys(load).length === 0) {
    const dayNum = dayObj.day || 1
    const modulo = (dayNum - 1) % 5
    switch (modulo) {
      case 0:
        load['upper-back'] = 20; load.trapezius = 16; load['lower-back'] = 14
        break
      case 1:
        load.abs = 20; load.obliques = 16; load['hip-flexors'] = 12
        break
      case 2:
        load.gluteal = 20; load.hamstring = 14; load.quadriceps = 12
        break
      case 3:
        load.quadriceps = 20; load.hamstring = 16; load.calves = 14
        break
      case 4:
      default:
        load.biceps = 20; load.triceps = 16; load.chest = 14; load.deltoids = 12
        break
    }
  }

  return load
}

export default function Challenge() {
  const navigate = useNavigate()
  const { S, update } = useStore()

  const [aiCoachOpen, setAiCoachOpen] = useState(false)
  const [subModalOpen, setSubModalOpen] = useState(false)
  const [countdownModalOpen, setCountdownModalOpen] = useState(false)
  const [calendarDrawerOpen, setCalendarDrawerOpen] = useState(false)
  const [exercisesDrawerOpen, setExercisesDrawerOpen] = useState(false)
  const [summaryModalOpen, setSummaryModalOpen] = useState(false)
  const [adjustPlanModalOpen, setAdjustPlanModalOpen] = useState(false)
  const [settingsModalOpen, setSettingsModalOpen] = useState(false)
  const [dayToStart, setDayToStart] = useState(null)
  const [selectedDay, setSelectedDay] = useState(null)
  const [toastMessage, setToastMessage] = useState('')

  // Floating speech bubble state with 3-second auto-hide
  const [showBotBubble, setShowBotBubble] = useState(true)
  const [botBubbleText, setBotBubbleText] = useState(() => {
    try {
      const mem = loadCoachMemory()
      const aiMsgs = (mem?.conversationHistory || []).filter(m => m.sender === 'ai')
      const lastAi = aiMsgs[aiMsgs.length - 1]
      if (lastAi?.text) {
        return formatBubblePreview(lastAi.text)
      }
    } catch {}
    return tx('Olá! Tudo bem? Como posso ajudar o teu treino hoje?')
  })
  const botBubbleTimerRef = useRef(null)

  const triggerBotBubble = useCallback((text, durationMs = 3000) => {
    if (botBubbleTimerRef.current) clearTimeout(botBubbleTimerRef.current)
    const formatted = formatBubblePreview(text)
    setBotBubbleText(formatted)
    setShowBotBubble(true)
    botBubbleTimerRef.current = setTimeout(() => {
      setShowBotBubble(false)
    }, durationMs)
  }, [])

  // Auto-hide bubble after 3 seconds on initial load
  useEffect(() => {
    botBubbleTimerRef.current = setTimeout(() => {
      setShowBotBubble(false)
    }, 3000)
    return () => {
      if (botBubbleTimerRef.current) clearTimeout(botBubbleTimerRef.current)
    }
  }, [])

  // Listen for AI tutor messages (shows in speech bubble for 3s if chat modal is closed)
  useEffect(() => {
    const handleCoachMessage = (e) => {
      const msgText = e?.detail?.text
      if (!msgText) return
      // When modal is closed, show incoming coach message where it says "Olá" for 3 seconds
      if (!aiCoachOpen) {
        triggerBotBubble(msgText, 3000)
      }
    }

    window.addEventListener('pulse30_coach_message', handleCoachMessage)
    return () => {
      window.removeEventListener('pulse30_coach_message', handleCoachMessage)
    }
  }, [aiCoachOpen, triggerBotBubble])

  const handleCloseAiCoach = useCallback(() => {
    setAiCoachOpen(false)
    try {
      const mem = loadCoachMemory()
      const aiMsgs = (mem?.conversationHistory || []).filter(m => m.sender === 'ai')
      const lastAi = aiMsgs[aiMsgs.length - 1]
      if (lastAi?.text) {
        triggerBotBubble(lastAi.text, 3000)
      }
    } catch {}
  }, [triggerBotBubble])

  const challenge = S.challenge || {
    programTitle: 'Pulse30: Desafio 30 Dias',
    startDate: todayISO(),
    currentDay: 1,
    completedDays: [],
    streak: 0,
    dailyTime: 30,
    gender: 'female'
  }

  const pendingFeedbackDay = challenge?.pendingFeedbackDay

  useEffect(() => {
    if (pendingFeedbackDay && !aiCoachOpen) {
      triggerBotBubble(tx('Terminaste o Dia {0}! Como correu o treino? Dá-me o teu feedback!', pendingFeedbackDay), 3500)
    }
  }, [pendingFeedbackDay, aiCoachOpen, triggerBotBubble])

  const handleGiveFeedback = (rating, label) => {
    const day = pendingFeedbackDay || currentDayNum
    saveWorkoutFeedback({ day, rating, label })
    const userName = S?.challenge?.name || S?.subscription?.name || S?.user?.name || tx('Atleta')
    // the chat keeps what it was told, so these two lines are written in the customer's language
    recordChatTurn('user', tx('Feedback do Treino (Dia {0}): {1}', day, tx(label)))
    recordChatTurn('ai', tx('Obrigado pelo feedback, {0}! Já registei que o treino esteve "{1}". Vou calibrar a intensidade das tuas próximas sessões para manter o ritmo ideal.', userName, tx(label)))
    update(s => {
      if (s.challenge) {
        delete s.challenge.pendingFeedbackDay
      }
    })
    triggerBotBubble(tx('Feedback registado! O tutor calibrou o próximo treino.'), 3000)
    setToastMessage('✓ ' + tx('Feedback registado com sucesso!'))
  }

  const handleDismissFeedback = () => {
    update(s => {
      if (s.challenge) {
        delete s.challenge.pendingFeedbackDay
      }
    })
  }

  const [gender, setGender] = useState(() => {
    return challenge.gender || S.gender || 'female'
  })

  useEffect(() => {
    if (!S.challenge) {
      navigate('/quiz', { replace: true })
    }
  }, [S.challenge, navigate])

  useEffect(() => {
    const storeGender = S.challenge?.gender || S.gender
    if (storeGender && storeGender !== gender) {
      setGender(storeGender)
    }
  }, [S.challenge?.gender, S.gender])

  // Access comes from the live Stripe check (store.refreshAccess); the native and demo builds
  // have no payment backend.
  const access = useStore(s => s.access)
  const isAccessAllowed = MOBILE || DEMO || !PAYWALL_ON || access === 'granted'
  const effectiveStatus = S.subscription ? (S.subscription.has_access ? S.subscription.status : 'trial_expired') : 'unpaid'

  // Default rich 30-day schedule if not already present
  const daysList = useMemo(() => {
    if (challenge.days && challenge.days.length === 30) return challenge.days

    const weekPlans = [
      { title: 'Postura Elegante & Costas Firmes', target: 'Costas & Postura', exIds: ['0003', '0001', '0006', '3220'], duration: '30 min' },
      { title: 'Queima & Definição do Abdómen', target: 'Barriga & Core', exIds: ['0972', '1408', '3672', '0003'], duration: '25 min' },
      { title: 'Glúteos Firmes & Tonificados', target: 'Glúteos & Posterior', exIds: ['0980', '0987', '3294', '1408'], duration: '30 min' },
      { title: 'Pernas Firmes & Sem Celulite', target: 'Pernas & Coxas', exIds: ['0980', '0987', '1408', '3294'], duration: '25 min' },
      { title: 'Definição de Braços & Firmeza', target: 'Braços & Peitoral', exIds: ['0003', '0001', '3220', '0006'], duration: '20 min' },
      { title: 'Queima Intensa & Definição Total', target: 'Full Body & Core', exIds: ['0003', '0980', '0972', '1408'], duration: '30 min' },
      { title: 'Recuperação Ativa & Mobilidade', target: 'Descanso & Mobilidade', isRest: true, exIds: ['1405', '1368', '1512'], duration: '15 min' }
    ]

    const list = []
    for (let i = 1; i <= 30; i++) {
      const planIdx = (i - 1) % 7
      const template = weekPlans[planIdx]

      list.push({
        day: i,
        week: Math.ceil(i / 7),
        title: template.title,
        isRest: !!template.isRest,
        duration: template.duration,
        exercisesCount: template.exIds.length,
        exerciseIds: template.exIds,
        target: template.target
      })
    }
    return list
  }, [challenge])

  const completedCount = challenge.completedDays?.length || 0
  const progressPct = Math.round((completedCount / 30) * 100)

  // Determine current day number based on completed progress or manual view selection
  const progressionDay = (completedCount === 0 && challenge.currentDay === 30)
    ? 1
    : (challenge.currentDay || (completedCount > 0 ? Math.min(30, Math.max(...challenge.completedDays) + 1) : 1))

  const currentDayNum = selectedDay || progressionDay
  const currentDayObj = daysList.find(d => d.day === currentDayNum) || daysList[0]

  // Week days for the 7 pills in the header
  const weekDays = useMemo(() => {
    if (currentDayNum >= 29) {
      return [24, 25, 26, 27, 28, 29, 30]
    }
    const weekIndex = Math.min(3, Math.floor((currentDayNum - 1) / 7))
    const start = weekIndex * 7 + 1
    return [start, start + 1, start + 2, start + 3, start + 4, start + 5, start + 6]
  }, [currentDayNum])

  // Clean title for display (strips any "Dia X: " prefix), in the customer's language
  const displayTitle = useMemo(() => {
    const raw = currentDayObj?.title || ''
    const cleaned = raw.replace(/^Dia\s*\d+\s*:\s*/i, '').trim()
    if (cleaned && cleaned !== 'Treino Focado') return planFocusText(cleaned)
    return currentDayObj?.target ? planText(currentDayObj.target) : tx('Postura Elegante & Costas Firmes')
  }, [currentDayObj, S.lang])

  // Hero image corresponding to gender and workout focus
  const heroImage = useMemo(() => {
    return getHeroImageForDay(gender, currentDayObj)
  }, [gender, currentDayObj])

  // Targeted muscles load and chips for bottom card
  const todayMusclesLoad = useMemo(() => {
    return getTodayMusclesLoad(currentDayObj)
  }, [currentDayObj])

  const todayMuscleChips = useMemo(() => {
    return getMuscleChipsForDay(currentDayObj)
  }, [currentDayObj])

  // Synchronize challenge days in store
  useEffect(() => {
    if (!S.challenge?.days || S.challenge.days.length !== 30) {
      update(s => {
        if (!s.challenge) s.challenge = { ...challenge }
        s.challenge.days = daysList
      })
    }
  }, [daysList])


  // Start workout session
  const handleStartWorkout = dayObj => {
    if (!isAccessAllowed) {
      setSubModalOpen(true)
      setToastMessage(effectiveStatus === 'unpaid' ? tx('Ative o período de 7 dias por 1,00€ para começar o treino.') : tx('O período de teste terminou. Renove para continuar a treinar!'))
      return
    }

    const currentScheduleDay = S.challenge?.days?.find(d => d.day === dayObj.day) || dayObj
    const exIds = currentScheduleDay.exerciseIds || dayObj.exerciseIds || ['0003', '0001', '0006', '3220']
    const parsedDuration = parseInt(dayObj.duration) || 30

    const entries = exIds.map(id => {
      const ex = exOr(id)
      const isHold = (ex.name || '').toLowerCase().includes('plank') ||
                     (ex.name || '').toLowerCase().includes('hold') ||
                     (ex.name || '').toLowerCase().includes('bridge') ||
                     (ex.name || '').toLowerCase().includes('isometr') ||
                     (ex.tg || '').toLowerCase().includes('cardio')
      const m = isHold ? 'time' : 'reps'
      const reps = challenge.goal === 'muscle' ? 12 : 15
      const sec = 45
      const target = m === 'time'
        ? { mode: 'time', sets: 3, sec, weight: 0, restSec: 30 }
        : { mode: 'reps', sets: 3, reps, weight: 0, restSec: 30 }

      const sets = [
        m === 'time' ? { w: 0, sec, done: false } : { w: 0, r: reps, done: false },
        m === 'time' ? { w: 0, sec, done: false } : { w: 0, r: reps, done: false },
        m === 'time' ? { w: 0, sec, done: false } : { w: 0, r: reps, done: false }
      ]
      return { id, target, sets }
    })

    const activeSession = {
      id: uid(),
      d: todayISO(),
      start: Date.now(),
      targetMinutes: parsedDuration,
      duration: `${parsedDuration} min`,
      routineId: `chal_d${dayObj.day}`,
      name: dayObj.title,
      bw: challenge.currentWeight || null,
      cur: 0,
      entries
    }

    update(s => {
      s.active = activeSession
      if (s.challenge) {
        s.challenge.currentDay = dayObj.day
      }
    })

    navigate('/workout')
  }

  // Handle CTA button click in start section: open 3-2-1 countdown or resume active
  const handleCtaClick = dayObj => {
    if (!isAccessAllowed) {
      setSubModalOpen(true)
      setToastMessage(effectiveStatus === 'unpaid' ? tx('Ative o período de 7 dias por 1,00€ para começar o treino.') : tx('O período de teste terminou. Renove para continuar a treinar!'))
      return
    }
    if (S.active) {
      navigate('/workout')
      return
    }
    setDayToStart(dayObj)
    setCountdownModalOpen(true)
  }

  // Toggle complete day
  const toggleCompleteDay = dayNum => {
    update(s => {
      const c = s.challenge || {}
      const set = new Set(c.completedDays || [])
      if (set.has(dayNum)) {
        set.delete(dayNum)
      } else {
        set.add(dayNum)
        c.currentDay = Math.min(30, Math.max(c.currentDay || 1, dayNum + 1))
        c.streak = (c.streak || 0) + 1
      }
      c.completedDays = Array.from(set).sort((a, b) => a - b)
      s.challenge = { ...c }
    })
  }

  // Dynamic AI substitution handler
  const handleApplySubstitution = rep => {
    update(s => {
      if (!s.challenge) s.challenge = {}
      if (!s.challenge.days || s.challenge.days.length !== 30) {
        s.challenge.days = [...daysList]
      }
      s.challenge.days = s.challenge.days.map(d => {
        if (d.exerciseIds && d.exerciseIds.includes(rep.fromId)) {
          return {
            ...d,
            exerciseIds: d.exerciseIds.map(id => id === rep.fromId ? rep.toId : id)
          }
        }
        return d
      })
      if (s.active && s.active.entries) {
        s.active.entries.forEach(e => {
          if (e.id === rep.fromId) e.id = rep.toId
        })
      }
    })
    setToastMessage('✓ ' + tx('Treino adaptado: {0} substituído por {1}!', rep.fromName, rep.toName))
    setTimeout(() => setToastMessage(''), 3500)
  }

  // Handle application of custom plan suggested by AI
  const handleApplyCustomPlan = (plan) => {
    if (!plan) return
    const targetDay = plan.day || challenge.currentDay || currentDayNum || 1
    setSelectedDay(targetDay)

    update(s => {
      if (!s.challenge) s.challenge = {}
      if (!s.challenge.days || s.challenge.days.length !== 30) {
        s.challenge.days = [...daysList]
      }
      s.challenge.days = s.challenge.days.map(d => {
        if (d.day === targetDay) {
          const originalPlan = d.originalPlan || {
            title: d.title,
            target: d.target,
            duration: d.duration,
            isRest: d.isRest,
            exerciseIds: [...(d.exerciseIds || [])]
          }
          return {
            ...d,
            originalPlan,
            title: plan.title,
            target: plan.target || plan.title,
            duration: plan.duration || '25 min',
            isRest: false,
            isCustomAI: true,
            exerciseIds: [...(plan.exerciseIds || [])],
            exercisesCount: (plan.exerciseIds || []).length,
            aiPlanMeta: {
              calories: plan.calories,
              reason: plan.reason,
              appliedAt: Date.now()
            }
          }
        }
        return d
      })

      // Synchronize active workout session if running or on this day
      if (s.active) {
        const exIds = plan.exerciseIds || []
        const parsedDuration = parseInt(plan.duration) || 25
        const entries = exIds.map(id => {
          const ex = exOr(id)
          const isHold = (ex.name || '').toLowerCase().includes('plank') ||
                         (ex.name || '').toLowerCase().includes('hold') ||
                         (ex.name || '').toLowerCase().includes('bridge') ||
                         (ex.name || '').toLowerCase().includes('isometr') ||
                         (ex.tg || '').toLowerCase().includes('cardio')
          const m = isHold ? 'time' : 'reps'
          const reps = 15
          const sec = 45
          const target = m === 'time'
            ? { mode: 'time', sets: 3, sec, weight: 0, restSec: 30 }
            : { mode: 'reps', sets: 3, reps, weight: 0, restSec: 30 }
          const sets = [
            m === 'time' ? { w: 0, sec, done: false } : { w: 0, r: reps, done: false },
            m === 'time' ? { w: 0, sec, done: false } : { w: 0, r: reps, done: false },
            m === 'time' ? { w: 0, sec, done: false } : { w: 0, r: reps, done: false }
          ]
          return { id, target, sets }
        })

        s.active.name = plan.title
        s.active.duration = plan.duration || `${parsedDuration} min`
        s.active.targetMinutes = parsedDuration
        if (entries.length > 0) {
          s.active.entries = entries
          s.active.cur = 0
        }
      }
    })

    setSelectedDay(targetDay)
    setToastMessage('✓ ' + tx('Plano "{0}" aplicado ao Dia {1}!', planText(plan.title), targetDay))
    setTimeout(() => setToastMessage(''), 4500)
  }

  // Restore the original 30-day template for a day
  const handleRestoreOriginalPlan = (dayNum) => {
    update(s => {
      if (!s.challenge?.days) return
      let origExerciseIds = []
      s.challenge.days = s.challenge.days.map(d => {
        if (d.day === dayNum && d.originalPlan) {
          const orig = d.originalPlan
          origExerciseIds = orig.exerciseIds || []
          const restored = {
            ...d,
            title: orig.title,
            target: orig.target,
            duration: orig.duration,
            isRest: orig.isRest,
            exerciseIds: [...origExerciseIds],
            exercisesCount: origExerciseIds.length,
            isCustomAI: false
          }
          delete restored.aiPlanMeta
          delete restored.originalPlan
          return restored
        }
        return d
      })

      // If active session was running, restore active entries to original
      if (s.active && origExerciseIds.length > 0) {
        const entries = origExerciseIds.map(id => {
          const ex = exOr(id)
          const isHold = (ex.name || '').toLowerCase().includes('plank') ||
                         (ex.name || '').toLowerCase().includes('hold') ||
                         (ex.name || '').toLowerCase().includes('bridge')
          const m = isHold ? 'time' : 'reps'
          const reps = 15
          const sec = 45
          const target = m === 'time'
            ? { mode: 'time', sets: 3, sec, weight: 0, restSec: 30 }
            : { mode: 'reps', sets: 3, reps, weight: 0, restSec: 30 }
          const sets = [
            m === 'time' ? { w: 0, sec, done: false } : { w: 0, r: reps, done: false },
            m === 'time' ? { w: 0, sec, done: false } : { w: 0, r: reps, done: false },
            m === 'time' ? { w: 0, sec, done: false } : { w: 0, r: reps, done: false }
          ]
          return { id, target, sets }
        })
        s.active.entries = entries
        s.active.cur = 0
      }
    })
    setToastMessage('✓ ' + tx('Plano padrão do Dia {0} restaurado!', dayNum))
    setTimeout(() => setToastMessage(''), 3500)
  }

  const handleSwapExerciseInSchedule = (oldId, idx) => {
    exercisePicker(newEx => {
      update(s => {
        if (!s.challenge) s.challenge = {}
        if (!s.challenge.days || s.challenge.days.length !== 30) {
          s.challenge.days = [...daysList]
        }
        s.challenge.days = s.challenge.days.map(d => {
          if (d.day === currentDayNum && d.exerciseIds) {
            const newExIds = [...d.exerciseIds]
            newExIds[idx] = newEx.id
            return { ...d, exerciseIds: newExIds }
          }
          return d
        })
      })
      setToastMessage('✓ ' + tx('Exercício alterado para {0}!', exerciseNameFor(newEx)))
      setTimeout(() => setToastMessage(''), 3000)
    })
  }

  const handleAddExerciseToSchedule = () => {
    exercisePicker(newEx => {
      update(s => {
        if (!s.challenge) s.challenge = {}
        if (!s.challenge.days || s.challenge.days.length !== 30) {
          s.challenge.days = [...daysList]
        }
        s.challenge.days = s.challenge.days.map(d => {
          if (d.day === currentDayNum && d.exerciseIds) {
            return {
              ...d,
              exerciseIds: [...d.exerciseIds, newEx.id],
              exercisesCount: (d.exerciseIds.length || 0) + 1
            }
          }
          return d
        })
      })
      setToastMessage('✓ ' + tx('{0} adicionado ao treino de hoje!', exerciseNameFor(newEx)))
      setTimeout(() => setToastMessage(''), 3000)
    })
  }

  const isDayDone = challenge.completedDays?.includes(currentDayNum)
  const isSessionActive = !!S.active

  // ---- quiz continuity: the "Your plan is ready" weeks, the goal and the weight path ----
  const lang = S.lang || 'pt'
  const hm = challenge.healthMetrics || {}
  const goalKey = challenge.goal || 'burn'
  const fmtKg = v => { const x = Number(v || 0).toFixed(1); return String(lang).startsWith('en') ? x : x.replace('.', ',') }
  const kgStep = (hm.realistic30 || 0) / 4
  const kgSign = goalKey === 'muscle' ? '+' : '−'
  const wkLetter = ({ pt: 'S', es: 'S', fr: 'S', pl: 'T' }[String(lang).slice(0, 2)] || 'W')
  const curWeek = Math.min(4, Math.ceil(currentDayNum / 7))
  const doneDays = challenge.completedDays || []
  const planWeeks = [[1, 7], [8, 14], [15, 21], [22, 30]].map(([a, b], i) => {
    const n = i + 1
    const total = b - a + 1
    const done = doneDays.filter(d => d >= a && d <= b).length
    const state = done >= total ? 'done' : n === curWeek ? 'now' : n < curWeek ? 'past' : 'next'
    return {
      n, a, total, done, state,
      title: getQuizText(lang, `s18Week${n}`),
      desc: getQuizText(lang, `s18Week${n}Desc`),
      loss: hm.realistic30 ? `${kgSign}${fmtKg(kgStep * n)} kg` : null
    }
  })
  const goalLine = getQuizText(
    lang,
    goalKey === 'muscle' ? 's18SubMuscle' : goalKey === 'tone' ? 's18SubTone' : 's18SubBurn',
    goalKey === 'tone' ? '' : fmtKg(hm.realistic30),
    challenge.dailyTime || 20
  )
  const startKg = Number(challenge.currentWeight) || null
  const goalKg = startKg && hm.realistic30
    ? (goalKey === 'muscle' ? startKg + hm.realistic30 : startKg - hm.realistic30)
    : (Number(challenge.targetWeight) || null)
  const nowKg = Number((S.bodyweight || []).slice(-1)[0]?.w) || startKg
  const kcal = hm.calBurnPerWorkout
  const streakDays = challenge.streak || 0
  const firstName = challenge.name ? String(challenge.name).trim().split(/\s+/)[0] : ''
  const zoneLabel = currentDayObj.target
    ? tx({ abs: 'Abdómen', glutes: 'Glúteos', legs: 'Pernas', arms: 'Braços', back: 'Costas', rest: 'Recuperação', full: 'Corpo inteiro', cardio: 'Cardio' }[String(currentDayObj.target).toLowerCase()] || planText(currentDayObj.target))
    : null
  const exCount = currentDayObj.exerciseIds?.length || currentDayObj.exercisesCount || 4
  const feedbackOptions = [
    { rating: 'light', label: 'Muito Leve', short: 'Muito Leve', icon: <QI.EnergyFull size={24} /> },
    { rating: 'perfect', label: 'Na Medida Certa', short: 'Na Medida', icon: <Icon name="target" /> },
    { rating: 'heavy', label: 'Muito Puxado', short: 'Muito Puxado', icon: <QI.FatBurn size={24} /> },
    { rating: 'pain', label: 'Dor Articular', short: 'Dor Articular', icon: <QI.Knee size={24} /> }
  ]

  return (
    <div className="view-content challenge-view vfade stitch-dashboard chal-mobile-wrapper chal-today">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="challenge-toast-banner vfade">
          {toastMessage}
        </div>
      )}

      {/* Access Gate Banner if unpaid or expired */}
      {!isAccessAllowed && (
        <div className="sub-gate-overlay vfade">
          <div className="sub-gate-header">
            <Lock size={20} color="#FF6A1F" />
            <div>
              <h4>{effectiveStatus === 'unpaid' ? tx('Acesso Bloqueado — Ativação Pendente') : tx('Período Experimental Concluído')}</h4>
              <p>{effectiveStatus === 'unpaid' ? tx('Conclua a entrada experimental de 1,00€ para desbloquear todos os treinos e o Coach IA.') : tx('Mantenha o teu progresso nos 30 dias renovando a tua subscrição com facilidade.')}</p>
            </div>
          </div>
          <button className="btn-gate-cta" onClick={() => setSubModalOpen(true)}>
            {effectiveStatus === 'unpaid' ? tx('Desbloquear 30 Dias por Apenas 1,00€') : tx('Reativar Subscrição Pulse30')}
          </button>
        </div>
      )}

      {/* 1. TOP HEADER: day stepper + this week's 7 days */}
      <header className="chal-header-bar ct-header">
        {/* balances the settings button so the day counter stays centred */}
        <span className="chal-header-spacer" aria-hidden="true" />

        <div className="chal-header-center">
          <div className="chal-day-stepper-row">
            <button
              type="button"
              className="chal-day-nav-btn"
              onClick={() => setSelectedDay(Math.max(1, currentDayNum - 1))}
              disabled={currentDayNum <= 1}
              aria-label={tx('Dia anterior')}
              title={tx('Dia anterior')}
            >
              <ChevronLeft size={16} />
            </button>
            <span className="chal-header-day-text" aria-label={tx('Dia {0} de 30', currentDayNum)}><small>{tx('Dia')}</small><b>{String(currentDayNum).padStart(2, '0')}</b><em>/30</em></span>
            <button
              type="button"
              className="chal-day-nav-btn"
              onClick={() => setSelectedDay(Math.min(30, currentDayNum + 1))}
              disabled={currentDayNum >= 30}
              aria-label={tx('Próximo dia')}
              title={tx('Próximo dia')}
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="chal-week-track ct-week-track" role="tablist" aria-label={tx('Progresso da semana')}>
            {weekDays.map(dNum => {
              const isActive = dNum === currentDayNum
              const isCompleted = doneDays.includes(dNum)
              return (
                <button
                  key={dNum}
                  type="button"
                  className={`chal-week-pill ${isActive ? 'active' : ''} ${isCompleted ? 'done' : ''}`}
                  onClick={() => setSelectedDay(dNum)}
                  title={isCompleted ? tx('Dia {0} (Concluído)', dNum) : tx('Dia {0}', dNum)}
                  aria-label={tx('Ver treino do Dia {0}', dNum)}
                >
                  <span className="chal-week-pill-inner" />
                </button>
              )
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSettingsModalOpen(true)}
          className="chal-circle-btn"
          aria-label={tx('Definições do Plano')}
          title={tx('Definições do Plano')}
        >
          <SettingsIcon size={20} />
        </button>
      </header>

      {/* 1.5. POST-WORKOUT TUTOR FEEDBACK PROMPT */}
      {pendingFeedbackDay && (
        <section className="p30-card is-hot ct-feedback p30-rise" aria-label={tx('Feedback do Treino')}>
          <div className="ct-feedback-top">
            <Eyebrow tone="acc" icon={<Bot size={12} />}>{tx('Feedback do Treino')}</Eyebrow>
            <button
              type="button"
              onClick={handleDismissFeedback}
              className="p30-iconbtn ct-feedback-close"
              title={tx('Dispensar pergunta')}
              aria-label={tx('Fechar')}
            >
              <X size={16} />
            </button>
          </div>
          <h2 className="ct-feedback-title">{tx('Como foi o treino do Dia {0}?', pendingFeedbackDay)}</h2>
          <p className="ct-feedback-desc">
            {tx('O teu feedback ajuda o teu tutor a calibrar a intensidade ideal dos próximos treinos:')}
          </p>
          <div className="ct-feedback-grid">
            {feedbackOptions.map(o => (
              <button
                key={o.rating}
                type="button"
                className={`ct-feedback-opt is-${o.rating}`}
                onClick={() => handleGiveFeedback(o.rating, o.label)}
              >
                <Tile tone={o.rating === 'pain' ? 'sand' : o.rating === 'perfect' ? 'acc' : 'sand'}>{o.icon}</Tile>
                <span>{tx(o.short)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 2. GREETING + WEEK TAG */}
      <div className="ct-hello p30-rise">
        <div className="ct-hello-txt">
          <Eyebrow>{tx('Semana {0} de 4', curWeek)}</Eyebrow>
          <p className="chal-greeting ct-greeting">
            {firstName ? tx('Olá, {0}.', firstName) : tx('Olá!')} <span>{tx('Hoje conta para os teus 30 dias.')}</span>
          </p>
        </div>
        {streakDays > 0 && (
          <Pill tone="acc" className="ct-streak" icon={<QI.FatBurn size={14} />}>{tx('{0} dias seguidos', streakDays)}</Pill>
        )}
      </div>

      {/* 3. TODAY'S WORKOUT (hero) */}
      <section className={`p30-card is-hot ct-hero p30-rise d1 ${isDayDone ? 'is-done' : ''}`}>
        <div className="ct-hero-txt">
          {currentDayObj?.isCustomAI ? (
            <div className="ct-hero-ai">
              <Eyebrow tone="acc" icon={<Sparkle size={12} />}>{tx('Plano Personalizado pela IA')}</Eyebrow>
              <button
                type="button"
                className="ct-hero-restore"
                onClick={() => handleRestoreOriginalPlan(currentDayNum)}
                title={tx('Restaurar plano original de 30 dias para este dia')}
              >
                <RotateCcw size={12} /> {tx('Restaurar Original')}
              </button>
            </div>
          ) : (
            <Eyebrow tone="acc">{currentDayNum === (challenge.currentDay || 1) ? tx('Treino de hoje') : tx('Treino do dia {0}', currentDayNum)}</Eyebrow>
          )}
          <h1 className="chal-hero-title ct-hero-title">{displayTitle}</h1>
        </div>

        <div className="ct-hero-img">
          <span className="ct-hero-glow" aria-hidden="true" />
          <img
            key={`${gender}-${currentDayNum}`}
            src={heroImage}
            alt={displayTitle}
            className="chal-hero-avatar-img"
            loading="eager"
            decoding="async"
            onError={(e) => {
              if (!e.currentTarget.dataset.fallback) {
                e.currentTarget.dataset.fallback = '1'
                e.currentTarget.src = heroImage.replace('.webp', '.png')
              }
            }}
          />
        </div>
        <div className="ct-hero-meta">
          <span className="ct-meta"><Clock size={14} />{currentDayObj.duration || '30 min'}</span>
          <span className="ct-meta"><Dumbbell size={14} />{tx('{0} exercícios', exCount)}</span>
          {kcal > 0 && !currentDayObj.isRest && <span className="ct-meta"><QI.FatBurn size={15} />{tx('≈{0} kcal', kcal)}</span>}
        </div>
        {isDayDone && (
          <span className="ct-hero-done"><Check size={13} strokeWidth={3} />{tx('Concluído')}</span>
        )}
      </section>

      {/* 4. MAIN ACTION */}
      <button
        type="button"
        className="p30-cta chal-start-btn ct-cta p30-rise d2"
        onClick={() => handleCtaClick(currentDayObj)}
        aria-label={isSessionActive ? tx('Continuar treino ativo') : tx('Iniciar treino')}
      >
        <Play size={20} fill="#1A0C03" color="#1A0C03" />
        <span>{isSessionActive ? tx('Continuar treino') : isDayDone ? tx('Repetir treino') : tx('Iniciar treino')}</span>
      </button>

      <div className="ct-quick p30-rise d2">
        <button type="button" className="ct-quick-btn" onClick={() => setExercisesDrawerOpen(true)}>
          <Layers size={16} />
          <span>{tx('Ver {0} exercícios', exCount)}</span>
        </button>
        <button type="button" className="ct-quick-btn" onClick={() => setCalendarDrawerOpen(true)}>
          <Calendar size={16} />
          <span>{tx('Calendário 30 Dias')}</span>
        </button>
      </div>

      {/* 5. YOUR 30-DAY PLAN — the quiz's "plan ready" screen, now with real progress */}
      <Sec icon={<Sparkle size={14} />} className="p30-rise d3">{getQuizText(lang, 's18Badge')}</Sec>
      <section className="p30-card ct-plan p30-rise d3">
        <div className="ct-plan-top">
          <Ring value={completedCount} max={30} size={96} stroke={8} big={completedCount} small={tx('de 30 dias')} />
          <div className="ct-plan-goal">
            <span className="ct-plan-lbl">{tx('O teu objetivo')}</span>
            <strong className="ct-plan-line">{goalLine}</strong>
            {startKg && goalKg && (
              <div className="ct-weight" aria-label={tx('Peso: {0} kg agora, objetivo {1} kg', fmtKg(nowKg), fmtKg(goalKg))}>
                <span className="ct-weight-now">{fmtKg(nowKg)}<small>kg</small></span>
                <svg width="22" height="12" viewBox="0 0 22 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 6h19M15 1l5 5-5 5" /></svg>
                <span className="ct-weight-goal">{fmtKg(goalKg)}<small>kg</small></span>
              </div>
            )}
            <Bar value={completedCount} max={30} label={tx('Progresso do desafio')} />
          </div>
        </div>

        <div className="ct-weeks">
          {planWeeks.map(w => (
            <div key={w.n} className={`ct-week is-${w.state}`}>
              <span className={`p30-wk ${w.state === 'done' ? 'is-done' : w.state === 'next' || w.state === 'past' ? 'is-next' : ''}`}>
                {w.state === 'done' ? <Check size={14} strokeWidth={3} /> : `${wkLetter}${w.n}`}
              </span>
              <div className="ct-week-txt">
                <strong>{w.title}</strong>
                <span>{w.state === 'now' ? tx('{0} de {1} treinos feitos', w.done, w.total) : w.desc}</span>
                {w.state === 'now' && <Bar value={w.done} max={w.total} className="ct-week-bar" label={w.title} />}
              </div>
              {w.state === 'next' ? <Lock size={15} className="ct-week-lock" /> : w.loss && <span className={`p30-pill ${w.state === 'done' ? 'is-ok' : 'is-ok'}`}>{w.loss}</span>}
            </div>
          ))}
        </div>
      </section>

      {/* 6. NUMBERS */}
      <div className="p30-stats is-3 ct-stats p30-rise d4">
        <Stat label={tx('Sequência')} value={streakDays} unit={tx('d')} icon={<QI.FatBurn size={14} />} tone="acc" />
        <Stat label={tx('Feitos')} value={completedCount} unit="/30" icon={<CheckCircle2 size={14} />} tone="ok" />
        <Stat label={tx('Por dia')} value={challenge.dailyTime || 20} unit="min" icon={<Clock size={14} />} />
      </div>

      {/* 7. AREAS WORKED TODAY */}
      <Sec icon={<Activity size={14} />} right={zoneLabel} className="p30-rise d5">{tx('Zonas trabalhadas')}</Sec>
      <section className="p30-card ct-zones p30-rise d5">
        <div className="chal-zonas-bodymap-wrap">
          <BodyMap
            key={`bodymap-${gender}-${currentDayNum}`}
            load={todayMusclesLoad}
            body={gender === 'female' ? 'female' : 'male'}
          />
        </div>
        <div className="chal-muscle-chips ct-chips">
          {todayMuscleChips.map((chip, idx) => (
            <span key={idx} className="chal-muscle-chip ct-chip">
              {tx(chip)}
            </span>
          ))}
        </div>
      </section>

      {/* 5. GENDER & SETTINGS MODAL */}
      {settingsModalOpen && (
        <div className="chal-settings-modal-overlay" onClick={() => setSettingsModalOpen(false)}>
          <div className="chal-settings-modal-card" onClick={e => e.stopPropagation()}>
            <div className="chal-settings-header">
              <h3 className="chal-settings-title">{tx('Definições do Desafio')}</h3>
              <button
                type="button"
                className="chal-circle-btn"
                style={{ width: 36, height: 36 }}
                onClick={() => setSettingsModalOpen(false)}
                aria-label={tx('Fechar')}
              >
                <X size={18} />
              </button>
            </div>

            {/* Profile from the quiz (locked) */}
            <div className="ct-set-profile">
              <Tile tone="acc"><Icon name="person" /></Tile>
              <div className="ct-set-profile-txt">
                <span>{tx('Plano Personalizado')}</span>
                <strong>{gender === 'female' ? tx('Mulher (Definido no Quiz)') : tx('Homem (Definido no Quiz)')}</strong>
              </div>
              <Pill tone="muted" icon={<Lock size={12} />}>{tx('Bloqueado')}</Pill>
            </div>

            {/* Options */}
            <div style={{ marginTop: 12 }}>
              <button
                type="button"
                className="chal-settings-action-btn"
                onClick={() => {
                  toggleCompleteDay(currentDayNum)
                  setSettingsModalOpen(false)
                  setToastMessage(isDayDone ? tx('Dia {0} desmarcado.', currentDayNum) : '✓ ' + tx('Dia {0} marcado como concluído!', currentDayNum))
                  setTimeout(() => setToastMessage(''), 2500)
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CheckCircle2 size={16} color={isDayDone ? '#FF6A1F' : '#FF6A1F'} />
                  <span>{isDayDone ? tx('Desmarcar conclusão do Dia {0}', currentDayNum) : tx('Marcar Dia {0} como concluído', currentDayNum)}</span>
                </span>
                <ChevronRight size={16} color="#737D71" />
              </button>

              <button
                type="button"
                className="chal-settings-action-btn"
                onClick={() => {
                  setSettingsModalOpen(false)
                  setAdjustPlanModalOpen(true)
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <RotateCcw size={16} color="#FF6A1F" />
                  <span>{tx('Recalibrar Plano Personalizado')}</span>
                </span>
                <ChevronRight size={16} color="#737D71" />
              </button>

              <button
                type="button"
                className="chal-settings-action-btn"
                onClick={() => {
                  setSettingsModalOpen(false)
                  setAiCoachOpen(true)
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Sparkles size={16} color="#FF6A1F" />
                  <span>{tx('Coach IA & Adaptação de Exercícios')}</span>
                </span>
                <ChevronRight size={16} color="#737D71" />
              </button>

              <button
                type="button"
                className="chal-settings-action-btn"
                onClick={() => {
                  setSettingsModalOpen(false)
                  setCalendarDrawerOpen(true)
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Calendar size={16} color="#FF6A1F" />
                  <span>{tx('Ver Calendário Completo (30 Dias)')}</span>
                </span>
                <ChevronRight size={16} color="#737D71" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. GAVETA DESLIZANTE: CALENDÁRIO 30 DIAS */}
      {calendarDrawerOpen && (
        <div className="clean-drawer-overlay" onClick={() => setCalendarDrawerOpen(false)}>
          <div className="clean-drawer-content" onClick={e => e.stopPropagation()}>
            <div className="clean-drawer-header">
              <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Calendar size={18} color="#FF6A1F" />
                <span>{tx('Calendário 30 Dias')}</span>
              </h3>
              <button
                type="button"
                className="clean-drawer-close"
                onClick={() => setCalendarDrawerOpen(false)}
                aria-label={tx('Fechar')}
              >
                <X size={18} />
              </button>
            </div>

            <div className="clean-calendar-summary ct-cal-summary">
              <div className="p30-stats is-3">
                <Stat label={tx('Dia Atual')} value={currentDayNum} unit="/30" />
                <Stat label={tx('Feitos')} value={completedCount} tone="ok" />
                <Stat label={tx('Sequência')} value={challenge.streak || completedCount || 0} unit={tx('d')} tone="acc" />
              </div>
              <div className="clean-streak-sub ct-cal-sub">
                {tx('Progresso Geral:')} <strong>{progressPct}%</strong> {tx('({0} de 30 treinos concluídos)', completedCount)}
              </div>
              <Bar value={completedCount} max={30} label={tx('Progresso do desafio')} />
            </div>

            <div className="stitch-streak-grid">
              {daysList.map(d => {
                const isDone = challenge.completedDays?.includes(d.day)
                const isSelected = d.day === currentDayNum

                return (
                  <button
                    type="button"
                    key={d.day}
                    className={`stitch-day-cell ${isDone ? 'completed' : ''} ${isSelected && !isDone ? 'today' : ''}`}
                    onClick={() => {
                      setSelectedDay(d.day)
                      setCalendarDrawerOpen(false)
                    }}
                    title={tx('Toca para ver o dia {0}', d.day)}
                  >
                    <span className="stitch-day-lbl">{tx('D{0}', d.day)}</span>
                    {isDone ? (
                      <Check size={13} strokeWidth={3} />
                    ) : isSelected ? (
                      <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#FF6A1F' }} />
                    ) : (
                      <span style={{ width: 4, height: 4, borderRadius: '50%', background: '#3C453D' }} />
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* 7. GAVETA DESLIZANTE: EXERCÍCIOS DO PLANO */}
      {exercisesDrawerOpen && (
        <div className="clean-drawer-overlay" onClick={() => setExercisesDrawerOpen(false)}>
          <div className="clean-drawer-content" onClick={e => e.stopPropagation()}>
            <div className="clean-drawer-header">
              <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Layers size={18} color="#FF6A1F" />
                <span>{tx('Exercícios do Plano • Dia {0}', currentDayNum)}</span>
              </h3>
              <button
                type="button"
                className="clean-drawer-close"
                onClick={() => setExercisesDrawerOpen(false)}
                aria-label={tx('Fechar')}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {(currentDayObj.exerciseIds || []).map((exId, idx) => {
                const ex = exOr(exId)
                return (
                  <div key={exId + '-' + idx} className="clean-exercise-item">
                    <div className="clean-ex-info">
                      <span className="clean-ex-num">{idx + 1}</span>
                      <div style={{ overflow: 'hidden' }}>
                        <div className="clean-ex-name">{exerciseNameFor(ex)}</div>
                        <div className="clean-ex-sub">
                          {tx('{0} séries • {1}', 3, ex.tg || ex.bp ? t(ex.tg || ex.bp) : tx('Geral'))}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-swap-ex"
                      title={tx('Trocar exercício')}
                      onClick={() => handleSwapExerciseInSchedule(exId, idx)}
                    >
                      <Shuffle size={14} />
                      <span>{tx('Trocar')}</span>
                    </button>
                  </div>
                )
              })}
            </div>

            <button
              type="button"
              className="btn-add-ex-drawer"
              onClick={handleAddExerciseToSchedule}
            >
              <Plus size={16} />
              <span>{tx('Adicionar Exercício ao Treino')}</span>
            </button>
          </div>
        </div>
      )}

      {/* FLOATING AI TUTOR BOT (Aligned on desktop inside 500px app container) */}
      <div className="chal-floating-bot-container">
        {showBotBubble && (
          <div
            className="chal-bot-speech-bubble vfade"
            onClick={() => {
              setShowBotBubble(false)
              setAiCoachOpen(true)
            }}
          >
            <span>{botBubbleText}</span>
            <div className="chal-bubble-arrow" />
          </div>
        )}
        <button
          type="button"
          className="chal-floating-bot-btn"
          onClick={() => {
            setShowBotBubble(false)
            setAiCoachOpen(true)
          }}
          aria-label={tx('Abrir Pulse30 Coach & Tutor')}
          title={tx('Falar com o Tutor')}
        >
          <Bot size={28} color="#FFFFFF" />
          <span className="chal-bot-sparkle-dot"><Sparkle size={11} color="#1A0C03" /></span>
        </button>
      </div>

      {/* Modais do Sistema */}
      <AICoachModal
        open={aiCoachOpen}
        onClose={handleCloseAiCoach}
        onApplySubstitution={handleApplySubstitution}
        onApplyCustomPlan={handleApplyCustomPlan}
        currentDay={currentDayNum}
        goal={challenge.goal || 'burn'}
        todayExercises={currentDayObj.exerciseIds || []}
      />

      <SubscriptionModal
        open={subModalOpen}
        onClose={() => setSubModalOpen(false)}
      />

      <PreWorkoutCountdownModal
        open={countdownModalOpen}
        dayNum={dayToStart?.day || currentDayNum}
        title={planFocusText(dayToStart?.title || currentDayObj.title)}
        targetDuration={dayToStart?.duration || currentDayObj.duration}
        onComplete={() => {
          setCountdownModalOpen(false)
          handleStartWorkout(dayToStart || currentDayObj)
        }}
        onCancel={() => {
          setCountdownModalOpen(false)
        }}
      />

      <WorkoutSummaryModal
        open={summaryModalOpen}
        onClose={() => setSummaryModalOpen(false)}
      />

      <AdjustPlanModal
        open={adjustPlanModalOpen}
        onClose={() => setAdjustPlanModalOpen(false)}
      />
    </div>
  )
}
