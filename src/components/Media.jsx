import { useState } from 'react'
import { imgSrc, gifSrc } from '../lib/exercises.js'
import { useStore } from '../store/useStore.js'
import { t, exerciseNameFor } from '../lib/i18n.js'
import Icon from './Icon.jsx'
import { tx } from '../lib/appText.js'

// Big autoplaying animation; tap toggles to the still frame. `compact` shrinks it (superset cards).
// Custom exercises have no media — the animation stays blank by design (issue #11).
// `minimizable` (workout view) adds a persistent minimize/expand control so the animation stops
// eating the screen; the chosen size is saved to settings and carries across exercises and
// future workouts (issue #12).
export default function Media({ ex, id, compact, minimizable }) {
  const [playing, setPlaying] = useState(true)
  const gifSize = useStore(s => s.S.gifSize)
  const update = useStore(s => s.update)

  if (!ex.gif) return null
  const mini = minimizable && gifSize === 'mini'
  const toggleSize = e => { e.stopPropagation(); update(s => { s.gifSize = mini ? 'full' : 'mini' }) }

  // Demonstration animation plays independently of session pause
  const effectivePlaying = playing

  return (
    <div
      className={'exmedia' + (compact ? ' compact' : '') + (mini ? ' mini' : '')}
      id={id}
      onClick={() => setPlaying(p => !p)}
      role="button"
      tabIndex={0}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPlaying(p => !p) } }}
      aria-label={effectivePlaying ? tx('Pausar animação de demonstração') : tx('Reproduzir animação de demonstração')}
    >
      <img
        decoding="async"
        src={effectivePlaying ? gifSrc(ex) : imgSrc(ex)}
        alt={exerciseNameFor(ex)}
        onError={e => {
          if (e.currentTarget.src !== imgSrc(ex)) {
            e.currentTarget.src = imgSrc(ex)
          }
        }}
      />
      {minimizable && (
        <button className="giftoggle" onClick={toggleSize} aria-label={mini ? tx('Expandir demonstração') : tx('Minimizar demonstração')}>
          <Icon name={mini ? 'expand' : 'minimize'} />{mini ? t('Expand') : t('Minimize')}
        </button>
      )}
      {!mini && (
        <span className="gifhint">
          <Icon name={effectivePlaying ? 'pause' : 'play'} />
          <span>{effectivePlaying ? tx('Pausar animação') : tx('Reproduzir animação')}</span>
        </span>
      )}
    </div>
  )
}

export function Thumb({ ex }) {
  if (!ex.img) return <div className="thumb thumb-x"><Icon name="dumbbell" /></div>
  return <img className="thumb" loading="lazy" decoding="async" src={imgSrc(ex)} alt="" />
}
