import { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ShieldCheck,
  CheckCircle2,
  Lock,
  Clock,
  User,
  Mail,
  Sparkles,
  Check,
  Flame,
  Gift,
  Printer,
  Ticket,
  TrendingUp
} from 'lucide-react'
import BodyMap from '../components/BodyMap.jsx'
import Icon from '../components/Icon.jsx'
import ScratchCard from '../components/ScratchCard.jsx'
import QI from '../components/QuizIcons.jsx'
import { imgSrc, gifSrc, exOr } from '../lib/exercises.js'
import { useStore } from '../store/useStore.js'
import { getQuizText } from '../lib/quizTranslations.js'
import { setLang } from '../lib/i18n.js'
import { playAppleClick, playApplePop, playAppleSuccessChime } from '../lib/appleAudio.js'
import {
  startCheckout,
  captureQuizLead,
  checkoutErrorMessage,
  PAYWALL_ON,
  sendPlanEmail,
  verifyInvite,
  getSavedInviteCode,
  setSavedInviteCode
} from '../lib/billing.js'
import { TARGET_EXERCISES, computeHealthMetrics, buildPlanDays, buildChallenge, NEEDS_DOCTOR, planRepsText } from '../lib/challengePlan.js'
import { txFor } from '../lib/appText.js'
import { planExerciseNameFor } from '../lib/exercise-names-plan.js'
import { renewalDisclosure, fmtEur, TRIAL_PRICE } from '../lib/pricing.js'
import {
  detectInitialLang,
  detectFunnelBranch,
  detectInitialGender,
  computeFitnessScore,
  buildPromoCode
} from '../lib/funnelLocale.js'
import { track } from '../lib/pixel.js'
import { clarityTag, clarityEvent, clarityVirtualPage } from '../lib/clarity.js'
import LegalModal from '../components/LegalModal.jsx'
import EmbeddedCheckoutModal from '../components/EmbeddedCheckoutModal.jsx'
import LangFlag from '../components/LangFlag.jsx'
import { createPortal } from 'react-dom'

