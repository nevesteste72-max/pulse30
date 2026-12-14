import { useState, useEffect, useRef } from 'react'
import { playCountdownTick, playCountdownGo } from '../lib/appleAudio.js'
import { tx } from '../lib/appText.js'
import Icon from './Icon.jsx'
import QI from './QuizIcons.jsx'
import { Eyebrow, Ring, Tile, Cta } from './P30.jsx'
import '../styles/screen-session.css'

// 3-2-1-GO before a session, as a full-screen takeover in the quiz's language: the tactical
// grid, a poster title, and one big ring that fills as the digits pop. Styles: screen-session.css.
export default function PreWorkoutCountdownModal({ open, dayNum, title, targetDuration, onComplete, onCancel }) {
  const [count, setCount] = useState(3)
  const [isGo, setIsGo] = useState(false)
  const timerRef = useRef(null)

  useEffect(() => {
    if (!open) {
      setCount(3)
      setIsGo(false)
      if (timerRef.current) clearInterval(timerRef.current)
      return
    }

    setCount(3)
    setIsGo(false)
    playCountdownTick(3)

    let current = 3
    timerRef.current = setInterval(() => {
      current -= 1
      if (current > 0) {
        setCount(current)
        playCountdownTick(current)
      } else if (current === 0) {
        setCount(0)
        setIsGo(true)
        playCountdownGo()
      } else {
        clearInterval(timerRef.current)
        timerRef.current = null
        onComplete()
      }
    }, 1000)

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [open])

  if (!open) return null

  const cleanTitle = (title || '').replace(/^(?:Dia|Día|Day|Jour|Dzień)\s+\d+\s*[:\-–—]\s*/i, '')
  // 3 → 2 → 1 → GO fills the ring in four steps
  const step = isGo ? 4 : 4 - count

  return (
    <div className="ses-cd" role="dialog" aria-modal="true" aria-label={tx('Dia {0}: {1}', dayNum, cleanTitle)}>
      <button
        type="button"
        className="p30-iconbtn ses-cd-close"
        onClick={onCancel}
        aria-label={tx('Cancelar')}
      >
        <Icon name="xmark" />
      </button>

      <div className="ses-cd-in">
        <Eyebrow tone="acc"><span className="ses-dot" />{tx('Sessão Guiada • Pulse30')}</Eyebrow>
        <h2 className="ses-cd-title">
          <span>{tx('Dia {0}', dayNum)}</span>
          {cleanTitle}
        </h2>
        <p className="ses-cd-sub">
          {tx('Prepara o teu espaço e respira. A tua sessão de {0} vai começar!', targetDuration || '30 min')}
        </p>

        <div className="ses-cd-ringwrap" aria-live="assertive">
          <span className="ses-cd-wave" />
          <span className="ses-cd-wave w2" />
          <span className="ses-cd-wave w3" />
          <Ring
            value={step}
            max={4}
            size={236}
            stroke={12}
            className="ses-cd-ring ses-ring-live"
            big={isGo
              ? <span key="go" className="ses-cd-digit is-go">{tx('VAI!')}</span>
              : <span key={count} className="ses-cd-digit">{count}</span>}
            small={isGo ? tx('COMEÇAR') : tx('SEGUNDOS')}
          />
        </div>

        <div className="ses-cd-tip">
          <Tile tone="acc"><QI.EnergyFull size={26} /></Tile>
          <span>{tx('Foco total na respiração e contração muscular.')}</span>
        </div>

        <Cta icon={<Icon name="play" />} onClick={onComplete}>
          {tx('Começar Imediatamente')}
        </Cta>
      </div>
    </div>
  )
}
