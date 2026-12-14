import { useState, useEffect, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Sparkles,
  X,
  Send,
  Shield,
  ShieldAlert,
  Check,
  Activity,
  Dumbbell,
  RotateCcw,
  Calendar,
  Flame,
  HeartPulse,
  Mic,
  Volume2,
  VolumeX,
  Brain,
  Trash2,
  Settings,
  Plus,
  HelpCircle,
  Clock,
  Bot
} from 'lucide-react'
import { askCoach } from '../lib/billing.js'
import { useStore } from '../store/useStore.js'
import { fatiguedMuscles } from '../lib/recovery.js'
import { MUSCLE_NAME } from '../lib/muscles.js'
import { t, useLang } from '../lib/i18n.js'
import { tx, appLang } from '../lib/appText.js'
import { Sparkle } from './P30.jsx'
import {
  loadCoachMemory,
  recordChatTurn,
  extractAutoFacts,
  recordSubstitution,
  clearCoachMemory,
  formatMemoryPrompt,
  saveCoachMemory,
  loadCustomShortcuts,
  saveCustomShortcuts,
  loadTutorSettings,
  saveTutorSettings,
  DEFAULT_SHORTCUTS,
  AI_SUGGESTIONS_POOL,
  updateChatMessage,
  buildPersonalizedPlan,
  saveWorkoutFeedback,
  getLatestWorkoutFeedback,
  memoryFactText,
  WEEKS_STRUCTURE
} from '../lib/coachMemory.js'

// Visual icon resolver for custom shortcuts
export function getShortcutIcon(iconName, size = 20, color = '#FF6A1F') {
  const props = { size, color, strokeWidth: 2.2 }
  switch (iconName) {
    case 'ShieldAlert':
      return <ShieldAlert {...props} />
    case 'Dumbbell':
      return <Dumbbell {...props} />
    case 'Flame':
      return <Flame {...props} />
    case 'HeartPulse':
      return <HeartPulse {...props} />
    case 'Activity':
      return <Activity {...props} />
    case 'Sparkles':
      return <Sparkles {...props} />
    case 'Shield':
    default:
      return <Shield {...props} />
  }
}

export const AVAILABLE_SHORTCUT_ICONS = [
  { id: 'Shield', label: 'Escudo', icon: Shield },
  { id: 'ShieldAlert', label: 'Cuidado Articular', icon: ShieldAlert },
  { id: 'Dumbbell', label: 'Halter / Ombros', icon: Dumbbell },
  { id: 'Flame', label: 'Fogo / Energia', icon: Flame },
  { id: 'HeartPulse', label: 'Coração / Vitalidade', icon: HeartPulse },
  { id: 'Activity', label: 'Pulso / Postura', icon: Activity },
  { id: 'Sparkles', label: 'Técnica & Foco', icon: Sparkles }
]

// Stored text (default shortcuts, suggestions, tutor defaults, memory facts) stays in Portuguese
// and is translated here when shown. User-written text has no entry and comes back unchanged;
// the typeof check keeps a label like "constructor" from resolving to an Object.prototype member.
const txData = s => {
  if (typeof s !== 'string' || !s) return s
  const v = tx(s)
  return typeof v === 'string' ? v : s
}

// "a **b** c" → ['a ', <strong>b</strong>, ' c'], so a translated sentence can keep its bold part.
const withBold = s => s.split('**').map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))

// A coach card: bold title line, blank line, then the body lines (what parseMessageTitleAndBody reads).
const coachText = (title, ...lines) => `**${title}**\n\n${lines.join('\n')}`

// Speech in and out follows the language the text is in (Portuguese as before for pt / pt-BR).
function speechLang() {
  const base = String(appLang() || 'pt').slice(0, 2)
  if (base === 'pt') return 'pt-PT'
  return { fr: 'fr-FR', pl: 'pl-PL', es: 'es-ES' }[base] || 'en-GB'
}

/**
 * Helper to split an AI message into a clean title and body
 */
function parseMessageTitleAndBody(rawText, defaultTitle = '') {
  if (!rawText) return { title: defaultTitle, body: '' }

  const text = rawText.trim()
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)

  if (lines.length === 0) return { title: defaultTitle, body: text }

  const firstLine = lines[0]
  // If first line starts and ends with ** (markdown bold title)
  if (firstLine.startsWith('**') && firstLine.endsWith('**') && firstLine.length < 80) {
    const cleanTitle = firstLine.replace(/^\*\*|\*\*$/g, '').trim()
    const remainingBody = lines.slice(1).join('\n\n')
    return { title: cleanTitle, body: remainingBody || '' }
  }

  // If first line is short and looks like a headline (under 50 chars and ends with . or !)
  if (firstLine.length <= 48 && (firstLine.endsWith('.') || firstLine.endsWith('!')) && lines.length > 1) {
    return { title: firstLine, body: lines.slice(1).join('\n\n') }
  }

  return { title: defaultTitle, body: text }
}