const LANG_OPTIONS = [
  { code: 'pt', label: 'Português', short: 'PT' },
  { code: 'pl', label: 'Polski', short: 'PL' },
  { code: 'fr', label: 'Français', short: 'FR' },
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'es', label: 'Español', short: 'ES' }
]
// Language picker sheet: its title, close label, and each language's name in the current language
const LANG_UI = {
  pt: { title: 'Idioma', close: 'Fechar', names: { pt: 'Português', pl: 'Polaco', fr: 'Francês', en: 'Inglês', es: 'Espanhol' } },
  pl: { title: 'Język', close: 'Zamknij', names: { pt: 'Portugalski', pl: 'Polski', fr: 'Francuski', en: 'Angielski', es: 'Hiszpański' } },
  fr: { title: 'Langue', close: 'Fermer', names: { pt: 'Portugais', pl: 'Polonais', fr: 'Français', en: 'Anglais', es: 'Espagnol' } },
  en: { title: 'Language', close: 'Close', names: { pt: 'Portuguese', pl: 'Polish', fr: 'French', en: 'English', es: 'Spanish' } },
  es: { title: 'Idioma', close: 'Cerrar', names: { pt: 'Portugués', pl: 'Polaco', fr: 'Francés', en: 'Inglés', es: 'Español' } }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export default function QuizFunnel() {
  const navigate = useNavigate()
  const { S, update } = useStore()
  const access = useStore(s => s.access)

  const [branch] = useState(() => detectFunnelBranch())
  const isMilitary = branch === 'military'
  const [urlGender] = useState(() => detectInitialGender())
  const initialGender = urlGender || (isMilitary ? 'male' : 'female')

  // Sync URL ?lang= immediately so ad traffic (?lang=pl|fr|en) always lands in its native language
  useEffect(() => {
    const urlLang = detectInitialLang({ savedLang: S.lang || '' })
    if (urlLang && urlLang !== S.lang) {
      setLang(urlLang)
      update(s => { s.lang = urlLang })
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const currentLang = S.lang || 'pt'
  const t = (k, ...args) => getQuizText(currentLang, k, ...args)
  // Kilos with one decimal in the visitor's format: 77.5 in English, 77,5 elsewhere.
  const kg1 = v => { const x = Number(v || 0).toFixed(1); return String(currentLang).startsWith('en') ? x : x.replace('.', ',') }

  useEffect(() => {
    document.title = getQuizText(currentLang, 'challengeTitle')
  }, [currentLang])

  const changeLanguage = langCode => {
    setLang(langCode)
    update(s => { s.lang = langCode })
  }

  // Funnel Screen State (1 to 23)
  const TOTAL_SCREENS = 23
  const getInitialScreen = () => {
    if (typeof window === 'undefined') return 1
    const hash = window.location.hash || ''
    const qIdx = hash.indexOf('?')
    if (qIdx !== -1) {
      const p = new URLSearchParams(hash.slice(qIdx))
      const sRaw = p.get('screen')
      if (sRaw) {
        const s = parseInt(sRaw, 10)
        if (s >= 1 && s <= TOTAL_SCREENS) return s
      }
    }
    const s2Raw = new URLSearchParams(window.location.search).get('screen')
    if (s2Raw) {
      const s2 = parseInt(s2Raw, 10)
      if (s2 >= 1 && s2 <= TOTAL_SCREENS) return s2
    }
    return detectInitialGender() ? 2 : 1
  }
  const [screen, setScreen] = useState(getInitialScreen)

  // Dark browser bar while the (dark) quiz is on screen; restore on leave.
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    if (!meta) return
    const prev = meta.getAttribute('content')
    meta.setAttribute('content', '#0A0D0B')
    return () => { if (prev) meta.setAttribute('content', prev) }
  }, [])

  useEffect(() => {
    const handleHash = () => {
      const nextGender = detectInitialGender()
      if (nextGender) {
        setGender(nextGender)
        setGenderChosen(true)
        if (nextGender === 'male') {
          setHeight(178)
          setCurrentWeight(82)
          setTargetWeight(75)
          setBodyType('meso')
          setTargetZones(['abs', 'arms', 'back'])
        } else {
          setHeight(165)
          setCurrentWeight(68)
          setTargetWeight(60)
          setBodyType('pear')
          setTargetZones(['abs', 'glutes'])
        }
      }
      setScreen(getInitialScreen())
    }
    window.addEventListener('hashchange', handleHash)
    return () => window.removeEventListener('hashchange', handleHash)
  }, [])

  // Biometric & Quiz Data
  const [ageBracket, setAgeBracket] = useState('30-39')
  const [goal, setGoal] = useState('burn') // 'burn' | 'muscle' | 'tone' | 'mobility'
  const [gender, setGender] = useState(() => initialGender)
  const [genderChosen, setGenderChosen] = useState(() => Boolean(urlGender))
  const [age, setAge] = useState(35)
  const [height, setHeight] = useState(() => (initialGender === 'male' ? 178 : 165))
  const [currentWeight, setCurrentWeight] = useState(() => (initialGender === 'male' ? 82 : 68))
  const [targetWeight, setTargetWeight] = useState(() => (initialGender === 'male' ? 75 : 60))
  const [bodyType, setBodyType] = useState(() => (initialGender === 'male' ? 'meso' : 'pear'))
  const [targetZones, setTargetZones] = useState(() => (initialGender === 'male' ? ['abs', 'arms', 'back'] : ['abs', 'glutes']))
  const [energyDip, setEnergyDip] = useState('often')
  const [specialEvent, setSpecialEvent] = useState('yearend')
  const [activityLevel, setActivityLevel] = useState('sedentary')
  const [dailyTime, setDailyTime] = useState(20)
  const [impactPreference, setImpactPreference] = useState('low_impact')
  const [injuries, setInjuries] = useState([])
  const [healthStep, setHealthStep] = useState('injuries') // 'injuries' | 'conditions'
  const [conditions, setConditions] = useState([])
  const [parq, setParq] = useState({ chest: false, faint: false, doctorNo: false })
  const [doctorOk, setDoctorOk] = useState(false)
  const [healthConsent, setHealthConsent] = useState(false)
  const [obstacle, setObstacle] = useState('consistency')
  const [waterIntake, setWaterIntake] = useState('med')
  const [sleepQuality, setSleepQuality] = useState('fair')
  const [customDaysFocus, setCustomDaysFocus] = useState('balanced')

  // Screen 7 (Mini-Calculation 1) State
  const [miniCalc1Progress, setMiniCalc1Progress] = useState(0)
  const [showDiagnostic1, setShowDiagnostic1] = useState(false)

  // Screen 19 (Final Processing) State
  const [finalCalcProgress, setFinalCalcProgress] = useState(0)
  const [finalCalcPhase, setFinalCalcPhase] = useState(() => t('s17Phase1'))

  // Lead Capture (Screen 20), Scratch Card (Screen 22) & Paywall (Screen 23) State
  const [timeLeft, setTimeLeft] = useState(null)
  const [langMenuOpen, setLangMenuOpen] = useState(false)
  const langUI = LANG_UI[currentLang] || LANG_UI.en
  // Language sheet open: lock the page behind it and let Escape close it
  useEffect(() => {
    if (!langMenuOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = e => { if (e.key === 'Escape') setLangMenuOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [langMenuOpen])
  const [customerName, setCustomerName] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [emailGateError, setEmailGateError] = useState('')
  const emailInputRef = useRef(null)

  const [scratchUnlocked, setScratchUnlocked] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState('quarterly') // 'quarterly' (MOST POPULAR) | 'annual' | 'monthly'
  const [renewalConsent, setRenewalConsent] = useState(false)
  const [marketingOk, setMarketingOk] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [checkoutClientSecret, setCheckoutClientSecret] = useState('')
  const emailValid = EMAIL_RE.test(customerEmail.trim())
  const alreadyPaid = !PAYWALL_ON || access === 'granted'
  const [legalModalOpen, setLegalModalOpen] = useState(false)
  const [legalTab, setLegalTab] = useState('terms')

  // Friend referral / Admin VIP invite (?convite=<TOKEN>) — verified server-side via /api/referral
  const [inviteCode, setInviteCode] = useState(() => {
    const p = new URLSearchParams(window.location.search).get('convite') || ''
    if (p) { setSavedInviteCode(p); return p }
    return getSavedInviteCode()
  })
  const [inviteInfo, setInviteInfo] = useState(null)

  useEffect(() => {
    if (!inviteCode) { setInviteInfo(null); return }
    let cancelled = false
    verifyInvite(inviteCode)
      .then(info => {
        if (cancelled) return
        if (info?.valid) setInviteInfo(info)
        else { setInviteInfo(null); setSavedInviteCode(''); setInviteCode('') }
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [inviteCode])

  // Real fixed deadline once the user reaches the offer (never resets on refresh)
  useEffect(() => {
    if (screen !== 23) return
    const KEY = 'pulse30_offer_deadline'
    let deadline = 0
    try { deadline = +localStorage.getItem(KEY) || 0 } catch { /* private mode */ }
    if (!deadline) {
      deadline = Date.now() + 15 * 60 * 1000
      try { localStorage.setItem(KEY, String(deadline)) } catch { /* */ }
    }
    const tick = () => setTimeLeft(Math.max(0, Math.round((deadline - Date.now()) / 1000)))
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [screen])

  const trackedLandingRef = useRef(false)
  useEffect(() => {
    if (!trackedLandingRef.current && (screen === 1 || (screen === 2 && urlGender))) {
      trackedLandingRef.current = true
      track('ViewContent', { content_name: isMilitary ? 'Pulse30 military quiz' : 'Pulse30 quiz' })
    }
  }, [screen, isMilitary, urlGender])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [screen])

  useEffect(() => {
    const stepSlug = `/quiz-${String(screen).padStart(2, '0')}`
    clarityVirtualPage(stepSlug)
    clarityTag('screen', String(screen))
    clarityTag('lang', currentLang)
    clarityTag('branch', branch)
    if (screen === 14) clarityTag('health_step', healthStep)

    const milestone =
      screen <= 2 ? 'quiz_inicio'
      : screen === 3 ? 'quiz_objetivo'
      : screen <= 6 ? 'quiz_biometria'
      : screen === 7 ? 'quiz_diagnostico'
      : screen <= 10 ? 'quiz_corpo_zonas'
      : screen <= 13 ? 'quiz_rotina'
      : screen === 14 ? 'quiz_saude'
      : screen <= 17 ? 'quiz_habitos'
      : screen === 18 ? 'quiz_score'
      : screen === 20 ? 'quiz_email_visto'
      : screen === 21 ? 'quiz_plano_visto'
      : screen === 22 ? 'quiz_raspadinha_vista'
      : screen === 23 ? 'quiz_oferta_vista'
      : ''
    if (milestone) clarityEvent(milestone)
  }, [screen, currentLang, branch, healthStep])

  // Mini Calculation (Screen 7)
  useEffect(() => {
    if (screen === 7) {
      setMiniCalc1Progress(0)
      setShowDiagnostic1(false)
      const timer = setInterval(() => {
        setMiniCalc1Progress(p => {
          if (p >= 100) {
            clearInterval(timer)
            setTimeout(() => {
              playApplePop()
              setShowDiagnostic1(true)
            }, 280)
            return 100
          }
          return p + 25
        })
      }, 190)
      return () => clearInterval(timer)
    }
  }, [screen])

  // Final Calibration (Screen 19 -> Screen 20)
  useEffect(() => {
    if (screen === 19) {
      setFinalCalcProgress(0)
      const phases = [
        { pct: 25, text: t('s17Phase1') },
        { pct: 55, text: t('s17Phase2') },
        { pct: 80, text: t('s17Phase3') },
        { pct: 100, text: t('s17Phase4') }
      ]
      let idx = 0
      const iv = setInterval(() => {
        if (idx < phases.length) {
          setFinalCalcProgress(phases[idx].pct)
          setFinalCalcPhase(phases[idx].text)
          idx++
        } else {
          clearInterval(iv)
          playAppleSuccessChime()
          setTimeout(() => setScreen(20), 500)
        }
      }, 650)
      return () => clearInterval(iv)
    }
  }, [screen, currentLang])

  const minTargetWeight = Math.ceil(18.5 * (height / 100) ** 2 * 2) / 2
  useEffect(() => {
    if (targetWeight < minTargetWeight) setTargetWeight(minTargetWeight)
  }, [minTargetWeight, targetWeight])

  const healthMetrics = useMemo(
    () => computeHealthMetrics({ height, currentWeight, targetWeight, gender, age, dailyTime }),
    [height, currentWeight, targetWeight, gender, age, dailyTime]
  )

  const fitnessScore = useMemo(
    () => computeFitnessScore({ activityLevel, dailyTime, energyDip, sleepQuality, age, currentWeight, height }),
    [activityLevel, dailyTime, energyDip, sleepQuality, age, currentWeight, height]
  )

  const dynamicPromoCode = useMemo(() => buildPromoCode(customerName), [customerName])
  const activeScratchPct = !inviteInfo?.valid && scratchUnlocked ? 30 : 0

  const bodyLoad = useMemo(() => {
    const map = {}
    if (targetZones.includes('abs')) { map.abs = 10; map.obliques = 8 }
    if (targetZones.includes('glutes')) { map.gluteal = 10; map['hip-flexors'] = 6 }
    if (targetZones.includes('legs')) { map.quadriceps = 10; map.hamstring = 9; map.calves = 7 }
    if (targetZones.includes('arms')) { map.biceps = 10; map.triceps = 10; map.deltoids = 9; map.forearm = 7 }
    if (targetZones.includes('back')) { map['upper-back'] = 10; map['lower-back'] = 8; map.trapezius = 8; map.chest = 7 }
    return map
  }, [targetZones])

  const toggleZone = zId => {
    playApplePop()
    setTargetZones(prev => {
      if (prev.includes(zId)) {
        if (prev.length === 1) return prev
        return prev.filter(x => x !== zId)
      }
      return [...prev, zId]
    })
  }

  const onMuscleClick = slug => {
    playApplePop()
    if (slug === 'abs' || slug === 'obliques') toggleZone('abs')
    else if (slug === 'gluteal' || slug === 'hip-flexors') toggleZone('glutes')
    else if (slug === 'quadriceps' || slug === 'hamstring' || slug === 'calves' || slug === 'adductors') toggleZone('legs')
    else if (slug === 'biceps' || slug === 'triceps' || slug === 'deltoids' || slug === 'forearm') toggleZone('arms')
    else if (slug === 'chest' || slug === 'upper-back' || slug === 'lower-back' || slug === 'trapezius') toggleZone('back')
  }

  const ZONE_PREVIEW_LABEL = {
    abs: t('s8Abs'),
    glutes: t('s8Glutes'),
    legs: t('s8Legs'),
    arms: t('s8Arms'),
    back: t('s8Back')
  }
  const activeExercises = useMemo(
    () => targetZones.filter(z => TARGET_EXERCISES[z]).map(z => ({ ...TARGET_EXERCISES[z][0], zone: z })),
    [targetZones]
  )
  // TARGET_EXERCISES is written in Portuguese; the preview speaks the quiz language
  const previewName = ex => {
    if (currentLang.startsWith('pt')) return ex.name
    const n = planExerciseNameFor(currentLang, ex.id) || exOr(ex.id)?.n || ex.name
    return n.charAt(0).toUpperCase() + n.slice(1)
  }
  const planExerciseCount = useMemo(
    () => new Set(targetZones.flatMap(z => (TARGET_EXERCISES[z] || []).map(e => e.id))).size,
    [targetZones]
  )

  const plan30Days = useMemo(() => {
    const step = healthMetrics.realistic30 / 4
    const kg = n => `${goal === 'muscle' ? '+' : '−'}${kg1(step * n)} kg`
    const weekFocus = [
      { week: 1, title: t('s18Week1'), loss: kg(1), desc: t('s18Week1Desc') },
      { week: 2, title: t('s18Week2'), loss: kg(2), desc: t('s18Week2Desc') },
      { week: 3, title: t('s18Week3'), loss: kg(3), desc: t('s18Week3Desc') },
      { week: 4, title: t('s18Week4'), loss: kg(4), desc: t('s18Week4Desc') }
    ]
    const days = buildPlanDays({ goal, targetZones, injuries, conditions, impactPreference, dailyTime })
    return { weekFocus, days }
  }, [targetZones, dailyTime, healthMetrics.realistic30, goal, currentLang, injuries, conditions, impactPreference])

  const quizAnswers = () => ({
    name: customerName.trim(),
    level: activityLevel,
    goal,
    gender,
    age,
    height,
    currentWeight,
    targetWeight,
    dailyTime,
    impactPreference,
    branch,
    fitnessScore: fitnessScore.total,
    targetZones: targetZones.join(','),
    injuries: injuries.join(','),
    conditions: conditions.join(',')
  })

  // Screen 20: Pre-Paywall Email + Name Submit (captures lead to CRM Kanban immediately!)
  const handleLeadCaptureSubmit = e => {
    e.preventDefault()
    if (!alreadyPaid && !emailValid) {
      setEmailGateError(t('emailInvalidMsg'))
      emailInputRef.current?.focus()
      return
    }
    setEmailGateError('')
    if (emailValid) {
      track('Lead', { content_name: isMilitary ? 'Pulse30 military pre-paywall' : 'Pulse30 pre-paywall' })
      clarityEvent('quiz_lead_enviado')
      captureQuizLead({
        email: customerEmail.trim(),
        name: customerName.trim(),
        lang: currentLang,
        branch,
        fitnessScore: fitnessScore.total,
        marketing: marketingOk,
        quiz: quizAnswers()
      }).catch(() => {})
    }
    playApplePop()
    setScreen(21)
  }

  const handleCheckout = async () => {
    if (isSubmitting) return
    if (alreadyPaid) {
      track('CompleteRegistration', { content_name: 'Pulse30 plano 30 dias', status: 'free' })
      if (emailValid) sendPlanEmail({ email: customerEmail.trim(), name: customerName.trim(), quiz: quizAnswers(), marketing: marketingOk }).catch(() => {})
      const built = buildChallenge(quizAnswers())
      update(s => {
        s.challenge = built.challenge
        s.routines = built.routines
        s.restSec = 30
        s.body = built.challenge.gender
        s.active = null
        if (!s.bodyweight.length) s.bodyweight = [built.bodyweight]
      })
      playAppleSuccessChime()
      navigate('/challenge', { replace: true })
      return
    }
    if (!emailValid) {
      setCheckoutError(t('emailInvalidMsg'))
      return
    }
    if (!renewalConsent) {
      setCheckoutError(t('consentErrorMsg'))
      return
    }
    setIsSubmitting(true)
    setCheckoutError('')
    clarityVirtualPage('/checkout-iniciado')
    clarityEvent('checkout_iniciado')
    track('InitiateCheckout', { value: TRIAL_PRICE, currency: 'EUR', content_name: 'Pulse30 ' + selectedPlan, content_ids: [selectedPlan], content_type: 'product', num_items: 1 })
    try {
      const res = await startCheckout({
        email: customerEmail.trim(),
        name: customerName.trim(),
        plan: selectedPlan,
        lang: currentLang,
        invite: inviteInfo?.valid ? inviteCode : '',
        promoDiscountPct: activeScratchPct,
        promoCode: activeScratchPct > 0 ? dynamicPromoCode : '',
        branch,
        quiz: quizAnswers()
      })
      if (res && typeof res === 'object' && res.clientSecret) {
        setCheckoutClientSecret(res.clientSecret)
        setIsSubmitting(false)
        return
      }
      if (res && typeof res === 'object' && res.url) {
        window.location.href = res.url
        return
      }
      if (typeof res === 'string' && res) {
        window.location.href = res
        return
      }
      throw new Error('checkout_unavailable')
    } catch (e) {
      setCheckoutError(checkoutErrorMessage(e, currentLang))
      setIsSubmitting(false)
    }
  }

  const formatTimer = sec => {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  const firstNameClean = customerName.trim().split(/\s+/)[0] || ''
  const effectivePct = inviteInfo?.valid && inviteInfo.discountPct > 0 ? inviteInfo.discountPct : activeScratchPct
  const discPrice = base => (effectivePct > 0 ? +(base * (1 - effectivePct / 100)).toFixed(2) : base)
  const beforeImg = gender === 'female' ? '/gyn/female_before.webp' : '/gyn/military_hero_before.webp'
  const afterImg = gender === 'female' ? '/gyn/female_after.webp' : '/gyn/military_hero_after.webp'

  return (
    <div className={`quiz-wrapper mobile-step-view ${screen === 23 ? 'allow-scroll' : ''}`}>
      {/* ================= ULTRA-SLEEK STICKY QUIZ HEADER ================= */}
      <header className="quiz-header-mobile">
        <div className="mobile-hdr-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {screen > 1 && (
              <button
                type="button"
                className="iconbtn"
                style={{ width: 32, height: 32, padding: 0, border: 'none', background: 'transparent', cursor: 'pointer' }}
                onClick={() => {
                  if (screen === 14 && healthStep === 'conditions') { setHealthStep('injuries'); return }
                  if (screen === 23 && inviteInfo?.valid) { setScreen(21); return }
                  setScreen(s => Math.max(1, s - 1))
                }}
                title={t('backBtn')}
                aria-label={t('backBtn')}
              >
                <Icon name="chevronLeft" />
              </button>
            )}
            <div className="quiz-brand-mini">
              <span className="brand-dot" />
              <span className="brand-text">{t('challengeTitle')}</span>
            </div>
          </div>

          <div className="mobile-hdr-right">
            <span className="quiz-step-indicator">{`${screen} / ${TOTAL_SCREENS}`}</span>

            <div className="quiz-lang-dropdown-wrapper">
              <button
                type="button"
                className={`btn-lang-trigger ${langMenuOpen ? 'is-open' : ''}`}
                onClick={() => { playAppleClick(); setLangMenuOpen(o => !o) }}
                title={langUI.title}
                aria-label={langUI.title}
                aria-haspopup="dialog"
                aria-expanded={langMenuOpen}
              >
                <LangFlag code={currentLang} size={20} className="lang-pill-flag" />
                <span className="lang-code-pill">{currentLang.toUpperCase()}</span>
                <svg className="lang-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {/* Rendered into <body>: the blurred header would otherwise trap a fixed sheet inside it */}
              {langMenuOpen && createPortal(
                <div className="q-lang-layer" role="dialog" aria-modal="true" aria-label={langUI.title}>
                  <div className="q-lang-scrim" onClick={() => setLangMenuOpen(false)} />
                  <div className="q-lang-sheet">
                    <div className="q-lang-grab" aria-hidden="true" />
                    <div className="q-lang-head">
                      <span className="q-lang-title">{langUI.title}</span>
                      <button type="button" className="q-lang-close" aria-label={langUI.close} onClick={() => setLangMenuOpen(false)}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                      </button>
                    </div>
                    <div className="q-lang-list">
                      {LANG_OPTIONS.map(item => {
                        const on = currentLang === item.code
                        const sub = langUI.names[item.code]
                        return (
                          <button
                            key={item.code}
                            type="button"
                            className={`q-lang-row ${on ? 'on' : ''}`}
                            aria-pressed={on}
                            lang={item.code}
                            onClick={() => {
                              playApplePop()
                              changeLanguage(item.code)
                              setLangMenuOpen(false)
                            }}
                          >
                            <LangFlag code={item.code} size={34} className="q-lang-flag" />
                            <span className="q-lang-names">
                              <b>{item.label}</b>
                              {sub && sub !== item.label && <small>{sub}</small>}
                            </span>
                            <span className="q-lang-tick" aria-hidden="true">
                              {on && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>,
                document.body
              )}
            </div>
          </div>
        </div>

        <div className="quiz-progress-bar-wrap" role="progressbar" aria-valuenow={screen} aria-valuemin={1} aria-valuemax={TOTAL_SCREENS}>
          <div className="quiz-progress-bar" style={{ width: `${Math.min(100, (screen / TOTAL_SCREENS) * 100)}%` }} />
        </div>

        {inviteInfo?.valid && !alreadyPaid && (
          <div className="p30-invite-banner">
            <Gift size={15} style={{ flexShrink: 0 }} />
            <span>
              {inviteInfo.inviterName ? `${inviteInfo.inviterName}: ` : (inviteInfo.label ? `${inviteInfo.label}: ` : 'VIP: ')}
              <strong>{inviteInfo.trialDays}d · {fmtEur(0, currentLang)}</strong>
              {inviteInfo.discountPct > 0 ? ` + ${inviteInfo.discountPct}% OFF` : ''}
            </span>
          </div>
        )}
      </header>

      {/* ================= MAIN QUIZ CONTAINER ================= */}
      <main className="quiz-mobile-body">
        {screen === 1 && (
          <div className="quiz-live-social-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <Flame size={14} color="var(--q-acc)" />
            <span>{isMilitary ? t('s1GenderMilitaryBadge') : t('s1GenderBadge')}</span>
          </div>
        )}
        {screen === 2 && urlGender && (
          <div className="quiz-live-social-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <Flame size={14} color="var(--q-acc)" />
            <span>{isMilitary ? t('s0MilitaryBadge') : t('s0AgeBadge')}</span>
          </div>
        )}

        {/* ================= SCREEN 1: ZERO-FRICTION VISUAL GENDER GATE ================= */}
        {screen === 1 && (
          <div className="mobile-quiz-card vfade">
            <h1 className="quiz-mobile-title">{isMilitary ? t('s1GenderMilitaryTitle') : t('s1GenderTitle')}</h1>
            <p className="quiz-mobile-sub">{t('s1GenderSub')}</p>

            <div className="p30-gender-grid">
              {[
                {
                  id: 'male',
                  label: t('genderMaleCard'),
                  img: '/gyn/gender_male.webp',
                  onSelect: () => {
                    setGender('male')
                    setGenderChosen(true)
                    setHeight(178)
                    setCurrentWeight(82)
                    setTargetWeight(75)
                    setBodyType('meso')
                    setTargetZones(['abs', 'arms', 'back'])
                  }
                },
                {
                  id: 'female',
                  label: t('genderFemaleCard'),
                  img: '/gyn/gender_female.webp',
                  onSelect: () => {
                    setGender('female')
                    setGenderChosen(true)
                    setHeight(165)
                    setCurrentWeight(68)
                    setTargetWeight(60)
                    setBodyType('pear')
                    setTargetZones(['abs', 'glutes'])
                  }
                }
              ].map(card => (
                <button
                  key={card.id}
                  type="button"
                  className={`p30-gender-card ${genderChosen && gender === card.id ? 'is-selected' : ''}`}
                  onClick={() => {
                    playApplePop()
                    card.onSelect()
                    setScreen(2)
                  }}
                >
                  <img src={card.img} alt={card.label} className="p30-gender-img" width="180" height="240" fetchPriority="high" />
                  <span className="p30-gender-bar">
                    <strong>{card.label}</strong>
                    <Icon name="chevronRight" />
                  </span>
                </button>
              ))}
            </div>

            <div style={{ textAlign: 'center', marginTop: 14 }}>
              <button
                type="button"
                onClick={() => navigate(alreadyPaid && S.challenge ? '/challenge' : '/entrar')}
                style={{ background: 'none', border: 'none', color: 'var(--q-muted)', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }}
              >
                {t('loginLink')}
              </button>
            </div>
          </div>
        )}

        {screen === 1 && (
          <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--q-muted)', margin: '14px 0 8px', lineHeight: 1.6 }}>
            {t('termsAcceptPrefix')}{' '}
            <button type="button" onClick={() => { setLegalTab('terms'); setLegalModalOpen(true) }} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--q-acc)', textDecoration: 'underline', fontSize: 12, cursor: 'pointer' }}>{t('termsWord')}</button>
            {' '}{t('andThe')}{' '}
            <button type="button" onClick={() => { setLegalTab('privacy'); setLegalModalOpen(true) }} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--q-acc)', textDecoration: 'underline', fontSize: 12, cursor: 'pointer' }}>{t('privacyWord')}</button>.
            {' '}{t('nonMedicalNote')}
          </p>
        )}

        {/* ================= SCREEN 2: GENDER-MATCHED 4-CARD VISUAL AGE GATE ================= */}
        {screen === 2 && (() => {
          const agePrefix = gender === 'male' ? 'male' : 'female'
          return (
            <>
              <div className="mobile-quiz-card vfade">
                <h1 className="quiz-mobile-title">{isMilitary ? t('s0MilitaryTitle') : t('s0AgeTitle')}</h1>
                <p className="quiz-mobile-sub">{isMilitary ? t('s0MilitarySub') : t('s0AgeSub')}</p>

                <div className="p30-age-grid">
                  {[
                    { id: '18-29', ageVal: 24, label: t('age1829'), img: `/gyn/${agePrefix}_18_29.webp` },
                    { id: '30-39', ageVal: 35, label: t('age3039'), img: `/gyn/${agePrefix}_30_39.webp` },
                    { id: '40-49', ageVal: 44, label: t('age4049'), img: `/gyn/${agePrefix}_40_49.webp` },
                    { id: '50+', ageVal: 55, label: t('age50plus'), img: `/gyn/${agePrefix}_50_plus.webp` }
                  ].map(card => (
                    <button
                      key={card.id}
                      type="button"
                      className={`p30-age-card ${ageBracket === card.id ? 'is-selected' : ''}`}
                      onClick={() => {
                        playApplePop()
                        setAgeBracket(card.id)
                        setAge(card.ageVal)
                        setScreen(3)
                      }}
                    >
                      <img src={card.img} alt={card.label} className="p30-age-img" width="180" height="220" />
                      <span className="p30-age-bar">
                        <strong>{card.label}</strong>
                        <Icon name="chevronRight" />
                      </span>
                    </button>
                  ))}
                </div>

                {urlGender && (
                  <div style={{ textAlign: 'center', marginTop: 14 }}>
                    <button
                      type="button"
                      onClick={() => navigate(alreadyPaid && S.challenge ? '/challenge' : '/entrar')}
                      style={{ background: 'none', border: 'none', color: 'var(--q-muted)', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }}
                    >
                      {t('loginLink')}
                    </button>
                  </div>
                )}
              </div>

              {urlGender && (
                <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--q-muted)', margin: '14px 0 8px', lineHeight: 1.6 }}>
                  {t('termsAcceptPrefix')}{' '}
                  <button type="button" onClick={() => { setLegalTab('terms'); setLegalModalOpen(true) }} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--q-acc)', textDecoration: 'underline', fontSize: 12, cursor: 'pointer' }}>{t('termsWord')}</button>
                  {' '}{t('andThe')}{' '}
                  <button type="button" onClick={() => { setLegalTab('privacy'); setLegalModalOpen(true) }} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--q-acc)', textDecoration: 'underline', fontSize: 12, cursor: 'pointer' }}>{t('privacyWord')}</button>.
                  {' '}{t('nonMedicalNote')}
                </p>
              )}
            </>
          )
        })()}

        {/* ================= SCREEN 3: PRIMARY GOAL ================= */}
        {screen === 3 && (
          <div className="mobile-quiz-card vfade">
            <h1 className="quiz-mobile-title">{t('s0Title')}</h1>
            <p className="quiz-mobile-sub">{t('s0Sub')}</p>

            <div className="quiz-mobile-options-stack">
              {[
                { id: 'burn', icon: QI.FatBurn, title: t('s0GoalBurn'), desc: t('s0GoalBurnDesc') },
                { id: 'muscle', icon: QI.Muscle, title: t('s0GoalMuscle'), desc: t('s0GoalMuscleDesc') },
                { id: 'tone', icon: QI.Tone, title: t('s0GoalTone'), desc: t('s0GoalToneDesc') },
                { id: 'mobility', icon: QI.Mobility, title: t('s0GoalMobility'), desc: t('s0GoalMobilityDesc') }
              ].map(opt => {
                const IconComp = opt.icon
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`quiz-big-card ${goal === opt.id ? 'selected' : ''}`}
                    onClick={() => {
                      playApplePop()
                      setGoal(opt.id)
                      if (opt.id === 'muscle') setTargetWeight(currentWeight + (gender === 'female' ? 3 : 4))
                      else if (opt.id === 'burn') setTargetWeight(Math.max(minTargetWeight, currentWeight - (gender === 'female' ? 8 : 7)))
                      else if (opt.id === 'mobility') { setTargetWeight(currentWeight); setImpactPreference('low_impact') }
                      else setTargetWeight(currentWeight)
                      setScreen(4)
                    }}
                  >
                    <div className="card-svg-circle"><IconComp size={28} color="var(--q-sand)" /></div>
                    <div className="big-card-text">
                      <h3>{opt.title}</h3>
                      <p>{opt.desc}</p>
                    </div>
                    <Icon name="chevronRight" />
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* ================= SCREEN 4: HEIGHT ================= */}
        {screen === 4 && (
          <div className="mobile-quiz-card vfade" data-clarity-mask="true">
            <h1 className="quiz-mobile-title">{t('s3Title')}</h1>
            <p className="quiz-mobile-sub">{t('s3Sub')}</p>
            <div className="single-metric-selector">
              <div className="display-giant-val">{height} <small>{t('cm')}</small></div>
              <div className="stepper-giant-row">
                <button type="button" onClick={() => setHeight(h => Math.max(130, h - 1))}>-</button>
                <input type="range" min="140" max="210" value={height} onChange={e => setHeight(+e.target.value)} className="mobile-slider" />
                <button type="button" onClick={() => setHeight(h => Math.min(220, h + 1))}>+</button>
              </div>
            </div>
            <button type="button" className="quiz-btn-mobile-next" onClick={() => setScreen(5)}>
              {t('continueBtn')} <Icon name="chevronRight" />
            </button>
          </div>
        )}

        {/* ================= SCREEN 5: CURRENT WEIGHT ================= */}
        {screen === 5 && (
          <div className="mobile-quiz-card vfade" data-clarity-mask="true">
            <h1 className="quiz-mobile-title">{t('s4Title')}</h1>
            <p className="quiz-mobile-sub">{t('s4Sub')}</p>
            <div className="single-metric-selector">
              <div className="display-giant-val">{currentWeight} <small>{t('kg')}</small></div>
              <div className="stepper-giant-row">
                <button type="button" onClick={() => setCurrentWeight(w => Math.max(40, +(w - 0.5).toFixed(1)))}>-</button>
                <input type="range" min="45" max="160" step="0.5" value={currentWeight} onChange={e => setCurrentWeight(+e.target.value)} className="mobile-slider" />
                <button type="button" onClick={() => setCurrentWeight(w => Math.min(200, +(w + 0.5).toFixed(1)))}>+</button>
              </div>
            </div>
            <button type="button" className="quiz-btn-mobile-next" onClick={() => setScreen(6)}>
              {t('continueBtn')} <Icon name="chevronRight" />
            </button>
          </div>
        )}

        {/* ================= SCREEN 6: TARGET WEIGHT ================= */}
        {screen === 6 && (
          <div className="mobile-quiz-card vfade" data-clarity-mask="true">
            <h1 className="quiz-mobile-title">{t('s5Title')}</h1>
            <p className="quiz-mobile-sub">{t('s5Sub')}</p>
            <div className="single-metric-selector target-highlight">
              <div className="display-giant-val accent-blue">{targetWeight} <small>{t('kg')}</small></div>
              <div className="target-diff-pill">
                {targetWeight > currentWeight
                  ? t('s5GainPill', (targetWeight - currentWeight).toFixed(1))
                  : targetWeight < currentWeight
                    ? t('s5DiffPill', (currentWeight - targetWeight).toFixed(1))
                    : t('s5MaintainPill')}
              </div>
              <div className="stepper-giant-row">
                <button type="button" onClick={() => setTargetWeight(w => Math.max(minTargetWeight, +(w - 0.5).toFixed(1)))}>-</button>
                <input type="range" min={minTargetWeight} max="140" step="0.5" value={targetWeight} onChange={e => setTargetWeight(+e.target.value)} className="mobile-slider" />
                <button type="button" onClick={() => setTargetWeight(w => Math.min(160, +(w + 0.5).toFixed(1)))}>+</button>
              </div>
            </div>
            <button type="button" className="quiz-btn-mobile-next" onClick={() => setScreen(7)}>
              {t('continueBtn')} <Icon name="chevronRight" />
            </button>
          </div>
        )}

        {/* ================= SCREEN 7: BIOMETRIC DIAGNOSTIC REVEAL ================= */}
        {screen === 7 && (
          <div className="mobile-quiz-card vfade" data-clarity-mask="true">
            {!showDiagnostic1 ? (
              <div className="mini-calc-anim-box">
                <div className="clean-calc-spinner" />
                <h2 className="quiz-mobile-title" style={{ fontSize: 18 }}>{t('s6Prog1')}</h2>
                <div className="mini-calc-bar"><div className="mini-calc-fill" style={{ width: `${miniCalc1Progress}%` }} /></div>
                <p className="calc-ticker-text">{miniCalc1Progress < 50 ? t('s6Prog2') : t('s6Prog3')}</p>
              </div>
            ) : (
              <div className="diagnostic-reveal-box vfade">
                <div className="diag-badge-top">{t('s6Badge')}</div>
                <h1 className="quiz-mobile-title">{t('s6Title')}</h1>
                <div className="diag-visual-charts">
                  <div className="chart-bar-card">
                    <div className="chart-bar-header">
                      <span>{t('s6BmiTitle')}</span>
                      <strong style={{ color: healthMetrics.imcColor }}>{healthMetrics.imc} ({txFor(currentLang, healthMetrics.imcCategory)})</strong>
                    </div>
                    <div className="imc-scale-bar">
                      <div className="imc-scale-seg normal" />
                      <div className="imc-scale-seg over" />
                      <div className="imc-scale-seg obese" />
                      <div className="imc-pointer" style={{ left: `${Math.min(95, Math.max(5, ((healthMetrics.imc - 15) / 25) * 100))}%` }} />
                    </div>
                    <div className="chart-sub-note">{t('s6BmiTarget')} <strong className="accent-blue">{healthMetrics.targetImc}</strong></div>
                  </div>
                  <div className="chart-grid-2">
                    <div className="stat-square">
                      <span className="stat-sq-lbl">{t('s6BmrLabel')}</span>
                      <strong className="stat-sq-val">{healthMetrics.bmr} kcal</strong>
                      <small>{t('s6BmrSub')}</small>
                    </div>
                    <div className="stat-square highlight">
                      <span className="stat-sq-lbl">{t('s6WorkoutBurnLabel')}</span>
                      <strong className="stat-sq-val accent">~{healthMetrics.calBurnPerWorkout} kcal</strong>
                      <small>{t('s6WorkoutBurnSub')}</small>
                    </div>
                  </div>
                </div>
                <button type="button" className="quiz-btn-mobile-next" onClick={() => setScreen(8)}>
                  {t('s6NextBtn')} <Icon name="chevronRight" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* ================= SCREEN 8: BODY SHAPE ================= */}
        {screen === 8 && (
          <div className="mobile-quiz-card vfade" data-clarity-mask="true">
            <h1 className="quiz-mobile-title">{t('s7Title')}</h1>
            <p className="quiz-mobile-sub">{t('s7Sub')}</p>
            <div className="quiz-mobile-options-stack">
              {(gender === 'female' ? [
                { id: 'apple', icon: QI.BodyApple, title: t('s7AppleTitle'), desc: t('s7AppleDesc') },
                { id: 'pear', icon: QI.BodyPear, title: t('s7PearTitle'), desc: t('s7PearDesc') },
                { id: 'hourglass', icon: QI.BodyHourglass, title: t('s7HourglassTitle'), desc: t('s7HourglassDesc') },
                { id: 'rectangle', icon: QI.BodyRectangle, title: t('s7RectangleTitle'), desc: t('s7RectangleDesc') }
              ] : [
                { id: 'endo', icon: QI.BodyEndo, title: t('s7EndoTitle'), desc: t('s7EndoDesc') },
                { id: 'meso', icon: QI.BodyMeso, title: t('s7MesoTitle'), desc: t('s7MesoDesc') },
                { id: 'ecto', icon: QI.BodyEcto, title: t('s7EctoTitle'), desc: t('s7EctoDesc') }
              ]).map(item => {
                const IconComp = item.icon
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`quiz-select-card ${bodyType === item.id ? 'selected' : ''}`}
                    onClick={() => { playApplePop(); setBodyType(item.id); setScreen(9) }}
                  >
                    <div className="opt-svg-icon" style={{ width: 42, height: 42, borderRadius: '50%', background: 'var(--q-acc-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <IconComp size={26} color="var(--q-sand)" />
                    </div>
                    <div className="opt-txt"><h3>{item.title}</h3><p>{item.desc}</p></div>
                    <div className="opt-check" />
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* ================= SCREEN 9: INTERACTIVE BODY MAP ================= */}
        {screen === 9 && (
          <div className="mobile-quiz-card vfade" data-clarity-mask="true">
            <h1 className="quiz-mobile-title">{t('s8Title')}</h1>
            <p className="quiz-mobile-sub">{t('s8Sub')}</p>
            <div className="isolated-bodymap-box">
              <div className="bodymap-inner-frame">
                <BodyMap body={gender === 'female' ? 'female' : 'male'} load={bodyLoad} onMuscle={onMuscleClick} className="tappable" />
              </div>
              <div className="bodymap-caption-pill">
                {t('s8SelectedPill')} <strong>{targetZones.map(z => ZONE_PREVIEW_LABEL[z] || z).join(' + ')}</strong>
              </div>
            </div>
            <div className="quiz-zones-fixed-grid">
              {[
                { id: 'abs', label: t('s8Abs'), icon: QI.ZoneAbs },
                { id: 'glutes', label: t('s8Glutes'), icon: QI.ZoneGlutes },
                { id: 'legs', label: t('s8Legs'), icon: QI.ZoneLegs },
                { id: 'arms', label: t('s8Arms'), icon: QI.ZoneArms },
                { id: 'back', label: t('s8Back'), icon: QI.ZoneBack }
              ].map((z, idx) => {
                const IconComp = z.icon
                const isSelected = targetZones.includes(z.id)
                return (
                  <button
                    key={z.id}
                    type="button"
                    className={`quiz-zone-grid-btn ${isSelected ? 'active' : ''}`}
                    onClick={() => toggleZone(z.id)}
                    style={idx === 4 ? { gridColumn: 'span 2' } : {}}
                  >
                    <div className="quiz-zone-left">
                      <div className="quiz-zone-icon-box"><IconComp size={24} color={isSelected ? 'var(--q-text)' : 'var(--q-sand)'} /></div>
                      <span>{z.label}</span>
                    </div>
                    <div className={`quiz-zone-check ${isSelected ? 'checked' : ''}`}>
                      {isSelected ? <Check size={12} strokeWidth={3} color="#1A0C03" /> : null}
                    </div>
                  </button>
                )
              })}
            </div>
            <button type="button" className="quiz-btn-mobile-next" onClick={() => setScreen(10)}>
              {t('s8NextBtn')} <Icon name="chevronRight" />
            </button>
          </div>
        )}

        {/* ================= SCREEN 10: EXERCISE PREVIEW ================= */}
        {screen === 10 && (
          <div className="mobile-quiz-card vfade">
            <h1 className="quiz-mobile-title">{t('s9Title')}</h1>
            <p className="quiz-mobile-sub">{t('s9Sub')}</p>
            <div className="quiz-gifs-vertical-stack">
              {activeExercises.map(ex => {
                const fullEx = exOr(ex.id)
                return (
                  <div key={ex.zone} className="gif-preview-card">
                    <div className="gif-card-media">
                      <img src={gifSrc(fullEx)} alt={previewName(ex)} loading="lazy" onError={e => { e.target.src = imgSrc(fullEx) }} />
                      <span className="gif-tag-reps">{planRepsText(ex.reps, currentLang)}</span>
                    </div>
                    <div className="gif-card-info">
                      <span style={{ display: 'inline-block', fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--q-sand)', marginBottom: 2 }}>{ZONE_PREVIEW_LABEL[ex.zone]}</span>
                      <h4>{previewName(ex)}</h4>
                      <p>{txFor(currentLang, ex.benefit)}</p>
                    </div>
                  </div>
                )
              })}
            </div>
            <p style={{ textAlign: 'center', fontSize: 13.5, color: 'var(--q-muted)', margin: '4px 0 12px' }}>
              {t('previewCountNote', planExerciseCount)}
            </p>
            <button type="button" className="quiz-btn-mobile-next" onClick={() => setScreen(11)}>
              {t('continueBtn')} <Icon name="chevronRight" />
            </button>
          </div>
        )}

        {/* ================= SCREEN 11: ENERGY DIP ================= */}
        {screen === 11 && (
          <div className="mobile-quiz-card vfade" data-clarity-mask="true">
            <h1 className="quiz-mobile-title">{t('s10Title')}</h1>
            <p className="quiz-mobile-sub">{t('s10Sub')}</p>
            <div className="quiz-mobile-options-stack">
              {[
                { id: 'often', icon: QI.EnergyLow, title: t('s10Often'), desc: t('s10OftenDesc') },
                { id: 'sometimes', icon: QI.EnergyMid, title: t('s10Sometimes'), desc: t('s10SometimesDesc') },
                { id: 'rare', icon: QI.EnergyFull, title: t('s10Rare'), desc: t('s10RareDesc') }
              ].map(opt => {
                const IconComp = opt.icon
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`quiz-select-card ${energyDip === opt.id ? 'selected' : ''}`}
                    onClick={() => { playApplePop(); setEnergyDip(opt.id); setScreen(12) }}
                  >
                    <div className="opt-svg-icon" style={{ width: 42, height: 42, borderRadius: '50%', background: 'var(--q-acc-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <IconComp size={26} color="var(--q-sand)" />
                    </div>
                    <div className="opt-txt"><h3>{opt.title}</h3><p>{opt.desc}</p></div>
                    <div className="opt-check" />
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* ================= SCREEN 12: SPECIAL MOTIVATION (YEAR-END FIRST!) ================= */}
        {screen === 12 && (
          <div className="mobile-quiz-card vfade">
            <h1 className="quiz-mobile-title">{t('s11Title')}</h1>
            <p className="quiz-mobile-sub">{t('s11Sub')}</p>
            <div className="quiz-mobile-options-stack">
              {[
                { id: 'yearend', icon: QI.YearEnd, title: t('s11YearEnd') },
                { id: 'self', icon: QI.Mirror, title: t('s11Self') },
                { id: 'vacation', icon: QI.Beach, title: t('s11Vacation') },
                { id: 'party', icon: QI.Celebrate, title: t('s11Party') },
                { id: 'birthday', icon: QI.Cake, title: t('s11Birthday') }
              ].map(opt => {
                const IconComp = opt.icon
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`quiz-select-card ${specialEvent === opt.id ? 'selected' : ''}`}
                    onClick={() => { playApplePop(); setSpecialEvent(opt.id); setScreen(13) }}
                  >
                    <div className="opt-svg-icon" style={{ width: 42, height: 42, borderRadius: '50%', background: 'var(--q-acc-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <IconComp size={26} color="var(--q-sand)" />
                    </div>
                    <div className="opt-txt"><h3>{opt.title}</h3></div>
                    <div className="opt-check" />
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* ================= SCREEN 13: LEVEL & DAILY TIME ================= */}
        {screen === 13 && (
          <div className="mobile-quiz-card vfade">
            <h1 className="quiz-mobile-title">{t('levelTitle')}</h1>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, margin: '10px 0 22px' }}>
              {[['sedentary', t('levelBeg')], ['light', t('levelMid')], ['active', t('levelAdv')]].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => { playApplePop(); setActivityLevel(id) }}
                  style={{
                    minHeight: 56, padding: '8px 6px', borderRadius: 12, fontSize: 13, fontWeight: 700, cursor: 'pointer', lineHeight: 1.25,
                    border: activityLevel === id ? '1.5px solid var(--q-acc)' : '1px solid var(--q-line-2)',
                    background: activityLevel === id ? 'var(--q-acc-soft)' : 'var(--q-card)',
                    color: activityLevel === id ? 'var(--q-acc-2)' : 'var(--q-text-2)'
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <h2 className="quiz-mobile-title" style={{ fontSize: 20 }}>{t('s12Title')}</h2>
            <p className="quiz-mobile-sub">{t('s12Sub')}</p>

            <div className="quiz-mobile-options-stack">
              {[
                { val: 15, icon: QI.Timer15, title: t('s12T15'), desc: t('s12T15Desc') },
                { val: 20, icon: QI.Timer20, title: t('s12T20'), desc: t('s12T20Desc') },
                { val: 30, icon: QI.Timer30, title: t('s12T30'), desc: t('s12T30Desc') }
              ].map(opt => {
                const IconComp = opt.icon
                return (
                  <button
                    key={opt.val}
                    type="button"
                    className={`quiz-select-card ${dailyTime === opt.val ? 'selected' : ''}`}
                    onClick={() => { playApplePop(); setDailyTime(opt.val); setScreen(14) }}
                  >
                    <div className="opt-svg-icon" style={{ width: 42, height: 42, borderRadius: '50%', background: 'var(--q-acc-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <IconComp size={26} color="var(--q-sand)" />
                    </div>
                    <div className="opt-txt"><h3>{opt.title}</h3><p>{opt.desc}</p></div>
                    <div className="opt-check" />
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* ================= SCREEN 14a: INJURIES ================= */}
        {screen === 14 && healthStep === 'injuries' && (
          <div className="mobile-quiz-card vfade" data-clarity-mask="true">
            <h1 className="quiz-mobile-title">{t('injTitle')}</h1>
            <p className="quiz-mobile-sub">{t('injSub')}</p>
            <div className="quiz-mobile-options-stack">
              {[
                { id: 'none', icon: QI.NoInjury, title: t('injNone'), desc: t('injNoneDesc') },
                { id: 'knee', icon: QI.Knee, title: t('injKnee'), desc: t('injKneeDesc') },
                { id: 'lower_back', icon: QI.LowerBack, title: t('injBack'), desc: t('injBackDesc') },
                { id: 'shoulder', icon: QI.Shoulder, title: t('injShoulder'), desc: t('injShoulderDesc') },
                { id: 'wrist', icon: QI.Wrist, title: t('injWrist'), desc: t('injWristDesc') }
              ].map(opt => {
                const IconComp = opt.icon
                const isSelected = opt.id === 'none' ? injuries.length === 0 : injuries.includes(opt.id)
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`quiz-select-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => {
                      playApplePop()
                      if (opt.id === 'none') {
                        setInjuries([])
                        setImpactPreference('high_impact')
                        setHealthStep('conditions')
                      } else {
                        setInjuries(prev => (prev.includes(opt.id) ? prev.filter(x => x !== opt.id) : [...prev, opt.id]))
                        setImpactPreference('low_impact')
                      }
                    }}
                  >
                    <div className="opt-svg-icon" style={{ width: 42, height: 42, borderRadius: '50%', background: 'var(--q-acc-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <IconComp size={26} color="var(--q-sand)" />
                    </div>
                    <div className="opt-txt"><h3>{opt.title}</h3><p>{opt.desc}</p></div>
                    <div className="opt-check" />
                  </button>
                )
              })}
            </div>
            {injuries.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <button type="button" className="quiz-btn-mobile-next" onClick={() => { playAppleClick(); setHealthStep('conditions') }}>
                  <span>{t('injContinueBtn', injuries.length)}</span> <Icon name="chevronRight" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* ================= SCREEN 14b: HEALTH SCREENING ================= */}
        {screen === 14 && healthStep === 'conditions' && (() => {
          const COND_MAP = {
            pt: [['escoliose', 'Escoliose'], ['hernia', 'Hérnia discal'], ['hipertensao', 'Tensão alta'], ['cardiaca', 'Coração'], ['gravidez', 'Gravidez'], ['posparto', 'Pós-parto (<3m)'], ['diastase', 'Diástase'], ['osteoporose', 'Osteoporose'], ['artrose', 'Artrose'], ['asma', 'Asma'], ['diabetes', 'Diabetes']],
            en: [['escoliose', 'Scoliosis'], ['hernia', 'Herniated disc'], ['hipertensao', 'High blood pressure'], ['cardiaca', 'Heart condition'], ['gravidez', 'Pregnant'], ['posparto', 'Postpartum (<3m)'], ['diastase', 'Diastasis'], ['osteoporose', 'Osteoporosis'], ['artrose', 'Osteoarthritis'], ['asma', 'Asthma'], ['diabetes', 'Diabetes']],
            fr: [['escoliose', 'Scoliose'], ['hernia', 'Hernie discale'], ['hipertensao', 'Hypertension'], ['cardiaca', 'Problème cardiaque'], ['gravidez', 'Grossesse'], ['posparto', 'Post-partum (<3m)'], ['diastase', 'Diastasis'], ['osteoporose', 'Ostéoporose'], ['artrose', 'Arthrose'], ['asma', 'Asthme'], ['diabetes', 'Diabète']],
            pl: [['escoliose', 'Skolioza'], ['hernia', 'Przepuklina / rwa'], ['hipertensao', 'Nadciśnienie'], ['cardiaca', 'Problemy z sercem'], ['gravidez', 'Ciąża'], ['posparto', 'Połóg (<3 mies.)'], ['diastase', 'Rozejście brzucha'], ['osteoporose', 'Osteoporoza'], ['artrose', 'Zwyrodnienie stawów'], ['asma', 'Astma'], ['diabetes', 'Cukrzyca']],
            es: [['escoliose', 'Escoliosis'], ['hernia', 'Hernia discal'], ['hipertensao', 'Hipertensión'], ['cardiaca', 'Corazón'], ['gravidez', 'Embarazo'], ['posparto', 'Posparto (<3m)'], ['diastase', 'Diástasis'], ['osteoporose', 'Osteoporosis'], ['artrose', 'Artrosis'], ['asma', 'Asma'], ['diabetes', 'Diabetes']]
          }
          const CONDITION_OPTIONS = (COND_MAP[currentLang] || COND_MAP.pt)
            .filter(([id]) => gender === 'female' || (id !== 'gravidez' && id !== 'posparto' && id !== 'diastase'))
          const redFlag = parq.chest || parq.faint || parq.doctorNo
          const needsDoctor = conditions.some(c => NEEDS_DOCTOR.includes(c))
          const canGo = healthConsent && (!redFlag || doctorOk) && (!needsDoctor || doctorOk)
          const toggle = id => setConditions(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
          const box = { display: 'flex', gap: 10, alignItems: 'flex-start', textAlign: 'left', fontSize: 13.5, lineHeight: 1.45, color: 'var(--q-text-2)', cursor: 'pointer', margin: '10px 0' }
          return (
            <div className="mobile-quiz-card vfade" data-clarity-mask="true">
              <h1 className="quiz-mobile-title">{t('healthTitle')}</h1>
              <p className="quiz-mobile-sub">{t('healthSub')}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '12px 0 4px' }}>
                {CONDITION_OPTIONS.map(([id, label]) => {
                  const on = conditions.includes(id)
                  return (
                    <button key={id} type="button" onClick={() => { playApplePop(); toggle(id) }}
                      style={{ minHeight: 44, padding: '8px 14px', borderRadius: 999, border: on ? '1.5px solid var(--q-acc)' : '1px solid var(--q-line-2)', background: on ? 'var(--q-acc-soft)' : 'var(--q-card)', color: on ? 'var(--q-acc-2)' : 'var(--q-text-2)', fontSize: 13.5, fontWeight: 700, cursor: 'pointer' }}>
                      {on ? '✓ ' : ''}{label}
                    </button>
                  )
                })}
                <button type="button" onClick={() => setConditions([])}
                  style={{ minHeight: 44, padding: '8px 14px', borderRadius: 999, border: conditions.length === 0 ? '1.5px solid var(--q-acc)' : '1px solid var(--q-line-2)', background: conditions.length === 0 ? 'var(--q-acc-soft)' : 'var(--q-card)', color: 'var(--q-text-2)', fontSize: 13.5, fontWeight: 700, cursor: 'pointer' }}>
                  {conditions.length === 0 ? '✓ ' : ''}{t('healthNone')}
                </button>
              </div>

              <h3 style={{ fontSize: 15, margin: '18px 0 2px', color: 'var(--q-text)', textAlign: 'left' }}>{t('healthHonest')}</h3>
              {[['chest', t('parqChest')], ['faint', t('parqFaint')], ['doctorNo', t('parqDoctor')]].map(([k, label]) => (
                <label key={k} style={box}>
                  <input type="checkbox" checked={parq[k]} onChange={e => setParq(prev => ({ ...prev, [k]: e.target.checked }))} style={{ width: 20, height: 20, marginTop: 1, accentColor: 'var(--q-acc)', flexShrink: 0 }} />
                  <span>{label}</span>
                </label>
              ))}

              {redFlag && (
                <div role="alert" style={{ background: 'var(--q-danger-soft)', border: '1px solid var(--q-danger-line)', borderRadius: 12, padding: '12px 14px', color: 'var(--q-danger-text)', fontSize: 13.5, lineHeight: 1.5, textAlign: 'left', margin: '8px 0' }}>
                  {t('parqRedAlert')}
                </div>
              )}
              {!redFlag && needsDoctor && (
                <div style={{ background: 'var(--q-warn-soft)', border: '1px solid var(--q-warn-line)', borderRadius: 12, padding: '12px 14px', color: 'var(--q-warn-text)', fontSize: 13.5, lineHeight: 1.5, textAlign: 'left', margin: '8px 0' }}>
                  {t('parqYellowAlert')}
                </div>
              )}
              {(redFlag || needsDoctor) && (
                <label style={box}>
                  <input type="checkbox" checked={doctorOk} onChange={e => setDoctorOk(e.target.checked)} style={{ width: 20, height: 20, marginTop: 1, accentColor: 'var(--q-acc)', flexShrink: 0 }} />
                  <span>{t('parqDoctorOk')}</span>
                </label>
              )}

              <label style={{ ...box, background: 'var(--q-card-2)', border: '1px solid var(--q-line)', borderRadius: 12, padding: '12px 14px' }}>
                <input type="checkbox" checked={healthConsent} onChange={e => setHealthConsent(e.target.checked)} style={{ width: 20, height: 20, marginTop: 1, accentColor: 'var(--q-acc)', flexShrink: 0 }} />
                <span>{t('parqConsent')}</span>
              </label>

              <button type="button" className="quiz-btn-mobile-next" disabled={!canGo} style={{ opacity: canGo ? 1 : 0.5 }}
                onClick={() => { if (canGo) { playAppleClick(); setScreen(15) } }}>
                {t('continueBtn')} <Icon name="chevronRight" />
              </button>
              <button type="button" onClick={() => setHealthStep('injuries')}
                style={{ display: 'block', margin: '10px auto 0', background: 'none', border: 'none', color: 'var(--q-muted)', fontSize: 14, minHeight: 44, cursor: 'pointer' }}>
                {t('backToInjuries')}
              </button>
            </div>
          )
        })()}

        {/* ================= SCREEN 15: OBSTACLE ================= */}
        {screen === 15 && (
          <div className="mobile-quiz-card vfade">
            <h1 className="quiz-mobile-title">{t('s14Title')}</h1>
            <p className="quiz-mobile-sub">{t('s14Sub')}</p>
            <div className="quiz-mobile-options-stack">
              {[
                { id: 'time', icon: QI.NoTime, title: t('s14Time'), desc: t('s14TimeDesc') },
                { id: 'consistency', icon: QI.GiveUp, title: t('s14Consistency'), desc: t('s14ConsistencyDesc') },
                { id: 'yoyo', icon: QI.DontKnow, title: t('s14YoYo'), desc: t('s14YoYoDesc') },
                { id: 'cravings', icon: QI.Tired, title: t('s14Cravings'), desc: t('s14CravingsDesc') }
              ].map(opt => {
                const IconComp = opt.icon
                return (
                  <button key={opt.id} type="button" className={`quiz-select-card ${obstacle === opt.id ? 'selected' : ''}`}
                    onClick={() => { playApplePop(); setObstacle(opt.id); setScreen(16) }}>
                    <div className="opt-svg-icon" style={{ width: 42, height: 42, borderRadius: '50%', background: 'var(--q-acc-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <IconComp size={26} color="var(--q-sand)" />
                    </div>
                    <div className="opt-txt"><h3>{opt.title}</h3><p>{opt.desc}</p></div>
                    <div className="opt-check" />
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* ================= SCREEN 16: WATER ================= */}
        {screen === 16 && (
          <div className="mobile-quiz-card vfade" data-clarity-mask="true">
            <h1 className="quiz-mobile-title">{t('s15Title')}</h1>
            <p className="quiz-mobile-sub">{t('s15Sub')}</p>
            <div className="quiz-mobile-options-stack">
              {[
                { id: 'low', icon: QI.Water1, title: t('s15Low') },
                { id: 'med', icon: QI.Water2, title: t('s15Med') },
                { id: 'high', icon: QI.Water3, title: t('s15High') }
              ].map(opt => {
                const IconComp = opt.icon
                return (
                  <button key={opt.id} type="button" className={`quiz-select-card ${waterIntake === opt.id ? 'selected' : ''}`}
                    onClick={() => { playApplePop(); setWaterIntake(opt.id); setScreen(17) }}>
                    <div className="opt-svg-icon" style={{ width: 42, height: 42, borderRadius: '50%', background: 'var(--q-acc-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <IconComp size={26} color="var(--q-sand)" />
                    </div>
                    <div className="opt-txt"><h3>{opt.title}</h3></div>
                    <div className="opt-check" />
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* ================= SCREEN 17: SLEEP ================= */}
        {screen === 17 && (
          <div className="mobile-quiz-card vfade" data-clarity-mask="true">
            <h1 className="quiz-mobile-title">{t('s16Title')}</h1>
            <p className="quiz-mobile-sub">{t('s16Sub')}</p>
            <div className="quiz-mobile-options-stack">
              {[
                { id: 'poor', icon: QI.SleepPoor, title: t('s16Poor') },
                { id: 'fair', icon: QI.SleepFair, title: t('s16Fair') },
                { id: 'good', icon: QI.SleepGood, title: t('s16Good') }
              ].map(opt => {
                const IconComp = opt.icon
                return (
                  <button key={opt.id} type="button" className={`quiz-select-card ${sleepQuality === opt.id ? 'selected' : ''}`}
                    onClick={() => { playApplePop(); setSleepQuality(opt.id); setScreen(18) }}>
                    <div className="opt-svg-icon" style={{ width: 42, height: 42, borderRadius: '50%', background: 'var(--q-acc-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <IconComp size={26} color="var(--q-sand)" />
                    </div>
                    <div className="opt-txt"><h3>{opt.title}</h3></div>
                    <div className="opt-check" />
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* ================= SCREEN 18: FITNESS SCORE INTERSTITIAL (0-100) ================= */}
        {screen === 18 && (
          <div className="mobile-quiz-card vfade" data-clarity-mask="true">
            <div className="diag-badge-top">{t('scoreBadge')}</div>
            <h1 className="quiz-mobile-title">{t('scoreTitle', fitnessScore.total)}</h1>
            <p className="quiz-mobile-sub">
              {fitnessScore.levelKey === 'advanced'
                ? t('scoreLevelAdvanced')
                : fitnessScore.levelKey === 'intermediate'
                  ? t('scoreLevelIntermediate')
                  : t('scoreLevelBeginner')}
            </p>

            <div className="p30-score-card">
              <div className="p30-score-ring-row">
                <div className="p30-score-circle">
                  <strong>{fitnessScore.total}</strong>
                  <span>/ 100</span>
                </div>
                <div className="p30-score-arrow">→</div>
                <div className="p30-score-circle target">
                  <strong>{fitnessScore.projectedTotal}</strong>
                  <span>{t('goal30Label')}</span>
                </div>
              </div>

              <div className="p30-score-bars">
                {[
                  { label: t('scoreStrength'), val: fitnessScore.strength.score, max: fitnessScore.strength.max },
                  { label: t('scoreEndurance'), val: fitnessScore.endurance.score, max: fitnessScore.endurance.max },
                  { label: t('scoreConsistency'), val: fitnessScore.consistency.score, max: fitnessScore.consistency.max }
                ].map(bar => (
                  <div key={bar.label} className="p30-sbar-row">
                    <div className="p30-sbar-head">
                      <span>{bar.label}</span>
                      <strong>{bar.val} / {bar.max}</strong>
                    </div>
                    <div className="p30-sbar-track">
                      <div className="p30-sbar-fill" style={{ width: `${Math.round((bar.val / bar.max) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="p30-score-callout">
                <TrendingUp size={18} color="var(--q-acc)" style={{ flexShrink: 0 }} />
                <span>{t('scoreYearEndBox', dailyTime, fitnessScore.projectedTotal)}</span>
              </div>
            </div>

            <button type="button" className="quiz-btn-mobile-next" onClick={() => { playAppleClick(); setScreen(19) }}>
              {t('scoreNextBtn')} <Icon name="chevronRight" />
            </button>
          </div>
        )}

        {/* ================= SCREEN 19: FINAL PROCESSING ================= */}
        {screen === 19 && (
          <div className="mobile-quiz-card vfade">
            <div className="mini-calc-anim-box">
              <div className="clean-calc-spinner" />
              <h2 className="quiz-mobile-title" style={{ fontSize: 18 }}>{t('s17Title')}</h2>
              <div className="mini-calc-bar"><div className="mini-calc-fill" style={{ width: `${finalCalcProgress}%` }} /></div>
              <p className="calc-ticker-text">{finalCalcPhase}</p>
            </div>
          </div>
        )}

        {/* ================= SCREEN 20: PRE-PAYWALL EMAIL & NAME LEAD CAPTURE ================= */}
        {screen === 20 && (
          <div className="mobile-quiz-card vfade" data-clarity-mask="true">
            <div className="diag-badge-top">{t('emailGateBadge')}</div>
            <h1 className="quiz-mobile-title">{t('emailGateTitle')}</h1>
            <p className="quiz-mobile-sub">{t('emailGateSub')}</p>

            <form className="p30-lead-form" onSubmit={handleLeadCaptureSubmit} noValidate>
              <div className="p30-field">
                <label htmlFor="quiz-lead-email">
                  <Mail size={14} color="var(--q-acc)" /> {t('emailFieldLabel')} <span aria-hidden="true">*</span>
                </label>
                <input
                  ref={emailInputRef}
                  id="quiz-lead-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  required={!alreadyPaid}
                  placeholder={t('emailPlaceholder')}
                  value={customerEmail}
                  onChange={e => {
                    setCustomerEmail(e.target.value)
                    if (emailGateError) setEmailGateError('')
                  }}
                  aria-invalid={emailGateError ? 'true' : undefined}
                  aria-describedby={emailGateError ? 'quiz-lead-email-err' : 'quiz-lead-privacy'}
                  className="p30-input"
                />
                {emailGateError && (
                  <p id="quiz-lead-email-err" className="p30-field-err" role="alert">{emailGateError}</p>
                )}
              </div>

              <div className="p30-field">
                <label htmlFor="quiz-lead-name">
                  <User size={14} color="var(--q-acc)" /> {t('nameFieldLabel')}
                </label>
                <input
                  id="quiz-lead-name"
                  name="given_name"
                  type="text"
                  autoComplete="given-name"
                  enterKeyHint="done"
                  maxLength={40}
                  placeholder={t('namePlaceholder')}
                  value={customerName}
                  onChange={e => setCustomerName(e.target.value)}
                  className="p30-input"
                />
              </div>

              <label className="p30-optin-row">
                <input
                  type="checkbox"
                  checked={marketingOk}
                  onChange={e => setMarketingOk(e.target.checked)}
                />
                <span>{t('marketingOptIn')}</span>
              </label>

              <p id="quiz-lead-privacy" className="p30-privacy-hint">
                <Lock size={13} color="var(--q-acc)" style={{ flexShrink: 0 }} />
                <span>{t('emailPrivacyNote')}</span>
              </p>

              <button type="submit" className="quiz-btn-mobile-next" style={{ marginTop: 8 }}>
                {t('emailGateBtn')} <Icon name="chevronRight" />
              </button>
            </form>
          </div>
        )}

        {/* ================= SCREEN 21: PERSONALIZED PLAN REVEAL ================= */}
        {screen === 21 && (
          <div className="mobile-quiz-card vfade">
            <div className="diag-badge-top" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Sparkles size={12} color="var(--q-acc)" />
              <span>{t('s18Badge')}</span>
            </div>
            <h1 className="quiz-mobile-title">
              {firstNameClean
                ? t(isMilitary ? 'planReadyMilitaryNamed' : 'planReadyNamed', firstNameClean)
                : t('s18Title')}
            </h1>
            <p className="quiz-mobile-sub">
              {goal === 'muscle'
                ? t('s18SubMuscle', kg1(healthMetrics.realistic30), dailyTime)
                : goal === 'tone'
                  ? t('s18SubTone', '', dailyTime)
                  : t('s18SubBurn', kg1(healthMetrics.realistic30), dailyTime)}
            </p>

            <div className="roadmap-preview-card">
              {plan30Days.weekFocus.map(w => (
                <div key={w.week} className="roadmap-week-row">
                  <span className="roadmap-week-badge">{({ pt: 'S', es: 'S', fr: 'S', pl: 'T' }[String(currentLang).slice(0, 2)] || 'W')}{w.week}</span>
                  <div className="roadmap-week-text">
                    <strong>{w.title}</strong>
                    <span>{w.desc}</span>
                  </div>
                  <span className="roadmap-week-metric">{w.loss}</span>
                </div>
              ))}
            </div>

            <div className="roadmap-focus-box">
              <span className="roadmap-focus-label">{t('s18FocusLabel')}</span>
              <div className="roadmap-focus-grid">
                <button type="button" className={`roadmap-focus-btn ${customDaysFocus === 'burn' ? 'active' : ''}`} onClick={() => setCustomDaysFocus('burn')}>
                  <QI.FatBurn size={18} color={customDaysFocus === 'burn' ? '#1A0C03' : 'var(--q-sand)'} accent={customDaysFocus === 'burn' ? '#1A0C03' : undefined} />
                  <span>{t('s18BtnBurn')}</span>
                </button>
                <button type="button" className={`roadmap-focus-btn ${customDaysFocus === 'tone' ? 'active' : ''}`} onClick={() => setCustomDaysFocus('tone')}>
                  <QI.Tone size={18} color={customDaysFocus === 'tone' ? '#1A0C03' : 'var(--q-sand)'} accent={customDaysFocus === 'tone' ? '#1A0C03' : undefined} />
                  <span>{t('s18BtnTone')}</span>
                </button>
                <button type="button" className={`roadmap-focus-btn ${customDaysFocus === 'balanced' ? 'active' : ''}`} onClick={() => setCustomDaysFocus('balanced')}>
                  <QI.Balance size={18} color={customDaysFocus === 'balanced' ? '#1A0C03' : 'var(--q-sand)'} accent={customDaysFocus === 'balanced' ? '#1A0C03' : undefined} />
                  <span>{t('s18BtnBalanced')}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              className="quiz-btn-mobile-next"
              onClick={() => {
                if (alreadyPaid) { handleCheckout(); return }
                playApplePop()
                setScreen(inviteInfo?.valid ? 23 : 22)
              }}
            >
              {alreadyPaid ? t('alreadyPaidBtn') : (inviteInfo?.valid ? t('s18NextBtn') : t('planReadyNextScratch'))} <Icon name="chevronRight" />
            </button>
          </div>
        )}

        {/* ================= SCREEN 22: INTERACTIVE SCRATCH CARD ================= */}
        {screen === 22 && (
          <div className="mobile-quiz-card vfade">
            <div className="diag-badge-top">{t('scratchBadge')}</div>
            <h1 className="quiz-mobile-title">{t('scratchTitle')}</h1>
            <p className="quiz-mobile-sub">{t('scratchSub')}</p>

            <ScratchCard
              promoCode={dynamicPromoCode}
              discountPct={30}
              surfaceTitle={t('scratchSurfaceTitle')}
              surfaceSub={t('scratchSurfaceSub')}
              revealBtnLabel={t('scratchRevealBtn')}
              unlockedTitle={t('scratchUnlockedTitle')}
              unlockedSub={t('scratchUnlockedSub')}
              onReveal={() => {
                playAppleSuccessChime()
                clarityEvent('quiz_raspadinha_revelada')
                setScratchUnlocked(true)
              }}
            />

            {scratchUnlocked && (
              <button
                type="button"
                className="quiz-btn-mobile-next vfade"
                style={{ marginTop: 18 }}
                onClick={() => { playAppleClick(); setScreen(23) }}
              >
                {t('scratchContinueBtn')} <Icon name="chevronRight" />
              </button>
            )}
          </div>
        )}

        {/* ================= SCREEN 23: PAYWALL 2.0 (3-TIER + BEFORE/AFTER + PDF BONUS + FAQ) ================= */}
        {screen === 23 && (
          <div className="mobile-quiz-card vfade quiz-offer-card">
            {/* Urgency / Promo Bar */}
            <div className="quiz-urgency-bar" style={{ gap: 8 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Clock size={14} color="var(--q-acc)" />
                {inviteInfo?.valid ? `VIP · ${inviteInfo.trialDays}d` : t('s19Urgency')}
              </span>
              {timeLeft > 0 && <strong className="urgency-timer">{formatTimer(timeLeft)}</strong>}
            </div>

            {activeScratchPct > 0 && (
              <div className="p30-promo-applied">
                <Ticket size={15} color="var(--q-acc)" style={{ flexShrink: 0 }} />
                <span>{t('promoAppliedBar', dynamicPromoCode)}</span>
              </div>
            )}

            <h1 className="quiz-mobile-title" style={{ marginTop: 10 }}>
              {firstNameClean
                ? `${firstNameClean}, ${inviteInfo?.valid ? t('todayForDays', fmtEur(0, currentLang), inviteInfo.trialDays) : t('s19Title')}`
                : t('s19Title')}
            </h1>
            <p className="quiz-mobile-sub">{t('s19Sub')}</p>

            {/* Before -> Day 30 Target Comparison Card (BetterMe / Muscle Booster Style) */}
            <div className="p30-ba-card">
              <div className="p30-ba-head">
                <Sparkles size={14} color="var(--q-acc)" />
                <strong>{t('beforeAfterTitle')}</strong>
              </div>
              <div className="p30-ba-grid">
                <div className="p30-ba-col">
                  <img src={beforeImg} alt={t('nowLabel')} className="p30-ba-photo" width="160" height="196" />
                  <span className="p30-ba-pill">{t('nowLabel')}</span>
                  <div className="p30-ba-metrics" data-clarity-mask="true">
                    <div><span>{t('statStrength')}</span><strong>{t('levelLow')}</strong></div>
                    <div><span>{t('statEnergy')}</span><strong>{t('levelMidShort')}</strong></div>
                    <div><span>{txFor(currentLang, 'Pontuação')}</span><strong>{fitnessScore.total}/100</strong></div>
                  </div>
                </div>
                <div className="p30-ba-col is-goal">
                  <img src={afterImg} alt={t('goal30Label')} className="p30-ba-photo" width="160" height="196" />
                  <span className="p30-ba-pill is-goal">{t('goal30Label')}</span>
                  <div className="p30-ba-metrics" data-clarity-mask="true">
                    <div><span>{t('statStrength')}</span><strong className="green">{t('levelHigh')}</strong></div>
                    <div><span>{t('statEnergy')}</span><strong className="green">{t('levelHigh')}</strong></div>
                    <div><span>{txFor(currentLang, 'Pontuação')}</span><strong className="green">{fitnessScore.projectedTotal}/100</strong></div>
                  </div>
                </div>
              </div>
            </div>

            {/* 30-Day Realistic Trajectory Curve */}
            <div className="quiz-transformation-card" data-clarity-mask="true">
              <div className="transf-header">
                <Sparkles size={14} color="var(--q-acc)" />
                <strong>{t('trajTitle')}</strong>
              </div>
              <div className="transf-graph-wrap">
                <svg viewBox="0 0 340 100" className="transf-svg">
                  <defs>
                    <linearGradient id="transfGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--q-acc)" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="var(--q-acc)" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  <path d="M 30 30 Q 170 50 310 85 L 310 100 L 30 100 Z" fill="url(#transfGrad)" />
                  <path d="M 30 30 Q 170 50 310 85" fill="none" stroke="var(--q-acc)" strokeWidth="3.5" strokeLinecap="round" />
                  <circle cx="30" cy="30" r="5" fill="var(--q-acc)" stroke="#141915" strokeWidth="2" />
                  <circle cx="170" cy="52" r="4.5" fill="var(--q-acc)" stroke="#141915" strokeWidth="2" />
                  <circle cx="310" cy="85" r="6" fill="var(--q-ok)" stroke="#141915" strokeWidth="2.5" />
                </svg>
                <div className="transf-labels-row">
                  <div className="transf-milestone start">
                    <span className="milestone-day">{t('trajToday')}</span>
                    <strong className="milestone-val">{kg1(currentWeight)} kg</strong>
                    <span className="milestone-sub">{t('trajStart')}</span>
                  </div>
                  <div className="transf-milestone mid">
                    <span className="milestone-day">{t('trajMid')}</span>
                    <strong className="milestone-val">{t('trajMidVal')}</strong>
                    <span className="milestone-sub">{t('trajMidSub')}</span>
                  </div>
                  <div className="transf-milestone goal">
                    <span className="milestone-day">{t('trajEnd')}</span>
                    <strong className="milestone-val goal-val">
                      {kg1(goal === 'muscle' ? currentWeight + healthMetrics.realistic30 : Math.max(40, currentWeight - healthMetrics.realistic30))} kg
                    </strong>
                    <span className="milestone-sub green">✓ {t('trajEndSub', kg1(healthMetrics.realistic30))}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="quiz-pricing-box">
              <div className="quiz-pricing-badge">
                {inviteInfo?.valid ? `VIP · ${inviteInfo.trialDays}d · ${fmtEur(0, currentLang)}` : t('s19Badge')}
              </div>

              {/* Semantic 3-Tier Pricing Radio Fieldset (forms modern-web-guidance compliant) */}
              <fieldset className="p30-plans-fieldset">
                <legend className="visually-hidden">{t('s19Title')}</legend>

                <div className="checkout-plans-stack">
                  {[
                    {
                      id: 'quarterly',
                      title: t('planQuarterlyTitle'),
                      badge: t('planQuarterlyBadge'),
                      badgeClass: 'plan-badge-popular',
                      base: 24.9,
                      days: 90,
                      hasPdf: true
                    },
                    {
                      id: 'annual',
                      title: t('planAnnualTitle'),
                      badge: t('planAnnualBadge'),
                      badgeClass: 'plan-badge-save',
                      base: 39.9,
                      days: 365,
                      hasPdf: true
                    },
                    {
                      id: 'monthly',
                      title: t('planMonthlyTitle'),
                      badge: t('planMonthlyBadge'),
                      badgeClass: 'plan-badge-flex',
                      base: 9.9,
                      days: 30,
                      hasPdf: false
                    }
                  ].map(plan => {
                    const active = selectedPlan === plan.id
                    const afterPrice = discPrice(plan.base)
                    const perDay = +(afterPrice / plan.days).toFixed(2)
                    const basePerDay = +(plan.base / plan.days).toFixed(2)
                    const trialToday = fmtEur(inviteInfo?.valid ? 0 : 1, currentLang)
                    const trialDaysCount = inviteInfo?.valid ? inviteInfo.trialDays : 7
                    return (
                      <label key={plan.id} className={`checkout-plan-card ${active ? 'active' : ''}`}>
                        <input
                          type="radio"
                          name="pulse30_plan"
                          value={plan.id}
                          checked={active}
                          onChange={() => { playApplePop(); setSelectedPlan(plan.id) }}
                          className="visually-hidden"
                        />
                        <div className="plan-card-radio" aria-hidden="true">
                          <span className={`plan-radio-circle ${active ? 'checked' : ''}`}>
                            {active && <Check size={12} color="#1A0C03" />}
                          </span>
                        </div>
                        <div className="plan-card-body">
                          <div className="plan-card-header">
                            <strong>{plan.title}</strong>
                            <span className={plan.badgeClass}>{plan.badge}</span>
                          </div>
                          <div className="p30-plan-price-split">
                            <p className="plan-card-pricing">
                              {t('todayForDays', trialToday, trialDaysCount)} ·{' '}
                              {effectivePct > 0 ? (
                                <>
                                  <s style={{ color: 'var(--q-dim)', marginRight: 4 }}>{fmtEur(plan.base, currentLang)}</s>
                                  <strong>{fmtEur(afterPrice, currentLang)}</strong>
                                </>
                              ) : (
                                <strong>{fmtEur(plan.base, currentLang)}</strong>
                              )}
                            </p>
                            <div className="p30-perday-box">
                              {effectivePct > 0 && <s className="p30-perday-old">{fmtEur(basePerDay, currentLang)}</s>}
                              <strong className="p30-perday-val">{fmtEur(perDay, currentLang)}</strong>
                              <small>{t('perDayUnit')}</small>
                            </div>
                          </div>
                          {plan.hasPdf && (
                            <span className="p30-pdf-mini-pill">
                              <Printer size={12} /> {t('pdfBonusPill')}
                            </span>
                          )}
                        </div>
                      </label>
                    )
                  })}
                </div>
              </fieldset>

              {/* Editable Email & Name Confirmation (pre-filled from Screen 20) */}
              <div className="checkout-inputs-section" data-clarity-mask="true">
                <div className="checkout-input-group">
                  <label htmlFor="checkout-name"><User size={14} color="var(--q-acc)" /> {t('s19NameLabel')}</label>
                  <input
                    id="checkout-name"
                    name="name"
                    type="text"
                    autoComplete="given-name"
                    placeholder={t('namePlaceholder')}
                    value={customerName}
                    onChange={e => setCustomerName(e.target.value)}
                    className="checkout-input-field"
                  />
                </div>
                <div className="checkout-input-group">
                  <label htmlFor="checkout-email"><Mail size={14} color="var(--q-acc)" /> {t('s19EmailLabel')}</label>
                  <input
                    id="checkout-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder={t('emailPlaceholder')}
                    value={customerEmail}
                    onChange={e => { setCustomerEmail(e.target.value); setCheckoutError('') }}
                    className="checkout-input-field"
                    aria-invalid={checkoutError && !emailValid ? 'true' : undefined}
                  />
                </div>
              </div>

              {/* Included Value Stack + Printable PDF Bonus */}
              <div className="quiz-included-list">
                {[
                  { title: t('s19Inc1'), desc: t('s19Inc1Desc') },
                  { title: t('pdfBonusTitle'), desc: t('pdfBonusDesc'), highlight: true },
                  { title: t('s19Inc2'), desc: t('s19Inc2Desc') },
                  { title: t('s19Inc3'), desc: t('s19Inc3Desc') },
                  { title: t('s19Inc4'), desc: t('s19Inc4Desc') }
                ].map(item => (
                  <div key={item.title} className={`inc-item ${item.highlight ? 'is-bonus' : ''}`}>
                    {item.highlight
                      ? <Printer size={18} color="var(--q-sand)" className="inc-icon-svg" />
                      : <CheckCircle2 size={18} color="var(--q-ok)" className="inc-icon-svg" />}
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Guarantee Box */}
              <div className="quiz-guarantee-box">
                <ShieldCheck size={30} color="var(--q-ok)" style={{ flexShrink: 0 }} />
                <div>
                  <strong>{t('s19GuaranteeTitle')}</strong>
                  <p>{t('s19GuaranteeDesc')}</p>
                </div>
              </div>

              {/* Auto-Renewal Explicit EU Consent */}
              {!alreadyPaid && (
                <label className="p30-consent-row">
                  <input
                    type="checkbox"
                    checked={renewalConsent}
                    onChange={e => { setRenewalConsent(e.target.checked); setCheckoutError('') }}
                  />
                  <span>{renewalDisclosure(selectedPlan, currentLang, new Date(), inviteInfo, activeScratchPct)}</span>
                </label>
              )}

              {checkoutError && (
                <div role="alert" style={{ color: 'var(--q-danger-text)', background: 'var(--q-danger-soft)', border: '1px solid var(--q-danger-line)', borderRadius: 10, padding: '10px 12px', fontSize: 13, fontWeight: 600, marginBottom: 10, textAlign: 'left' }}>
                  {checkoutError}
                </div>
              )}

              <button type="button" className="quiz-btn-checkout" onClick={handleCheckout} disabled={isSubmitting}>
                <span>
                  {isSubmitting
                    ? t('openingCheckoutMsg')
                    : alreadyPaid
                      ? t('alreadyPaidBtn')
                      : inviteInfo?.valid
                        ? `${inviteInfo.trialDays}d · ${fmtEur(0, currentLang)}`
                        : t('s19UnlockBtn')}
                </span>
                <small>{alreadyPaid ? t('alreadyPaidSub') : t('s19UnlockSub')}</small>
              </button>

              {/* Native <details> FAQ Accordion (modern-web-guidance accordion compliant: no headings in summary!) */}
              <section className="p30-faq-accordion" aria-labelledby="p30-faq-heading">
                <h2 id="p30-faq-heading" className="p30-faq-heading">{t('faqHeading')}</h2>
                {[
                  { q: t('s19Faq1Q'), a: t('s19Faq1A') },
                  { q: t('s19Faq2Q'), a: t('s19Faq2A') },
                  { q: t('faq3Q'), a: t('faq3A') },
                  { q: t('faq4Q'), a: t('faq4A') }
                ].map(item => (
                  <details key={item.q} className="p30-faq-item">
                    <summary>{item.q}</summary>
                    <p>{item.a}</p>
                  </details>
                ))}
              </section>

              {/* Secure Checkout Row (EU Local Methods Highlighted) */}
              <div className="quiz-secure-row">
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <Lock size={14} color="var(--q-ok)" />
                  {t('s19SecureRow')}
                </span>
                <div className="payment-badges">
                  <span>Apple Pay</span>
                  <span>Google Pay</span>
                  <span>Klarna</span>
                  <span>BLIK</span>
                  <span>{t('payCard')}</span>
                </div>
              </div>

              {/* Legal Footer */}
              <div className="quiz-legal-footer" style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--q-line)', textAlign: 'center' }}>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap', fontSize: 11.5, fontWeight: 600, color: 'var(--q-muted)' }}>
                  <button type="button" className="p30-legal-link" onClick={() => { setLegalTab('terms'); setLegalModalOpen(true) }}>{t('legalTerms')}</button>
                  <span>•</span>
                  <button type="button" className="p30-legal-link" onClick={() => { setLegalTab('privacy'); setLegalModalOpen(true) }}>{t('legalPrivacy')}</button>
                  <span>•</span>
                  <button type="button" className="p30-legal-link" onClick={() => { setLegalTab('guarantee'); setLegalModalOpen(true) }}>{t('legalGuarantee')}</button>
                  <span>•</span>
                  <button type="button" className="p30-legal-link" onClick={() => { setLegalTab('support'); setLegalModalOpen(true) }}>{t('legalSupport')}</button>
                </div>
                <p style={{ margin: '10px 0 0', fontSize: 10.5, color: 'var(--q-dim)' }}>
                  Pulse30 · Lusora © {new Date().getFullYear()}
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      <LegalModal open={legalModalOpen} onClose={() => setLegalModalOpen(false)} initialTab={legalTab} />
      {checkoutClientSecret && (
        <EmbeddedCheckoutModal
          clientSecret={checkoutClientSecret}
          lang={currentLang}
          onClose={() => { setCheckoutClientSecret(''); setIsSubmitting(false) }}
        />
      )}
    </div>
  )
}
