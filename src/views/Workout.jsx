import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { exOr } from '../lib/exercises.js'
import { effectiveRoutine, lastEntryFor, bestWeightFor, buildSets, freestyleConfig, defaultConfig, setsDoneActive, supersetUnits, unitOf, setLabel, modeOf, isBw, isPerSide, sideReps, repStep, EFFORT, effortOf, stepEffort, capEffort, cascadeWeight, insertWarmupRow, removeRowAt, pairAdjacent, unpairSuperset, cleanupSg, applyIntensifierPlan, pinnedNoteFor, exNoteFor, fmtSec } from '../lib/history.js'
import { fmtNum, fmtDate, todayISO, exCount, DAYN } from '../lib/format.js'
import { beep, vibrate } from '../lib/sound.js'
import { t, exerciseNameFor } from '../lib/i18n.js'
import { api } from '../lib/api.js'
import { setProgressHighWater, supersetFlowStep, restAfterSet, restOnRecheck } from '../lib/supersetFlow.js'
import Media from '../components/Media.jsx'
import { startFlow, exercisePicker, exConfigSheet, exerciseDetailSheet, topWeightSheet, finishWorkout, workoutCompleteSheet, confirmSheet, exerciseNoteSheet, sessionNoteSheet } from '../sheets.jsx'
import Icon from '../components/Icon.jsx'
import AICoachModal from '../components/AICoachModal.jsx'
import WorkoutSummaryModal from '../components/WorkoutSummaryModal.jsx'
import { getWorkoutElapsedSec, pauseWorkout, resumeWorkout } from '../lib/workoutSession.js'
import { Check, NumberField } from '../components/ui.jsx'
import { nextPrescription, applyPrescription, defaultIncrement } from '../lib/progression.js'
import { glyphOf } from '../lib/glyphs.js'
import { tx } from '../lib/appText.js'
import { planText } from '../lib/challengePlan.js'
import { isWarmupRow, isDropSet, isRestPauseSet, dropsOf, clustersOf, addDrop, addCluster, removeDropAt, removeClusterAt, setDropAt, setClusterAt, nextDropWeight, nextBurstReps } from '../lib/workout-model.js'
import { Eyebrow, PageHead, Sec, Card, Tile, Row, Stat, Bar, Ring, Pill, Cta, Sparkle } from '../components/P30.jsx'
import '../styles/screen-session.css'

// Session player in the quiz's language (13/12/2026): poster title, a cockpit with the clock
// and a glowing bar, the exercise you are on as a hot card with big condensed numbers, and a
// set log where done turns green. Styles: styles/screen-session.css.

// "Dia 3: Glúteos Firmes & Tonificados" -> "Glúteos Firmes <em>& Tonificados</em>": the day is
// already in the eyebrow, and the last part goes orange like the quiz's poster titles.
function PosterTitle({ text }) {
  const s = String(text || '').replace(/^(?:Dia|Día|Day|Jour|Dzień)\s+\d+\s*[:\-–—]\s*/i, '').trim()
  const amp = s.lastIndexOf(' & ')
  if (amp > 0) return <>{s.slice(0, amp)} <em>{s.slice(amp + 1)}</em></>
  const sp = s.lastIndexOf(' ')
  if (sp > 0) return <>{s.slice(0, sp)} <em>{s.slice(sp + 1)}</em></>
  return <em>{s}</em>
}

/* ---------- start chooser (no active workout) ---------- */
function StartChooser() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  // In the 30-day challenge "today" is the challenge day, not the weekday schedule (which is empty).
  const chalDay = S.challenge ? (S.challenge.currentDay || 1) : null
  const chalToday = chalDay ? S.routines.find(r => r.id === `chal_d${chalDay}`) : null
  const todayR = chalToday || effectiveRoutine(S, todayISO())
  const todayOvr = !chalToday && S.dayPlan[todayISO()] !== undefined
  const others = S.routines.filter(r => r !== todayR)
  return <div className="narrow ses-page">
    <PageHead
      eyebrow={chalToday ? tx('Dia {0} de 30', chalDay) : t(DAYN[new Date().getDay()])}
      title={t('Start workout')}
      sub={chalToday ? tx('Dia {0} de 30 do desafio', chalDay) : <>{t(DAYN[new Date().getDay()])} — {todayR ? t('today is {0}', todayR.name) : t('rest day, but no one’s stopping you')}</>}
    />
    {todayR && <Card hot className="ses-start p30-rise d1">
      <Eyebrow tone="acc">{t("Today's plan")}{todayOvr ? ' · ' + t('rescheduled') : ''}</Eyebrow>
      <div className="ses-start-row">
        <div className="ses-start-txt">
          <h2 className="ses-ex-name">{planText(todayR.name)}</h2>
          <span className="ses-start-sub">{exCount(todayR.ex.length)}</span>
        </div>
        <Tile tone="acc" size={52}><Icon name={glyphOf(todayR.emoji)} /></Tile>
      </div>
      <Cta className="ses-cta" icon={<Icon name="play" />} onClick={() => startFlow(todayR.id)}>{chalToday ? tx('Começar treino') : t('Start {0}', planText(todayR.name))}</Cta>
    </Card>}
    {others.length > 0 && <>
      <Sec>{t('Other routines')}</Sec>
      <div className="p30-rise d2">
        {others.map(r => <Row key={r.id} icon={<Icon name={glyphOf(r.emoji)} />} title={planText(r.name)} sub={exCount(r.ex.length)}
          right={<Pill tone="acc">{t('Start')}</Pill>} onClick={() => startFlow(r.id)} />)}
      </div>
    </>}
    <button type="button" className="ses-finish-early p30-rise d3" onClick={() => startFlow(null)}><Icon name="shuffle" />{t('Freestyle workout (pick as you go)')}</button>
    {!S.routines.length && <Cta className="ses-finish" onClick={() => nav('/plan')}>{t('Build a plan first')}</Cta>}
  </div>
}

/* ---------- workout clock: tap to switch elapsed / remaining ---------- */
function WorkoutClock() {
  const active = useStore(s => s.S.active)
  const isPaused = !!active?.isPaused
  const [showCountdown, setShowCountdown] = useState(false)
  const [elapsedSec, setElapsedSec] = useState(() => getWorkoutElapsedSec(active))

  useEffect(() => {
    if (!active) return
    const tick = () => {
      setElapsedSec(getWorkoutElapsedSec(active))
    }
    tick()
    if (isPaused) return
    const iv = setInterval(tick, 1000)
    return () => clearInterval(iv)
  }, [active, isPaused])

  if (!active) return null

  const targetMinutes = active.targetMinutes || 30
  const targetSec = targetMinutes * 60
  const remainingSec = Math.max(0, targetSec - elapsedSec)
  const isMetaAchieved = targetSec > 0 && remainingSec === 0

  const m = showCountdown ? Math.floor(remainingSec / 60) : Math.floor(elapsedSec / 60)
  const s = showCountdown ? (remainingSec % 60) : (elapsedSec % 60)
  const timeStr = `${m}:${String(s).padStart(2, '0')}`
  const label = isPaused ? tx('Pausado') : (showCountdown ? (isMetaAchieved ? tx('Meta atingida') : tx('restam')) : tx('decorridos'))

  return (
    <button
      type="button"
      className={'ses-clock' + (isPaused ? ' is-paused' : '') + (showCountdown && isMetaAchieved ? ' is-goal' : '')}
      onClick={() => setShowCountdown(prev => !prev)}
      title={tx('Toca para alternar entre tempo decorrido e tempo restante')}
      aria-label={`${timeStr} ${label}`}
    >
      <span className="ses-clock-time">{timeStr}</span>
      <span className="ses-clock-lbl"><span className={'ses-dot' + (isPaused ? ' is-still' : '')} />{label}</span>
    </button>
  )
}

