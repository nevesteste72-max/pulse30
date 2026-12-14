import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { EXIDX } from '../lib/exercises.js'
import { lastBW, streakWeeks, setLabel, modeOf, effortOf, metricModeForEntry, metricRowsForEntry, bestWeightForEntry } from '../lib/history.js'
import { fmtNum, fmtDate, todayISO, weekKey, MONTHS_LONG } from '../lib/format.js'
import { t, exerciseNameFor, getLang } from '../lib/i18n.js'
import { bwSheet, goalSheet, calendarSheet, workoutDetailSheet, bwDeltaColor } from '../sheets.jsx'
import LineChart from '../components/LineChart.jsx'
import Heatmap from '../components/Heatmap.jsx'
import Icon from '../components/Icon.jsx'
import BodyMap, { BodyMapLegend } from '../components/BodyMap.jsx'
import { loadOfWorkouts, rankOf, MUSCLE_NAME, musclesOf } from '../lib/muscles.js'
import { fatigueOf, strengthOf, STRENGTH_FLOOR, LB_TO_KG } from '../lib/recovery.js'
import { strengthExerciseRowsForMuscle } from '../lib/strength-exercises.js'
import { fatigueStateOf } from '../lib/recovery-view.js'
import { e1rmSeries, best1RM } from '../lib/onerm.js'
import {
  hasEffort, displayScale, scaleName, toScale, avgRir, effortSummary, effortWeeks,
  effortHistogram, isHardSet, HARD_RIR
} from '../lib/effort.js'
import { Segmented, SelectRow } from '../components/ui.jsx'
import { isWarmupRow } from '../lib/workout-model.js'
import { tx } from '../lib/appText.js'
import { PageHead, Eyebrow, Sec, Card, Tile, Stat, Bar, Pill, Chevron, Sparkle } from '../components/P30.jsx'
import QI from '../components/QuizIcons.jsx'
import { SessionRow } from './History.jsx'
import '../styles/screen-progress.css'

// Progress tab (redesign 13/12/2026): the quiz's promise carried on after purchase. The
// challenge hero shows the 30 days and the weight path start → now → Day 30 (green, as on
// the quiz's "expected progress" screen); every other card keeps its own maths and data flow.

// Small illustrated icons for this screen, drawn like components/QuizIcons.jsx: outline in
// the tile colour, one orange detail that says what the card is about.
const ORANGE = '#FF6A1F'
function Ico({ size = 24, children }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>
  )
}
// bathroom scale, needle in orange
const ScaleIco = p => (
  <Ico {...p}>
    <rect x="4.5" y="5" width="23" height="22.5" rx="5.5" />
    <path d="M9.6 14a6.4 6.4 0 0 1 12.8 0" />
    <path d="M16 14.2l3.4-4.4" stroke={ORANGE} strokeWidth="2.4" />
    <circle cx="16" cy="14.4" r="1.7" fill={ORANGE} stroke="none" />
    <path d="M11.5 22h9" />
  </Ico>
)
// a few weeks of training days, the trained ones lit
const LIT = new Set([1, 3, 4, 6, 8])
const GridIco = p => (
  <Ico {...p}>
    {[0, 1, 2].map(r => [0, 1, 2].map(c => {
      const i = r * 3 + c
      return LIT.has(i)
        ? <rect key={i} x={4.6 + c * 8.2} y={4.6 + r * 8.2} width="6.4" height="6.4" rx="1.8" fill={ORANGE} stroke="none" opacity={i === 8 ? 1 : 0.55 + (i % 3) * 0.15} />
        : <rect key={i} x={5.2 + c * 8.2} y={5.2 + r * 8.2} width="5.2" height="5.2" rx="1.4" strokeWidth="1.6" />
    }))}
  </Ico>
)
// effort gauge, needle near the red end
const GaugeIco = p => (
  <Ico {...p}>
    <path d="M5 22.5a11 11 0 0 1 22 0" />
    <path d="M23.8 14.7A11 11 0 0 1 27 22.5" stroke={ORANGE} strokeWidth="3" />
    <path d="M16 22.5l5.6-6.6" strokeWidth="2.4" />
    <circle cx="16" cy="22.5" r="2.1" fill="currentColor" stroke="none" />
    <path d="M6 27.5h20" />
  </Ico>
)
// rising line with its arrow: a lift going up
const TrendIco = p => (
  <Ico {...p}>
    <path d="M4.5 4.5v23h23" />
    <path d="M9 22l5.6-6.2 4.4 3.4 7-8.4" stroke={ORANGE} strokeWidth="2.4" />
    <path d="M21.2 10.4h5v5" stroke={ORANGE} strokeWidth="2.4" />
  </Ico>
)

// Card title row: illustrated tile, poster title, one line under it, anything on the right.
function CardHead({ icon, tone, title, sub, right }) {
  return (
    <div className="prg-chead">
      <Tile tone={tone}>{icon}</Tile>
      <div className="prg-chead-txt">
        <h2 className="prg-ctitle">{title}</h2>
        {sub && <p className="prg-csub">{sub}</p>}
      </div>
      {right}
    </div>
  )
}

// The app's segmented control (keeps aria-pressed and the sliding thumb) dressed as the quiz's.
function RangeSeg({ className = '', ...props }) {
  return <Segmented className={'seg-range prg-seg ' + className} {...props} />
}

// Which muscles the training in a window actually hit — and, the point of the card,
// which ones it keeps missing. Shading is relative within the window (lib/muscles.js).
function latestMuscleTraining(workouts) {
  const latest = {}
  for (const workout of workouts || []) {
    const timestamp = Number(workout?.start || new Date(workout?.d).getTime())
    if (!Number.isFinite(timestamp)) continue
    for (const entry of workout.entries || []) {
      if (!(entry.sets || []).some(set => set?.done === true && !isWarmupRow(set))) continue
      const exercise = EXIDX[entry.id] || entry.exercise || entry
      for (const slug of Object.keys(musclesOf(exercise))) {
        if (latest[slug] == null || timestamp > latest[slug]) latest[slug] = timestamp
      }
    }
  }
  return latest
}

