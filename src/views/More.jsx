import { Fragment, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import AdjustPlanModal from '../components/AdjustPlanModal.jsx'
import AICoachModal from '../components/AICoachModal.jsx'
import SubscriptionModal from '../components/SubscriptionModal.jsx'
import ReferralModal from '../components/ReferralModal.jsx'
import InstallAppModal from '../components/InstallAppModal.jsx'
import { PAYWALL_ON } from '../lib/billing.js'
import { MOBILE } from '../lib/mobile.js'
import { usePwaInstall } from '../lib/pwaInstall.js'
import { openPrintablePlanPdf } from '../lib/printablePlan.js'
import { getQuizText } from '../lib/quizTranslations.js'
import { tx } from '../lib/appText.js'
import Icon from '../components/Icon.jsx'
import QI from '../components/QuizIcons.jsx'
import { Card, Eyebrow, PageHead, Pill, Ring, Row, Sec, Tile, Bar } from '../components/P30.jsx'
import '../styles/screen-more.css'

// Fills {0}, {1}… of a translated sentence with React nodes (a coloured number).
const rich = (str, ...nodes) => str.split(/\{(\d+)\}/).map((part, i) => (i % 2 ? <Fragment key={i}>{nodes[+part]}</Fragment> : part))

/* ------------------------------------------------------------------------
   Drawn icons for every entry of "Mais" (quiz style: 32×32, outline in the
   tile's sand colour + one orange detail that says what the entry does).
   ------------------------------------------------------------------------ */
const ACC = '#FF6A1F'
const INK = '#1A0C03'
function G({ children, size = 26, sw = 2 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={sw}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  )
}
const MI = {
  // three sliders, orange knobs at different heights
  Sliders: () => (
    <G>
      <path d="M8 5v12M8 23v4M16 5v3M16 14v13M24 5v9M24 20v7" />
      <rect x="4.6" y="17" width="6.8" height="6" rx="2" fill={ACC} stroke="none" />
      <rect x="12.6" y="8" width="6.8" height="6" rx="2" fill={ACC} stroke="none" />
      <rect x="20.6" y="14" width="6.8" height="6" rx="2" fill={ACC} stroke="none" />
    </G>
  ),
  // printer with the orange sheet coming out
  Printer: () => (
    <G>
      <path d="M9 11.5V5.5a1.5 1.5 0 0 1 1.5-1.5h11a1.5 1.5 0 0 1 1.5 1.5v6" />
      <path d="M8.5 23H6.5a2.5 2.5 0 0 1-2.5-2.5v-6.5a2.5 2.5 0 0 1 2.5-2.5h19a2.5 2.5 0 0 1 2.5 2.5v6.5a2.5 2.5 0 0 1-2.5 2.5h-2" />
      <rect x="9" y="18" width="14" height="10.5" rx="1.4" fill={ACC} stroke="none" />
      <path d="M12 21.6h8M12 24.8h5" stroke={INK} strokeWidth="1.8" />
      <circle cx="23.6" cy="15.4" r="1.3" fill="currentColor" stroke="none" />
    </G>
  ),
  // clock turning back, orange hands
  History: () => (
    <G>
      <path d="M6.2 16.4a9.8 9.8 0 1 0 2.9-7" />
      <path d="M5.4 4.8v5.4h5.4" />
      <path d="M16 10.2v6.2l4.2 2.6" stroke={ACC} strokeWidth="2.6" />
    </G>
  ),
  // chat bubble with the coach's spark
  Coach: () => (
    <G>
      <path d="M4.5 8a3.5 3.5 0 0 1 3.5-3.5h16A3.5 3.5 0 0 1 27.5 8v9.5A3.5 3.5 0 0 1 24 21h-9.5l-6 5v-5H8a3.5 3.5 0 0 1-3.5-3.5z" />
      <path d="M16 6.8c.45 3.3 1.8 4.8 5.1 5.3-3.3.5-4.65 2-5.1 5.3-.45-3.3-1.8-4.8-5.1-5.3 3.3-.5 4.65-2 5.1-5.3z" fill={ACC} stroke="none" />
    </G>
  ),
  // scan frame with an orange pulse line
  Scan: () => (
    <G>
      <path d="M4 10.5V7a3 3 0 0 1 3-3h3.5M21.5 4H25a3 3 0 0 1 3 3v3.5M28 21.5V25a3 3 0 0 1-3 3h-3.5M10.5 28H7a3 3 0 0 1-3-3v-3.5" />
      <path d="M7.5 16.5h4.2l2.2-5 4 10 2.4-5h4.2" stroke={ACC} strokeWidth="2.4" />
    </G>
  ),
  // cog with an orange hub
  Gear: () => (
    <G>
      <path d="M16 3.6v3.6M16 24.8v3.6M3.6 16h3.6M24.8 16h3.6M7.2 7.2l2.6 2.6M22.2 22.2l2.6 2.6M7.2 24.8l2.6-2.6M22.2 9.8l2.6-2.6" strokeWidth="3.4" />
      <circle cx="16" cy="16" r="8.4" />
      <circle cx="16" cy="16" r="3.6" fill={ACC} stroke="none" />
    </G>
  ),
  // the quiz clipboard with an orange "again" arrow
  Retake: () => (
    <G>
      <rect x="6.5" y="5.5" width="19" height="23" rx="3" />
      <rect x="11.5" y="3.2" width="9" height="4.8" rx="1.6" fill="currentColor" stroke="none" />
      <path d="M21 19a5 5 0 1 1-1.6-3.7" stroke={ACC} strokeWidth="2.4" />
      <path d="M20.2 12v3.6h-3.6" stroke={ACC} strokeWidth="2.4" />
    </G>
  ),
  // phone with an orange download arrow
  Install: () => (
    <G>
      <rect x="8.5" y="3" width="15" height="26" rx="3.4" />
      <path d="M14 6.6h4" />
      <path d="M16 10.5v9M12.2 16l3.8 3.8 3.8-3.8" stroke={ACC} strokeWidth="2.6" />
      <path d="M12.5 24h7" stroke={ACC} strokeWidth="2.2" />
    </G>
  ),
  // gift box (ribbon drawn in ink when the tile is orange)
  Gift: ({ accent = ACC }) => (
    <G>
      <rect x="5" y="13" width="22" height="14.5" rx="2.4" />
      <rect x="3.8" y="8.8" width="24.4" height="5" rx="1.6" />
      <path d="M16 8.8v18.7" stroke={accent} strokeWidth="3.2" />
      <path d="M16 8.6c-1.6-3.9-7-4.9-7-1.8 0 1.7 3.4 1.8 7 1.8zM16 8.6c1.6-3.9 7-4.9 7-1.8 0 1.7-3.4 1.8-7 1.8z" stroke={accent} />
    </G>
  ),
  // bank card with an orange chip
  Card: () => (
    <G>
      <rect x="3.5" y="7" width="25" height="18" rx="3.2" />
      <path d="M3.5 12.2h25" strokeWidth="3" />
      <rect x="7" y="17" width="6.4" height="4.4" rx="1.2" fill={ACC} stroke="none" />
      <path d="M17.5 19.2h6.5" />
    </G>
  ),
  // training at home: house with an orange door
  Home: () => (
    <G>
      <path d="M4.5 15 16 5.5 27.5 15" />
      <path d="M7.8 12.6V26a1.5 1.5 0 0 0 1.5 1.5h13.4a1.5 1.5 0 0 0 1.5-1.5V12.6" />
      <rect x="13.2" y="18" width="5.6" height="9.5" rx="1.2" fill={ACC} stroke="none" />
    </G>
  ),
  // full gym: barbell with orange plates
  Gym: () => (
    <G>
      <path d="M3 16h26" strokeWidth="2.4" />
      <rect x="6.5" y="8.5" width="4" height="15" rx="1.4" fill={ACC} stroke="none" />
      <rect x="21.5" y="8.5" width="4" height="15" rx="1.4" fill={ACC} stroke="none" />
      <rect x="11.5" y="11" width="2.6" height="10" rx="1" />
      <rect x="17.9" y="11" width="2.6" height="10" rx="1" />
    </G>
  ),
  // calisthenics: pull-up bar with a figure
  Bar: () => (
    <G>
      <path d="M3.5 5h25" strokeWidth="2.4" />
      <path d="M10.5 5.5v2.5M21.5 5.5v2.5" />
      <circle cx="16" cy="11.4" r="2.6" fill={ACC} stroke="none" />
      <path d="m10.5 8 5.5 7 5.5-7M16 15v6.5M16 21.5l-3 6M16 21.5l3 6" />
    </G>
  ),
}

// Quiz goal → the same drawing the person tapped in the quiz
const GOAL_ICON = {
  burn: QI.FatBurn, endurance: QI.FatBurn,
  muscle: QI.Muscle, strength: QI.Muscle,
  tone: QI.Tone,
  mobility: QI.Mobility, mobility_posture: QI.Mobility,
}
const MODALITY_ICON = { calisthenics: MI.Bar, home_bodyweight: MI.Home, home_equipment: MI.Home, gym: MI.Gym }
const timerFor = m => (m <= 15 ? QI.Timer15 : m <= 20 ? QI.Timer20 : QI.Timer30)

export default function More() {
  const navigate = useNavigate()
  const S = useStore(s => s.S)
  const challenge = S.challenge || {}
  const sub = S.subscription || {}
  const lang = S.lang || 'pt'

  const update = useStore(s => s.update)
  const [nameDraft, setNameDraft] = useState(challenge.name || '')
  const saveName = () => {
    const clean = nameDraft.trim().replace(/\s+/g, ' ').slice(0, 40)
    if (clean === (challenge.name || '')) return
    update(s => { if (s.challenge) s.challenge.name = clean })
  }
  const [adjustPlanOpen, setAdjustPlanOpen] = useState(false)
  const [aiCoachOpen, setAiCoachOpen] = useState(false)
  const [subModalOpen, setSubModalOpen] = useState(false)
  const [referralModalOpen, setReferralModalOpen] = useState(false)
  const [installModalOpen, setInstallModalOpen] = useState(false)
  const [calendarModalOpen, setCalendarModalOpen] = useState(false)
  const pwa = usePwaInstall()

  const completedCount = challenge.completedDays?.length || 0
  const streak = challenge.streak || 0
  const currentDay = challenge.currentDay || 1
  const dailyTime = Number(challenge.dailyTime) || 20

  const modalityLabels = {
    calisthenics: tx('Calistenia'),
    home_bodyweight: tx('Casa (Peso Corporal)'),
    home_equipment: tx('Casa (Com Equipamento)'),
    gym: tx('Ginásio Completo')
  }

  // The quiz's own goal names (burn / muscle / tone / mobility); the plan editor's goals keep theirs.
  const goalLabels = {
    burn: getQuizText(lang, 's0GoalBurn'),
    muscle: getQuizText(lang, 's0GoalMuscle'),
    tone: getQuizText(lang, 's0GoalTone'),
    mobility: getQuizText(lang, 's0GoalMobility'),
    strength: tx('Força & Potência'),
    endurance: tx('Resistência & Fôlego'),
    mobility_posture: tx('Mobilidade & Postura'),
  }
  // A plan rebuilt in "Ajustar plano" with goal 'muscle'/'tone' uses that editor's wording
  if (challenge.modality) {
    goalLabels.muscle = tx('Hipertrofia & Volume')
    goalLabels.tone = tx('Queima & Definição')
  }
  const GoalIcon = GOAL_ICON[challenge.goal] || QI.FatBurn
  const ModIcon = MODALITY_ICON[challenge.modality] || MI.Home
  const TimerIcon = timerFor(dailyTime)
  const initial = (nameDraft.trim()[0] || '').toUpperCase()

  const retake = () => {
    // the new plan starts again from day 1 — say so before throwing the old one away
    if (window.confirm(tx('Refazer o questionário cria um plano novo que começa no dia 1. O teu histórico de treinos fica guardado. Continuar?'))) navigate('/quiz')
  }

  return (
    <div className="view-content p30m">
      <PageHead
        eyebrow={tx('Perfil e plano')}
        title={tx('Mais')}
        sub={tx('O teu plano, histórico e definições')}
        actions={(
          <button type="button" className="p30-iconbtn" onClick={() => navigate('/settings')} aria-label={tx('Definições da Aplicação')}>
            <Icon name="gear" />
          </button>
        )}
      />

      {/* HERO — who you are and where you are in the 30 days */}
      <Card hot className="p30m-hero p30-rise d1">
        {/* NAME — what the app and the coach call you */}
        <label className="p30m-id">
          <span className="p30m-avatar" aria-hidden="true">{initial || <Icon name="person" />}</span>
          <span className="p30m-name">
            <span className="p30m-name-lbl">{tx('O teu nome')}</span>
            <input
              type="text"
              autoComplete="given-name"
              maxLength={40}
              placeholder={tx('Como te devemos chamar?')}
              value={nameDraft}
              onChange={e => setNameDraft(e.target.value)}
              onBlur={saveName}
              onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
            />
          </span>
          <span className="p30m-edit" aria-hidden="true"><Icon name="pencil" /></span>
        </label>

        <div className="p30m-prog">
          <Ring value={completedCount} max={30} size={92} stroke={8} big={completedCount} small={tx('de 30')} />
          <div className="p30m-prog-txt">
            <Eyebrow tone="acc">{tx('Progresso Atual')}</Eyebrow>
            <p className="p30m-day">{rich(tx('Dia {0} de 30'), <em>{currentDay}</em>)}</p>
            <span className="p30m-meta">{tx('{0} de 30 dias concluídos ({1}%)', completedCount, Math.round((completedCount / 30) * 100))}</span>
          </div>
        </div>

        <div className="p30m-facts">
          <div className="p30m-fact">
            <Tile><GoalIcon size={28} /></Tile>
            <span className="p30m-fact-txt">
              <span className="p30m-fact-l">{tx('Objetivo')}</span>
              <span className="p30m-fact-v">{goalLabels[challenge.goal] || getQuizText(lang, 's0GoalBurn')}</span>
            </span>
          </div>
          <div className="p30m-fact">
            <Tile><ModIcon /></Tile>
            <span className="p30m-fact-txt">
              <span className="p30m-fact-l">{tx('Modalidade')}</span>
              <span className="p30m-fact-v">{modalityLabels[challenge.modality] || tx('Casa (Peso Corporal)')}</span>
            </span>
          </div>
        </div>

        <div className="p30m-pills">
          <Pill tone="muted" icon={<TimerIcon size={15} />}>{tx('{0} min por dia', dailyTime)}</Pill>
          <Pill tone="acc" icon={<Icon name="flame" />}>{tx('{0} dias seguidos', streak)}</Pill>
        </div>
      </Card>

      {/* 1. PLAN & WORKOUT */}
      <Sec className="p30-rise d2">{tx('Plano & Treino')}</Sec>
      <div className="p30m-group p30-rise d2">
        <Row icon={<MI.Sliders />} title={tx('Ajustar Plano de Treino')} sub={tx('Muda o tipo de treino, o objetivo ou os dias')} onClick={() => setAdjustPlanOpen(true)} />
        <Row data-more="calendar" icon={<QI.YearEnd size={26} />} title={tx('Calendário do Desafio (30 Dias)')} sub={tx('Os 30 dias de uma vez, com os que já fizeste')} onClick={() => setCalendarModalOpen(true)} />
        <Row icon={<MI.Printer />} title={getQuizText(lang, 'morePdfTitle')} sub={getQuizText(lang, 'morePdfSub')} onClick={() => openPrintablePlanPdf(challenge, lang)} />
        <Row icon={<MI.History />} title={tx('Histórico de Treinos')} sub={tx('Consultar sessões realizadas e registos detalhados')} onClick={() => navigate('/history')} />
      </div>

      {/* 2. AI & HEALTH */}
      <Sec className="p30-rise d3">{tx('Inteligência Artificial & Saúde')}</Sec>
      <div className="p30m-group p30-rise d3">
        <Row icon={<MI.Coach />} title={tx('Coach IA & Adaptação')} sub={tx('Substituição de exercícios para dores ou limitações')} onClick={() => setAiCoachOpen(true)} />
        <Row icon={<MI.Scan />} title={tx('Bio-Scan Térmico & Métricas')} sub={tx('Análise de ativação muscular e gráficos corporais')} onClick={() => navigate('/stats')} />
      </div>

      {/* 3. SETTINGS & ACCOUNT */}
      <Sec className="p30-rise d4">{tx('Definições & Perfil')}</Sec>
      <div className="p30m-group p30-rise d4">
        {PAYWALL_ON && (
          <Row
            hot
            tone="solid"
            className="p30m-row-gift"
            icon={<MI.Gift accent={INK} />}
            title={tx('Convida & Ganha (15 dias grátis)')}
            sub={tx('Partilha o teu link: o teu amigo ganha 15 dias grátis e tu ganhas 5,00 €')}
            onClick={() => setReferralModalOpen(true)}
          />
        )}
        <Row icon={<MI.Gear />} title={tx('Definições da Aplicação')} sub={tx('Sons, temporizador de descanso e opções gerais')} onClick={() => navigate('/settings')} />
        <Row icon={<MI.Retake />} title={tx('Recalibrar Perfil Completo')} sub={tx('Repetir o questionário e gerar um plano novo (recomeça no dia 1)')} onClick={retake} />
        {!MOBILE && !pwa.isStandalone && (
          <Row data-more="install" icon={<MI.Install />} title={tx('Instalar App no Telemóvel')} sub={tx('Adiciona o Pulse30 ao ecrã inicial (iPhone e Android)')} onClick={() => setInstallModalOpen(true)} />
        )}
        {PAYWALL_ON && (
          <Row
            icon={<MI.Card />}
            title={tx('Gerir subscrição')}
            sub={sub.is_vip_pass ? (sub.vip_label || tx('Passe VIP ativo')) : sub.has_access ? tx('Plano, upgrade e faturação') : tx('Reativar o teu acesso')}
            onClick={() => setSubModalOpen(true)}
          />
        )}
      </div>

      {/* 30-DAY CALENDAR (bottom sheet) */}
      {calendarModalOpen && (
        <div className="p30m-overlay" onClick={() => setCalendarModalOpen(false)}>
          <div className="p30m-sheet" role="dialog" aria-modal="true" aria-labelledby="p30m-cal-title" onClick={e => e.stopPropagation()}>
            <div className="p30m-grab" aria-hidden="true" />
            <div className="p30m-sheet-head">
              <div>
                <Eyebrow icon={<Icon name="calendar" />}>{tx('Desafio 30 dias')}</Eyebrow>
                <h3 id="p30m-cal-title" className="p30m-sheet-title">{tx('Calendário do Desafio (30 Dias)')}</h3>
                <p className="p30m-sheet-sub">{tx('{0} de 30 dias concluídos ({1}%)', completedCount, Math.round((completedCount / 30) * 100))}</p>
              </div>
              <button type="button" className="p30-iconbtn p30m-close" onClick={() => setCalendarModalOpen(false)} aria-label={tx('Fechar')}>
                <Icon name="xmark" />
              </button>
            </div>
            <Bar value={completedCount} max={30} label={tx('Progresso Atual')} />

            <div className="p30m-cal">
              {Array.from({ length: 30 }, (_, i) => i + 1).map(day => {
                const isDone = challenge.completedDays?.includes(day)
                const isCurrent = day === currentDay
                return (
                  <div
                    key={day}
                    className={'p30m-cell' + (isDone ? ' is-done' : isCurrent ? ' is-today' : '')}
                    style={{ animationDelay: `${Math.min(day, 30) * 0.012}s` }}
                    aria-label={tx('D{0}', day)}
                  >
                    {isDone ? <Icon name="check" /> : <small>{tx('Dia')}</small>}
                    <span>{day}</span>
                  </div>
                )
              })}
            </div>

            <div className="p30m-legend">
              <span><i className="is-done" />{tx('Feito')}</span>
              <span><i className="is-today" />{tx('Hoje')}</span>
              <span><i />{tx('A seguir')}</span>
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      <AdjustPlanModal open={adjustPlanOpen} onClose={() => setAdjustPlanOpen(false)} />
      <AICoachModal open={aiCoachOpen} onClose={() => setAiCoachOpen(false)} />
      <SubscriptionModal open={subModalOpen} onClose={() => setSubModalOpen(false)} />
      <ReferralModal open={referralModalOpen} onClose={() => setReferralModalOpen(false)} />
      <InstallAppModal open={installModalOpen} onClose={() => setInstallModalOpen(false)} />
    </div>
  )
}