function ExerciseBlock({
  entryIdx, compact, eyebrow, onToggle, onField, onAddSet, onRemoveSet,
  onAddWarmup, onRemoveSetAt, onStartTimed, onSwapExercise,
  onPairPrev, onPairNext, hasNextExercise, nextExName, onNextExercise, onFinishWorkout
}) {
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const working = useUI(s => s.work)
  const restTimer = useUI(s => s.timer)
  const { stopRest } = useUI()
  const entry = S.active.entries[entryIdx]
  // Drops/bursts mutate the row in place — same card, not a new set with its own long rest.
  // A planned exercise (see the exercise's "Intensifier" config) arrives with these already
  // filled in by applyIntensifierPlan; these only add/edit/remove entries live from here on.
  const mutSet = (i, fn) => update(s => { const row = s.active.entries[entryIdx].sets[i]; s.active.entries[entryIdx].sets[i] = fn(row) }, true)
  const addDropRow = i => mutSet(i, row => {
    const drops = dropsOf(row)
    const base = drops.length ? drops[drops.length - 1].w : (row.w || 0)
    const pct = entry.target?.intensifier?.type === 'dropset' ? entry.target.intensifier.pct : undefined
    return addDrop(row, { w: nextDropWeight(base, pct), r: row.r })
  })
  // A rest-pause row's own reps are always the total across every burst (see
  // applyIntensifierPlan/history.js) — clusters are the breakdown of that total, not extra on
  // top of it — so adding, removing or editing one keeps `r` in step by the same delta.
  const addBurstRow = i => mutSet(i, row => {
    const clusters = clustersOf(row)
    const base = clusters.length ? clusters[clusters.length - 1].r : (row.r || 0)
    const restSec = entry.target?.intensifier?.type === 'restpause' ? entry.target.intensifier.restSec : (S.restPauseSec || 15)
    const added = nextBurstReps(base)
    return { ...addCluster(row, { r: added, restSec }), r: (row.r || 0) + added }
  })
  const removeDrop = (i, di) => mutSet(i, row => removeDropAt(row, di))
  const removeCluster = (i, ci) => mutSet(i, row => {
    const removed = clustersOf(row)[ci]?.r || 0
    return { ...removeClusterAt(row, ci), r: Math.max(0, (row.r || 0) - removed) }
  })
  const setDropField = (i, di, field, v) => mutSet(i, row => setDropAt(row, di, { [field]: v }))
  const setClusterField = (i, ci, v) => mutSet(i, row => {
    const delta = (Number(v) || 0) - (clustersOf(row)[ci]?.r || 0)
    return { ...setClusterAt(row, ci, { r: v }), r: Math.max(0, (row.r || 0) + delta) }
  })
  const ex = exOr(entry.id)
  const mode = modeOf({ ...(entry.target || {}), id: entry.id })
  const cardio = mode === 'cardio'
  const timed = mode === 'time'
  const last = lastEntryFor(S, entry.id)
  const standingNote = exNoteFor(S, entry.id)
  // Only worth surfacing while there is still work left: once the exercise is finished, a note
  // telling you what to do in it is behind you, and the block is already long.
  const pinnedNote = entry.sets.some(s => !s.done) ? pinnedNoteFor(S, entry.id) : null
  // The same number the "confirm your working weight" sheet calls your best, so the two
  // never disagree inside one session: heaviest logged set, or the working weight you kept.
  const best = cardio ? 0 : Math.max(bestWeightFor(S, entry.id), (S.exWeights[entry.id] || {}).w || 0)
  // What the progression policy decided for this session, and why (issue #17). Computed when
  // the session was built so the reason matches the numbers already in the rows.
  const plan = entry.plan
  // A bodyweight set has no weight to type, so the column is not there (issue #32) — one
  // stepper instead of two, which is the whole point of the flag. Adding a belt weight in the
  // config brings it back, now labelled as the addition it is.
  const cfg = { ...(entry.target || {}), id: entry.id }
  const bw = !cardio && isBw(cfg)
  const added = bw && entry.sets.some(s => s.w > 0)
  const loadCol = { f: 'w', step: 2.5, dec: true, hd: bw ? t('Added ({0})', S.unit) : t('Weight ({0})', S.unit) }
  // The reps column is the total in every mode, unilateral included — the stepper walks in
  // twos there so the number you land on is one you can actually split evenly.
  const repCol = { f: 'r', step: repStep(cfg), dec: false, hd: t('Reps') }
  const col1 = cardio ? { f: 'min', step: 1, dec: false, hd: t('Duration (min)') }
    : timed ? { f: 'sec', step: 5, dec: false, hd: t('Seconds') }
      : (bw && !added) ? repCol : loadCol
  const col2 = cardio ? { f: 'speed', step: 0.5, dec: true, hd: t('Speed (km/h)') }
    : timed ? ((bw && !added) ? null : loadCol)
      : (bw && !added) ? null : repCol
  // Effort (RIR or RPE, whichever the profile logs) only makes sense for weighted rep sets,
  // not cardio/timed holds, and is opt-in since it adds a third stepper to every row. `opt`
  // because an unlogged effort is not the same as 0 — RIR 0 says the set went to failure.
  const kind = effortOf(S)
  const eff = EFFORT[kind]
  const col3 = mode === 'reps' && eff ? { ...eff, eff: kind, dec: true, opt: true, hd: t(eff.hd) } : null
  // The effort column walks its own scale — see stepEffort. Weight and reps step up from 0
  // with no ceiling, as they always did.
  const bump = (s, i, col, dir) => {
    if (col.eff) return onField(i, col.f, stepEffort(col.eff, s[col.f], dir))
    onField(i, col.f, Math.max(0, Math.round(((s[col.f] || 0) + dir * col.step) * 100) / 100))
  }
  // Uses the shared stepper markup so a set row picks up the same control styling
  // as every other +/- field in the app.
  const cell = (s, i, col, cls) => (
    <div className={'stp ' + cls}>
      <button aria-label="Decrease" onClick={() => bump(s, i, col, -1)}><Icon name="minus" /></button>
      {/* a typed effort is capped — there is no RPE 12, and 12 reps in reserve is a warm-up */}
      <span className="val"><NumberField decimal={col.dec} nullable={col.opt} value={s[col.f] ?? ''}
        onChange={v => onField(i, col.f, col.eff ? capEffort(col.eff, v) : v)} /></span>
      <button aria-label="Increase" onClick={() => bump(s, i, col, 1)}><Icon name="plus" /></button>
    </div>
  )
  // A smaller stepper for a drop's weight/reps or a burst's reps — editing what the plan (or a
  // live "+ Drop"/"+ Burst" tap) already put on the row, not typing into a fresh field.
  const miniStepper = (value, step, dec, onChange) => (
    <div className="stp mini">
      <button aria-label="Decrease" onClick={() => onChange(Math.max(0, Math.round(((value || 0) - step) * 100) / 100))}><Icon name="minus" /></button>
      <span className="val"><NumberField decimal={dec} value={value ?? ''} onChange={onChange} /></span>
      <button aria-label="Increase" onClick={() => onChange(Math.max(0, Math.round(((value || 0) + step) * 100) / 100))}><Icon name="plus" /></button>
    </div>
  )
  const [activeSetIdx, setActiveSetIdx] = useState(0)
  const [timedCount, setTimedCount] = useState(45)
  const [timedRunning, setTimedRunning] = useState(false)

  // Auto-track the current set on entry switch or progress
  useEffect(() => {
    const firstUndone = entry.sets.findIndex(s => !s.done)
    setActiveSetIdx(firstUndone !== -1 ? firstUndone : 0)
    setTimedRunning(false)
  }, [entry.id, entryIdx])

  const safeSetIdx = Math.min(activeSetIdx, Math.max(0, entry.sets.length - 1))
  const curSet = entry.sets[safeSetIdx] || entry.sets[0]

  useEffect(() => {
    if (timed) {
      setTimedCount(curSet?.sec || entry.target?.sec || 45)
      setTimedRunning(false)
    }
  }, [safeSetIdx, timed, curSet?.sec, entry.target?.sec])

  useEffect(() => {
    if (!timedRunning) return
    const iv = setInterval(() => {
      setTimedCount(prev => {
        if (prev <= 1) {
          clearInterval(iv)
          setTimedRunning(false)
          beep(S.sound, 1040, 0.12)
          vibrate([200, 100, 200])
          if (!curSet?.done) onToggle(safeSetIdx)
          if (safeSetIdx < entry.sets.length - 1) setActiveSetIdx(safeSetIdx + 1)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(iv)
  }, [timedRunning, safeSetIdx, curSet?.done, onToggle, S.sound, entry.sets.length])

  // Checks off the set in the spotlight and moves the spotlight to the next open set.
  const completeCurrent = () => {
    beep(S.sound, 1040, 0.12)
    vibrate(30)
    if (!curSet?.done) onToggle(safeSetIdx)
    const nextUndone = entry.sets.findIndex((s, idx) => idx > safeSetIdx && !s.done)
    if (nextUndone !== -1) setActiveSetIdx(nextUndone)
  }

  const allDone = entry.sets.length > 0 && entry.sets.every(s => s.done)
  const timedTarget = curSet?.sec || entry.target?.sec || 45

  /* ---- the card: what the exercise is ---- */
  const head = <>
    <div className="ses-ex-top">
      {eyebrow && <Eyebrow tone={allDone ? 'ok' : 'acc'}>{eyebrow}</Eyebrow>}
      <div className="ses-tools">
        {onSwapExercise && (
          <button type="button" className="ses-tool" aria-label={tx('Substituir exercício')} title={tx('Substituir exercício por outro')} onClick={() => onSwapExercise(entryIdx)}>
            <Icon name="shuffle" />
          </button>
        )}
        <button type="button" className={'ses-tool' + (entry.note ? ' is-on' : '')} aria-label={t('Note')} title={t('Note')}
          onClick={() => exerciseNoteSheet(entryIdx)}><Icon name="pencil" /></button>
        <button type="button" className="ses-tool" aria-label={t('Details')} title={t('Details')} onClick={() => exerciseDetailSheet(ex)}><Icon name="info" /></button>
      </div>
    </div>
    <h2 className="ses-ex-name">{exerciseNameFor(ex)}</h2>
    {(cardio || (!timed && isPerSide(cfg)) || ex.tg || ex.bp || ex.eq || best > 0) && <div className="ses-pills">
      {cardio && <Pill tone="acc" icon={<Icon name="figureRun" />}>{t('Cardio')}</Pill>}
      {!cardio && !timed && isPerSide(cfg) && <Pill tone="acc" className="nocap" icon={<Icon name="shuffle" />}>{t('{0} per side', fmtNum(sideReps(entry.sets.find(s => !s.done)?.r ?? entry.sets[0]?.r)))}</Pill>}
      {(ex.tg || ex.bp) && <Pill tone="muted">{t(ex.tg || ex.bp)}</Pill>}
      {ex.eq && <Pill tone="muted">{t(ex.eq)}</Pill>}
      {best > 0 && <Pill tone="muted" className="nocap" icon={<Icon name="trophy" />}>{t('Best:')} {fmtNum(best)} {S.unit}</Pill>}
    </div>}
    {pinnedNote && <div className="ses-note is-pin">
      <Icon name="flag" />
      <span>{t('From {0}:', fmtDate(pinnedNote.d, true))} {pinnedNote.note}</span>
    </div>}
    {entry.note && <div className="ses-note"><Icon name="pencil" /><span>{entry.note}</span></div>}
    <Media ex={ex} key={entry.id} compact={compact} minimizable />
  </>

  /* ---- the spotlight: the set you are on ---- */
  const spot = <>
    <div className="ses-chips">
      {entry.sets.map((s, i) => (
        <button
          type="button"
          key={i}
          className={'ses-chip' + (i === safeSetIdx ? ' is-active' : '') + (s.done ? ' is-done' : '')}
          aria-pressed={i === safeSetIdx}
          onClick={() => { setActiveSetIdx(i); setTimedRunning(false) }}
        >
          {s.done ? <Icon name="check" /> : null}
          <span>{tx('Série {0}', i + 1)}</span>
        </button>
      ))}
    </div>

    {allDone ? (
      <div className="ses-exdone">
        <span className="ses-exdone-badge"><Icon name="check" /></span>
        <h3>{tx('Exercício Concluído!')}</h3>
        <p>{tx('Todas as {0} séries finalizadas com sucesso.', entry.sets.length)}</p>
        {hasNextExercise ? <>
          {nextExName && <div className="ses-next">
            <Tile tone="sand" size={40}><Icon name="dumbbell" /></Tile>
            <span className="ses-next-txt"><small>{tx('Segue-se')}</small><span>{nextExName}</span></span>
          </div>}
          <Cta className="ses-cta is-trail" icon={<Icon name="chevronRight" />} onClick={onNextExercise}>{tx('Próximo Exercício')}</Cta>
        </> : (
          <Cta className="ses-cta" icon={<Icon name="flag" />} onClick={onFinishWorkout}>{tx('Finalizar Treino')}</Cta>
        )}
      </div>
    ) : (
      <div className="ses-spot">
        <div className="ses-spot-hd">
          {timed ? (
            <span><Icon name="timer" />{tx('Isometria • Tempo da Série')}</span>
          ) : cardio ? (
            <span><Icon name="figureRun" />{tx('Cardio Guiado')}</span>
          ) : (
            <span><Icon name="target" />{tx('Meta de Repetições')}</span>
          )}
          <b>{tx('Série {0} de {1}', safeSetIdx + 1, entry.sets.length)}</b>
        </div>

        {timed ? <>
          <div className="ses-timed">
            <Ring value={timedCount} max={timedTarget} size={196} stroke={12} big={fmtSec(timedCount)} small={'/ ' + fmtSec(timedTarget)}
              className={'ses-ring-live' + (timedRunning ? ' is-running' : '')} />
          </div>
          <div className="ses-timed-ctrls">
            <button
              type="button"
              className="ses-round"
              title={tx('Reiniciar tempo')}
              aria-label={tx('Reiniciar tempo')}
              onClick={() => {
                setTimedRunning(false)
                setTimedCount(timedTarget)
              }}
            >
              <Icon name="reset" />
            </button>
            {!timedRunning ? (
              <Cta
                className="ses-cta"
                icon={<Icon name="play" />}
                onClick={() => {
                  if (timedCount === 0) setTimedCount(timedTarget)
                  setTimedRunning(true)
                }}
              >
                {timedCount === 0 ? tx('Reiniciar') : tx('Iniciar')}
              </Cta>
            ) : (
              <Cta className="ses-cta is-pause" icon={<Icon name="pause" />} onClick={() => setTimedRunning(false)}>{tx('Pausar')}</Cta>
            )}
          </div>
          <Cta
            className={'ses-cta is-ghost ses-done-btn' + (curSet?.done ? ' is-done' : '')}
            icon={<Icon name="check" />}
            onClick={() => { setTimedRunning(false); completeCurrent() }}
          >
            {curSet?.done ? tx('Série concluída') : tx('Concluir Série')}
          </Cta>
        </> : cardio ? <>
          <div className="p30-stats">
            <Stat label={col1.hd} icon={<Icon name="clock" />} value={curSet?.min || 20} />
            <Stat label={col2.hd} icon={<Icon name="figureRun" />} value={curSet?.speed || 8} tone="acc" />
          </div>
          <Cta className={'ses-cta ses-done-btn' + (curSet?.done ? ' is-ok' : '')} icon={<Icon name="check" />} onClick={completeCurrent}>
            {curSet?.done ? tx('Cardio concluído') : tx('Concluir Cardio')}
          </Cta>
        </> : <>
          <div className="ses-big">
            <button
              type="button"
              className="ses-step"
              onClick={() => onField(safeSetIdx, 'r', Math.max(1, (curSet?.r || 10) - 1))}
              aria-label={tx('Diminuir repetições')}
            >
              <Icon name="minus" />
            </button>
            <div className="ses-big-val">
              <b key={curSet?.r}>{curSet?.r || entry.target?.reps || 10}</b>
              <small>{tx('Reps')}{curSet?.w > 0 ? ` · +${fmtNum(curSet.w)} ${S.unit}` : ''}</small>
            </div>
            <button
              type="button"
              className="ses-step"
              onClick={() => onField(safeSetIdx, 'r', (curSet?.r || 10) + 1)}
              aria-label={tx('Aumentar repetições')}
            >
              <Icon name="plus" />
            </button>
          </div>
          <Cta className={'ses-cta ses-done-btn' + (curSet?.done ? ' is-ok' : '')} icon={<Icon name="check" />} onClick={completeCurrent}>
            {curSet?.done ? tx('Série concluída') : tx('Concluir Série {0}', safeSetIdx + 1)}
          </Cta>
        </>}
      </div>
    )}

    {restTimer && !allDone && (
      <button type="button" className="ses-restchip" onClick={stopRest} title={tx('Toca para saltar o descanso')}>
        <Ring value={restTimer.left} max={restTimer.total || restTimer.left || 1} size={44} stroke={4} className="ses-ring-live" />
        <span>
          <strong>{tx('Descanso:')} {fmtSec(restTimer.left)}</strong>
          <small>{tx('Toca para saltar')}</small>
        </span>
        <Icon name="chevronRight" />
      </button>
    )}
  </>

  /* ---- the set log: every row, editable, green when done ---- */
  const log = <div className="ses-log">
    {/* the header carries the same eff3 sizing as the rows, or the labels drift off their columns */}
    <div className={'sethead' + (col3 ? ' eff3' : '') + (timed ? ' has-go' : '')}><span className="n-sp" /><span className="w-sp">{col1.hd}</span>{col2 && <span className="r-sp">{col2.hd}</span>}{col3 && <span className="eff-sp">{col3.hd}</span>}<span className="ck-sp" /><span className="ck-sp" /></div>
    {entry.sets.map((s, i) => {
      const warm = isWarmupRow(s)
      const warmBefore = i > 0 && isWarmupRow(entry.sets[i - 1])
      const isFirstWarmup = warm && !warmBefore
      // Numbering restarts per phase: with two warm-ups the first work set reads 1, not 3.
      const phaseNum = entry.sets.slice(0, i + 1).filter(x => isWarmupRow(x) === warm).length
      return <div key={i}>
        {isFirstWarmup && <div className="setph">{t('Warm-up')}</div>}
        {!warm && warmBefore && <div className="setsep" />}
        <div className={'setrow' + (s.done ? ' done' : '') + (!s.done && i === safeSetIdx && !allDone ? ' is-cur' : '') + (col3 ? ' eff3' : '')}>
          <div className="n">{s.done ? <Icon name="check" /> : phaseNum}</div>
          {cell(s, i, col1, 'w')}
          {col2 && cell(s, i, col2, 'r')}
          {col3 && cell(s, i, col3, 'eff')}
          {/* A timed set is started, not typed: the timer counts the hold down and checks the
              set off itself. Reps sets do not have this countdown button. */}
          {timed && !warm && <button className="setgo pulse-play-btn" aria-label={t('Start set')} title={tx('Iniciar Contagem da Série')} disabled={s.done || !!working}
            onClick={() => onStartTimed(i)}><Icon name="play" /></button>}
          {warm && <button className="iconbtn" aria-label={t('Remove set')}
            disabled={entry.sets.length <= 1} onClick={() => onRemoveSetAt(i)}><Icon name="xmark" /></button>}
          <Check checked={s.done} onChange={() => onToggle(i)} />
        </div>
        {/* Drop-sets and rest-pause bursts extend this same row — no long rest, no new set.
            A planned exercise arrives with these already filled in (applyIntensifierPlan);
            every value here is just as editable as the main row's own weight/reps. */}
        {!warm && mode === 'reps' && <>
          {dropsOf(s).map((d, di) => (
            <div className="subrow" key={'d' + di}>
              <span className="subn">{t('Drop {0}', di + 1)}</span>
              {miniStepper(d.w, 2.5, true, v => setDropField(i, di, 'w', v))}
              {miniStepper(d.r, 1, false, v => setDropField(i, di, 'r', v))}
              <button className="iconbtn" aria-label={t('Remove drop')} onClick={() => removeDrop(i, di)}><Icon name="xmark" /></button>
            </div>
          ))}
          {clustersOf(s).map((c, ci) => (
            <div className="subrow" key={'c' + ci}>
              <span className="subn">{t('Burst {0}', ci + 1)}</span>
              {miniStepper(c.r, 1, false, v => setClusterField(i, ci, v))}
              <span className="dim small">{c.restSec}s</span>
              <button className="iconbtn" aria-label={t('Remove burst')} onClick={() => removeCluster(i, ci)}><Icon name="xmark" /></button>
            </div>
          ))}
          <div className="setextra">
            {!isRestPauseSet(s) && <button className="chip add" onClick={() => addDropRow(i)}><Icon name="arrowDown" />{t('+ Drop')}</button>}
            {!isDropSet(s) && <button className="chip add" onClick={() => addBurstRow(i)}><Icon name="bolt" />{t('+ Burst')}</button>}
          </div>
        </>}
      </div>
    })}
    <div className="ses-settools">
      <button type="button" className="ses-tbtn" onClick={onAddWarmup}><Icon name="flame" /><span>{t('Add warm-up set')}</span></button>
      <button type="button" className="ses-tbtn" disabled={entry.sets.length <= 1} onClick={onRemoveSet}><Icon name="minus" /><span>{t('Remove set')}</span></button>
      <button type="button" className="ses-tbtn is-acc" onClick={onAddSet}><Icon name="plus" /><span>{t('Add set')}</span></button>
    </div>
  </div>

  if (compact) {
    return <div className={'ses-ex is-compact' + (allDone ? ' is-alldone' : '')}>
      {head}
      {spot}
      {log}
    </div>
  }

  return <>
    <Card hot={!allDone} key={entry.id} className={'ses-ex' + (allDone ? ' is-alldone' : '')}>
      {head}
      {spot}
    </Card>
    <Sec icon={<Icon name="list" />}>{tx('Registo das séries')}</Sec>
    {log}
    {(onPairPrev || onPairNext) && <div className="ses-pair">
      {onPairPrev && <button type="button" className="ses-tbtn" title={t('Make superset with previous')} onClick={onPairPrev}><Icon name="link" /><span>{t('Make superset with previous')}</span></button>}
      {onPairNext && <button type="button" className="ses-tbtn" title={t('Make superset with next')} onClick={onPairNext}><Icon name="link" /><span>{t('Make superset with next')}</span></button>}
    </div>}
  </>
}

/* ---------- active workout ---------- */
export function removeActiveExercise(idx) {
  // Clear the work callback before indexes can shift. This also protects a confirmation sheet
  // that was opened first and confirmed after a timed hold started.
  useUI.getState().stopWork()
  useStore.getState().update(s => {
    if (!s.active || !Array.isArray(s.active.entries)) return
    if (idx < 0 || idx >= s.active.entries.length) return
    s.active.entries.splice(idx, 1)
    cleanupSg(s.active.entries)
    if (idx < s.active.cur) s.active.cur--
    if (s.active.cur >= s.active.entries.length) s.active.cur = Math.max(0, s.active.entries.length - 1)
  }, true)
}

function ActiveWorkout() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const { startRest, stopRest, work } = useUI()
  const [aiCoachOpen, setAiCoachOpen] = useState(false)
  const [summaryOpen, setSummaryOpen] = useState(false)
  const A = S.active

  const handleApplySubstitution = rep => {
    update(s => {
      if (s.active && s.active.entries) {
        s.active.entries = s.active.entries.map(e => e.id === rep.fromId ? { ...e, id: rep.toId } : e)
      }
      if (s.challenge && s.challenge.days) {
        s.challenge.days = s.challenge.days.map(d => {
          if (d.exerciseIds && d.exerciseIds.includes(rep.fromId)) {
            return {
              ...d,
              exerciseIds: d.exerciseIds.map(id => id === rep.fromId ? rep.toId : id)
            }
          }
          return d
        })
      }
      if (s.routines) {
        s.routines.forEach(r => {
          if (r.ex) {
            r.ex.forEach(e => {
              if (e.id === rep.fromId) e.id = rep.toId
            })
          }
        })
      }
    })
    useUI.getState().toast(tx('{0} adaptado para {1}!', rep.fromName, rep.toName))
  }

  const swapExercise = idx => {
    exercisePicker(newEx => {
      const oldId = A.entries[idx]?.id
      update(s => {
        if (!s.active?.entries?.[idx]) return
        s.active.entries[idx].id = newEx.id

        // Also update challenge schedule if active session is from challenge
        if (s.challenge?.days) {
          s.challenge.days = s.challenge.days.map(d => {
            if (d.exerciseIds && d.exerciseIds.includes(oldId)) {
              return {
                ...d,
                exerciseIds: d.exerciseIds.map(id => id === oldId ? newEx.id : id)
              }
            }
            return d
          })
        }
        // Also update routines
        if (s.routines) {
          s.routines.forEach(r => {
            if (r.ex) {
              r.ex.forEach(e => {
                if (e.id === oldId) e.id = newEx.id
              })
            }
          })
        }
      })
      useUI.getState().toast(tx('Exercício alterado para {0}!', exerciseNameFor(newEx)))
    })
  }
  const units = supersetUnits(A.entries)
  const cur = Math.min(A.cur, Math.max(0, A.entries.length - 1))
  const unit = A.entries.length ? unitOf(units, cur) : []
  const unitIdx = units.findIndex(u => u === unit)
  const isSuperset = unit.length > 1
  // Superset flow: keep the active exercise in view - completing a set scrolls to the
  // next exercise in the group, then back up to the first exercise of the next round.
  const exRefs = useRef({})
  const progressHighWater = useRef(A.entries.map(e => e.sets.filter(s => s.done).length))
  // The marks are index-keyed, and removing an exercise shifts every index above it down
  // (removeActiveExercise splices). Re-baseline whenever the list length changes, otherwise a
  // shifted exercise inherits its predecessor's mark and its real progress reads as a re-check.
  useEffect(() => {
    progressHighWater.current = A.entries.map(e => e.sets.filter(s => s.done).length)
  }, [A.entries.length])
  useEffect(() => {
    if (!isSuperset) return
    const el = exRefs.current[cur]
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [cur, isSuperset, A.entries.length])

  const total = A.entries.reduce((n, e) => n + e.sets.length, 0)
  const done = setsDoneActive(A)

  const mutEntry = (idx, fn) => update(s => { fn(s.active.entries[idx]) }, true)
  // Clearing an optional field drops the key rather than storing null, so a set only carries
  // what was actually logged — in the session, in history and in a backup.
  const setField = (idx, i, field, v) => mutEntry(idx, e => {
    if (v == null) delete e.sets[i][field]; else e.sets[i][field] = v
    // Changing a weight cascades to the following sets of the same phase, so a
    // heavier bar carries through the set instead of retyping every row.
    if (field === 'w') {
      e.sets = cascadeWeight(e.sets, i, v)
    }
  })
  const modeAt = idx => modeOf({ ...(A.entries[idx].target || {}), id: A.entries[idx].id })
  const addSet = idx => mutEntry(idx, e => {
    const l = e.sets[e.sets.length - 1]
    const m = modeOf({ ...(e.target || {}), id: e.id })
    if (m === 'cardio') e.sets.push({ min: l ? l.min : (e.target.min || 20), speed: l ? l.speed : (e.target.speed || 8), done: false })
    else if (m === 'time') e.sets.push({ sec: l ? l.sec : (e.target.sec || 45), w: l ? (l.w || 0) : (e.target.weight || 0), done: false })
    else e.sets.push({ w: l ? l.w : 0, r: l ? l.r : e.target.reps, done: false })
  })
  const removeSet = idx => mutEntry(idx, e => { if (e.sets.length > 1) e.sets.pop() })
  const addWarmup = idx => mutEntry(idx, e => {
    const m = modeOf({ ...(e.target || {}), id: e.id })
    e.sets = insertWarmupRow(e.sets, m, e.target || {}, defaultIncrement(e.id, S.unit))
  })
  const removeSetAt = (idx, i) => mutEntry(idx, e => { e.sets = removeRowAt(e.sets, i) })
  const pairAt = (first, second) => update(s => {
    s.active.entries = pairAdjacent(s.active.entries, first, second)
  })
  const unpairAt = idx => update(s => {
    s.active.entries = unpairSuperset(s.active.entries, idx)
  })
  const onPairPrev = !isSuperset && cur > 0 ? () => pairAt(cur - 1, cur) : null
  const onPairNext = !isSuperset && cur < A.entries.length - 1 ? () => pairAt(cur, cur + 1) : null

  // Remove a whole exercise from the session. The confirmation always asks first; in a
  // superset it asks WHICH exercise of the group to remove.
  const removeExercise = removeActiveExercise
  const confirmRemoveExercise = idx => {
    const e = A.entries[idx]
    if (!e) return
    const hasDone = (e.sets || []).some(s => s.done)
    confirmSheet({
      title: t('Remove {0}?', exerciseNameFor(exOr(e.id))),
      message: hasDone
        ? t('The sets you logged for this exercise in this session will be lost.')
        : t('This removes the exercise from your current session.'),
      confirmText: t('Remove'), danger: true, onConfirm: () => removeExercise(idx)
    })
  }
  const removeExerciseSheet = () => {
    if (unit.length > 1) {
      useUI.getState().openSheet(close => (
        <div>
          <h3>{t('Remove exercise')}</h3>
          <div className="muted small" style={{ marginBottom: 12 }}>{t('Which exercise in this superset do you want to remove?')}</div>
          <div className="list">
            {unit.map(idx => <div key={idx} className="item" onClick={() => { close(); confirmRemoveExercise(idx) }}>
              <div className="grow"><div className="tt">{exerciseNameFor(exOr(A.entries[idx]?.id))}</div></div>
              <Icon name="chevronRight" />
            </div>)}
          </div>
        </div>
      ))
    } else confirmRemoveExercise(cur)
  }

  // A timed set is held, not typed. The work timer records what was actually held — an early
  // finish logs 0:38 of a 0:45 target rather than crediting the full prescription — and then
  // checks the set off through the normal path, so rest, supersets and the finish prompt all
  // behave exactly as they do for a reps set.
  const startTimed = (idx, i) => {
    const e = A.entries[idx]
    const sec = e.sets[i].sec || e.target?.sec || 45
    const exName = exerciseNameFor(exOr(e.id))
    useUI.getState().startWork(sec, tx('{0} · Série {1} ({2}s)', exName, i + 1, sec), elapsed => {
      mutEntry(idx, en => { en.sets[i].sec = elapsed })
      if (!useStore.getState().S.active.entries[idx].sets[i].done) toggle(idx, i)
    })
  }

  const toggle = (idx, i) => {
    const m = modeAt(idx)
    const cardioEntry = m === 'cardio'
    const isLastUnit = unitIdx >= units.length - 1
    let askTop = false, exJustDone = false, workoutDone = false, checked = false
    mutEntry(idx, e => {
      e.sets[i].done = !e.sets[i].done
      checked = e.sets[i].done
      if (e.sets[i].done) {
        beep(S.sound, 1040, 0.12); vibrate(30)
        const unitDone = unit.every(ui => (ui === idx ? e : A.entries[ui]).sets.every(x => x.done))
        if (unitDone && isLastUnit) workoutDone = true      // last exercise's last set → done
        // Only loaded reps training has a "working weight" worth confirming — a bodyweight
        // plank has nothing to put in that slider, and neither does a set of push-ups
        // (issue #32: the fewest taps that still record what happened).
        const loaded = m === 'reps' && !(isBw({ ...(e.target || {}), id: e.id }) && !e.sets.some(x => x.w > 0))
        if (e.sets.every(x => x.done)) { exJustDone = true; if (loaded && !e.asked) { e.asked = true; askTop = true } }
      }
    })
    // reps: topWeight first (it chains into the finish/continue prompt on the last unit).
    // cardio/timed or already-confirmed: go straight to the prompt.
    if (askTop) topWeightSheet(idx)
    else if (workoutDone) workoutCompleteSheet()
    else if (exJustDone && cardioEntry) useUI.getState().toast(t('Cardio logged'))
    else if (exJustDone && m === 'time') useUI.getState().toast(t('Hold logged'))

    // Only progress beyond this exercise's high-water mark may navigate or change rest. This
    // prevents an uncheck/re-check of finished work from replaying the flow side effects.
    const fresh = useStore.getState().S.active
    if (fresh && checked && fresh.entries[idx]) {
      const progress = setProgressHighWater(fresh.entries[idx], progressHighWater.current[idx] || 0)
      progressHighWater.current[idx] = progress.highWater

      const freshUnits = supersetUnits(fresh.entries)
      const freshUnit = freshUnits.find(u => u.includes(idx))
      const freshUnitIdx = freshUnits.indexOf(freshUnit)
      const freshLastUnit = freshUnitIdx >= freshUnits.length - 1
      const freshUnitDone = freshUnit?.every(ui => fresh.entries[ui].sets.every(x => x.done))

      // A re-check of finished work must not navigate or reopen a sheet, but it may still owe
      // you a rest — see restOnRecheck, and the other half of issue #3.
      if (!progress.isNew) {
        if (restOnRecheck({ timerRunning: !!useUI.getState().timer, unitDone: freshUnitDone, lastUnit: freshLastUnit })) startRest(S.restSec)
        return
      }

      // Singleton units are ordinary exercises: they rest between sets and after the closing
      // one, and never enter superset navigation. stopRest() first so the rest that belongs
      // after this set replaces the one that was running, rather than stacking on it.
      if (freshUnitDone) stopRest()
      if (!freshUnit || freshUnit.length <= 1) {
        if (freshUnitDone && !freshLastUnit && !askTop) {
          const nextUnit = freshUnits[freshUnitIdx + 1]
          if (nextUnit?.length) {
            update(s => { if (s.active) s.active.cur = nextUnit[0] })
          }
        }
        if (restAfterSet({ unitDone: freshUnitDone, lastUnit: freshLastUnit })) startRest(S.restSec)
        return
      }

      const step = supersetFlowStep(fresh.entries, freshUnit, idx)
      if (!step) return
      if (step.unitDone) {
        if (!freshLastUnit) {
          const nextUnit = freshUnits[freshUnitIdx + 1]
          // The top-weight sheet's explicit "Just close" path owns the choice not to advance.
          if (!askTop && nextUnit?.length) update(s => { if (s.active) s.active.cur = nextUnit[0] })
          startRest(S.restSec)
        }
      } else {
        if (step.nextIdx != null) update(s => { if (s.active) s.active.cur = step.nextIdx })
        if (step.roundDone) startRest(S.restSec)
      }
    }
  }

  const hasNextExercise = unitIdx >= 0 && unitIdx < units.length - 1
  const nextExercise = hasNextExercise ? A.entries[units[unitIdx + 1][0]] : null
  const nextExName = nextExercise ? exerciseNameFor(exOr(nextExercise.id)) : ''
  const onNextExercise = hasNextExercise ? () => update(s => { s.active.cur = units[unitIdx + 1][0] }) : null

  // Live-presence heartbeat so the admin dashboard can show who's training now.
  // Sends heartbeat for both signed-in and guest/challenge users in production.
  useEffect(() => {
    if (import.meta.env?.MODE === 'test' && !useStore.getState().user) return
    let stopped = false
    const ping = active => {
      const A2 = useStore.getState().S.active
      if (!A2) return
      const u = supersetUnits(A2.entries)
      const c = Math.min(A2.cur, Math.max(0, A2.entries.length - 1))
      const ui = u.findIndex(x => x.includes(c))
      const tot = A2.entries.reduce((n, e) => n + e.sets.length, 0)
      const user = useStore.getState().user
      api('/api/activity', { method: 'POST', body: JSON.stringify({
        active, name: A2.name, exIdx: ui + 1, exTotal: u.length,
        setsDone: setsDoneActive(A2), setsTotal: tot, startedAt: A2.start,
        guestId: user?.id || 'guest',
        isGuest: !user
      }) }).catch(() => {})
    }
    ping(true)
    const iv = setInterval(() => { if (!stopped) ping(true) }, 20000)
    return () => {
      stopped = true; clearInterval(iv)
      // best-effort "left" signal: sendBeacon survives a tab close, fetch covers in-app nav
      try {
        if (import.meta.env?.MODE !== 'test') {
          navigator.sendBeacon?.('/api/activity', new Blob([JSON.stringify({ active: false })], { type: 'application/json' }))
        }
      } catch { /* */ }
      api('/api/activity', { method: 'POST', body: JSON.stringify({ active: false }) }).catch(() => {})
    }
  }, [])

  const handleLeaveOrDiscard = () => {
    useUI.getState().openSheet(close => (
      <div className="ses-opts">
        <Eyebrow tone="acc"><span className="ses-dot" />{tx('Em curso')}</Eyebrow>
        <h3>{tx('Opções do Treino')}</h3>
        <p>{tx('O que deseja fazer com a sua sessão ativa?')}</p>
        <Row
          icon={<Icon name="signOut" />}
          title={tx('Sair e Guardar Progresso')}
          onClick={() => {
            close()
            nav(S.challenge ? '/challenge' : '/home')
          }}
        />
        <Row
          className="is-danger"
          icon={<Icon name="trash" />}
          title={tx('Descartar Treino Atual')}
          onClick={() => {
            close()
            confirmSheet({
              title: tx('Descartar treino?'),
              message: tx('Tem a certeza que deseja descartar? Todas as séries realizadas nesta sessão serão perdidas e não constarão no histórico.'),
              confirmText: tx('Sim, Descartar'),
              cancelText: tx('Voltar ao Treino'),
              danger: true,
              onConfirm: () => {
                update(s => { s.active = null })
                stopRest()
                nav(S.challenge ? '/challenge' : '/home')
              }
            })
          }}
        />
        <Cta icon={<Icon name="play" />} onClick={close}>{tx('Continuar a Treinar')}</Cta>
      </div>
    ), { kind: 'center' })
  }

  // The 30-day challenge day this session belongs to, for the eyebrow.
  const chalDayM = String(A.routineId || '').match(/chal_d(\d+)/)
  const chalDay = chalDayM ? Number(chalDayM[1]) : null
  const exDone = A.entries.filter(e => e.sets.length && e.sets.every(s => s.done)).length
  const allExercisesDone = A.entries.length > 0 && exDone === A.entries.length
  const unitDoneAt = u => u.every(i => A.entries[i]?.sets.length && A.entries[i].sets.every(s => s.done))

  const blockProps = idx => ({
    entryIdx: idx,
    onToggle: i => toggle(idx, i),
    onField: (i, f, v) => setField(idx, i, f, v),
    onAddSet: () => addSet(idx),
    onRemoveSet: () => removeSet(idx),
    onAddWarmup: () => addWarmup(idx),
    onRemoveSetAt: i => removeSetAt(idx, i),
    onStartTimed: i => startTimed(idx, i),
    onSwapExercise: swapExercise,
    hasNextExercise, nextExName, onNextExercise, onFinishWorkout: finishWorkout
  })

  return <div className="narrow ses-page">
    {/* top bar: options / live status / coach / finish */}
    <div className="ses-topbar p30-rise">
      <button type="button" className="p30-iconbtn ses-ib" aria-label={tx('Opções da sessão')} title={tx('Opções / Sair')} onClick={handleLeaveOrDiscard}><Icon name="xmark" /></button>
      <div className="ses-topbar-mid">
        <span className={'ses-live' + (A.isPaused ? ' is-paused' : '')}>
          <span className={'ses-dot' + (A.isPaused ? ' is-still' : '')} />{A.isPaused ? tx('Pausado') : tx('Em curso')}
        </span>
      </div>
      <button type="button" className="p30-iconbtn ses-ib is-sand" aria-label={tx('Coach IA')} title={tx('Sentes dor ou desconforto?')} onClick={() => setAiCoachOpen(true)}><Sparkle size={21} /></button>
      <button type="button" className="p30-iconbtn ses-ib is-acc" aria-label={t('Finish')} title={t('Finish')} onClick={finishWorkout}><Icon name="check" /></button>
    </div>

    <header className="ses-head p30-rise d1">
      <Eyebrow>{chalDay ? tx('Dia {0} de 30', chalDay) : exCount(A.entries.length)}</Eyebrow>
      <h1 className="ses-title"><PosterTitle text={planText(A.name)} /></h1>
    </header>

    {/* cockpit: clock, pause, summary, progress */}
    <section className="ses-cockpit p30-rise d2">
      <div className="ses-cock-row">
        <WorkoutClock />
        <div className="ses-cock-acts">
          <button
            type="button"
            className={'ses-pause' + (A.isPaused ? ' is-paused' : '')}
            onClick={() => {
              if (A.isPaused) {
                resumeWorkout()
              } else {
                pauseWorkout()
                setSummaryOpen(true)
              }
            }}
            aria-label={A.isPaused ? tx('Continuar treino') : tx('Pausar treino')}
          >
            <Icon name={A.isPaused ? 'play' : 'pause'} />
            <span>{A.isPaused ? tx('Continuar') : tx('Pausar')}</span>
          </button>
          <button type="button" className="p30-iconbtn ses-ib ses-summary-btn" onClick={() => setSummaryOpen(true)} aria-label={tx('Ver resumo do treino')} title={tx('Resumo')}>
            <Icon name="list" />
          </button>
        </div>
      </div>
      <Bar value={done} max={total || 1} label={tx('{0} de {1} séries', done, total)} />
      <div className="ses-cock-meta">
        <span>{A.entries.length ? (isSuperset ? t('Superset {0} / {1}', unitIdx + 1, units.length) : tx('Exercício {0} de {1}', unitIdx + 1, units.length)) : exCount(0)}</span>
        {total - done > 0
          ? <span><b>{done}</b> / {total} · {tx('({0} restantes)', total - done)}</span>
          : total > 0 ? <span className="is-ok"><Icon name="check" />{tx('Concluído')}</span> : null}
      </div>
      {units.length > 1 && <div className="ses-pips" aria-hidden="true">
        {units.map((u, k) => <i key={k} className={k === unitIdx ? 'is-cur' : unitDoneAt(u) ? 'is-done' : ''} />)}
      </div>}
    </section>

    <div className="ses-sec-gap" />

    {A.entries.length ? (
      isSuperset ? (
        <Card hot className="ses-ss p30-rise d3">
          <div className="ses-ss-hd">
            <Eyebrow tone="acc" icon={<Icon name="link" />}>{t('Superset {0} / {1}', unitIdx + 1, units.length)}</Eyebrow>
            <button type="button" className="ses-tbtn" title={t('Unpair')} onClick={() => unpairAt(cur)}><Icon name="link" /><span>{t('Unpair')}</span></button>
          </div>
          <div className="ses-ss-hint">{t('Superset · do these back-to-back, rest when done')}</div>
          {unit.map((idx, k) => <div key={idx} ref={el => { exRefs.current[idx] = el }} className="ses-ss-ex" data-exidx={idx}>
            {k > 0 && <div className="ses-ss-amp"><span>+</span></div>}
            <ExerciseBlock compact eyebrow={String.fromCharCode(65 + Math.max(0, unitIdx) % 26) + (k + 1)} {...blockProps(idx)} />
          </div>)}
        </Card>
      ) : (
        <ExerciseBlock eyebrow={tx('Exercício {0} de {1}', unitIdx + 1, units.length)} {...blockProps(cur)} onPairPrev={onPairPrev} onPairNext={onPairNext} />
      )
    ) : (
      <Card className="ses-empty">
        <Tile tone="acc"><Icon name="shuffle" /></Tile>
        {t('Freestyle workout — add your first exercise.')}
      </Card>
    )}

    <div className="ses-nav">
      <button type="button" className="ses-navbtn" disabled={unitIdx <= 0} onClick={() => update(s => { s.active.cur = units[unitIdx - 1][0] })}>
        <Icon name="chevronLeft" /><span>{t('Prev')}</span>
      </button>
      <button type="button" className="ses-navbtn" disabled={unitIdx < 0 || unitIdx >= units.length - 1} onClick={() => update(s => { s.active.cur = units[unitIdx + 1][0] })}>
        <span>{t('Next')}</span><Icon name="chevronRight" />
      </button>
    </div>
    <button type="button" className="ses-addex" onClick={() => exercisePicker(ex => {
      const routine = S.routines.find(r => r.id === A.routineId)
      const freestyle = !A.routineId
      // Freestyle has no routine prescription to apply: show the last target in the config
      // sheet and carry its completed rows forward. A planned session keeps its existing path.
      const seed = freestyle ? freestyleConfig(S, { id: ex.id, ...defaultConfig(ex.id) }) : null
      exConfigSheet(ex, null, cfg => update(s => {
        const full = { ...cfg, id: ex.id }
        const plan = freestyle ? null : nextPrescription(s, full, s.routines.find(r => r.id === s.active.routineId))
        const sets = buildSets(s, full, { step: defaultIncrement(ex.id, s.unit), ...(freestyle ? { preferLast: true } : {}) })
        const progressed = freestyle ? sets : applyPrescription(sets, plan, defaultIncrement(ex.id, s.unit))
        s.active.entries.push({ id: ex.id, target: { ...cfg }, plan, sets: applyIntensifierPlan(progressed, full) })
        s.active.cur = s.active.entries.length - 1
      }), null, routine, seed)
    })}><Icon name="plus" /><span>{t('Add exercise')}</span></button>

    {/* Wrapping up is when you know how the session went, so the note sits with the finish
        button rather than somewhere in the header. */}
    <div className={'ses-minor' + (A.entries.length ? '' : ' is-1')}>
      {A.entries.length > 0 && (
        <button type="button" className="ses-minbtn is-danger" disabled={!!work} onClick={removeExerciseSheet}>
          <Icon name="minus" /><span>{t('Remove exercise')}</span>
        </button>
      )}
      <button type="button" className={'ses-minbtn' + (A.note ? ' is-on' : '')} onClick={sessionNoteSheet}>
        <Icon name="pencil" /><span>{A.note ? t('Edit session note') : t('Add session note')}</span>
      </button>
    </div>

    <Row
      className="ses-coach"
      icon={<Sparkle size={22} />}
      title={tx('Sentes dor ou desconforto?')}
      sub={tx('O coach adapta o exercício na hora')}
      onClick={() => setAiCoachOpen(true)}
    />

    {allExercisesDone
      ? <Cta className="ses-finish" icon={<Icon name="flag" />} onClick={finishWorkout}>{t('Finish workout')}</Cta>
      : <button type="button" className="ses-finish-early" onClick={finishWorkout}>
        <Icon name="flag" /><span>{t('Finish workout early · {0} exercises', exDone + '/' + A.entries.length)}</span>
      </button>}

    <AICoachModal
      open={aiCoachOpen}
      onClose={() => setAiCoachOpen(false)}
      onApplySubstitution={handleApplySubstitution}
      currentDay={S.challenge?.currentDay || 1}
      goal={S.challenge?.goal || 'burn'}
      todayExercises={A.entries.map(e => e.id)}
    />

    <WorkoutSummaryModal
      open={summaryOpen}
      onClose={() => setSummaryOpen(false)}
    />
  </div>
}

export default function Workout() {
  const active = useStore(s => s.S.active)
  return active ? <ActiveWorkout /> : <StartChooser />
}