export const FATIGUE_LEVELS = [
  { at: 0, level: 0 },
  { at: 0.15, level: 1 },
  { at: 0.25, level: 2 },
  { at: 0.4, level: 3 },
  { at: 0.55, level: 4, exclusive: true },
]

export const STRENGTH_LEVELS = [
  { at: STRENGTH_FLOOR, level: 0 },
  { at: 0.625, level: 1 },
  { at: 0.75, level: 2 },
  { at: 0.875, level: 3 },
  { at: 1, level: 4 },
]

function useNow() {
  const [, setTick] = useState(0)
  useEffect(() => {
    const iv = setInterval(() => setTick(tick => tick + 1), 60000)
    return () => clearInterval(iv)
  }, [])
  return Date.now()
}

/**
 * Return the whole weeks since a completed muscle-training timestamp.
 *
 * @param {number} now Current render-time timestamp in milliseconds.
 * @param {number} lastTrained Timestamp of the latest completed training event.
 * @returns {number} Non-negative whole weeks, including zero for ages under seven days.
 */
export function weeksSinceTraining(now, lastTrained) {
  return Math.max(0, Math.floor((now - lastTrained) / 86400000 / 7))
}

function FatigueLegend() {
  return <div className="hm-legend hm-fatigue prg-legend" aria-label={t('Fatigue')}>
    <span>{t('Fatigued')}</span><div className="hm-c l4" />
    <span>{t('Recovering')}</span><div className="hm-c l2" />
    <span>{t('Ready')}</span><div className="hm-c l0" />
  </div>
}

function StrengthLegend() {
  return <div className="hm-legend hm-strength prg-legend" aria-label={t('Strength')}>
    <span>1 <span className="dim">{t('full')}</span></span><div className="hm-c l4" /><div className="hm-c l3" /><div className="hm-c l2" />
    <div className="hm-c l1" /><div className="hm-c l0" /><span>{fmtNum(STRENGTH_FLOOR)} <span className="dim">{t('floor')}</span></span>
  </div>
}

function fatigueLabel(value) {
  const state = fatigueStateOf(value)
  return t(state === 'ready' ? 'Ready' : state === 'recovering' ? 'Recovering' : 'Fatigued')
}

function fatigueTone(value) {
  const state = fatigueStateOf(value)
  return state === 'ready' ? 'ok' : state === 'recovering' ? 'muted' : 'acc'
}

// 30 segments, one per challenge day: the days done lit orange, the next one outlined in sand
// and breathing, the rest dim — the quiz's score ring, counted in days.
function DaysRing({ doneSet, day, done, size = 116 }) {
  const c = size / 2, r = size / 2 - 7, seg = 12, gap = 3.4
  const pt = a => {
    const rad = (a - 90) * Math.PI / 180
    return (c + r * Math.cos(rad)).toFixed(2) + ' ' + (c + r * Math.sin(rad)).toFixed(2)
  }
  return (
    <div className="prg-dring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id="prgDringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FF9A5C" />
            <stop offset="1" stopColor="#F0560D" />
          </linearGradient>
        </defs>
        {Array.from({ length: 30 }, (_, i) => {
          const n = i + 1
          const cls = doneSet.has(n) ? ' is-done' : n === day ? ' is-today' : ''
          return <path key={n} className={'prg-dseg' + cls} style={{ '--i': i }}
            d={`M${pt(i * seg + gap / 2)} A${r} ${r} 0 0 1 ${pt((i + 1) * seg - gap / 2)}`} />
        })}
      </svg>
      <span className="prg-dring-txt"><b>{done}</b><small>{tx('de 30 dias')}</small></span>
    </div>
  )
}

// The quiz's promise, continued: days done out of 30, the four weeks, and the weight path
// from the quiz's start weight to today and on to the Day 30 goal the quiz showed.
function ChallengeHero({ S, ch, hideBodyMetrics }) {
  const done = Math.min(30, (ch.completedDays || []).length)
  const day = Math.min(30, Math.max(1, Number(ch.currentDay) || 1))
  const left = 30 - done
  const week = Math.min(3, Math.floor((day - 1) / 7)) + 1
  // Same week letter as the quiz's plan roadmap (S1 in pt/es/fr, T1 in pl, W1 otherwise).
  const weekLetter = { pt: 'S', es: 'S', fr: 'S', pl: 'T' }[String(getLang() || '').slice(0, 2)] || 'W'
  return (
    <Card hot className="prg-hero p30-rise d1">
      <div className="prg-hero-top">
        <DaysRing doneSet={new Set((ch.completedDays || []).map(Number))} day={day} done={done} />
        <div className="prg-hero-main">
          <Eyebrow tone="acc">{tx('Dia {0} de 30', day)}</Eyebrow>
          <h2 className="prg-hero-title">
            {left === 0 ? tx('Desafio concluído') : left === 1 ? tx('Falta 1 dia') : tx('Faltam {0} dias', left)}
          </h2>
          <Bar value={done} max={30} label={tx('{0}% do desafio concluído', Math.round(done / 30 * 100))} />
          <span className="prg-hero-foot">{tx('{0}% do desafio concluído', Math.round(done / 30 * 100))}</span>
        </div>
      </div>
      <div className="prg-weeks" aria-hidden="true">
        {[1, 2, 3, 4].map(n => (
          <span key={n} className={'prg-week' + (n === week ? ' is-now' : n < week ? ' is-done' : '')}>
            <span className={'p30-wk' + (n < week ? ' is-done' : n > week ? ' is-next' : '')}>{weekLetter}{n}</span>
          </span>
        ))}
      </div>
      {!hideBodyMetrics && ch.currentWeight > 0 && <WeightJourney S={S} ch={ch} day={day} />}
    </Card>
  )
}

