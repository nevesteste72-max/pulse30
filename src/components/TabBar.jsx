import { useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import Icon from './Icon.jsx'
import { tx } from '../lib/appText.js'

export default function TabBar() {
  const nav = useNavigate()
  const loc = useLocation()
  const user = useStore(s => s.user)
  const isGuest = useStore(s => s.isGuest())
  const hasChallenge = useStore(s => !!s.S.challenge)

  if (!user && !isGuest && !hasChallenge) return null

  const cur = loc.pathname.split('/')[1] || 'challenge'
  const on = k => {
    if (k === 'challenge') return cur === 'challenge' || cur === 'home' || cur === ''
    if (k === 'plan') return cur === 'plan'
    if (k === 'stats') return cur === 'stats'
    if (k === 'library') return cur === 'library'
    if (k === 'more') return cur === 'more' || cur === 'settings' || cur === 'history'
    return cur === k
  }

  const Tab = ({ k, icon, to, label }) => (
    <button
      type="button"
      className={on(k) ? 'on' : ''}
      onClick={() => nav(to)}
      aria-label={label}
      style={{
        minHeight: 44,
        minWidth: 44,
        background: 'none',
        border: 'none',
        cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '4px 2px',
        flex: 1
      }}
    >
      <Icon name={icon} />
      <span>{label}</span>
    </button>
  )

  return (
    <nav id="tabbar" role="navigation" aria-label={tx('Navegação da Aplicação')}>
      <Tab k="challenge" icon="flame" to="/challenge" label={tx('Hoje')} />
      <Tab k="plan" icon="calendar" to="/plan" label={t('Plan')} />
      <Tab k="stats" icon="chart" to="/stats" label={tx('Progresso')} />
      <Tab k="library" icon="dumbbell" to="/library" label={t('Exercises')} />
      <Tab k="more" icon="more" to="/more" label={tx('Mais')} />
    </nav>
  )
}
