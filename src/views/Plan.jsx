import { useMemo, useState } from 'react'
import { ptTitle, planText, planFocusText } from '../lib/challengePlan.js'
import { tx, appLang } from '../lib/appText.js'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { DAYN, DAYS, uid, exCount } from '../lib/format.js'
import { t, dateLocale } from '../lib/i18n.js'
import { dayAssignSheet, loadStarterPlan, planToolsSheet } from '../sheets.jsx'
import Icon from '../components/Icon.jsx'
import QI from '../components/QuizIcons.jsx'
import { glyphOf, DEFAULT_GLYPH } from '../lib/glyphs.js'
import { Sliders } from 'lucide-react'
import AdjustPlanModal, { PlanFocusIcon } from '../components/AdjustPlanModal.jsx'
import { PageHead, Sec, Card, Tile, Row, Bar, Ring, Pill, Eyebrow, Chevron } from '../components/P30.jsx'
import '../styles/screen-plan.css'

// Pulse30 — Plano (13/12/2026): the page after the quiz's "Your plan is ready". The same
// S1–S4 weeks, now with real progress; the next workout as the glowing card; every day drawn
// as a quiz answer with the picture of what it trains.

// The plan stores zone ids (abs, glutes…); people should read the body part (tx() when shown).
const ZONE_LABELS = { abs: 'Abdómen', glutes: 'Glúteos', legs: 'Pernas', arms: 'Braços', back: 'Costas e postura' }
const ZONE_ICON = { abs: QI.ZoneAbs, glutes: QI.ZoneGlutes, legs: QI.ZoneLegs, arms: QI.ZoneArms, back: QI.ZoneBack }

// The quiz's four weeks (same names and lines as its "plan ready" screen) + days 29–30.
const WEEKS = [
  { n: 1, from: 1, to: 7, name: 'Adaptação', desc: 'Prepara o corpo e cria o hábito.' },
  { n: 2, from: 8, to: 14, name: 'Zonas-alvo', desc: 'Foco nas tuas zonas.' },
  { n: 3, from: 15, to: 21, name: 'Mais intensidade', desc: 'Treinos mais exigentes, passo a passo.' },
  { n: 4, from: 22, to: 28, name: 'Consolidação', desc: 'Consolida o que conquistaste.' },
  { n: 5, from: 29, to: 30, name: 'Reta final', desc: 'Os dois últimos dias fecham o desafio.', final: true }
]

// Goal from the quiz (burn/tone/muscle/mobility) or from "Adjust plan" (strength, endurance…).
const GOAL_META = {
  burn: { label: 'Secar Gordura & Definir', Ic: QI.FatBurn },
  tone: { label: 'Tonificação & Firmeza', Ic: QI.Tone },
  muscle: { label: 'Hipertrofia & Volume', Ic: QI.Muscle },
  mobility: { label: 'Mobilidade & Postura', Ic: QI.Mobility },
  mobility_posture: { label: 'Mobilidade & Postura', Ic: QI.Mobility },
  strength: { label: 'Força & Potência', Ic: QI.Muscle },
  endurance: { label: 'Resistência & Fôlego', Ic: QI.EnergyFull }
}

// Themed programmes: tapping one opens "Adjust plan" with it already chosen.
const THEMES = [
  { id: 'calisthenics', label: 'Calistenia Pura', desc: 'Peso corporal e barras', icon: 'pullup', preset: { modality: 'calisthenics' } },
  { id: 'gym', label: 'Força no Ginásio', desc: 'Sobrecarga e máquinas', icon: 'barbell', preset: { modality: 'gym' } },
  { id: 'home_bodyweight', label: 'Casa Sem Equipamento', desc: 'Zero impacto articular', icon: 'house', preset: { modality: 'home_bodyweight' } },
  { id: 'mobility_posture', label: 'Mobilidade & Postura', desc: 'Coluna, lombar e core', qi: QI.Mobility, preset: { goal: 'mobility_posture' } }
]