function WeightJourney({ S, ch, day }) {
  // The quiz's weights are in kg; the log follows the profile's unit.
  const toUnit = kg => (S.unit === 'lb' ? kg / LB_TO_KG : kg)
  const gain = ch.goal === 'muscle'
  const realistic = ch.healthMetrics?.realistic30 ?? Math.min(Math.abs(ch.currentWeight - (ch.targetWeight || ch.currentWeight)), 4)
  // Same Day 30 figure the quiz's "expected progress" chart printed.
  const startW = toUnit(ch.currentWeight)
  const goalW = toUnit(gain ? ch.currentWeight + realistic : Math.max(40, ch.currentWeight - realistic))
  const nowW = (lastBW(S) || {}).w || startW
  const delta = nowW - startW
  const good = Math.abs(delta) < 0.05 ? null : (delta > 0) === gain
  const reached = gain ? nowW >= goalW : nowW <= goalW
  const toGo = Math.abs(goalW - nowW)
  const u = S.unit

  // 320 × 96 drawing: day 1 → day 30 across, weight up the side.
  const X = d => 16 + (d - 1) / 29 * 288
  let lo = Math.min(startW, nowW, goalW), hi = Math.max(startW, nowW, goalW)
  if (hi - lo < 1) { lo -= 0.5; hi += 0.5 }
  const Y = w => 14 + (hi - w) / (hi - lo) * 58
  const x1 = X(1), y1 = Y(startW), x30 = X(30), y30 = Y(goalW), yn = Y(nowW)
  // On day 1 a weigh-in that differs from the quiz's would draw a bare vertical tick; give
  // "today" a little room after the start so the line reads as a path.
  const xn = Math.min(x30, Math.max(X(day), x1 + (Math.abs(nowW - startW) >= 0.05 ? 30 : 0)))
  const plan = `M${x1} ${y1} C${x1 + 110} ${y1} ${x30 - 120} ${y30} ${x30} ${y30}`
  const sign = v => (v > 0 ? '+' : v < 0 ? '−' : '') + fmtNum(Math.abs(v))

  return (
    <div className="prg-journey" data-clarity-mask="true">
      <div className="prg-journey-head">
        <span className="prg-label">{tx('Do início à meta')}</span>
        {reached
          ? <Pill tone="ok">{tx('Meta atingida')}</Pill>
          : <Pill tone="muted">{tx('Faltam {0}', fmtNum(toGo) + ' ' + u)}</Pill>}
      </div>
      <svg className="prg-journey-svg" viewBox="0 0 320 96" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="prgJourneyFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={ORANGE} stopOpacity=".32" />
            <stop offset="1" stopColor={ORANGE} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M16 88H304" stroke="rgba(232,240,226,.1)" strokeWidth="1" strokeDasharray="2 4" />
        <path className="prg-journey-plan" d={plan} fill="none" stroke="#DCCDA2" strokeOpacity=".55" strokeWidth="2" strokeDasharray="5 5" strokeLinecap="round" />
        {xn > x1 && <path d={`M${x1} ${y1} L${xn} ${yn} L${xn} 88 L${x1} 88 Z`} fill="url(#prgJourneyFill)" />}
        <path className="prg-journey-now" d={`M${x1} ${y1} L${xn} ${yn}`} fill="none" stroke={ORANGE} strokeWidth="3.5" strokeLinecap="round" />
        <circle cx={x1} cy={y1} r="4.5" fill={ORANGE} stroke="#141915" strokeWidth="2" />
        <circle className="prg-pulse" cx={x30} cy={y30} r="11" fill="#3DDC97" opacity=".22" />
        <circle cx={x30} cy={y30} r="6" fill="#3DDC97" stroke="#141915" strokeWidth="2.5" />
        <circle className="prg-pulse is-acc" cx={xn} cy={yn} r="10" fill={ORANGE} opacity=".25" />
        <circle cx={xn} cy={yn} r="5.5" fill="#FFE3CF" stroke={ORANGE} strokeWidth="3" />
      </svg>
      <div className="prg-journey-row">
        <div className="prg-ms">
          <span className="prg-ms-day">{tx('Dia {0}', 1)}</span>
          <b className="prg-ms-val">{fmtNum(startW)} <small>{u}</small></b>
          <span className="prg-ms-sub">{tx('Início')}</span>
        </div>
        <div className="prg-ms is-now">
          <span className="prg-ms-day">{tx('Hoje')}</span>
          <b className="prg-ms-val">{fmtNum(nowW)} <small>{u}</small></b>
          <span className={'prg-ms-sub' + (good === true ? ' is-ok' : good === false ? ' is-bad' : '')}>{good === null ? tx('Ponto de partida') : sign(delta) + ' ' + u}</span>
        </div>
        <div className="prg-ms is-goal">
          <span className="prg-ms-day">{tx('Dia {0}', 30)}</span>
          <b className="prg-ms-val">{fmtNum(goalW)} <small>{u}</small></b>
          <span className="prg-ms-sub is-ok">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
            {(gain ? '+' : '−') + fmtNum(toUnit(realistic)) + ' ' + u}
          </span>
        </div>
      </div>
    </div>
  )
}

