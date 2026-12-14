import { useState, useMemo, useEffect, useId } from 'react'
import { useStore } from '../store/useStore.js'
import { tx } from '../lib/appText.js'
import { planFocusText, planText } from '../lib/challengePlan.js'
import Icon from './Icon.jsx'
import QI from './QuizIcons.jsx'
import { Eyebrow, Tile, Cta } from './P30.jsx'
import '../styles/screen-plan.css'

// Exercise presets mapped by modality
const MODALITY_EXERCISES = {
  calisthenics: {
    upper: ['0003', '0001', '0006', '3220'],
    lower: ['0980', '0987', '3294', '1408'],
    core: ['0972', '1408', '0003', '3672'],
    full: ['0003', '0980', '0972', '3220', '1408'],
    recovery: ['1405', '1368', '1512']
  },
  home_bodyweight: {
    upper: ['0003', '0001', '1408', '0972'],
    lower: ['0980', '0987', '3294', '1408'],
    core: ['0972', '1408', '3672', '0003'],
    full: ['0980', '0003', '0972', '1408', '3294'],
    recovery: ['1405', '1368', '1512']
  },
  home_equipment: {
    upper: ['0003', '0001', '0006', '3220'],
    lower: ['0980', '0987', '3294', '1408'],
    core: ['0972', '1408', '3672', '0003'],
    full: ['0003', '0980', '0006', '0972', '1408'],
    recovery: ['1405', '1368', '1512']
  },
  gym: {
    upper: ['0003', '0001', '0006', '3220'],
    lower: ['0980', '0987', '3294', '1408'],
    core: ['0972', '1408', '3672', '0003'],
    full: ['0003', '0980', '0006', '0972', '1408'],
    recovery: ['1405', '1368', '1512']
  }
}

// The drawing that says what a plan day trains. Days built from the quiz store a zone id
// (abs, glutes…); days rebuilt here store a Portuguese label ('Superior & Core'…); rest days
// are recovery and mobility. Shared by the Plan screen and its routine editor.
const ZONE_ICON = { abs: QI.ZoneAbs, glutes: QI.ZoneGlutes, legs: QI.ZoneLegs, arms: QI.ZoneArms, back: QI.ZoneBack }
function focusIconOf(target, isRest) {
  const s = String(target || '')
  if (isRest || /recupera|descanso|mobilidade|alongamento/i.test(s)) return QI.Mobility
  if (ZONE_ICON[s]) return ZONE_ICON[s]
  if (/superior|braço|peito|ombro/i.test(s)) return QI.ZoneArms
  if (/glúteo/i.test(s)) return QI.ZoneGlutes
  if (/perna|inferior|coxa/i.test(s)) return QI.ZoneLegs
  if (/costas|postura/i.test(s)) return QI.ZoneBack
  if (/abdómen|abdomen|core|barriga/i.test(s)) return QI.ZoneAbs
  if (/corpo inteiro|full body/i.test(s)) return QI.Tone
  return null
}
export function PlanFocusIcon({ target, isRest, size = 24, color, accent, fallback = null }) {
  const Ic = focusIconOf(target, isRest)
  return Ic ? <Ic size={size} color={color} accent={accent} /> : fallback
}

// Level as signal bars: one, two or three filled.
function LevelBars({ n }) {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" className="pl2-levelbars">
      {[0, 1, 2].map(i => (
        <rect key={i} x={3 + i * 6} y={14 - i * 5} width="4" height={5 + i * 5} rx="1.4"
          fill={i < n ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.4" opacity={i < n ? 1 : 0.45} />
      ))}
    </svg>
  )
}

// Numbered step label like the quiz's question header ("1 · MODALIDADE DE TREINO").
// The translated labels keep their own "1." prefix, so it is taken off and drawn as a badge.
function Step({ n, label, right }) {
  return (
    <div className="pl2-step">
      <span className="pl2-step-n">{n}</span>
      <span className="pl2-step-label">{String(label).replace(/^\s*\d+\.\s*/, '')}</span>
      <span className="pl2-step-line" aria-hidden="true" />
      {right}
    </div>
  )
}

// One answer, drawn like the quiz's options: icon tile, title, one line, round check.
function Opt({ on, onClick, icon, title, desc }) {
  return (
    <button type="button" className={'pl2-opt' + (on ? ' is-on' : '')} onClick={onClick} aria-pressed={on}>
      <Tile tone={on ? 'solid' : undefined}>{icon}</Tile>
      <span className="pl2-opt-txt">
        <span className="pl2-opt-title">{title}</span>
        {desc && <span className="pl2-opt-desc">{desc}</span>}
      </span>
      <span className="pl2-opt-radio" aria-hidden="true">{on && <Icon name="check" />}</span>
    </button>
  )
}

