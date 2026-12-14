import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { exOr } from '../lib/exercises.js'
import { exerciseNameFor } from '../lib/i18n.js'
import { getWorkoutProgress, getWorkoutElapsedSec, pauseWorkout, resumeWorkout } from '../lib/workoutSession.js'
import { finishWorkout, confirmSheet } from '../sheets.jsx'
import { useUI } from '../store/useUI.js'
import { tx } from '../lib/appText.js'
import { planText } from '../lib/challengePlan.js'
import { streakWeeks } from '../lib/history.js'
import Icon from './Icon.jsx'
import QI from './QuizIcons.jsx'
import { Eyebrow, Ring, Stat, Sec, Row, Tile, Cta } from './P30.jsx'
import '../styles/screen-session.css'

// Rough energy for the time trained: MET ≈ 4.5 for moderate body-weight circuits, the same
// figure the quiz uses (lib/challengePlan.js computeHealthMetrics) — kcal = MET × kg × hours.
function kcalFor(S, elapsedSec) {
  const bw = S.bodyweight?.length ? S.bodyweight[S.bodyweight.length - 1]?.w : null
  const kg = Number(S.challenge?.currentWeight) || Number(bw) || 70
  return Math.max(0, Math.round(4.5 * kg * (elapsedSec / 3600)))
}

const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  delay: `${((i * 0.29) % 2.6).toFixed(2)}s`,
  dx: `${((i % 5) - 2) * 18}px`,
  rot: `${360 + (i % 4) * 140}deg`
}))