export default function AICoachModal({
  open,
  onClose,
  onApplySubstitution,
  onApplyCustomPlan,
  currentDay = 1,
  goal = 'burn',
  todayExercises = []
}) {
  let navigate
  try {
    navigate = useNavigate()
  } catch {
    navigate = () => {}
  }
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const user = useStore(s => s.user)
  const langV = useLang()   // re-runs the memos below when the language pack changes
  const challenge = S?.challenge || {}
  const active = S?.active

  // User Profile
  const userName = (challenge?.name || user?.name || '').trim().split(/\s+/)[0] || tx('Atleta')
  const userGender = challenge?.gender || S?.gender || 'female'
  const userGoal = challenge?.goal || goal || 'burn'
  const userModality = challenge?.modality || 'calisthenics'
  const userLevel = challenge?.level || 'intermediate'
  const userDay = challenge?.currentDay || currentDay || 1
  const userStreak = challenge?.streak || 0
  const completedCount = challenge?.completedDays?.length || 0
  const currentWeekNum = Math.max(1, Math.min(4, Math.ceil(userDay / 7)))

  // Live Muscle Fatigue & Recovery Analysis
  const tiredMusclesList = useMemo(() => {
    try {
      const list = fatiguedMuscles(S?.workouts || [], Date.now()) || []
      return list.map(slug => t(MUSCLE_NAME[slug]) || slug)
    } catch {
      return []
    }
  }, [S?.workouts, langV])

  const fatigueStatusText = tiredMusclesList.length === 0
    ? tx('Prontidão alta')
    : tx('Recuperação ativa ({0})', tiredMusclesList.slice(0, 2).join(', '))

  // Tutor Settings & Shortcuts
  const [coachConsent, setCoachConsent] = useState(() => { try { return localStorage.getItem('pulse30_coach_ok') === '1' } catch { return false } })
  const [tutorSettings, setTutorSettings] = useState(() => loadTutorSettings())
  const [customShortcuts, setCustomShortcuts] = useState(() => loadCustomShortcuts())
  const [showSettingsModal, setShowSettingsModal] = useState(false)
  const [activeSettingsTab, setActiveSettingsTab] = useState('tutor') // 'tutor' | 'shortcuts' | 'suggestions' | 'memory'

  // Form states for custom shortcut creation
  const [newShortcutLabel, setNewShortcutLabel] = useState('')
  const [newShortcutIcon, setNewShortcutIcon] = useState('Shield')
  const [newShortcutPrompt, setNewShortcutPrompt] = useState('')

  // Form states for tutor editing
  const [editTutorName, setEditTutorName] = useState(tutorSettings.name || 'Pulse30 Coach IA')
  const [editTutorSubtitle, setEditTutorSubtitle] = useState(tutorSettings.subtitle || 'Tutor de treino')
  const [editTutorTone, setEditTutorTone] = useState(tutorSettings.tone || 'balanced')

  // The form is filled when the dialog opens (not at mount, which can run before the app has
  // set its language), so a default name/subtitle shows in the customer's language.
  const openSettings = () => {
    setEditTutorName(txData(tutorSettings.name || 'Pulse30 Coach IA'))
    setEditTutorSubtitle(txData(tutorSettings.subtitle || 'Tutor de treino'))
    setEditTutorTone(tutorSettings.tone || 'balanced')
    setShowSettingsModal(true)
  }

  // Memory & Conversation
  const [coachMemory, setCoachMemory] = useState(() => loadCoachMemory())
  const [messages, setMessages] = useState(() => {
    try {
      const mem = loadCoachMemory()
      if (Array.isArray(mem?.conversationHistory) && mem.conversationHistory.length > 0) {
        return mem.conversationHistory
      }
    } catch {}
    return []
  })
  const [inputText, setInputText] = useState('')
  const [loading, setLoading] = useState(false)
  const [appliedReplacements, setAppliedReplacements] = useState([])
  const messagesEndRef = useRef(null)

  // Voice Web Speech API
  const [isListening, setIsListening] = useState(false)
  const [speakingMessageId, setSpeakingMessageId] = useState(null)
  const recognitionRef = useRef(null)

  // Injuries from challenge / quiz
  const injuries = challenge?.injuries || S?.quiz?.injuries || []
  const injuriesSummary = useMemo(() => {
    if (!injuries || injuries.length === 0) return 'Nenhuma limitação articular ativa'
    return injuries.map(i => {
      if (i === 'knee') return 'Joelho / Patela (exercícios leves, sem impacto)'
      if (i === 'lower_back') return 'Lombar / Coluna (exercícios leves, postura protegida)'
      if (i === 'shoulder') return 'Ombro / Manguito (exercícios leves, sem elevações)'
      if (i === 'wrist') return 'Pulso / Punho (exercícios com antebraços apoiados)'
      return i
    }).join(', ')
  }, [injuries])

  // Tone description
  const tutorToneInstruction = useMemo(() => {
    switch (tutorSettings.tone) {
      case 'energetic':
        return 'Tom altamente motivador, enérgico, inspirador, usando exclamações e foco em superação diária.'
      case 'rehab':
        return 'Foco absoluto em segurança articular, biomecânica protegida, alívio de dor e substituições suaves.'
      case 'technical':
        return 'Tom focado em técnica de calistenia, tempo sob tensão, recrutamento de fibras e respiração diafragmática.'
      case 'balanced':
      default:
        return 'Tom equilibrado, direto, positivo, humano e encorajador.'
    }
  }, [tutorSettings.tone])

  // System Instruction
  const systemInstruction = useMemo(() => {
    const memoryBlock = formatMemoryPrompt(coachMemory)

    return `Tu és o "${tutorSettings.name || 'Pulse30 Coach IA'}" (${tutorSettings.subtitle || 'Tutor de treino'}), treinador pessoal e tutor de calistenia do atleta ${userName}.

LÍNGUA: responde sempre em português de Portugal, a tratar o atleta por "tu" (nunca "você" nem termos do Brasil como "bumbum" ou "academia").

PERSONALIDADE E ESTILO CONFIGURADO:
- ${tutorToneInstruction}

PERFIL DO ATLETA ATUAL:
- Nome: ${userName}
- Género: ${userGender === 'female' ? 'Feminino' : 'Masculino'}
- Modalidade: ${userModality}
- Nível: ${userLevel}
- Objetivo: ${userGoal === 'muscle' ? 'Hipertrofia' : userGoal === 'tone' ? 'Tonificação' : 'Queima de Gordura'}
- Progresso: Dia ${userDay} de 30 (${completedCount} concluídos, Sequência: ${userStreak} dias)
- Estado de Fadiga (Bio-Scan): ${fatigueStatusText} (${tiredMusclesList.join(', ') || '100% recuperado'})
- Lesões / Limitações Físicas: ${injuriesSummary}
- Exercícios de Hoje (${todayExercises.length}): ${JSON.stringify(todayExercises)}
${active ? `- Treino Ativo em Curso: Exercício atual índice ${active.cur || 0}` : ''}

MEMÓRIA ATIVA DO ATLETA (HISTÓRICO ACUMULADO):
${memoryBlock}

REGRAS DE RESPOSTA OBRIGATÓRIAS:
1. COMECE SEMPRE COM UM TÍTULO CURTO E BOLD OU FRASE DE DESTAQUE (ex: "**Vamos proteger o joelho hoje.**" ou "**Excelente pergunta sobre a prancha!**").
2. RESPOSTA CONCISA: No máximo 2 a 3 frases claras de orientação logo abaixo do título. Sem enrolação.
3. Se o atleta mencionar dor ou lesão (${injuriesSummary}), prescreva adaptação leve imediata sem impacto.
4. Se o atleta saudar ("olá", "tudo bem?"), responda em 1 a 2 frases amigáveis e positivas sem sermão.`
  }, [tutorSettings, tutorToneInstruction, userName, userGender, userModality, userLevel, userGoal, userDay, completedCount, userStreak, fatigueStatusText, tiredMusclesList, injuriesSummary, todayExercises, active, coachMemory])

  // Web Speech Recognition (Voice Input)
  const toggleListening = () => {
    if (isListening) {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop() } catch {}
      }
      setIsListening(false)
      return
    }

    const SpeechRecognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)
    if (!SpeechRecognition) {
      alert(tx('O reconhecimento de voz não é suportado pelo seu navegador atual. Pode escrever diretamente a sua mensagem.'))
      return
    }

    try {
      const recognition = new SpeechRecognition()
      recognition.lang = speechLang()
      recognition.continuous = false
      recognition.interimResults = false

      recognition.onstart = () => {
        setIsListening(true)
      }

      recognition.onresult = (event) => {
        const transcript = event?.results?.[0]?.[0]?.transcript
        if (transcript) {
          setInputText(prev => prev ? `${prev} ${transcript}` : transcript)
        }
      }

      recognition.onerror = (e) => {
        console.warn('Speech recognition error:', e)
        setIsListening(false)
      }

      recognition.onend = () => {
        setIsListening(false)
      }

      recognitionRef.current = recognition
      recognition.start()
    } catch (err) {
      console.warn('Failed to start speech recognition:', err)
      setIsListening(false)
    }
  }

  // Web Speech Synthesis (Voice Output)
  const handleSpeakMessage = (msgId, text) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      alert(tx('A síntese de voz não está disponível no teu navegador.'))
      return
    }

    if (speakingMessageId === msgId) {
      window.speechSynthesis.cancel()
      setSpeakingMessageId(null)
      return
    }

    window.speechSynthesis.cancel()

    const cleanSpokenText = (text || '')
      .replace(/[*_#`~]/g, '')
      .replace(/•/g, '')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\n+/g, '. ')
      .trim()

    const voiceLang = speechLang()
    const utterance = new SpeechSynthesisUtterance(cleanSpokenText)
    utterance.lang = voiceLang
    utterance.rate = 1.05
    utterance.pitch = 1.0

    try {
      const voices = window.speechSynthesis.getVoices()
      const langVoice = voices.find(v => v.lang === voiceLang || v.lang.startsWith(voiceLang.slice(0, 2)))
      if (langVoice) {
        utterance.voice = langVoice
      }
    } catch {}

    utterance.onstart = () => {
      setSpeakingMessageId(msgId)
    }

    utterance.onend = () => {
      setSpeakingMessageId(null)
    }

    utterance.onerror = () => {
      setSpeakingMessageId(null)
    }

    window.speechSynthesis.speak(utterance)
  }

  // Cleanup on unmount or close
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel()
      }
      if (recognitionRef.current) {
        try { recognitionRef.current.stop() } catch {}
      }
    }
  }, [open])

  // Seed initial greeting message if empty
  useEffect(() => {
    if (open && messages.length === 0) {
      const welcomeText = coachText(
        tx('Olá, {0}!', userName),
        tx('Sou o teu {0}. Estou a acompanhar o teu plano no Dia {1} de 30.', txData(tutorSettings.name), userDay) + '\n',
        tx('Bio-Scan: {0}.', fatigueStatusText),
        tx('Como te sentes hoje? Podes falar comigo por voz 🎙️ ou escolher um atalho abaixo!')
      )
      const welcomeMsg = {
        id: 'welcome_' + Date.now(),
        sender: 'ai',
        text: welcomeText,
        title: tx('Olá, {0}!', userName),
        replacements: []
      }
      setMessages([welcomeMsg])
      recordChatTurn('ai', welcomeMsg.text)
      setCoachMemory(loadCoachMemory())
    }
  }, [open, userName, userDay, fatigueStatusText, messages.length, tutorSettings.name])

  // Scroll to bottom when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  if (!open) return null

  // First use: say what the coach is and where messages go (RGPD + health data)
  if (!coachConsent) {
    return (
      <div className="coach-modal-backdrop" onClick={onClose}>
        <div className="sub-modal-container vfade" role="dialog" aria-modal="true" aria-label={tx('Antes de usares o Coach')} onClick={e => e.stopPropagation()} style={{ padding: 22 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 19 }}>{tx('Antes de usares o Coach')}</h3>
          <ul style={{ paddingLeft: 18, margin: '0 0 14px', fontSize: 14, lineHeight: 1.55, color: '#CDD4C9' }}>
            <li>{withBold(tx('O Coach é uma inteligência artificial, **não é médico nem fisioterapeuta**, e pode enganar-se.'))}</li>
            <li>{tx('Se sentires dor forte, dor no peito, tonturas ou falta de ar, para e procura ajuda (112 · SNS 24: 808 24 24 24).')}</li>
            <li>{tx('As tuas mensagens, o teu nome, o dia do plano e as lesões/condições que indicaste são enviados à Google (Gemini) para gerar a resposta.')}</li>
          </ul>
          <button type="button" className="btn-gate-cta" style={{ width: '100%' }}
            onClick={() => { try { localStorage.setItem('pulse30_coach_ok', '1') } catch { /* */ } setCoachConsent(true) }}>
            {tx('Percebi, quero usar o Coach')}
          </button>
          <button type="button" onClick={onClose} style={{ display: 'block', margin: '10px auto 0', background: 'none', border: 'none', color: '#CDD4C9', fontSize: 14, minHeight: 44, cursor: 'pointer' }}>
            {tx('Agora não')}
          </button>
        </div>
      </div>
    )
  }

  // Send message
  // matchText: for a shortcut, its Portuguese prompt — the keyword checks below (local fallback,
  // plan builder, memory facts) are written for Portuguese, so a translated shortcut still
  // triggers the same plan as before.
  const handleSendMessage = async (textToSend, customTitle = null, matchText = null) => {
    const text = textToSend || inputText
    if (!text) return
    const probe = matchText || text

    const userMsgId = 'user_' + Date.now()
    const newMessages = [
      ...messages,
      {
        id: userMsgId,
        sender: 'user',
        text: text
      }
    ]
    setMessages(newMessages)
    setInputText('')
    setLoading(true)

    // Save user turn to persistent memory
    recordChatTurn('user', text)
    if (probe !== text) extractAutoFacts(probe)
    const freshMem = loadCoachMemory()
    setCoachMemory(freshMem)

    try {
      let adviceText = null
      let replacements = []
      let suggestedPlan = null

      // Gemini runs server-side (api/coach.js) — the key never reaches the browser.
      try {
        // only a small profile goes to the server, which writes the coach's instructions itself
        adviceText = await askCoach({
          profile: {
            coachName: String(tutorSettings.name || '').slice(0, 40),
            tone: String(tutorToneInstruction || '').slice(0, 300),
            name: String(userName || '').slice(0, 40),
            gender: userGender === 'female' ? 'feminino' : 'masculino',
            goal: userGoal || '',
            day: Math.min(30, Math.max(1, Number(userDay) || 1)),
            completed: Math.min(30, Math.max(0, Number(completedCount) || 0)),
            streak: Math.min(365, Math.max(0, Number(userStreak) || 0)),
            injuries: String(injuriesSummary || '').slice(0, 300),
            conditions: String((challenge?.conditions || []).join(', ')).slice(0, 300),
            fatigue: String(fatigueStatusText || '').slice(0, 300),
            today: (todayExercises || []).slice(0, 10).map(x => String(typeof x === 'string' ? x : (x?.name || x?.n || '')).slice(0, 80)).filter(Boolean),
            memory: String(formatMemoryPrompt(freshMem) || '').slice(0, 2000),
            // the customer's language; api/coach.js does not read it yet (its schema drops it)
            lang: String(appLang() || 'pt').slice(0, 10)
          },
          messages: newMessages.map(m => ({ sender: m.sender, text: String(m.text || '').slice(0, 2000) }))
        })
      } catch (coachErr) {
        console.warn('Coach IA indisponível, a usar a resposta local:', coachErr?.message)
      }

      // 3. Smart fallback
      if (!adviceText) {
        const cleanT = probe.toLowerCase()
        if (/joelho/i.test(cleanT)) {
          adviceText = coachText(tx('Vamos proteger o joelho hoje.'), tx('Criei um plano com zero impacto e sem saltos, focando no tronco e ativação glútea segura.'), tx('Podes aplicar o teu treino adaptado no cartão abaixo!'))
        } else if (/lombar/i.test(cleanT)) {
          adviceText = coachText(tx('Proteção da coluna e lombar ativada.'), tx('Eliminei rotações bruscas e sobrecargas axiais, focando na descompressão e transverso abdominal.'), tx('Aplica o teu plano seguro abaixo!'))
        } else if (/ombro/i.test(cleanT)) {
          adviceText = coachText(tx('Proteção dos ombros ativada.'), tx('Evitamos elevações acima da linha da cabeça e focamos na retração escapular e membros inferiores.'), tx('O teu plano protegido está pronto abaixo!'))
        } else if (/gl[uú]teo|bumbum/i.test(cleanT)) {
          adviceText = coachText(tx('Plano focado em Glúteos & Firmeza!'), tx('Montei uma rotina de alta ativação e densidade muscular para elevar os glúteos e tonificar o posterior.'), tx('Aplica o treino no botão abaixo!'))
        } else if (/perna|coxa|celulite/i.test(cleanT)) {
          adviceText = coachText(tx('Plano Esculpido: Pernas Firmes!'), tx('Estruturei um treino focado em fortalecer as pernas, afinar a silhueta e eliminar a flacidez.'), tx('Clica em aplicar para começar!'))
        } else if (/abd[oô]m|barriga|secar|cintura/i.test(cleanT)) {
          adviceText = coachText(tx('Plano para Abdómen & Cintura Fina!'), tx('Circuito focado no core profundo, oblíquos e queima de gordura abdominal.'), tx('O teu plano personalizado está pronto abaixo!'))
        } else if (/bra[çc]o|b[ií]cep|tr[ií]cep|peit/i.test(cleanT)) {
          adviceText = coachText(tx('Plano para Braços Firmes & Peitoral!'), tx('Sequência especial para tônus muscular dos braços, ombros e firmeza superior.'), tx('Podes aplicá-lo imediatamente!'))
        } else if (/costas|postura/i.test(cleanT)) {
          adviceText = coachText(tx('Plano Postura Elegante & Costas!'), tx('Treino de fortalecimento dorsal e alinhamento escapular para manter a postura impecável.'), tx('Confere o teu plano abaixo!'))
        } else if (/hiit|cardio|queim/i.test(cleanT)) {
          adviceText = coachText(tx('Plano HIIT Turbo: Queima Acelerada!'), tx('Treino de alta densidade intervalada para acelerar a queima calórica e o metabolismo.'), tx('Aplica logo abaixo!'))
        } else if (/along|mobilidade|relax/i.test(cleanT)) {
          adviceText = coachText(tx('Plano de Recuperação & Mobilidade Suave!'), tx('Sessão suave para relaxamento muscular, circulação e alívio de qualquer tensão nas articulações.'), tx('Aplica o teu treino restaurativo abaixo!'))
        } else if (/^(ol[aá]|oi|tudo bem|como est[aá]s)\b/i.test(cleanT)) {
          adviceText = coachText(tx('Olá, {0}!', userName), tx('Tudo ótimo por aqui e pronto para treinar contigo no Dia {0}!', userDay), tx('Como te sentes para a sessão de hoje?'))
        } else {
          adviceText = coachText(tx('Plano Calibrado para o Dia {0}.', userDay), tx('Preparei um treino ajustado ao teu nível e objetivo no Pulse30.'), tx('Podes analisar os exercícios e aplicá-lo diretamente no botão abaixo!'))
        }
      }

      // 4. Generate structured suggested plan if requested or indicated
      if (!suggestedPlan) {
        const wantsPlan = /plano|treino|suger|cri(a|ar)|adapt(a|ar)|fazer|quero|exerc[ií]cio|gl[uú]teo|bumbum|perna|coxa|abd[oô]m|barriga|bra[çc]o|peit|costas|postura|hiit|cardio|along|joelho|lombar|ombro|punho|dor|rotina/i.test(probe)
        if (wantsPlan) {
          suggestedPlan = buildPersonalizedPlan({
            day: userDay,
            goal: userGoal,
            level: userLevel,
            painReport: probe,
            message: probe,
            requestPlan: true
          })
        }
      }

      const parsed = parseMessageTitleAndBody(adviceText, customTitle || '')
      const newAiMsg = {
        id: 'ai_' + Date.now(),
        sender: 'ai',
        text: adviceText,
        title: parsed.title || customTitle || '',
        replacements,
        suggestedPlan,
        applied: false
      }

      // Record to persistent memory with plan and metadata
      recordChatTurn('ai', adviceText, {
        id: newAiMsg.id,
        title: newAiMsg.title,
        replacements: newAiMsg.replacements,
        suggestedPlan: newAiMsg.suggestedPlan,
        applied: false
      })
      setCoachMemory(loadCoachMemory())

      setMessages(prev => [...prev, newAiMsg])
    } catch (e) {
      const fallbackMsg = coachText(tx('Olá, {0}.', userName), tx('Estou a acompanhar o teu treino no Dia {0}. Como posso apoiar a tua evolução hoje?', userDay))
      recordChatTurn('ai', fallbackMsg)
      setCoachMemory(loadCoachMemory())

      setMessages(prev => [
        ...prev,
        {
          id: 'ai_' + Date.now(),
          sender: 'ai',
          text: fallbackMsg,
          title: tx('Olá, {0}.', userName),
          replacements: [],
          suggestedPlan: null,
          applied: false
        }
      ])
    } finally {
      setLoading(false)
    }
  }

  // Handle application of custom plan suggested by AI
  const handleApplyCustomPlanAction = (msgId, plan) => {
    if (!plan) return

    // 1. Permanently update message applied state in memory & current state
    updateChatMessage(msgId, { applied: true })
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, applied: true } : m))

    // 2. Persist to challenge store
    const targetDay = plan.day || userDay || 1
    update(s => {
      if (!s.challenge) s.challenge = {}
      if (s.challenge.days) {
        const dayIdx = s.challenge.days.findIndex(d => d.day === targetDay)
        if (dayIdx !== -1) {
          if (!s.challenge.days[dayIdx].originalPlan) {
            s.challenge.days[dayIdx].originalPlan = {
              title: s.challenge.days[dayIdx].title,
              target: s.challenge.days[dayIdx].target,
              duration: s.challenge.days[dayIdx].duration,
              isRest: s.challenge.days[dayIdx].isRest,
              exerciseIds: [...(s.challenge.days[dayIdx].exerciseIds || [])]
            }
          }
          s.challenge.days[dayIdx].title = plan.title
          s.challenge.days[dayIdx].target = plan.target || plan.title
          s.challenge.days[dayIdx].duration = plan.duration || '25 min'
          s.challenge.days[dayIdx].isRest = false
          s.challenge.days[dayIdx].isCustomAI = true
          s.challenge.days[dayIdx].exerciseIds = [...(plan.exerciseIds || [])]
          s.challenge.days[dayIdx].exercisesCount = (plan.exerciseIds || []).length
          s.challenge.days[dayIdx].aiPlanMeta = {
            calories: plan.calories,
            reason: plan.reason,
            appliedAt: Date.now()
          }
        }
      }
      if (s.active && s.active.day === targetDay) {
        s.active.name = plan.title
      }
    })

    if (onApplyCustomPlan) {
      onApplyCustomPlan(plan)
    }

    // 3. Close modal & navigate to applied plan
    onClose()
    navigate('/challenge')
  }

  // Handle exercise replacement click
  const handleApplyClick = (rep) => {
    recordSubstitution(rep)
    setCoachMemory(loadCoachMemory())

    if (onApplySubstitution) {
      onApplySubstitution(rep)
      setAppliedReplacements(prev => [...prev, rep.fromId])
    }
  }

  // Save Tutor Personalization
  const handleSaveTutorSettings = () => {
    const updated = {
      name: editTutorName.trim() || 'Pulse30 Coach IA',   // defaults stay pt; shown through txData
      subtitle: editTutorSubtitle.trim() || 'Tutor de treino',
      tone: editTutorTone
    }
    saveTutorSettings(updated)
    setTutorSettings(updated)
    alert(tx('Definições do Tutor atualizadas com sucesso!'))
  }

  // Add Custom Shortcut
  const handleAddCustomShortcut = (e) => {
    e.preventDefault()
    if (!newShortcutLabel.trim() || !newShortcutPrompt.trim()) {
      alert(tx('Por favor preenche o nome e a pergunta do atalho.'))
      return
    }

    const newSc = {
      id: 'sc_' + Date.now(),
      label: newShortcutLabel.trim(),
      icon: newShortcutIcon,
      prompt: newShortcutPrompt.trim()
    }

    const updated = [...customShortcuts, newSc]
    saveCustomShortcuts(updated)
    setCustomShortcuts(updated)
    setNewShortcutLabel('')
    setNewShortcutPrompt('')
    alert(tx('Atalho "{0}" adicionado com sucesso aos teus atalhos!', newSc.label))
  }

  // Delete Custom Shortcut
  const handleDeleteShortcut = (id) => {
    const updated = customShortcuts.filter(s => s.id !== id)
    saveCustomShortcuts(updated)
    setCustomShortcuts(updated)
  }

  // Reset to default shortcuts
  const handleResetShortcuts = () => {
    if (confirm(tx('Desejas restaurar os atalhos originais (Proteger joelho, Proteger lombar, Ombros)?'))) {
      saveCustomShortcuts(DEFAULT_SHORTCUTS)
      setCustomShortcuts(DEFAULT_SHORTCUTS)
    }
  }

  // Add suggestion from AI pool
  const handleAddSuggestionShortcut = (suggestion) => {
    const alreadyExists = customShortcuts.some(s => s.label.toLowerCase() === suggestion.label.toLowerCase())
    if (alreadyExists) {
      alert(tx('Este atalho já existe na tua lista!'))
      return
    }

    const newSc = {
      id: 'sc_' + Date.now(),
      label: suggestion.label,
      icon: suggestion.icon,
      prompt: suggestion.prompt
    }

    const updated = [...customShortcuts, newSc]
    saveCustomShortcuts(updated)
    setCustomShortcuts(updated)
    alert(tx('Atalho "{0}" adicionado aos teus atalhos!', txData(suggestion.label)))
  }

  // Clear memory
  const handleClearAllMemory = () => {
    if (confirm(tx('Tens a certeza que desejas apagar toda a memória e começar do zero?'))) {
      clearCoachMemory()
      setCoachMemory(loadCoachMemory())
      setMessages([
        {
          id: 'welcome_' + Date.now(),
          sender: 'ai',
          text: coachText(tx('Olá, {0}!', userName), tx('Toda a memória foi reiniciada. Pronto para começarmos uma nova etapa!')),
          title: tx('Olá, {0}!', userName),
          replacements: []
        }
      ])
      alert(tx('Memória limpa com sucesso.'))
    }
  }

  // Reset conversation
  const handleNewConversation = () => {
    if (confirm(tx('Desejas iniciar uma nova conversa mantendo o teu perfil e memória?'))) {
      const mem = loadCoachMemory()
      mem.conversationHistory = []
      saveCoachMemory(mem)
      setCoachMemory(mem)
      setMessages([
        {
          id: 'welcome_' + Date.now(),
          sender: 'ai',
          text: coachText(tx('Olá novamente, {0}!', userName), tx('Nova conversa iniciada. Como te sentes para a sessão de hoje?')),
          title: tx('Olá novamente, {0}!', userName),
          replacements: []
        }
      ])
    }
  }

  return (
    <div className="coach-mockup-backdrop" onClick={onClose}>
      <div className="coach-mockup-sheet vfade" onClick={e => e.stopPropagation()}>
        {/* Top Header matching mockup */}
        <div className="coach-mockup-header">
          <div className="coach-header-left">
            <div
              className="chal-floating-bot-btn in-modal coach-avatar-circle"
              style={{ width: 48, height: 48, minWidth: 48, minHeight: 48, cursor: 'default', flexShrink: 0 }}
              title={tx('Tutor de Treino')}
            >
              <Bot size={26} color="#FFFFFF" />
              <span className="chal-bot-sparkle-dot"><Sparkle size={11} color="#1A0C03" /></span>
            </div>
            <div className="coach-titles-col">
              <h2 className="coach-header-title">{txData(tutorSettings.name || 'Pulse30 Coach')}</h2>
              <p className="coach-header-subtitle">{txData(tutorSettings.subtitle || 'Tutor de treino')}</p>
            </div>
          </div>

          <div className="coach-header-actions">
            <button
              type="button"
              className="coach-settings-btn"
              onClick={openSettings}
              title={tx('Definições do Tutor & Personalizar Atalhos')}
              aria-label={tx('Definições do Tutor')}
            >
              <Settings size={20} color="#CDD4C9" />
            </button>
            <button
              type="button"
              className="coach-settings-btn"
              onClick={onClose}
              title={tx('Fechar')}
              aria-label={tx('Fechar')}
            >
              <X size={19} color="#CDD4C9" />
            </button>
          </div>
        </div>

        {/* Context Bar Card with Real Weekly Tracking */}
        <div className="coach-context-bar-card">
          <div className="coach-context-item">
            <Calendar size={18} color="#FF6A1F" strokeWidth={2.2} />
            <span className="coach-context-text">{tx('Sem. {0}/4 • Dia {1}/30', currentWeekNum, userDay)}</span>
          </div>
          <div className="coach-context-divider" />
          <div className="coach-context-item">
            <HeartPulse size={18} color="#FF6A1F" strokeWidth={2.2} />
            <span className="coach-context-text">
              {tiredMusclesList.length === 0 ? tx('Prontidão alta') : tx('Recuperação ativa')}
            </span>
          </div>
        </div>

        {/* Messages Feed */}
        <div className="coach-mockup-feed">
          {messages.map((m) => {
            if (m.sender === 'user') {
              return (
                <div key={m.id} className="coach-user-bubble">
                  <span>{m.text}</span>
                </div>
              )
            }

            // AI Message Card matching mockup
            const parsed = parseMessageTitleAndBody(m.text, m.title || '')
            const cleanBody = parsed.body.replace(/^\*\*.*?\*\*\n*/, '').trim()

            return (
              <div key={m.id} className="coach-mockup-card">
                {parsed.title && (
                  <h3 className="coach-card-title">{parsed.title}</h3>
                )}

                <div className="coach-card-body">
                  {cleanBody ? (
                    cleanBody.split('\n\n').map((p, idx) => (
                      <p key={idx} className="coach-card-para">{p}</p>
                    ))
                  ) : (
                    <p className="coach-card-para">{m.text.replace(/^\*\*.*?\*\*\n*/, '')}</p>
                  )}
                </div>

                {/* Speak Button (Audio Output) */}
                <div className="coach-card-action-row">
                  <button
                    type="button"
                    className={`coach-mockup-speak-btn ${speakingMessageId === m.id ? 'active' : ''}`}
                    onClick={() => handleSpeakMessage(m.id, m.text)}
                    title={speakingMessageId === m.id ? tx('Parar leitura de voz') : tx('Ouvir resposta')}
                    aria-label={tx('Ouvir resposta')}
                  >
                    {speakingMessageId === m.id ? (
                      <>
                        <VolumeX size={19} color="#FF6A1F" />
                        <span>{tx('A falar... (Parar)')}</span>
                      </>
                    ) : (
                      <>
                        <Volume2 size={19} color="#FF6A1F" />
                        <span>{tx('Ouvir')}</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Suggested Replacements Card if any */}
                {m.replacements && m.replacements.length > 0 && (
                  <div className="coach-replacements-card">
                    <div className="rep-card-title">
                      <ShieldAlert size={15} color="#FF6A1F" />
                      <strong>{tx('Adaptação Recomendada pelo Tutor:')}</strong>
                    </div>
                    {m.replacements.map(rep => {
                      const isDone = appliedReplacements.includes(rep.fromId)
                      return (
                        <div key={rep.fromId} className="rep-row">
                          <div className="rep-info">
                            <span className="rep-from">{tx('Substituir: {0}', rep.fromName)}</span>
                            <span className="rep-arrow">➔</span>
                            <span className="rep-to">{rep.toName}</span>
                            <small className="rep-reason">{rep.reason}</small>
                          </div>
                          <button
                            type="button"
                            className={`rep-apply-btn ${isDone ? 'applied' : ''}`}
                            onClick={() => handleApplyClick(rep)}
                            disabled={isDone}
                          >
                            {isDone ? (
                              <>
                                <Check size={14} /> {tx('Aplicado')}
                              </>
                            ) : (
                              tx('Aplicar ao Treino')
                            )}
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}

                {/* AI Suggested Personalized Plan Card */}
                {m.suggestedPlan && (
                  <div className="coach-suggested-plan-card">
                    <div className="coach-plan-badge-row">
                      <div className="coach-plan-badge">
                        <Sparkles size={13} color="#FF6A1F" />
                        <span>{tx('Plano Personalizado Sugerido')}</span>
                      </div>
                      <span className="coach-plan-week-pill">
                        {tx('Semana {0} • Dia {1}', m.suggestedPlan.week || Math.ceil((m.suggestedPlan.day || userDay) / 7), m.suggestedPlan.day || userDay)}
                      </span>
                    </div>

                    <h4 className="coach-plan-title">{m.suggestedPlan.title}</h4>

                    <div className="coach-plan-meta-row">
                      <div className="coach-plan-meta-chip">
                        <Clock size={13} color="#FF8A45" />
                        <span>{m.suggestedPlan.duration || '25 min'}</span>
                      </div>
                      <div className="coach-plan-meta-chip">
                        <Flame size={13} color="#FF6A1F" />
                        <span>{m.suggestedPlan.calories || '~260 kcal'}</span>
                      </div>
                      <div className="coach-plan-meta-chip">
                        <Dumbbell size={13} color="#FF6A1F" />
                        <span>{tx('{0} exercícios', m.suggestedPlan.exercises?.length || 4)}</span>
                      </div>
                    </div>

                    {m.suggestedPlan.reason && (
                      <div className="coach-plan-reason-box">
                        <Shield size={14} color="#FF6A1F" style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>{m.suggestedPlan.reason}</span>
                      </div>
                    )}

                    {m.suggestedPlan.exercises && m.suggestedPlan.exercises.length > 0 && (
                      <div className="coach-plan-ex-list">
                        {m.suggestedPlan.exercises.map((ex, exIdx) => (
                          <div key={ex.id || exIdx} className="coach-plan-ex-item">
                            <span className="coach-plan-ex-num">{exIdx + 1}</span>
                            <div className="coach-plan-ex-info">
                              <strong className="coach-plan-ex-name">{ex.name}</strong>
                              <span className="coach-plan-ex-sets">{ex.sets} • {ex.target}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="coach-plan-action-row">
                      <button
                        type="button"
                        className={`coach-plan-apply-btn ${m.applied ? 'applied' : ''}`}
                        disabled={m.applied}
                        onClick={() => handleApplyCustomPlanAction(m.id, m.suggestedPlan)}
                        aria-label={m.applied ? tx('Plano já aplicado') : tx('Aplicar plano ao desafio')}
                      >
                        {m.applied ? (
                          <>
                            <Check size={16} />
                            <span>{tx('✓ Plano Aplicado')}</span>
                          </>
                        ) : (
                          <>
                            <Sparkles size={16} />
                            <span>{tx('⚡ Aplicar Plano')}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}

          {loading && (
            <div className="coach-mockup-card loading-card">
              <div className="coach-typing-indicator">
                <span className="typing-dot" />
                <span className="typing-dot" />
                <span className="typing-dot" />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Section: "Atalhos" matching mockup */}
        <div className="coach-shortcuts-section">
          <div className="coach-shortcuts-top-row">
            <h4 className="coach-shortcuts-title">{tx('Atalhos')}</h4>
          </div>

          <div className="coach-shortcuts-row">
            {customShortcuts.map((sc) => (
              <button
                key={sc.id}
                type="button"
                className="coach-shortcut-btn"
                onClick={() => handleSendMessage(txData(sc.prompt), txData(sc.label), sc.prompt)}
                title={txData(sc.prompt)}
              >
                <div className="coach-shortcut-icon">
                  {getShortcutIcon(sc.icon, 20, '#FF6A1F')}
                </div>
                <span className="coach-shortcut-text">{txData(sc.label)}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Input Bar matching mockup */}
        <div className="coach-mockup-input-bar">
          <button
            type="button"
            className={`coach-mockup-mic-btn ${isListening ? 'listening' : ''}`}
            onClick={toggleListening}
            title={isListening ? tx('A ouvir voz... clique para parar') : tx('Falar por voz (Microfone)')}
            aria-label={tx('Falar por voz')}
          >
            <Mic size={20} color={isListening ? '#FFB4AA' : '#CDD4C9'} />
            {isListening && <span className="coach-mic-pulse-ring" />}
          </button>

          <div className="coach-mockup-input-box">
            <input
              type="text"
              placeholder={isListening ? tx('A ouvir a tua voz... podes falar') : tx('Escreve ao teu tutor...')}
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSendMessage(inputText)}
              className="coach-input-tag"
            />
          </div>

          <button
            type="button"
            className="coach-mockup-send-btn"
            onClick={() => handleSendMessage(inputText)}
            disabled={!inputText.trim() || loading}
            title={tx('Enviar mensagem')}
            aria-label={tx('Enviar')}
          >
            <Send size={18} color="#FFFFFF" />
          </button>
        </div>

        {/* Settings Drawer / Modal */}
        {showSettingsModal && (
          <div className="coach-settings-overlay" onClick={() => setShowSettingsModal(false)}>
            <div className="coach-settings-dialog" onClick={e => e.stopPropagation()}>
              <div className="coach-settings-dialog-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Settings size={18} color="#FF6A1F" />
                  <h3 style={{ fontSize: 16, fontWeight: 800, margin: 0, color: '#F3F5EF' }}>
                    {tx('Definições do Tutor & Atalhos')}
                  </h3>
                </div>
                <button
                  type="button"
                  className="coach-settings-btn"
                  onClick={() => setShowSettingsModal(false)}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Tabs */}
              <div className="coach-settings-tabs">
                <button
                  type="button"
                  className={`coach-settings-tab ${activeSettingsTab === 'tutor' ? 'active' : ''}`}
                  onClick={() => setActiveSettingsTab('tutor')}
                >
                  {tx('Tutor')}
                </button>
                <button
                  type="button"
                  className={`coach-settings-tab ${activeSettingsTab === 'shortcuts' ? 'active' : ''}`}
                  onClick={() => setActiveSettingsTab('shortcuts')}
                >
                  {tx('Meus Atalhos ({0})', customShortcuts.length)}
                </button>
                <button
                  type="button"
                  className={`coach-settings-tab ${activeSettingsTab === 'suggestions' ? 'active' : ''}`}
                  onClick={() => setActiveSettingsTab('suggestions')}
                >
                  {tx('💡 Sugestões da IA')}
                </button>
                <button
                  type="button"
                  className={`coach-settings-tab ${activeSettingsTab === 'memory' ? 'active' : ''}`}
                  onClick={() => setActiveSettingsTab('memory')}
                >
                  {tx('Memória ({0})', coachMemory.memoryFacts?.length || 0)}
                </button>
              </div>

              <div className="coach-settings-dialog-body">
                {/* TAB 1: Personalizar Tutor */}
                {activeSettingsTab === 'tutor' && (
                  <div className="coach-tab-content">
                    <p style={{ fontSize: 12.5, color: '#A0A99E', margin: '0 0 12px' }}>
                      {tx('Personaliza o nome, subtítulo e estilo de comunicação do teu tutor pessoal.')}
                    </p>

                    <div className="coach-form-group">
                      <label className="coach-form-label">{tx('Nome do Tutor:')}</label>
                      <input
                        type="text"
                        className="coach-form-input"
                        value={editTutorName}
                        onChange={e => setEditTutorName(e.target.value)}
                        placeholder={tx('Ex: Pulse30 Coach IA')}
                      />
                    </div>

                    <div className="coach-form-group">
                      <label className="coach-form-label">{tx('Subtítulo / Função:')}</label>
                      <input
                        type="text"
                        className="coach-form-input"
                        value={editTutorSubtitle}
                        onChange={e => setEditTutorSubtitle(e.target.value)}
                        placeholder={tx('Ex: Tutor de treino')}
                      />
                    </div>

                    <div className="coach-form-group">
                      <label className="coach-form-label">{tx('Estilo / Tom de Comunicação:')}</label>
                      <select
                        className="coach-form-select"
                        value={editTutorTone}
                        onChange={e => setEditTutorTone(e.target.value)}
                      >
                        <option value="balanced">{tx('Equilibrado & Positivo (Direto e encorajador)')}</option>
                        <option value="energetic">{tx('Motivador & Enérgico (Alta energia e foco em superação)')}</option>
                        <option value="rehab">{tx('Cuidadoso & Articular (Foco em proteção e zero lesões)')}</option>
                        <option value="technical">{tx('Técnico & Fisiológico (Biomecânica e controle muscular)')}</option>
                      </select>
                    </div>

                    <button
                      type="button"
                      className="coach-primary-btn"
                      onClick={handleSaveTutorSettings}
                      style={{ marginTop: 12 }}
                    >
                      {tx('Guardar Alterações do Tutor')}
                    </button>
                  </div>
                )}

                {/* TAB 2: Personalizar Atalhos */}
                {activeSettingsTab === 'shortcuts' && (
                  <div className="coach-tab-content">
                    <p style={{ fontSize: 12.5, color: '#A0A99E', margin: '0 0 12px' }}>
                      {tx('Cria as tuas próprias perguntas rápidas com um nome e um ícone. Elas aparecem diretamente nos atalhos do ecrã!')}
                    </p>

                    {/* Add Shortcut Form */}
                    <form onSubmit={handleAddCustomShortcut} className="coach-shortcut-form">
                      <h4 style={{ fontSize: 13, fontWeight: 700, margin: '0 0 8px', color: '#F3F5EF' }}>
                        {tx('+ Criar Nova Pergunta Personalizada')}
                      </h4>

                      <div className="coach-form-group">
                        <label className="coach-form-label">{tx('Nome do Atalho (visível no ecrã):')}</label>
                        <input
                          type="text"
                          className="coach-form-input"
                          value={newShortcutLabel}
                          onChange={e => setNewShortcutLabel(e.target.value)}
                          placeholder={tx('Ex: Alongar pescoço, Respiração, etc.')}
                        />
                      </div>

                      <div className="coach-form-group">
                        <label className="coach-form-label">{tx('Escolher Ícone:')}</label>
                        <div className="coach-icon-selector">
                          {AVAILABLE_SHORTCUT_ICONS.map(ic => {
                            const Comp = ic.icon
                            const isSelected = newShortcutIcon === ic.id
                            return (
                              <button
                                key={ic.id}
                                type="button"
                                className={`coach-icon-opt ${isSelected ? 'selected' : ''}`}
                                onClick={() => setNewShortcutIcon(ic.id)}
                                title={tx(ic.label)}
                              >
                                <Comp size={18} color={isSelected ? '#FF6A1F' : '#A0A99E'} />
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      <div className="coach-form-group">
                        <label className="coach-form-label">{tx('Pergunta / Mensagem enviada à IA:')}</label>
                        <textarea
                          className="coach-form-textarea"
                          rows={2}
                          value={newShortcutPrompt}
                          onChange={e => setNewShortcutPrompt(e.target.value)}
                          placeholder={tx('Ex: Sinto tensão no pescoço após a sessão, que alongamento rápido me recomendas?')}
                        />
                      </div>

                      <button type="submit" className="coach-primary-btn">
                        <Plus size={15} /> {tx('Adicionar aos Atalhos')}
                      </button>
                    </form>

                    {/* Current Shortcuts List */}
                    <div style={{ marginTop: 18 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <h4 style={{ fontSize: 13, fontWeight: 700, margin: 0, color: '#F3F5EF' }}>
                          {tx('Atalhos Atuais no Ecrã:')}
                        </h4>
                        <button
                          type="button"
                          onClick={handleResetShortcuts}
                          style={{ background: 'none', border: 'none', color: '#FF6A1F', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}
                        >
                          {tx('Restaurar Padrão')}
                        </button>
                      </div>

                      <div className="coach-shortcuts-manage-list">
                        {customShortcuts.map(sc => (
                          <div key={sc.id} className="coach-manage-item">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div className="coach-manage-icon">
                                {getShortcutIcon(sc.icon, 16, '#FF6A1F')}
                              </div>
                              <div>
                                <strong style={{ fontSize: 13, color: '#F3F5EF', display: 'block' }}>{txData(sc.label)}</strong>
                                <span style={{ fontSize: 11, color: '#A0A99E' }}>{txData(sc.prompt).slice(0, 48)}...</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              className="coach-delete-btn"
                              onClick={() => handleDeleteShortcut(sc.id)}
                              title={tx('Remover atalho')}
                            >
                              <Trash2 size={14} color="#FFB4AA" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: Sugestões da IA na aba de dúvidas */}
                {activeSettingsTab === 'suggestions' && (
                  <div className="coach-tab-content">
                    <p style={{ fontSize: 12.5, color: '#A0A99E', margin: '0 0 12px' }}>
                      {tx('Dúvidas frequentes sugeridas pela IA com base em calistenia e prevenção de lesões. Clica em "Adicionar" para colocar no teu ecrã principal!')}
                    </p>

                    <div className="coach-suggestions-list">
                      {AI_SUGGESTIONS_POOL.map(sug => {
                        const isAdded = customShortcuts.some(s => s.label.toLowerCase() === sug.label.toLowerCase())
                        return (
                          <div key={sug.id} className="coach-suggestion-card">
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                              <div className="coach-manage-icon" style={{ marginTop: 2 }}>
                                {getShortcutIcon(sug.icon, 18, '#FF6A1F')}
                              </div>
                              <div style={{ flex: 1 }}>
                                <strong style={{ fontSize: 13, color: '#F3F5EF', display: 'block' }}>{txData(sug.label)}</strong>
                                <p style={{ fontSize: 12, color: '#CDD4C9', margin: '3px 0 0', lineHeight: 1.35 }}>
                                  "{txData(sug.prompt)}"
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              className={`coach-add-sug-btn ${isAdded ? 'added' : ''}`}
                              onClick={() => handleAddSuggestionShortcut(sug)}
                              disabled={isAdded}
                            >
                              {isAdded ? (
                                <>
                                  <Check size={13} /> {tx('Nos Atalhos')}
                                </>
                              ) : (
                                <>
                                  <Plus size={13} /> {tx('Adicionar aos Atalhos')}
                                </>
                              )}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* TAB 4: Memória */}
                {activeSettingsTab === 'memory' && (
                  <div className="coach-tab-content">
                    <p style={{ fontSize: 12.5, color: '#A0A99E', margin: '0 0 10px' }}>
                      {tx('O teu tutor lembra-se automaticamente das tuas preferências, histórico de dor e substituições de exercícios.')}
                    </p>

                    {coachMemory.memoryFacts?.length > 0 ? (
                      <ul className="coach-memory-list">
                        {coachMemory.memoryFacts.map((fact, idx) => (
                          <li key={idx} className="coach-memory-item">
                            <span className="coach-memory-bullet">•</span>
                            <span>{memoryFactText(fact)}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p style={{ fontSize: 12, color: '#A0A99E', margin: '8px 0' }}>
                        {tx('Nenhum fato gravado ainda. À medida que conversas, o tutor guarda automaticamente informações essenciais!')}
                      </p>
                    )}

                    <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                      <button
                        type="button"
                        onClick={handleNewConversation}
                        style={{
                          background: '#1A201B',
                          border: '1px solid rgba(232, 240, 226, 0.14)',
                          color: '#F3F5EF',
                          fontSize: 12,
                          fontWeight: 700,
                          padding: '8px 12px',
                          borderRadius: 8,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6
                        }}
                      >
                        <RotateCcw size={14} /> {tx('Nova Conversa')}
                      </button>

                      <button
                        type="button"
                        onClick={handleClearAllMemory}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#FFB4AA',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4
                        }}
                      >
                        <Trash2 size={14} /> {tx('Limpar toda a memória')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