function MuscleBalance({ S, onExercise }) {
  const [view, setView] = useState('balance')
  const [win, setWin] = useState(7)
  const [hard, setHard] = useState(false)
  const [sel, setSel] = useState(null)
  const now = useNow()
  const lang = getLang()
  const workouts = S.workouts
  // The user's own last registered bodyweight drives bodyweight-exercise tonnage.
  const bodyweightKg = useMemo(() => {
    const entries = S.bodyweight || []
    if (!entries.length) return null
    const last = entries.slice().sort((a, b) => String(a.d).localeCompare(String(b.d))).at(-1)
    if (!last || !(last.w > 0)) return null
    return S.unit === 'lb' ? last.w * LB_TO_KG : last.w
  }, [S.bodyweight, S.unit])
  const fatigue = useMemo(() => fatigueOf(workouts, now, { bodyweightKg, unit: S.unit }), [workouts, now, bodyweightKg, S.unit])
  const strength = useMemo(() => strengthOf(workouts, now, { bodyweightKg, unit: S.unit }), [workouts, now, bodyweightKg, S.unit])
  const muscleExercises = useMemo(() => (sel ? strengthExerciseRowsForMuscle(S, now, sel) : []), [S, now, sel, lang])
  const lastTrained = useMemo(() => latestMuscleTraining(workouts), [workouts])
  const strengthHint = slug => {
    if (lastTrained[slug] == null) return t('not trained')
    const weeks = weeksSinceTraining(now, lastTrained[slug])
    return t('Weeks since training: {0}', weeks)
  }
  const toggleSel = m => setSel(s => (s === m ? null : m))
  const inWin = S.workouts.filter(w =>
    win === 0 ? true
      : win === 7 ? weekKey(w.d) === weekKey(todayISO())
        : (w.start || new Date(w.d).getTime()) > now - win * 86400000)
  // Counting only the sets taken near failure turns the map from "where did the volume go"
  // into "where did the stimulus go" — a muscle can lead on sets and still never be trained
  // hard. Offered only when the window holds ratings at all, since with none the hard map
  // would just be empty and read as "you trained nothing".
  const rated = inWin.some(w => w.entries.some(e => e.sets.some(s => s.done && isHardSet(s))))
  const on = hard && rated
  const load = loadOfWorkouts(inWin, on ? isHardSet : null)
  const volWin = S.workouts.filter(w => (w.start || new Date(w.d).getTime()) > now - 90 * 86400000)
  const vol90 = loadOfWorkouts(volWin, null)
  const { worked, missed } = rankOf(load)
  const { worked: strengthOrder } = rankOf(strength)
  const detrained = strengthOrder.filter(slug => strength[slug] < 1)
  const top = worked.slice(0, 4)
  const max = worked.length ? load[worked[0]] : 0
  const sets = m => Math.round((load[m] || 0) * 10) / 10

  const head = view === 'balance'
    ? { icon: <QI.Balance size={26} />, title: t('Muscle balance'), sub: on ? t('by hard sets') : t('by sets worked') }
    : view === 'fatigue'
      ? { icon: <QI.EnergyLow size={26} />, title: t('Fatigue'), sub: t('Fatigue shows how recently each muscle was trained. High means rest.') }
      : { icon: <QI.ZoneArms size={26} />, title: t('Strength'), sub: t('Strength shows retained muscle strength. Train again to reset it.') }

  return <Card className={'card prg-card prg-muscle is-' + view}>
    <CardHead icon={head.icon} title={head.title} sub={head.sub}
      right={view === 'balance' && rated
        ? <button type="button" className={'prg-toggle' + (on ? ' on' : '')} aria-pressed={on}
          onClick={() => { setHard(h => !h); setSel(null) }}><Icon name="flame" />{on ? t('Hard') : t('All')}</button>
        : null} />
    <RangeSeg className="prg-seg-view" value={view} onChange={setView}
      options={[{ value: 'balance', label: t('Muscle balance') }, { value: 'fatigue', label: t('Fatigue') }, { value: 'strength', label: t('Strength') }]} />
    {view === 'balance' ? <>
      <RangeSeg value={win} onChange={v => { setWin(v); setSel(null) }}
        options={[{ value: 7, label: t('Week') }, { value: 30, label: '30d' }, { value: 90, label: '90d' }, { value: 0, label: t('All') }]} />
      {inWin.length ? <>
        <div className="prg-bodymap">
          <BodyMap className="tappable" load={load} body={S.body} selected={sel}
            onMuscle={m => setSel(s => (s === m ? null : m))} />
          <BodyMapLegend />
        </div>
        {sel && <div className="prg-selrow">
          <span className="prg-selrow-nm">{t(MUSCLE_NAME[sel])}</span>
          <Pill tone={sets(sel) ? 'acc' : 'muted'}>{sets(sel) ? t('{0} sets', sets(sel)) : on ? t('no hard sets') : t('not trained')}</Pill>
        </div>}
        {!sel && top.length > 0 && <div className="prg-mlist">{top.map(m => <div key={m} className="prg-mrow">
          <span className="nm">{t(MUSCLE_NAME[m])}</span>
          <Bar value={load[m]} max={max} label={t(MUSCLE_NAME[m])} />
          <span className="v">{t('{0} sets', sets(m))}</span>
        </div>)}</div>}
        {missed.length > 0 && <>
          <div className="prg-label prg-label-gap">{on ? t('No hard sets in this period') : t('Not trained in this period')}</div>
          <div className="prg-chips">{missed.map(m => <span key={m} className="prg-chip is-miss">{t(MUSCLE_NAME[m])}</span>)}</div>
        </>}
        {!missed.length && worked.length > 0 &&
          <p className="prg-okline">{on
            ? t('Every muscle group got at least one hard set in this period.')
            : t('Every muscle group got some work in this period.')}</p>}
      </> : <p className="prg-empty-line">{t('No workouts in this period yet.')}</p>}
    </> : view === 'fatigue' ? <>
      <div className="prg-bodymap">
        <BodyMap className="tappable hm-fatigue" load={fatigue} thresholds={FATIGUE_LEVELS} body={S.body} selected={sel} onMuscle={toggleSel} />
        <FatigueLegend />
      </div>
      {sel && <div className="prg-selrow">
        <span className="prg-selrow-nm">{t(MUSCLE_NAME[sel])}</span>
        <Pill tone={fatigueTone(fatigue[sel])}>{fatigueLabel(fatigue[sel])}</Pill>
      </div>}
    </> : <>
      <div className="prg-bodymap">
        <BodyMap className="tappable hm-strength" load={strength} thresholds={STRENGTH_LEVELS} body={S.body} selected={sel} onMuscle={toggleSel} />
        <StrengthLegend />
      </div>
      {sel && <>
        <div className="prg-label prg-label-gap">{t('Exercises')} · {t(MUSCLE_NAME[sel])}</div>
        <div className="prg-exlist">
          {muscleExercises.length ? muscleExercises.map(row => (
            <button type="button" key={row.id} className="prg-exrow" onClick={() => onExercise && onExercise(row.id)}>
              <span className="prg-exrow-txt">
                <span className="prg-exrow-nm">
                  <span className="prg-exrow-name">{row.name}</span>
                  <span className={'prg-tag' + (row.primary === sel ? ' is-acc' : '')}>{row.primary === sel ? t('primary') : t('secondary')}</span>
                </span>
                <span className="prg-exrow-sub">{t('Est. 1RM')}: {fmtNum(row.est)} {S.unit} · {fmtDate(row.estDate, true)}</span>
                <Bar value={row.decay} max={1} className="no-dot prg-decay" label={t('Est. 1RM')} />
              </span>
              <span className="prg-exrow-v"><b>{fmtNum(row.current)}<small>{S.unit}</small></b><span>{Math.round(row.decay * 100)}%</span></span>
              <Chevron />
            </button>
          )) : <p className="prg-empty-line">{t('No exercises with an estimated 1RM yet.')}</p>}
        </div>
      </>}
      {!sel && <p className="prg-hintline"><Icon name="info" />{t('Tap a muscle to see its exercises.')}</p>}
      {detrained.length > 0 && <div className="prg-mlist">{detrained.map(slug => <div key={slug} className="prg-mrow" title={strengthHint(slug)}>
        <span className="nm">{t(MUSCLE_NAME[slug])}</span>
        <Bar value={strength[slug]} max={1} className="is-sand" label={t(MUSCLE_NAME[slug])} />
        <span className="v">{t('{0} sets', vol90[slug] || 0)}</span>
      </div>)}</div>}
    </>}
  </Card>
}