// The session at a glance, in the quiz's language: status eyebrow, poster title, a ring you
// tap to pause or resume, four stat tiles (time, sets, kcal, streak) and the plan. When every
// set is checked it turns into the celebration screen, with the finish as the big orange button.
export default function WorkoutSummaryModal({ open, onClose }) {
  const navigate = useNavigate()
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const active = S.active
  const progress = getWorkoutProgress(active)
  const elapsedSec = getWorkoutElapsedSec(active)

  if (!open || !active) return null

  const isRunning = !progress.isPaused && !progress.allDone
  const isPaused = progress.isPaused && !progress.allDone
  const isAllDone = progress.allDone

  const minutes = Math.floor(elapsedSec / 60)
  const seconds = elapsedSec % 60
  const timeStr = `${minutes}:${String(seconds).padStart(2, '0')}`

  const currentEntry = active.entries[progress.currentExIdx]
  const currentEx = currentEntry ? exOr(currentEntry.id) : null
  const streak = S.challenge ? (S.challenge.streak || 0) : streakWeeks(S)

  const handleTogglePlayPause = () => {
    if (isAllDone) {
      finishWorkout()
    } else if (isRunning) {
      pauseWorkout()
    } else if (isPaused) {
      resumeWorkout()
      if (onClose) onClose()
      navigate('/workout')
    }
  }

  const handleResumeAndGoToWorkout = () => {
    if (isPaused) {
      resumeWorkout()
    }
    if (onClose) onClose()
    navigate('/workout')
  }

  const handleSaveAndExit = () => {
    // Keep workout paused and save in store
    if (isRunning) {
      pauseWorkout()
    }
    if (onClose) onClose()
    navigate(S.challenge ? '/challenge' : '/home')
  }

  const handleDiscard = () => {
    confirmSheet({
      title: tx('Descartar treino?'),
      message: tx('Tem a certeza que deseja descartar este treino? Todas as séries realizadas nesta sessão serão perdidas e não serão guardadas no histórico.'),
      confirmText: tx('Sim, Descartar'),
      cancelText: tx('Voltar ao Resumo'),
      danger: true,
      onConfirm: () => {
        update(s => { s.active = null })
        useUI.getState().stopRest()
        if (onClose) onClose()
        navigate(S.challenge ? '/challenge' : '/home')
      }
    })
  }

  const handleFinishNow = () => {
    if (onClose) onClose()
    finishWorkout()
  }

  return (
    <div className="ses-sum-ov" onClick={onClose}>
      <div
        className={'ses-sum' + (isAllDone ? ' is-done' : '')}
        role="dialog"
        aria-modal="true"
        aria-label={isAllDone ? tx('Treino completo!') : tx('Resumo da Sessão')}
        onClick={e => e.stopPropagation()}
      >
        {isAllDone && <div className="ses-confetti" aria-hidden="true">
          {CONFETTI.map((c, i) => <i key={i} style={{ left: c.left, animationDelay: c.delay, '--dx': c.dx, '--rot': c.rot }} />)}
        </div>}
        <span className="ses-sum-grab" />

        <div className="ses-sum-hd">
          <Eyebrow tone={isAllDone ? 'ok' : isPaused ? 'olive' : 'acc'}>
            {isAllDone ? <Icon name="check" /> : <span className={'ses-dot' + (isPaused ? ' is-still' : '')} />}
            {isAllDone ? tx('Concluído') : isPaused ? tx('Pausado') : tx('Em curso')}
          </Eyebrow>
          <button type="button" className="p30-iconbtn" onClick={onClose} aria-label={tx('Fechar resumo')}>
            <Icon name="xmark" />
          </button>
        </div>

        {isAllDone && <div className="ses-sum-badge"><Tile tone="ok"><QI.Celebrate size={46} /></Tile></div>}
        <h2 className="ses-sum-title">{isAllDone ? tx('Treino completo!') : tx('Resumo da Sessão')}</h2>
        <p className="ses-sum-sub">{planText(active.name)}</p>

        {/* the ring is the session controller: pause, resume, or finish once it is full */}
        <div className="ses-sum-hero">
          <div className="ses-sum-ring">
            <Ring value={progress.doneSets} max={progress.totalSets || 1} size={156} stroke={10} tone={isAllDone ? 'ok' : 'acc'} />
            <button
              type="button"
              className={'ses-sum-play' + (isPaused ? ' is-paused' : '') + (isAllDone ? ' is-done' : '')}
              onClick={handleTogglePlayPause}
              aria-label={isPaused ? tx('Continuar treino') : isRunning ? tx('Pausar treino') : tx('Ver resultado')}
            >
              <Icon name={isAllDone ? 'check' : isPaused ? 'play' : 'pause'} />
            </button>
          </div>
          <div className="ses-sum-cap">
            <b>{tx('{0} de {1} séries concluídas', progress.doneSets, progress.totalSets)}</b>
            <span>{progress.remainingSets > 0 ? tx('{0} séries por fazer', progress.remainingSets) : tx('Treino completo!')}</span>
          </div>
        </div>

        <div className="p30-stats">
          <Stat label={tx('Tempo')} icon={<Icon name="clock" />} value={timeStr} foot={isPaused ? tx('(pausado)') : tx('decorridos')} />
          <Stat label={tx('Séries')} icon={<Icon name="check" />} value={progress.doneSets} unit={`/${progress.totalSets}`} tone={isAllDone ? 'ok' : undefined} />
          <Stat label={tx('Calorias')} icon={<Icon name="flame" />} value={`≈${kcalFor(S, elapsedSec)}`} unit="kcal" tone="acc" />
          <Stat label={S.challenge ? tx('Dias seguidos') : tx('Semanas seguidas')} icon={<Icon name="bolt" />} value={streak} />
        </div>

        {currentEx && !isAllDone && (
          <Row
            className="ses-sum-cur"
            hot
            icon={<Icon name="dumbbell" />}
            tone="acc"
            title={exerciseNameFor(currentEx)}
            sub={tx('Exercício {0} de {1}', progress.currentExIdx + 1, active.entries.length) + ' · ' + tx('{0} / {1} séries', currentEntry.sets.filter(s => s.done).length, currentEntry.sets.length)}
          />
        )}

        <Sec icon={<Icon name="list" />}>{tx('Plano dos Exercícios')}</Sec>
        <div className="ses-plan">
          {active.entries.map((entry, idx) => {
            const ex = exOr(entry.id)
            const exDoneSets = entry.sets.filter(s => s.done).length
            const isCur = idx === progress.currentExIdx && !isAllDone
            const isFinished = entry.sets.length > 0 && exDoneSets === entry.sets.length
            return (
              <div key={entry.id + '-' + idx} className={'ses-plan-row' + (isCur ? ' is-cur' : '') + (isFinished ? ' is-done' : '')}>
                <span className="ses-plan-n">{isFinished ? <Icon name="check" /> : idx + 1}</span>
                <span className="ses-plan-name">{exerciseNameFor(ex)}</span>
                <span className="ses-plan-sets">{tx('{0} / {1} séries', exDoneSets, entry.sets.length)}</span>
              </div>
            )
          })}
        </div>

        <div className="ses-sum-acts">
          {isAllDone ? <>
            <Cta icon={<Icon name="flag" />} onClick={handleFinishNow}>{tx('Finalizar Treino')}</Cta>
            <button type="button" className="ses-sum-btn" onClick={handleResumeAndGoToWorkout}>
              <Icon name="target" /><span>{tx('Voltar ao Treino')}</span>
            </button>
          </> : (
            <Cta icon={<Icon name={isPaused ? 'play' : 'target'} />} onClick={handleResumeAndGoToWorkout}>
              {isPaused ? tx('RETOMAR TREINO') : tx('VOLTAR AO TREINO')}
            </Cta>
          )}

          <button type="button" className="ses-sum-btn" onClick={handleSaveAndExit}>
            <Icon name="signOut" /><span>{tx('Sair e Guardar Progresso')}</span>
          </button>

          <div className="ses-sum-row">
            <button type="button" className="ses-sum-btn is-danger" onClick={handleDiscard}>
              <Icon name="trash" /><span>{tx('Descartar')}</span>
            </button>
            {!isAllDone && (
              <button type="button" className="ses-sum-btn is-acc" onClick={handleFinishNow}>
                <Icon name="flag" /><span>{tx('Concluir Agora')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
