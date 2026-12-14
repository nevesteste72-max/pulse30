import { useEffect } from 'react'
import { useUI } from '../store/useUI.js'
import { useStore } from '../store/useStore.js'
import { exOr } from '../lib/exercises.js'
import { t, exerciseNameFor } from '../lib/i18n.js'
import { tx } from '../lib/appText.js'
import Icon from './Icon.jsx'
import { Eyebrow, Ring } from './P30.jsx'
import '../styles/screen-session.css'

const clock = sec => Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0')

// What comes after this rest: the next open set of the exercise you are on, or the first open
// set further down the session (the flow has usually moved `cur` on already).
function nextUp(A) {
  if (!A || !Array.isArray(A.entries) || !A.entries.length) return null
  const start = Math.min(A.cur || 0, A.entries.length - 1)
  for (let k = 0; k < A.entries.length; k++) {
    const e = A.entries[(start + k) % A.entries.length]
    const i = (e?.sets || []).findIndex(s => !s.done)
    if (i !== -1) return { name: exerciseNameFor(exOr(e.id)), set: i + 1 }
  }
  return null
}

// One dock, two meanings: the rest countdown between sets, and the work countdown during a
// timed set (issue #16). They are mutually exclusive by construction — startWork() stops any
// running rest — so the dock can never have to show both, and a work set gets its own look
// plus a "Done" that logs the time actually held. Both are a big ring, like the quiz's score
// rings; the controls are 48 px for sweaty hands mid-set.
export default function RestTimer() {
  const timer = useUI(s => s.timer)
  const work = useUI(s => s.work)
  const { addRest, stopRest, finishWorkEarly, stopWork } = useUI()
  const A = useStore(s => s.S?.active)
  const on = work || timer
  // The dock floats over whatever is beneath it — during a rest that was the next set's row.
  // Extra bottom padding (body.resting) lets the page scroll clear.
  useEffect(() => {
    document.body.classList.toggle('resting', !!on)
    return () => document.body.classList.remove('resting')
  }, [!!on])
  if (!on) return null
  const total = Math.max(1, on.total || on.left || 1)

  if (work) return (
    <div className="ses-dock is-work" role="timer" aria-label={work.label || tx('Série em curso')}>
      <Ring value={work.left} max={total} size={96} stroke={8} big={clock(work.left)} small={tx('A segurar')} className="ses-ring-live is-running" />
      <div className="ses-dock-main">
        <div className="ses-dock-hd"><Eyebrow tone="acc"><span className="ses-dot" />{tx('Série em curso')}</Eyebrow></div>
        {work.label && <div className="ses-dock-next">{work.label}</div>}
        <div className="ses-dock-acts">
          <button type="button" className="ses-dock-btn" onClick={stopWork}>{t('Cancel')}</button>
          <button type="button" className="ses-dock-btn is-main" onClick={finishWorkEarly}><Icon name="check" />{t('Done')}</button>
        </div>
      </div>
    </div>
  )

  // −15 and +15 sit together in number-line order; Skip is the big one at the far edge, away
  // from the button you tap to buy more time.
  const next = nextUp(A)
  return (
    <div className={'ses-dock is-rest' + (timer.left <= 3 ? ' is-final' : '')} role="timer" aria-label={tx('Descanso')}>
      <Ring value={timer.left} max={total} size={96} stroke={8} big={clock(timer.left)} small={tx('Descanso')} className="ses-ring-live" />
      <div className="ses-dock-main">
        <div className="ses-dock-hd"><Eyebrow tone="acc">{tx('Recupera')}</Eyebrow></div>
        {next && <div className="ses-dock-next">{tx('Segue-se')}: <b>{next.name}</b> · {tx('Série {0}', next.set)}</div>}
        <div className="ses-dock-acts">
          <button type="button" className="ses-dock-btn" aria-label={tx('Menos 15 segundos')} onClick={() => addRest(-15)}><Icon name="minus" />15<small className="ses-dock-unit">s</small></button>
          <button type="button" className="ses-dock-btn" aria-label={tx('Mais 15 segundos')} onClick={() => addRest(15)}><Icon name="plus" />15<small className="ses-dock-unit">s</small></button>
          <button type="button" className="ses-dock-btn is-main ses-skip" onClick={stopRest}>{t('Skip')}<Icon name="chevronRight" /></button>
        </div>
      </div>
    </div>
  )
}