// How hard the training was — the half of the picture a volume chart cannot show. Everything
// is computed in RIR (lib/effort.js) and converted to whichever scale this profile reads.
// Every number carries how much of the training it speaks for: rating is optional and off by
// default, so a partly rated history is the normal case, and an average without its
// denominator would quietly speak for sets that were never rated.
function EffortCard({ S }) {
  const [win, setWin] = useState(90)
  const kind = displayScale(S)
  const hd = scaleName(kind)
  const sum = effortSummary(S, win)
  const weeks = effortWeeks(S, win)
  const hist = effortHistogram(S, win)
  const maxBin = Math.max(1, ...hist.map(b => b.n))
  // The week's set count rides along in the tooltip, because the pair is the reading:
  // volume up with effort up is fatigue piling up, volume up with effort flat is adaptation.
  const pts = weeks.map(w => ({ t: w.t, y: toScale(kind, w.rir), note: t('{0} sets', w.sets) }))
  // Bins run hardest-first in both scales: RIR 0 and RPE 10 are the same set.
  const binLabel = b => kind === 'rpe' ? (b.tail ? '≤ 6' : String(10 - b.rir)) : (b.tail ? b.rir + '+' : String(b.rir))

  return <Card className="prg-card prg-effort">
    <CardHead icon={<GaugeIco size={26} />} title={t('Effort')} sub={t('how close to failure')} />
    <RangeSeg value={win} onChange={setWin}
      options={[{ value: 30, label: '30d' }, { value: 90, label: '90d' }, { value: 365, label: tx('1A') }, { value: 0, label: t('All') }]} />
    {sum.rated === 0 ? <p className="prg-empty-line">{t('No rated sets in this period.')}</p> : <>
      <div className="p30-stats prg-pair">
        <Stat label={t('average effort')} value={sum.avg == null ? '—' : fmtNum(toScale(kind, sum.avg))} unit={sum.avg == null ? null : hd} />
        <Stat tone="acc" label={t('at {0} {1} or harder', hd, fmtNum(toScale(kind, HARD_RIR)))} value={sum.hardPct == null ? '—' : Math.round(sum.hardPct * 100)} unit={sum.hardPct == null ? null : '%'} />
      </div>
      <div className="prg-rated">
        <Bar value={sum.rated} max={Math.max(1, sum.done)} className="no-dot is-sand" label={t('{0} of {1} finished sets rated', sum.rated, sum.done)} />
        <span>{t('{0} of {1} finished sets rated', sum.rated, sum.done)}</span>
      </div>
      {effortOf(S) === 'none' && <p className="prg-warnline"><Icon name="info" />
        {t('Effort per set is switched off — turn it on in Settings to keep rating.')}
      </p>}
      {pts.length > 1 && <>
        <div className="prg-label prg-label-gap">{t('Week by week')}</div>
        <div className="chart prg-chart"><LineChart points={pts} h={140} unit={hd} color="var(--acc)" invert={kind === 'rir'} /></div>
      </>}
      <div className="prg-label prg-label-gap">{t('Where the sets land')}</div>
      <div className="prg-hist">
        {hist.map(b => <div key={b.rir} className={'prg-hrow' + (b.rir <= HARD_RIR ? ' is-hard' : '')}>
          <span className="nm">{hd} <b>{binLabel(b)}</b></span>
          <Bar value={b.n} max={maxBin} className={'no-dot' + (b.rir <= HARD_RIR ? '' : ' is-sand')} label={hd + ' ' + binLabel(b)} />
          <span className="v">{b.n ? <><b>{b.n}</b> · {Math.round(b.pct * 100)}%</> : '—'}</span>
        </div>)}
      </div>
      <p className="prg-note-line">
        {t('Most working sets belong close to failure without living there — half at the floor and half at the top average out to a healthy-looking middle.')}
      </p>
    </>}
  </Card>
}