const MODALITY_ICON = { calisthenics: 'pullup', home_bodyweight: 'house', home_equipment: 'kettlebell', gym: 'barbell' }
const GOAL_ICON = { strength: QI.Muscle, endurance: QI.EnergyFull, mobility_posture: QI.Mobility, muscle: QI.ZoneArms, tone: QI.FatBurn }

// preset (optional): { modality, goal } chosen before opening, e.g. from a themed programme card.
export default function AdjustPlanModal({ open, onClose, onSaved, preset }) {
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const titleId = useId()

  const currentModality = S.challenge?.modality || 'home_bodyweight'
  const currentGoal = S.challenge?.goal || 'tone'
  const currentLevel = S.challenge?.level || 'intermediate'
  const currentDaysPerWeek = S.challenge?.daysPerWeek || 5

  const [draftModality, setDraftModality] = useState(currentModality)
  const [draftGoal, setDraftGoal] = useState(currentGoal)
  const [draftLevel, setDraftLevel] = useState(currentLevel)
  const [draftDaysPerWeek, setDraftDaysPerWeek] = useState(currentDaysPerWeek)
  const [successNotice, setSuccessNotice] = useState(false)

  // Each opening starts from the plan as it is now (or the programme that was tapped), not
  // from choices left behind by an earlier, cancelled visit.
  useEffect(() => {
    if (!open) return
    setDraftModality(preset?.modality || currentModality)
    setDraftGoal(preset?.goal || currentGoal)
    setDraftLevel(currentLevel)
    setDraftDaysPerWeek(currentDaysPerWeek)
    setSuccessNotice(false)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  // Lists keep their Portuguese labels: the programme title is saved from them and translated
  // where it is shown (planText). Here they are shown through tx().
  // Modalities list
  const modalities = [
    { id: 'calisthenics', label: 'Calistenia', desc: 'Peso corporal, domínio articular e progressões atléticas' },
    { id: 'home_bodyweight', label: 'Casa (Peso Corporal)', desc: 'Treinos funcionais em casa sem necessidade de equipamento' },
    { id: 'home_equipment', label: 'Casa (Com Equipamento)', desc: 'Adaptado a halteres, elásticos e espaço doméstico' },
    { id: 'gym', label: 'Ginásio Completo', desc: 'Exercícios livres, máquinas e sobrecarga progressiva' }
  ]

  // Goals list
  const goals = [
    { id: 'strength', label: 'Força & Potência', desc: 'Mais tensão muscular, repetições firmes e densidade' },
    { id: 'endurance', label: 'Resistência & Fôlego', desc: 'Circuitos aeróbicos, cadência e queima calórica' },
    { id: 'mobility_posture', label: 'Mobilidade & Postura', desc: 'Descompressão da coluna, alinhamento e core estável' },
    { id: 'muscle', label: 'Hipertrofia & Volume', desc: 'Estímulo focado no crescimento e tonificação muscular' },
    { id: 'tone', label: 'Queima & Definição', desc: 'Definição abdominal, perda de gordura e firmeza corporal' }
  ]

  // Levels list
  const levels = [
    { id: 'beginner', label: 'Iniciante', reps: '10–12', sets: 3, rest: '60s' },
    { id: 'intermediate', label: 'Intermédio', reps: '12–15', sets: 3, rest: '45s' },
    { id: 'advanced', label: 'Avançado', reps: '15–20', sets: 4, rest: '30s' }
  ]

  // Generate a live preview of week 1 with the selected draft settings. Titles are the same
  // Portuguese texts the plan saves and are translated when rendered (planText): the memo can be
  // built before the app has set its language.
  const previewDays = useMemo(() => {
    const list = []
    const restDayInterval = Math.max(2, Math.floor(7 / (7 - draftDaysPerWeek + 1)))

    for (let i = 1; i <= 7; i++) {
      const isRest = (i % restDayInterval === 0) || (draftDaysPerWeek <= 4 && (i === 4 || i === 7))
      let title = ''
      let target = ''
      let count = 4

      if (isRest) {
        title = `Dia ${i}: Recuperação Ativa & Mobilidade`
        target = 'Descanso & Articulações'
        count = 3
      } else {
        const splitIndex = i % 3
        if (splitIndex === 1) {
          title = `Dia ${i}: Força Superior & Core`
          target = 'Peito, Costas & Abdómen'
        } else if (splitIndex === 2) {
          title = `Dia ${i}: Força Inferior & Glúteos`
          target = 'Pernas & Posterior'
        } else {
          title = `Dia ${i}: Estímulo de Corpo Inteiro`
          target = 'Full Body & Condicionamento'
        }
      }

      list.push({ day: i, title, target, isRest, count })
    }
    return list
  }, [draftModality, draftGoal, draftLevel, draftDaysPerWeek])

  if (!open) return null

  // Save the adjusted plan without losing completed days or history
  const handleSave = () => {
    const existingChallenge = S.challenge || {}
    const completedDays = existingChallenge.completedDays || []
    const streak = existingChallenge.streak || 0
    const currentDay = existingChallenge.currentDay || 1

    const pools = MODALITY_EXERCISES[draftModality] || MODALITY_EXERCISES.home_bodyweight
    const selectedLevelObj = levels.find(l => l.id === draftLevel) || levels[1]
    const repTarget = draftGoal === 'strength' ? 10 : (draftGoal === 'muscle' ? 12 : 15)

    // Build fresh 30 days (titles/targets are saved in Portuguese and translated where shown: planText)
    const new30Days = []
    const newRoutines = []

    for (let i = 1; i <= 30; i++) {
      const isRest = i % 7 === 0 || (draftDaysPerWeek <= 4 && (i % 7 === 3 || i % 7 === 0))
      let exIds = []
      let title = ''
      let target = ''

      if (isRest) {
        title = `Dia ${i}: Recuperação Ativa & Mobilidade`
        target = 'Mobilidade & Postura'
        exIds = pools.recovery
      } else {
        const split = i % 3
        if (split === 1) {
          title = `Dia ${i}: Força Superior & Core`
          target = 'Superior & Core'
          exIds = pools.upper
        } else if (split === 2) {
          title = `Dia ${i}: Inferior & Glúteos Firmes`
          target = 'Glúteos & Pernas'
          exIds = pools.lower
        } else {
          title = `Dia ${i}: Aceleração Full Body`
          target = 'Corpo Inteiro'
          exIds = pools.full
        }
      }

      new30Days.push({
        day: i,
        week: Math.ceil(i / 7),
        title,
        isRest,
        duration: isRest ? '10 min' : '20 min',
        exercisesCount: exIds.length,
        exerciseIds: exIds,
        target
      })

      newRoutines.push({
        id: `chal_d${i}`,
        name: title,
        emoji: isRest ? 'moon' : (i % 2 === 1 ? 'abs' : 'legs'),
        ex: exIds.map(id => ({
          id,
          sets: selectedLevelObj.sets,
          mode: 'reps',
          reps: repTarget,
          weight: 0,
          restSec: selectedLevelObj.rest === '60s' ? 60 : 45
        }))
      })
    }

    // Keep any custom routines the user created beyond challenge routines
    const userCustomRoutines = (S.routines || []).filter(r => !r.id?.startsWith('chal_d'))

    update(s => {
      s.challenge = {
        ...existingChallenge,
        modality: draftModality,
        goal: draftGoal,
        level: draftLevel,
        daysPerWeek: draftDaysPerWeek,
        programTitle: `Pulse30 — ${modalities.find(m => m.id === draftModality)?.label || 'Personalizado'}`,
        // INVARIANTS: completed history strictly preserved!
        completedDays: completedDays,
        streak: streak,
        currentDay: currentDay,
        days: new30Days
      }
      s.routines = [...newRoutines, ...userCustomRoutines]
    })

    setSuccessNotice(true)
    setTimeout(() => {
      setSuccessNotice(false)
      if (onSaved) onSaved()
      onClose()
    }, 1200)
  }

  const ink = '#1A0C03'

  return (
    <div className="adjust-plan-overlay pl2-sheet-overlay" onClick={onClose}>
      <div
        className="adjust-plan-card pl2-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={e => e.stopPropagation()}
      >
        <span className="pl2-sheet-grab" aria-hidden="true" />
        {/* HEADER */}
        <header className="pl2-sheet-head">
          <div className="pl2-sheet-head-main">
            <Eyebrow tone="acc" icon={<Icon name="sparkles" />}>{tx('Plano de 30 dias')}</Eyebrow>
            <h2 id={titleId} className="pl2-sheet-title">{tx('Ajustar Plano de Treino')}</h2>
            <p className="pl2-sheet-sub">{tx('Altere a modalidade ou objetivo sem perder o teu progresso')}</p>
          </div>
          <button type="button" className="p30-iconbtn pl2-ib" onClick={onClose} aria-label={tx('Fechar')}>
            <Icon name="xmark" />
          </button>
        </header>

        {/* BODY (SCROLLABLE) */}
        <div className="pl2-sheet-body ap-body">
          {/* SAFE NOTICE */}
          <div className="pl2-safe">
            <Tile tone="ok"><Icon name="shield" /></Tile>
            <p><strong>{tx('Histórico Protegido:')}</strong> {tx('Os dias concluídos e os registos no histórico serão 100% mantidos intactos.')}</p>
          </div>

          {/* 1. MODALITY */}
          <section>
            <Step n={1} label={tx('1. Modalidade de Treino')} />
            <div className="pl2-opts">
              {modalities.map(m => (
                <Opt key={m.id} on={draftModality === m.id} onClick={() => setDraftModality(m.id)}
                  icon={<Icon name={MODALITY_ICON[m.id]} />} title={tx(m.label)} desc={tx(m.desc)} />
              ))}
            </div>
          </section>

          {/* 2. GOAL */}
          <section>
            <Step n={2} label={tx('2. Objetivo Principal')} />
            <div className="pl2-opts">
              {goals.map(g => {
                const on = draftGoal === g.id
                const G = GOAL_ICON[g.id] || QI.Tone
                return (
                  <Opt key={g.id} on={on} onClick={() => setDraftGoal(g.id)}
                    icon={<G size={26} color={on ? ink : 'var(--p30-sand)'} accent={on ? ink : undefined} />}
                    title={tx(g.label)} desc={tx(g.desc)} />
                )
              })}
            </div>
          </section>

          {/* 3. LEVEL */}
          <section>
            <Step n={3} label={tx('3. Nível Atual')} />
            <div className="pl2-opts">
              {levels.map((l, i) => (
                <Opt key={l.id} on={draftLevel === l.id} onClick={() => setDraftLevel(l.id)}
                  icon={<LevelBars n={i + 1} />} title={tx(l.label)} desc={tx('{0} reps · {1} séries', l.reps, l.sets)} />
              ))}
            </div>
          </section>

          {/* 4. FREQUENCY */}
          <section>
            <Step n={4} label={tx('4. Dias / Semana')} />
            <div className="pl2-freq">
              {[3, 4, 5, 6].map(d => {
                const on = draftDaysPerWeek === d
                return (
                  <button key={d} type="button" className={'pl2-freq-btn' + (on ? ' is-on' : '')} onClick={() => setDraftDaysPerWeek(d)} aria-pressed={on}>
                    <b>{d}</b>
                    <span>{tx('dias/sem')}</span>
                  </button>
                )
              })}
            </div>
          </section>

          {/* 5. LIVE PREVIEW */}
          <section>
            <div className="pl2-prev-head">
              <span className="pl2-prev-label"><Icon name="sparkles" />{tx('Pré-visualização da Semana 1')}</span>
              <span className="p30-pill is-acc">{tx('{0} treinos + {1} descanso', draftDaysPerWeek, 7 - draftDaysPerWeek)}</span>
            </div>
            <div className="pl2-prev">
              {previewDays.map(pd => (
                <div key={pd.day} className={'pl2-prev-row' + (pd.isRest ? ' is-rest' : '')}>
                  <span className="pl2-prev-d">{tx('D{0}', pd.day)}</span>
                  <span className="pl2-prev-ic"><PlanFocusIcon target={pd.target} isRest={pd.isRest} size={22} color="var(--p30-sand)" /></span>
                  <span className="pl2-prev-txt">
                    <span className="pl2-prev-title">{planFocusText(pd.title)}</span>
                    <span className="pl2-prev-target">{planText(pd.target)}</span>
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* FOOTER ACTIONS */}
        <footer className="pl2-sheet-foot">
          <button type="button" className="pl2-ghost" onClick={onClose}>
            {tx('Cancelar')}
          </button>
          <Cta
            className={'pl2-save' + (successNotice ? ' is-done' : '')}
            onClick={handleSave}
            disabled={successNotice}
            icon={<Icon name={successNotice ? 'check' : 'reset'} />}
          >
            {successNotice ? tx('Plano Atualizado com Sucesso!') : tx('Guardar Novo Plano')}
          </Cta>
        </footer>
      </div>
    </div>
  )
}
