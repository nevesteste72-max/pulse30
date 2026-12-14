import { useEffect, useState, useCallback, lazy, Suspense } from 'react'
import { HashRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { useStore } from './store/useStore.js'
import { useUI } from './store/useUI.js'
import { bindUI } from './components/ui.jsx'
import { ACCENTS } from './lib/format.js'
import { setLang, useLang } from './lib/i18n.js'
import { setNav } from './lib/nav.js'
import { initBackButton } from './lib/back.js'
import { useWakeLock } from './lib/wakelock.js'
import { startFlow } from './sheets.jsx'
import Icon from './components/Icon.jsx'
import TabBar from './components/TabBar.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import Modals from './components/Modals.jsx'
import Toast from './components/Toast.jsx'
import RestTimer from './components/RestTimer.jsx'
import MobileOnboarding from './views/MobileOnboarding.jsx'
import { MOBILE } from './lib/mobile.js'
import { DEMO } from './lib/demo.js'
import { PAYWALL_ON } from './lib/billing.js'
import ConsentBanner from './components/ConsentBanner.jsx'

// Route-level code splitting: the quiz is what a visitor from an ad loads first, so it must not
// wait for the workout player, the stats charts, the CRM and the coach to download too.
const Home = lazy(() => import('./views/Home.jsx'))
const Plan = lazy(() => import('./views/Plan.jsx'))
const RoutineEdit = lazy(() => import('./views/RoutineEdit.jsx'))
const Workout = lazy(() => import('./views/Workout.jsx'))
const Stats = lazy(() => import('./views/Stats.jsx'))
const History = lazy(() => import('./views/History.jsx'))
const Library = lazy(() => import('./views/Library.jsx'))
const Settings = lazy(() => import('./views/Settings.jsx'))
const Admin = lazy(() => import('./views/Admin.jsx'))
const QuizFunnel = lazy(() => import('./views/QuizFunnel.jsx'))
const Challenge = lazy(() => import('./views/Challenge.jsx'))
const CRM = lazy(() => import('./views/CRM.jsx'))
const More = lazy(() => import('./views/More.jsx'))
const Access = lazy(() => import('./views/Access.jsx'))
const CheckoutReturn = lazy(() => import('./views/CheckoutReturn.jsx'))

bindUI(useUI)   // lets the shared controls open sheets without importing the store at module scope

// Clean White Athletic Theme (Pure white / slate-50 Apple Fitness aesthetic)
const resolveTheme = () => 'light'

function applyPrefs(_theme, accent) {
  const de = document.documentElement
  // Pulse30 "tactical" dark theme everywhere except the owner CRM (styles/app-theme.css)
  de.dataset.theme = /crm/.test(location.hash) ? 'light' : 'tactical'
  de.dataset.accent = ACCENTS[accent] ? accent : 'green'
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.content = de.dataset.theme === 'tactical' ? '#0A0D0B' : '#FFFFFF'
}

function Shell() {
  const navigate = useNavigate()
  const loc = useLocation()
  const { S, user, ready } = useStore()
  const isGuest = useStore(s => s.isGuest())
  const needsMobileOnboarding = useStore(s => s.needsMobileOnboarding)
  const langV = useLang()   // re-renders the whole shell when the language (pack) changes
  useEffect(() => { setNav(navigate) }, [navigate])
  useEffect(() => { applyPrefs(S.theme, S.accent) }, [S.theme, S.accent])
  useEffect(() => {
    if (typeof window !== 'undefined') window.__useStore = useStore
  }, [])
  // 'system' needs to react live if the OS theme flips while the app is open, not just on
  // the next mount — a fixed 'dark'/'light' choice never re-fires this since matchMedia
  // isn't consulted for those.
  useEffect(() => {
    if (S.theme !== 'system' || !window.matchMedia) return
    const mql = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyPrefs(S.theme, S.accent)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [S.theme, S.accent])
  useEffect(() => { setLang(S.lang || 'pt') }, [S.lang])
  useEffect(() => { document.documentElement.lang = S.lang || 'pt' }, [langV, S.lang])
  // every tab/route change starts at the top of the page
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  // bound to the workout, not to the route — checking Stats mid-session keeps the screen on
  useWakeLock(!!S.active && S.keepAwake !== false)

  const access = useStore(s => s.access)
  // Decided once from the URL at load: Stripe's return (?session_id=) or an e-mailed access link
  // (?acesso=). CheckoutReturn calls exitReturn when the buyer moves on.
  const [returning, setReturning] = useState(() => {
    const p = new URLSearchParams(window.location.search)
    return p.has('session_id') || p.has('acesso') || p.has('plano') || p.has('vip')
  })
  const exitReturn = useCallback(() => setReturning(false), [])

  const path = loc.pathname
  const hasChallenge = !!S.challenge
  // The native app and the demo build are upstream openGym modes with no payment backend; with
  // the paywall off (test mode) everyone is in.
  const paid = MOBILE || DEMO || !PAYWALL_ON || access === 'granted'

  // One screen per state, in priority order. Paid access comes from Stripe (store.refreshAccess),
  // never from what happens to be in localStorage.
  const screen =
    returning ? 'return'
    : path === '/crm' || path === '/admin-crm' ? 'crm'
    : access === 'checking' && !ready ? 'loading'
    : paid ? (needsMobileOnboarding ? 'onboarding' : hasChallenge && path !== '/quiz' ? 'app' : 'quiz')
    : path === '/entrar' || path === '/login' || hasChallenge || access === 'denied' ? 'access'
    : 'quiz'

  // The guest flag is what the upstream views use to mean "signed in locally".
  useEffect(() => {
    if (paid && !user && !isGuest) useStore.getState().setGuest(true)
  }, [paid, user, isGuest])

  const spinner = (
    <div style={{ paddingTop: '44vh', display: 'flex', justifyContent: 'center', fontSize: 34, color: 'var(--label-3)' }}>
      <Icon name="dumbbell" />
    </div>
  )
  // Keep the theme in step with the screen: the CRM stays light, everything else is tactical dark.
  // (Hooks must run before the early return below.)
  useEffect(() => {
    const de = document.documentElement
    const want = screen === 'crm' ? 'light' : 'tactical'
    if (de.dataset.theme !== want) de.dataset.theme = want
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta && screen !== 'quiz') meta.content = want === 'tactical' ? '#0A0D0B' : '#FFFFFF'
    if (screen !== 'quiz' && screen !== 'return' && window.location.pathname !== '/') {
      try {
        window.history.replaceState(window.history.state, '', '/' + (window.location.search || '') + (window.location.hash || ''))
      } catch { /* */ }
    }
  }, [screen])

  if (screen === 'loading') return <div id="app">{spinner}</div>

  const fullBleed = screen !== 'app'
  return (
    <>
      {/* keyed on the route: a view that throws is contained, and switching tabs
          re-mounts the boundary, so the tab bar is always a way out */}
      <div id="app" className={`vfade ${fullBleed && screen !== 'crm' ? 'is-quiz-wrap' : ''} ${screen === 'crm' ? 'is-crm-wrap' : ''}`} key={loc.pathname}>
        <ErrorBoundary>
          <Suspense fallback={spinner}>
            {screen === 'return' ? <CheckoutReturn onExit={exitReturn} />
              : screen === 'crm' ? <CRM />
              : screen === 'onboarding' ? <MobileOnboarding />
              : screen === 'access' ? <Access />
              : screen === 'quiz' ? <QuizFunnel />
              : (
                <Routes>
                  <Route path="/challenge" element={<Challenge />} />
                  <Route path="/home" element={<Home />} />
                  <Route path="/plan" element={<Plan />} />
                  <Route path="/plan/r/:id" element={<RoutineEdit />} />
                  <Route path="/workout" element={<Workout />} />
                  <Route path="/stats" element={<Stats />} />
                  <Route path="/history" element={<History />} />
                  <Route path="/library" element={<Library />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/more" element={<More />} />
                  <Route path="/admin" element={user?.admin ? <Admin /> : <Navigate to="/challenge" replace />} />
                  <Route path="*" element={<Navigate to="/challenge" replace />} />
                </Routes>
              )}
          </Suspense>
        </ErrorBoundary>
      </div>
      {/* hidden while a workout is running: one less thing to tap by mistake mid-set */}
      {screen === 'app' && !(path === '/workout' && S.active) && <TabBar />}
      <RestTimer />
      <Modals />
      <Toast />
      <ConsentBanner />
    </>
  )
}

export default function App() {
  const boot = useStore(s => s.boot)
  useEffect(() => { boot() }, [boot])
  // Android system back — sheet, then page, then press-again-to-exit (see lib/back.js)
  useEffect(() => {
    let stop = null, gone = false
    initBackButton().then(fn => { if (gone) fn(); else stop = fn })
    return () => { gone = true; stop?.() }
  }, [])
  return <HashRouter><Shell /></HashRouter>
}