// Map the app's own good/bad weight colour (sheets.jsx) onto the quiz's tones:
// green only for a good number, red only for a bad one.
function weightTone(delta, current) {
  if (delta == null) return undefined
  const c = bwDeltaColor(delta, current)
  return c === 'var(--acc)' ? 'ok' : c === 'var(--red)' ? 'danger' : undefined
}
const signed = v => (v > 0 ? '+' : '') + fmtNum(v)

// Stats = the analytics hub: all charts, progress and history live here.
export default function Stats() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const [range, setRange] = useState(90)
  const [exId, setExId] = useState(null)
  const [exMetric, setExMetric] = useState('top')
  const exRef = useRef(null)
  const now = Date.now()
  const kind = displayScale(S)
  const hd = scaleName(kind)
  const ch = S.challenge

  const hideBodyMetrics = S.hideBodyMetrics || false
  const toggleHideBodyMetrics = () => {
    update(s => { s.hideBodyMetrics = !s.hideBodyMetrics })
  }

  const workouts = S.workouts
  const avgMinutes = useMemo(() => {
    if (!workouts.length) return 20
    const totalMs = workouts.reduce((acc, w) => acc + (w.end && w.start ? w.end - w.start : 20 * 60 * 1000), 0)
    return Math.round(totalMs / workouts.length / 60000) || 20
  }, [workouts])

  const bwPts = S.bodyweight.filter(b => range === 0 || (b.t || new Date(b.d).getTime()) > now - range * 86400000)
    .map(b => ({ t: b.t || new Date(b.d).getTime(), y: b.w, d: b.d }))
  const bw30 = S.bodyweight.filter(b => (b.t || new Date(b.d).getTime()) > now - 30 * 86400000)
  const bwDelta30 = bw30.length > 1 ? bw30[bw30.length - 1].w - bw30[0].w : null
  const monthW = workouts.filter(w => String(w.d || '').slice(0, 7) === todayISO().slice(0, 7)).length
  const curBW = (lastBW(S) || {}).w || 0
  const bwRangeDelta = bwPts.length > 1 ? bwPts[bwPts.length - 1].y - bwPts[0].y : null

  const nameOf = id => EXIDX[id] ? exerciseNameFor(EXIDX[id]) : (workouts.flatMap(w => w.entries).find(e => e.id === id)?.n || id)
  const currentOf = id => {
    for (let i = workouts.length - 1; i >= 0; i--) {
      const en = workouts[i].entries.find(e => e.id === id)
      if (!en) continue
      const mode = metricModeForEntry(en) || modeOf({ id })
      const rows = metricRowsForEntry(en, mode)
      const mx = mode === 'reps' ? bestWeightForEntry(en) : Math.max(0, ...rows.map(s => mode === 'cardio' ? (s.speed || 0) : mode === 'time' ? (s.sec || 0) : (s.w || 0)))
      if (mx > 0) return { mx, unit: mode === 'cardio' ? 'km/h' : mode === 'time' ? 's' : S.unit }
      // Unloaded reps work still has a current figure — its rep count. Without this the whole
      // picker label went blank and the exercise sorted to the bottom as if it had no history.
      if (mode === 'reps') {
        const reps = Math.max(0, ...rows.map(s => Number(s.r) || 0))
        if (reps > 0) return { mx: reps, unit: t('reps') }
      }
    }
    return { mx: 0, unit: S.unit }
  }
  const exHist = [...new Set(workouts.flatMap(w => w.entries.map(e => e.id)))].filter(id => EXIDX[id] || nameOf(id) !== id)
  const exCurrent = Object.fromEntries(exHist.map(id => [id, currentOf(id)]))
  exHist.sort((a, b) => exCurrent[b].mx - exCurrent[a].mx || nameOf(a).localeCompare(nameOf(b)))
  const curEx = exId && exHist.includes(exId) ? exId : exHist[0] || null
  // A completed reps work row is authoritative for strength metrics, even when the parent
  // target also contains timed/cardio work. Entries without reps rows use their selected mode.
  const curMode = curEx ? (() => {
    for (let i = workouts.length - 1; i >= 0; i--) {
      const en = workouts[i].entries.find(e => e.id === curEx)
      if (en) {
        const mode = metricModeForEntry(en)
        if (mode) return mode
      }
    }
    return modeOf({ id: curEx })
  })() : 'reps'
  const curCardio = curMode === 'cardio'
  const curTimed = curMode === 'time'
  // A pull-up or a push-up carries no weight, so its "best weight" is 0 — and dropping every
  // zero point left the card reading "No data yet" for exercises with a full history behind
  // them (issue #5). When nothing in an exercise's history was ever loaded, the progress IS
  // the rep count, so plot that. Add a weighted set later and it switches back to weight on
  // its own, which is also the honest reading: that is when load became the thing improving.
  const repsOnly = curEx && curMode === 'reps' && !workouts.some(w => {
    const en = w.entries.find(e => e.id === curEx)
    return en && bestWeightForEntry(en) > 0
  })
  const bestRepsOf = en => Math.max(0, ...metricRowsForEntry(en, 'reps').map(s => Number(s.r) || 0))
  const metric = s => curCardio ? (s.speed || 0) : curTimed ? (s.sec || 0) : (s.w || 0)
  const exUnit = curCardio ? 'km/h' : curTimed ? 's' : repsOnly ? t('reps') : S.unit
  let exPts = [], exList = [], exBest = 0
  if (curEx) {
    workouts.forEach(w => {
      const en = w.entries.find(e => e.id === curEx)
      if (en) {
        const loggedMode = metricModeForEntry(en)
        if (loggedMode !== curMode) return
        const doneSets = metricRowsForEntry(en, curMode)
        const mx = curMode === 'reps'
          ? (repsOnly ? bestRepsOf(en) : bestWeightForEntry(en))
          : Math.max(0, ...doneSets.map(metric))
        if (mx > 0) {
          exPts.push({ t: w.start, y: mx, d: w.d, sets: doneSets, target: en.target })
          if (mx > exBest) exBest = mx
        }
      }
    })
    exList = exPts.slice(-5).reverse()
  }
  // Estimated 1RM (issue #18) — only reps-mode training produces one, so cardio and timed
  // work simply have no points and the toggle stays hidden.
  // Both memoised on the same inputs, and it has to start at e1rmSeries: LineChart clears its
  // hover whenever `points` changes identity, so a chart array rebuilt on every render made the
  // tooltip vanish under your finger the moment anything else on this screen re-rendered.
  // Memoising only the .map() would not have helped — its dependency was itself rebuilt each time.
  const e1Pts = useMemo(
    () => (curEx && curMode === 'reps' ? e1rmSeries(S, curEx) : []),
    [S, curEx, curMode],
  )
  const e1ChartPts = useMemo(() => e1Pts.map(p => ({ t: p.t, y: p.y, d: p.d })), [e1Pts])
  const e1Best = curEx && curMode === 'reps' ? best1RM(S, curEx) : null
  const showE1 = e1Pts.length > 0
  // Effort on this exercise, per session. It rides on the top-set curve as well as having a
  // curve of its own, because the two only mean something together: the same weight moved
  // with more left in the tank is progress a weight-only chart draws as a flat line.
  const exRir = exPts.map(p => avgRir(p.sets))
  const showEff = exRir.filter(v => v != null).length >= 3
  const effPts = exPts.map((p, i) => (exRir[i] == null ? null : { t: p.t, y: toScale(kind, exRir[i]), d: p.d })).filter(Boolean)
  const onE1 = showE1 && exMetric === 'e1rm'
  const onEff = showEff && exMetric === 'effort'
  const topPts = exPts.map((p, i) => ({
    t: p.t, y: p.y, d: p.d,
    // 0 RIR (nothing left) is a full dot, 4+ a faint one; unrated sessions keep the plain line.
    m: exRir[i] == null ? null : 1 - Math.min(4, Math.max(0, exRir[i])) / 4,
    note: exRir[i] == null ? undefined : hd + ' ' + fmtNum(toScale(kind, exRir[i]))
  }))
  const exOpts = [{ value: 'top', label: t('Top set') }]
  if (showE1) exOpts.push({ value: 'e1rm', label: t('Est. 1RM') })
  if (showEff) exOpts.push({ value: 'effort', label: t('Effort') })
  // A muscle's exercise row (Strength view) opens that exercise's curve below.
  const openExercise = id => {
    setExId(id)
    requestAnimationFrame(() => exRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }))
  }

  const weightTile = hideBodyMetrics
    ? <Stat className="prg-stat" icon={<span className="prg-stat-ico"><QI.Timer20 size={30} /></span>} label={tx('Duração Média')} value={avgMinutes} unit="min" />
    : <Stat className="prg-stat" tone={weightTone(bwDelta30, curBW)} icon={<span className="prg-stat-ico"><ScaleIco size={30} /></span>}
      label={t('Weight 30d')} value={bwDelta30 === null ? '—' : signed(bwDelta30)} unit={bwDelta30 === null ? null : S.unit} />

  return <div className="prg">
    <PageHead
      eyebrow={ch ? tx('Desafio de 30 dias') : tx('A tua evolução')}
      title={tx('Progresso')}
      sub={tx('Os teus treinos, o teu peso e a tua evolução')}
      actions={<button type="button" className="p30-iconbtn" onClick={() => nav('/history')} aria-label={t('History')}><Icon name="history" /></button>} />

    {ch && <ChallengeHero S={S} ch={ch} hideBodyMetrics={hideBodyMetrics} />}

    <div className="p30-stats prg-stats p30-rise d2">
      <Stat className="prg-stat" icon={<span className="prg-stat-ico"><QI.Muscle size={30} /></span>} label={t('Workouts')} value={workouts.length}
        foot={!hideBodyMetrics && workouts.length ? tx('{0} min em média', avgMinutes) : null} />
      <Stat className="prg-stat" icon={<span className="prg-stat-ico"><QI.YearEnd size={30} /></span>} label={t('This month')} value={monthW}
        foot={t(MONTHS_LONG[new Date().getMonth()])} />
      <Stat className="prg-stat" tone={streakWeeks(S) > 0 ? 'acc' : undefined} icon={<span className="prg-stat-ico"><QI.FatBurn size={30} /></span>} label={t('Week streak')} value={streakWeeks(S)} />
      {weightTile}
    </div>

    <Sec className="p30-rise d3">{tx('Consistência')}</Sec>
    <Card className="prg-card prg-activity p30-rise d3">
      <CardHead icon={<GridIco size={26} />} title={t('Activity — last 12 months')} sub={t('by time trained')} />
      <Heatmap S={S} onDay={iso => { const ws = workouts.filter(w => w.d === iso); if (ws.length === 1) workoutDetailSheet(ws[0]); else if (ws.length) calendarSheet(iso) }} />
    </Card>

    {(workouts.length > 0 || hasEffort(S)) && <Sec className="p30-rise d4">{tx('Músculos e esforço')}</Sec>}
    {workouts.length > 0 && <MuscleBalance S={S} onExercise={openExercise} />}
    {hasEffort(S) && <EffortCard S={S} />}

    <Sec>{tx('Peso e força')}</Sec>
    <div className="prg-cols">
      {hideBodyMetrics ? (
        <Card flat className="prg-card prg-hidden">
          <Tile><ScaleIco size={26} /></Tile>
          <div className="prg-hidden-txt">
            <h3>{tx('Métricas de Peso Ocultadas')}</h3>
            <p>{tx('O peso e medições de balança estão desativados para focar apenas na consistência dos treinos.')}</p>
          </div>
          <button type="button" className="prg-btn is-acc" onClick={toggleHideBodyMetrics}>{tx('Mostrar Peso')}</button>
        </Card>
      ) : (
        <Card className="prg-card prg-weight" data-clarity-mask="true">
          <CardHead icon={<ScaleIco size={26} />} title={t('Body weight')}
            sub={range === 30 ? tx('Período: Último mês (30 dias)') : range === 90 ? tx('Período: Últimos 3 meses') : range === 365 ? tx('Período: Último ano') : tx('Período: Todo o histórico')} />
          <div className="prg-actions">
            <button type="button" className={'prg-btn' + (S.targetW ? ' is-goal' : '')} onClick={goalSheet}>
              <Icon name="target" />{S.targetW ? fmtNum(S.targetW) + ' ' + S.unit : t('Goal')}
            </button>
            <button type="button" className="prg-btn is-acc" onClick={() => bwSheet()}><Icon name="plus" />{t('Log')}</button>
            <button type="button" className="prg-btn is-ghost" onClick={toggleHideBodyMetrics} title={tx('Ocultar métricas corporais')}>{tx('Ocultar')}</button>
          </div>
          <div className="p30-stats is-3 prg-wstats">
            <Stat label={tx('Atual')} value={curBW ? fmtNum(curBW) : '—'} unit={curBW ? S.unit : null} />
            <Stat label={tx('Variação')} tone={weightTone(bwRangeDelta, curBW)} value={bwRangeDelta == null ? '—' : signed(bwRangeDelta)} unit={bwRangeDelta == null ? null : S.unit} />
            <Stat label={t('Goal')} tone={S.targetW ? 'ok' : undefined} value={S.targetW ? fmtNum(S.targetW) : '—'} unit={S.targetW ? S.unit : null} />
          </div>
          <RangeSeg value={range} onChange={setRange}
            options={[{ value: 30, label: '1M' }, { value: 90, label: '3M' }, { value: 365, label: tx('1A') }, { value: 0, label: t('All') }]} />
          <div className="chart prg-chart"><LineChart points={bwPts} h={160} unit={S.unit} goal={S.targetW} /></div>
        </Card>
      )}

      <div ref={exRef} className="prg-anchor">
        <Card className="prg-card prg-ex">
          <CardHead icon={<TrendIco size={26} />} title={t('Exercise progress')} />
          {exHist.length ? <>
            <div className="sect-b prg-pick">
              <SelectRow title={t('Exercise')} sheetTitle={t('Exercise progress')} value={curEx} onChange={setExId} stackedValue
                options={exHist.map(id => ({ value: id, label: nameOf(id) + (exCurrent[id].mx ? ' ' + '—' + ' ' + fmtNum(exCurrent[id].mx) + ' ' + exCurrent[id].unit : '') }))} />
            </div>
            {exOpts.length > 1 && <RangeSeg value={onEff ? 'effort' : onE1 ? 'e1rm' : 'top'} onChange={setExMetric} options={exOpts} />}
            <div className="chart prg-chart">
              {onEff
                ? <LineChart points={effPts} h={150} unit={hd} color="var(--acc)" invert={kind === 'rir'} />
                : <LineChart points={onE1 ? e1ChartPts : topPts} h={150} unit={exUnit} color="var(--acc)" />}
            </div>
            <div className="prg-best">
              <span className="prg-best-txt">
                {onEff ? t('Average effort per workout') : onE1 ? t('Estimated 1RM per workout') : curCardio ? t('Top speed per workout') : curTimed ? t('Longest hold per workout') : repsOnly ? t('Most reps in a set per workout') : t('Best set weight per workout')}
              </span>
              {onEff ? null : <span className="prg-best-v"><small>{t('Best:')}</small>{' '}<b>{fmtNum(onE1 ? e1Best.est : exBest)}</b> <em>{onE1 ? S.unit : exUnit}</em></span>}
            </div>
            {onE1 && <div className="prg-note">
              <Sparkle size={16} color="#FF8A45" />
              <span><strong>{tx('Carga Máx. Estimada (1RM)')}</strong>: {tx('estimativa teórica do seu limite de carga calculada a partir de {0} {1} × {2} reps ({3}). Não requer testar cargas extremas.', fmtNum(e1Best.w), S.unit, e1Best.r, fmtDate(e1Best.d, true))}</span>
            </div>}
            {!onEff && !onE1 && showEff && <p className="prg-note-line">
              {t('A fuller dot means less left in the tank — the same weight at a lower {0} is progress the line alone does not show.', hd)}
            </p>}
            {exList.length > 0 && <>
              <div className="prg-label prg-label-gap">{tx('Últimas sessões')}</div>
              <div className="prg-setlist">{exList.map((p, i) => <div key={i} className="prg-setrow">
                <span className="prg-setrow-d">{fmtDate(p.d, true)}</span>
                <span className="prg-setrow-s">{p.sets.map(s => setLabel(curEx, s, p.target)).join('  ')}</span>
              </div>)}</div>
            </>}
          </> : <p className="prg-empty-line">{t('Finish your first workout to see progress curves here.')}</p>}
        </Card>
      </div>
    </div>

    {workouts.length > 0 && <>
      <Sec right={<button type="button" className="prg-seclink" onClick={() => nav('/history')}>{t('All')} {workouts.length}<Chevron /></button>}>{t('Recent workouts')}</Sec>
      <div className="prg-sessions">{[...workouts].reverse().slice(0, 6).map(w =>
        <SessionRow key={w.id} w={w} unit={S.unit} routines={S.routines} onClick={() => workoutDetailSheet(w)} />)}</div>
    </>}
  </div>
}