const INK = '#1A0C03'
const dayNumOf = (r, fallback) => {
  const m = /^chal_d(\d+)$/.exec(r?.id || '')
  return m ? Number(m[1]) : fallback
}
// Short weekday in the app's language ("seg", "Mon", "lun", "pon"), Monday first.
const weekdayShort = d => {
  try {
    return new Intl.DateTimeFormat(dateLocale(), { weekday: 'short' }).format(new Date(2024, 0, 7 + d)).replace(/\.$/, '')
  } catch {
    return t(DAYS[d])
  }
}
const kg1 = n => {
  try { return new Intl.NumberFormat(appLang(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n) } catch { return n.toFixed(1) }
}

export default function Plan() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)

  const ch = S.challenge
  const planDays = ch?.days || []
  const hasPlan = planDays.length > 0
  const doneSet = useMemo(() => new Set(ch?.completedDays || []), [ch?.completedDays])
  const currentDayNum = ch?.currentDay || 1
  const currentWeek = Math.max(1, Math.min(4, Math.ceil(currentDayNum / 7)))
  const currentSeg = currentDayNum >= 29 ? 5 : currentWeek
  const [openWeek, setOpenWeek] = useState(currentSeg)
  const [adjustPlanOpen, setAdjustPlanOpen] = useState(false)
  const [adjustPreset, setAdjustPreset] = useState(null)
  const openAdjust = (preset = null) => { setAdjustPreset(preset); setAdjustPlanOpen(true) }
  const wkLetter = ({ pt: 'S', es: 'S', fr: 'S', pl: 'T' })[appLang().slice(0, 2)] || 'W'

  const addRoutine = () => {
    const r = { id: uid(), name: t('New routine'), emoji: DEFAULT_GLYPH, ex: [] }
    update(s => { s.routines.push(r) })
    nav('/plan/r/' + r.id)
  }

  // Determine current week schedule from S.week or challenge schedule
  const getDayRoutine = (d) => {
    // 1. Check explicit user assignment in S.week
    if (S.week && S.week[d]) {
      const assigned = S.routines.find(x => x.id === S.week[d])
      if (assigned) return { name: assigned.name, emoji: assigned.emoji, isRest: false, isCustom: true }
    }

    // 2. Fall back to current week's challenge plan if available
    if (S.challenge?.days && S.challenge.days.length === 30) {
      const dayOffset = d === 0 ? 6 : d - 1 // 1=Mon(0), 2=Tue(1)... 0=Sun(6)
      const targetDayNum = (currentWeek - 1) * 7 + dayOffset + 1
      const chalDay = S.challenge.days.find(x => x.day === targetDayNum)
      if (chalDay) {
        return {
          name: ptTitle(chalDay.title),
          isRest: chalDay.isRest,
          target: chalDay.target,
          dayNum: chalDay.day,
          isChallenge: true
        }
      }
    }

    return null
  }

  // Group routines by week: the 30 plan routines by their day number, anything else is custom.
  // Without plan routines, 7+ routines are still split in weeks of 7 (as before).
  const weekGroups = useMemo(() => {
    if (!S.routines.length) return null
    const chal = S.routines.filter(r => dayNumOf(r, null) != null)
    if (chal.length) {
      const groups = WEEKS.map(w => ({
        ...w,
        routines: chal.filter(r => { const n = dayNumOf(r); return n >= w.from && n <= w.to }).sort((a, b) => dayNumOf(a) - dayNumOf(b))
      })).filter(g => g.routines.length > 0)
      return { groups, customRoutines: S.routines.filter(r => dayNumOf(r, null) == null) }
    }
    if (S.routines.length >= 7) {
      const groups = WEEKS.map(w => ({ ...w, routines: S.routines.slice(w.from - 1, w.to) })).filter(g => g.routines.length > 0)
      return { groups, customRoutines: S.routines.slice(30) }
    }
    return null
  }, [S.routines])

  const dayOf = n => planDays.find(d => d.day === n)
  const goalMeta = GOAL_META[ch?.goal] || null
  const realistic = Number(ch?.healthMetrics?.realistic30) || 0
  const kgSign = ch?.goal === 'muscle' ? '+' : '−'
  const doneCount = Math.min(30, doneSet.size)
  const zones = (ch?.targetZones || []).filter(z => ZONE_LABELS[z])
  const programName = S.challenge?.programTitle ? planText(S.challenge.programTitle) : tx('Plano Personalizado')

  // ---- the next workout (hot card)
  const today = hasPlan && currentDayNum <= 30 ? dayOf(currentDayNum) : null
  const todayRoutine = today ? S.routines.find(r => r.id === `chal_d${currentDayNum}`) : null
  const todayDone = today && doneSet.has(currentDayNum)

  const weekStateOf = w => (!hasPlan ? 'open' : currentDayNum > w.to ? 'done' : currentDayNum >= w.from ? 'cur' : 'locked')

  const dayRow = (r, fallbackNum) => {
    const n = dayNumOf(r, fallbackNum)
    const cd = hasPlan ? dayOf(n) : null
    const isDone = !!cd && doneSet.has(n)
    const isCur = !!cd && n === currentDayNum
    const exN = r.ex?.length || 0
    const tone = isCur ? 'solid' : isDone ? 'ok' : undefined
    const icColor = isCur ? INK : isDone ? 'var(--p30-ok)' : 'var(--p30-sand)'
    const icon = (
      <PlanFocusIcon
        target={cd?.target} isRest={cd?.isRest} size={28} color={icColor} accent={isCur ? INK : undefined}
        fallback={<Icon name={glyphOf(r.emoji)} />}
      />
    )
    const sub = cd
      ? [tx('Dia {0}', n), cd.isRest ? tx('Recuperação e mobilidade') : cd.duration, exCount(exN)].filter(Boolean).join(' · ')
      : exCount(exN)
    const right = (
      <span className="pl2-row-end">
        {isCur && <Pill tone="solid">{isDone ? tx('Concluído') : tx('Hoje')}</Pill>}
        {isDone && !isCur && <span className="pl2-check" role="img" aria-label={tx('Concluído')}><Icon name="check" /></span>}
        <Chevron />
      </span>
    )
    return (
      <Row
        key={r.id}
        className={'pl2-day' + (isDone ? ' is-done' : '') + (cd?.isRest ? ' is-rest' : '')}
        hot={isCur}
        tone={tone}
        icon={icon}
        title={cd ? planFocusText(r.name) : planText(r.name)}
        sub={sub}
        right={right}
        onClick={() => nav('/plan/r/' + r.id)}
      />
    )
  }

  const routineRow = r => (
    <Row
      key={r.id}
      className="pl2-day"
      icon={<Icon name={glyphOf(r.emoji)} />}
      title={planText(r.name)}
      sub={exCount(r.ex?.length || 0)}
      onClick={() => nav('/plan/r/' + r.id)}
    />
  )

  return (
    <div className="view-content plan-view pl2" style={{ maxWidth: 960, margin: '0 auto' }}>
      <PageHead
        eyebrow={<><Icon name="calendar" />{tx('Plano de 30 dias')}</>}
        title={hasPlan ? <>{tx('O teu plano')}<br /><em>{currentSeg === 5 ? tx('Reta final') : tx('Semana {0} de 4', currentWeek)}</em></> : t('Plan')}
        sub={tx('A tua semana de treinos, dia a dia')}
        actions={<>
          <button
            type="button"
            className="p30-iconbtn pl2-ib is-acc"
            onClick={() => openAdjust()}
            aria-label={tx('Ajustar Plano de Treino')}
            title={tx('Ajustar Plano de Treino')}
          >
            <Sliders size={19} />
          </button>
          <button
            type="button"
            className="p30-iconbtn pl2-ib"
            onClick={planToolsSheet}
            aria-label={t('Share your plan')}
            title={t('Share your plan')}
          >
            <Icon name="upload" />
          </button>
        </>}
      />

      {/* PLAN AT A GLANCE: the quiz's answers, now with real progress */}
      {hasPlan && (
        <Card className="pl2-hero p30-rise d1">
          <div className="pl2-hero-top">
            <Ring value={doneCount} max={30} size={104} stroke={8} big={doneCount} small={tx('de 30 dias')} />
            <div className="pl2-hero-txt">
              <span className="pl2-k">{tx('Objetivo')}</span>
              <span className="pl2-hero-goal">
                {goalMeta && <goalMeta.Ic size={24} color="var(--p30-sand)" />}
                <span>{goalMeta ? tx(goalMeta.label) : programName}</span>
              </span>
              <span className="pl2-hero-pills">
                {ch?.dailyTime > 0 && <Pill tone="muted" icon={<Icon name="timer" />}>{tx('{0} min por dia', ch.dailyTime)}</Pill>}
                {realistic > 0 && <Pill tone="ok">{tx('{0} kg em 30 dias', kgSign + kg1(realistic))}</Pill>}
              </span>
            </div>
          </div>
          {zones.length > 0 && (
            <div className="pl2-zones" aria-label={tx('Zonas-alvo')}>
              {zones.map(z => {
                const Z = ZONE_ICON[z]
                return <span key={z} className="pl2-zone"><Z size={20} color="var(--p30-sand)" />{tx(ZONE_LABELS[z])}</span>
              })}
            </div>
          )}
        </Card>
      )}

      {/* NEXT WORKOUT: the selected answer of the quiz, glowing */}
      {today && (
        <Card
          as="button"
          type="button"
          hot
          className="pl2-today p30-rise d2"
          onClick={() => nav(todayRoutine ? '/plan/r/' + todayRoutine.id : '/challenge')}
        >
          <span className="pl2-today-top">
            <Eyebrow tone={todayDone ? 'ok' : 'acc'} icon={<Icon name={todayDone ? 'check' : 'flame'} />}>
              {todayDone ? tx('Concluído') : tx('Treino de hoje')}
            </Eyebrow>
            <span className="pl2-today-num"><small>{tx('Dia')}</small><b>{currentDayNum}</b><em>/30</em></span>
          </span>
          <span className="pl2-today-main">
            <Tile tone="solid" className="pl2-today-tile">
              <PlanFocusIcon target={today.target} isRest={today.isRest} size={40} color={INK} accent={INK}
                fallback={<Icon name="figureStrength" />} />
            </Tile>
            <span className="pl2-today-txt">
              <span className="pl2-today-title">{planFocusText(todayRoutine?.name || today.title)}</span>
              <span className="pl2-today-meta">
                {today.duration && <span><Icon name="clock" />{today.duration}</span>}
                <span><Icon name="dumbbell" />{exCount(todayRoutine?.ex?.length ?? today.exercisesCount ?? 0)}</span>
              </span>
            </span>
          </span>
          <span className="pl2-today-go">
            <span>{tx('Ver {0} exercícios', todayRoutine?.ex?.length ?? today.exercisesCount ?? 0)}</span>
            <Chevron />
          </span>
        </Card>
      )}

      {/* THIS WEEK: Monday to Sunday, tap a day to choose what to train */}
      <div className="p30-rise d3">
        <Sec icon={<Icon name="calendar" />}>{tx('Agenda da Semana {0}', currentWeek)}</Sec>
        <div className="pl2-strip week-schedule-strip">
          {[1, 2, 3, 4, 5, 6, 0].map(d => {
            const r = getDayRoutine(d)
            const n = r?.isChallenge ? r.dayNum : null
            const isDone = n != null && doneSet.has(n)
            const isCur = n != null && n === currentDayNum
            const label = r
              ? (r.isChallenge
                ? (r.isRest ? tx('Descanso Ativo') : planText(r.name))
                : planText(r.name))
              : t('Rest')
            const cls = 'pl2-strip-day' + (isCur ? ' is-cur' : '') + (isDone ? ' is-done' : '') + (!r || r.isRest ? ' is-rest' : '') + (r?.isCustom ? ' is-custom' : '')
            const icColor = isCur ? INK : isDone ? 'var(--p30-ok)' : 'var(--p30-sand)'
            return (
              <button key={d} type="button" className={cls} onClick={() => dayAssignSheet(d)} aria-label={`${t(DAYN[d])}: ${label}`}>
                <span className="pl2-strip-wd">{weekdayShort(d)}</span>
                <span className="pl2-strip-ic">
                  {r?.isCustom
                    ? <Icon name={glyphOf(r.emoji)} />
                    : r
                      ? <PlanFocusIcon target={r.target} isRest={r.isRest} size={26} color={icColor} accent={isCur ? INK : undefined} fallback={<Icon name="figureStrength" />} />
                      : <Icon name="moon" />}
                </span>
                <span className="pl2-strip-n">{n != null ? tx('D{0}', n) : r ? '•' : '–'}</span>
                {isDone && <span className="pl2-strip-ok" aria-hidden="true"><Icon name="check" /></span>}
              </button>
            )
          })}
        </div>
        <p className="pl2-hint">{tx('Toca num dia para escolher o treino')}</p>
      </div>

      {/* ROADMAP: the quiz's weeks with real progress; each day opens its routine */}
      <div className="p30-rise d4">
        <Sec
          icon={<Icon name="flag" />}
          right={<button type="button" className="pl2-new" onClick={addRoutine}><Icon name="plus" />{t('New')}</button>}
        >
          {tx('O teu roteiro')}
        </Sec>

        {weekGroups ? (
          <div className="pl2-weeks">
            {weekGroups.groups.map(g => {
              const isOpen = openWeek === g.n
              const state = weekStateOf(g)
              const total = g.to - g.from + 1
              let c = 0
              for (let i = g.from; i <= g.to; i++) if (doneSet.has(i)) c++
              const kg = !g.final && realistic > 0 ? kgSign + kg1((realistic / 4) * g.n) + ' kg' : null
              const status = state === 'locked'
                ? <><Icon name="lock" />{tx('Começa no dia {0}', g.from)}</>
                : state === 'open'
                  ? tx('{0} rotinas programadas', g.routines.length)
                  : state === 'cur'
                    ? <><b className="pl2-live">{tx('A decorrer')}</b>{tx('{0}/{1} feitos', c, total)}</>
                    : (c >= total ? <><b className="pl2-ok">{tx('Concluída')}</b>{tx('{0}/{1} feitos', c, total)}</> : tx('{0}/{1} feitos', c, total))
              return (
                <div key={g.n} className={`pl2-week is-${state}${isOpen ? ' is-open' : ''}`}>
                  <button
                    type="button"
                    className="pl2-week-head"
                    onClick={() => setOpenWeek(isOpen ? null : g.n)}
                    aria-expanded={isOpen}
                  >
                    <span className={'p30-wk pl2-wk' + (state === 'done' ? ' is-done' : state === 'locked' ? ' is-next' : '')}>
                      {g.final ? <Icon name="trophy" /> : <>{wkLetter}{g.n}</>}
                    </span>
                    <span className="pl2-week-txt">
                      <span className="pl2-week-title">{tx(g.name)}</span>
                      <span className="pl2-week-sub">{tx('Dias {0}–{1}', g.from, g.to)}<i aria-hidden="true">·</i>{status}</span>
                    </span>
                    {kg && <Pill tone={state === 'locked' ? 'muted' : 'ok'} className="pl2-week-kg">{kg}</Pill>}
                    <Icon name="chevronDown" className="pl2-week-chev" />
                  </button>
                  {hasPlan && <Bar value={c} max={total} tone={state === 'done' ? 'ok' : undefined} className={'pl2-week-bar' + (c === 0 ? ' no-dot' : '')} label={tx('{0}/{1} feitos', c, total)} />}
                  {isOpen && (
                    <div className="pl2-week-body">
                      <p className="pl2-week-desc">{tx(g.desc)}</p>
                      <div className="pl2-days">
                        {g.routines.map((r, i) => dayRow(r, g.from + i))}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}

            {weekGroups.customRoutines?.length > 0 && (
              <>
                <Sec icon={<Icon name="dumbbell" />}>{tx('Rotinas Personalizadas')}</Sec>
                <div className="pl2-days">{weekGroups.customRoutines.map(routineRow)}</div>
              </>
            )}
          </div>
        ) : S.routines.length ? (
          <div className="pl2-days">{S.routines.map(routineRow)}</div>
        ) : (
          <Card className="pl2-empty">
            <Tile><Icon name="clipboard" /></Tile>
            <p>{t('No routines yet.')}<br />{t('Create one or load the starter plan.')}</p>
            <button type="button" className="pl2-btn-acc" onClick={loadStarterPlan}>
              <Icon name="sparkles" /><span>{t('Load starter plan (Push / Pull / Legs)')}</span>
            </button>
          </Card>
        )}
      </div>

      {/* ADJUST + THEMED 30-DAY PROGRAMMES */}
      <div className="p30-rise d5">
        <Sec icon={<Icon name="sparkles" />}>{tx('Programas Temáticos de 30 Dias')}</Sec>

        <Card hot className="pl2-adjust">
          <span className="pl2-adjust-row">
            <Tile tone="solid"><Sliders size={22} /></Tile>
            <span className="pl2-adjust-txt">
              <strong>{programName}</strong>
              <span>{tx('Muda o tipo de treino sem perder o histórico')}</span>
            </span>
          </span>
          <button type="button" className="pl2-btn-acc is-sm" onClick={() => openAdjust()}>
            <span>{tx('Ajustar')}</span>
          </button>
        </Card>

        <p className="pl2-hint is-left">{tx('Explore e adapte a tua rotina com base na tua modalidade e objetivo atual:')}</p>
        <div className="pl2-themes">
          {THEMES.map(tp => {
            const active = hasPlan && (tp.id === 'mobility_posture'
              ? ['mobility', 'mobility_posture'].includes(ch?.goal)
              : (ch?.modality || 'home_bodyweight') === tp.id)
            return (
              <button key={tp.id} type="button" className={'pl2-theme' + (active ? ' is-on' : '')} onClick={() => openAdjust(tp.preset)}>
                <span className="pl2-theme-top">
                  <Tile tone={active ? 'acc' : undefined}>
                    {tp.qi ? <tp.qi size={26} color={active ? 'var(--p30-acc-2)' : 'var(--p30-sand)'} /> : <Icon name={tp.icon} />}
                  </Tile>
                  {active && <Pill tone="acc">{tx('Em uso')}</Pill>}
                </span>
                <span className="pl2-theme-title">{tx(tp.label)}</span>
                <span className="pl2-theme-desc">{tx(tp.desc)}</span>
              </button>
            )
          })}
        </div>
      </div>

      <AdjustPlanModal open={adjustPlanOpen} preset={adjustPreset} onClose={() => setAdjustPlanOpen(false)} />
    </div>
  )
}
