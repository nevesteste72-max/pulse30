import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldCheck, AlertTriangle, Loader2 } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import { redeemCheckout, redeemVipPass, fetchSubscriptionDetails, setAccessToken, setSavedInviteCode, openPlanLink } from '../lib/billing.js'
import { buildChallenge } from '../lib/challengePlan.js'
import { playAppleSuccessChime } from '../lib/appleAudio.js'
import { detectInitialLang, normalizeQuizLang } from '../lib/funnelLocale.js'
import { setLang } from '../lib/i18n.js'
import { getAccessText } from '../lib/accessTranslations.js'
import WelcomeModal from '../components/WelcomeModal.jsx'
import { track } from '../lib/pixel.js'
import { clarityEvent, clarityVirtualPage } from '../lib/clarity.js'

// Where Stripe sends the buyer back (?session_id=…) and where the emailed access link lands
// (?acesso=…). Nothing is unlocked from the URL alone: the session or token is checked by the
// server against Stripe first.
// onExit: the Shell keeps showing this screen until it is called (it decides from the URL only
// once, at load), so the welcome card survives the store update that unlocks the app.
export default function CheckoutReturn({ onExit }) {
  const navigate = useNavigate()
  const applyPaidAccess = useStore(s => s.applyPaidAccess)
  const S = useStore(s => s.S)

  const [returnLang, setReturnLang] = useState(() =>
    detectInitialLang({ savedLang: S.lang || '' })
  )
  const [isMagicLink] = useState(() =>
    Boolean(new URLSearchParams(window.location.search).get('acesso'))
  )
  const [state, setState] = useState('checking')   // checking | done | failed
  const [errorKey, setErrorKey] = useState('returnErrGeneric')
  const ran = useRef(false)

  // Keep i18n pack & store synced with the URL/resolved language from the very first render
  useEffect(() => {
    setLang(returnLang)
    if (returnLang && returnLang !== useStore.getState().S.lang) {
      useStore.getState().update(s => { s.lang = returnLang }, false)
    }
  }, [returnLang])

  useEffect(() => {
    if (ran.current) return   // StrictMode double-invokes effects in dev
    ran.current = true
    const params = new URLSearchParams(window.location.search)
    const sessionId = params.get('session_id')
    const token = params.get('acesso')
    const planToken = params.get('plano')
    const vipToken = params.get('vip')

    const finish = result => {
      const resolvedLang = normalizeQuizLang(result?.lang)
      if (resolvedLang) {
        setLang(resolvedLang)
        setReturnLang(resolvedLang)
      }
      // drop the one-shot params so a refresh or a shared URL doesn't replay them
      setSavedInviteCode('')
      window.history.replaceState(null, '', window.location.pathname + '#/challenge')
      applyPaidAccess(result)
      playAppleSuccessChime()
      setState('done')
    }

    ;(async () => {
      try {
        if (vipToken) {
          finish(await redeemVipPass(vipToken))
          return
        }
        if (planToken) {
          // "o teu plano" e-mail link: rebuild the plan on this device (free mode)
          const quiz = await openPlanLink(planToken)
          window.history.replaceState(null, '', window.location.pathname + '#/challenge')
          useStore.getState().update(s => {
            if (s.challenge) return
            const built = buildChallenge(quiz)
            s.challenge = built.challenge
            s.routines = built.routines
            s.body = built.challenge.gender
            s.restSec = 30
            if (!s.bodyweight.length) s.bodyweight = [built.bodyweight]
          })
          useStore.getState().setGuest(true)
          onExit()
          return
        }
        if (sessionId) {
          const result = await redeemCheckout(sessionId)
          const plan = result?.subscription?.plan_type || ''
          clarityVirtualPage('/compra-concluida')
          clarityEvent('compra_concluida')
          track('Purchase', {
            value: Number(result?.paid?.amount ?? result?.subscription?.trial_amount ?? 0),
            currency: result?.paid?.currency || result?.subscription?.currency || 'EUR',
            content_name: 'Pulse30 ' + plan,
            content_ids: plan ? [plan] : [],
            content_type: 'product',
            num_items: 1
          }, false, result?.paid?.id || sessionId)
          finish(result)
        } else if (token) {
          setAccessToken(token)
          const details = await fetchSubscriptionDetails()
          if (!details.subscription?.has_access) throw Object.assign(new Error('subscription_inactive'), { status: 402 })
          finish({
            token,
            subscription: details.subscription,
            quiz: details.quiz || null,
            lang: details.lang || returnLang
          })
        } else {
          onExit()
        }
      } catch (e) {
        if (token) setAccessToken('')
        setErrorKey(
          e.status === 402
            ? 'returnErr402'
            : e.status === 0
              ? 'returnErrOffline'
              : 'returnErrGeneric'
        )
        setState('failed')
      }
    })()
  }, [applyPaidAccess, onExit, returnLang])

  const activeLang = S.lang || returnLang
  const t = (key, ...args) => getAccessText(activeLang, key, ...args)

  if (state === 'done') {
    return (
      <WelcomeModal
        open
        lang={activeLang}
        name={S.subscription?.name}
        goal={S.challenge?.goal}
        onStartDayOne={() => { onExit(); navigate(S.challenge ? '/challenge' : '/quiz', { replace: true }) }}
      />
    )
  }

  return (
    <div className="quiz-wrapper" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ maxWidth: 420, textAlign: 'center' }}>
        {state === 'checking' ? (
          <div role="status" aria-live="polite">
            <Loader2 size={36} color="#FF6A1F" aria-hidden="true" style={{ animation: 'spin 1s linear infinite' }} />
            <h1 style={{ fontSize: 20, margin: '16px 0 6px', color: '#F3F5EF' }}>
              {isMagicLink ? t('returnRestoringAccessTitle') : t('returnCheckingPaymentTitle')}
            </h1>
            <p style={{ color: '#A0A99E', fontSize: 14 }}>
              {isMagicLink ? t('returnRestoringAccessSub') : t('returnCheckingPaymentSub')}
            </p>
          </div>
        ) : (
          <div role="alert">
            <AlertTriangle size={36} color="#FF6A1F" aria-hidden="true" />
            <h1 style={{ fontSize: 20, margin: '16px 0 6px', color: '#F3F5EF' }}>
              {t('returnFailedTitle')}
            </h1>
            <p style={{ color: '#CDD4C9', fontSize: 14, lineHeight: 1.5 }}>{t(errorKey)}</p>
            <button
              type="button"
              className="btn-gate-cta"
              style={{ width: '100%', marginTop: 18, minHeight: 48 }}
              onClick={() => window.location.reload()}
            >
              <ShieldCheck size={16} aria-hidden="true" /> {t('returnRetryBtn')}
            </button>
            <button
              type="button"
              className="btn-cancel-sub"
              style={{ width: '100%', marginTop: 8, minHeight: 48 }}
              onClick={() => {
                window.history.replaceState(
                  null,
                  '',
                  `${window.location.pathname}?lang=${encodeURIComponent(activeLang)}#/entrar`
                )
                onExit()
                navigate('/entrar', { replace: true })
              }}
            >
              {t('returnMagicLinkBtn')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
