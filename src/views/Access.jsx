import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldCheck, Mail, Lock, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import { startCheckout, requestAccessLink, checkoutErrorMessage } from '../lib/billing.js'
import { normalizeAnswers } from '../lib/challengePlan.js'
import { renewalDisclosure, fmtEur } from '../lib/pricing.js'
import { detectInitialLang } from '../lib/funnelLocale.js'
import { setLang } from '../lib/i18n.js'
import { getAccessText } from '../lib/accessTranslations.js'
import EmbeddedCheckoutModal from '../components/EmbeddedCheckoutModal.jsx'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const LANG_OPTIONS = [
  { code: 'pt', short: 'PT', label: 'Português' },
  { code: 'pl', short: 'PL', label: 'Polski' },
  { code: 'fr', short: 'FR', label: 'Français' },
  { code: 'en', short: 'EN', label: 'English' },
  { code: 'es', short: 'ES', label: 'Español' }
]

const PLAN_OPTIONS = ['quarterly', 'annual', 'monthly']

// Shown to anyone without paid access who isn't taking the quiz: people whose subscription ended
// (they keep their plan and history, and can reactivate it) and buyers on a new device or
// browser (they get a passwordless 1-click sign-in link by e-mail).
export default function Access() {
  const navigate = useNavigate()
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const hasPlan = !!S.challenge

  const initialPlan = PLAN_OPTIONS.includes(S.subscription?.plan_type)
    ? S.subscription.plan_type
    : 'quarterly'

  const [email, setEmail] = useState(S.subscription?.email || '')
  const [emailDirty, setEmailDirty] = useState(false)
  const [emailTouched, setEmailTouched] = useState(false)
  const [plan, setPlan] = useState(initialPlan)
  const [consent, setConsent] = useState(false)
  const [consentTouched, setConsentTouched] = useState(false)
  const [busyMode, setBusyMode] = useState('') // '' | 'reactivate' | 'link'
  const [sentEmail, setSentEmail] = useState('')
  const [errState, setErrState] = useState(null) // null | { kind: 'key', key } | { kind: 'checkout', error }
  const [checkoutSecret, setCheckoutSecret] = useState('')

  const emailRef = useRef(null)
  const consentRef = useRef(null)

  // Sync URL ?lang= on mount so returning buyers on a fresh device see their native language
  useEffect(() => {
    const detected = detectInitialLang({ savedLang: S.lang || '' })
    if (detected && detected !== S.lang) {
      setLang(detected)
      update(s => { s.lang = detected })
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const currentLang = S.lang || 'pt'
  const t = (key, ...args) => getAccessText(currentLang, key, ...args)

  const changeLanguage = code => {
    setLang(code)
    update(s => { s.lang = code })
  }

  const trimmedEmail = email.trim()
  const emailOk = EMAIL_RE.test(trimmedEmail)
  const showEmailErr = emailTouched && !emailOk
  const busy = busyMode !== ''

  const errText = !errState
    ? ''
    : errState.kind === 'checkout'
      ? checkoutErrorMessage(errState.error, currentLang)
      : t(errState.key)

  const handleEmailChange = e => {
    setEmail(e.target.value)
    setEmailDirty(true)
    if (emailTouched) setEmailTouched(false)
    if (errState) setErrState(null)
  }

  const handleEmailBlur = () => {
    if (emailDirty || trimmedEmail.length > 0) {
      setEmailTouched(true)
    }
  }

  const validateEmailOrFocus = () => {
    if (emailOk) return true
    setEmailTouched(true)
    setErrState({ kind: 'key', key: 'accessErrInvalidEmail' })
    emailRef.current?.focus()
    return false
  }

  const handleReactivate = async e => {
    e?.preventDefault()
    if (busy) return
    if (!validateEmailOrFocus()) return
    if (!consent) {
      setConsentTouched(true)
      setErrState({ kind: 'key', key: 'accessConsentRequired' })
      consentRef.current?.focus()
      return
    }
    setBusyMode('reactivate')
    setErrState(null)
    setSentEmail('')
    try {
      const a = normalizeAnswers(S.challenge || {})
      const result = await startCheckout({
        email: trimmedEmail,
        name: S.subscription?.name || '',
        plan,
        lang: currentLang,
        quiz: { ...a, targetZones: a.targetZones.join(','), injuries: a.injuries.join(',') }
      })
      if (result?.clientSecret) {
        setCheckoutSecret(result.clientSecret)
        setBusyMode('')
      } else if (result?.url) {
        window.location.href = result.url
      } else {
        setErrState({ kind: 'checkout', error: new Error('checkout_failed') })
        setBusyMode('')
      }
    } catch (err) {
      setErrState({ kind: 'checkout', error: err })
      setBusyMode('')
    }
  }

  const handleSendLink = async e => {
    e?.preventDefault()
    if (busy) return
    if (!validateEmailOrFocus()) return
    setBusyMode('link')
    setErrState(null)
    setSentEmail('')
    try {
      await requestAccessLink(trimmedEmail, currentLang)
      setSentEmail(trimmedEmail)
    } catch (err) {
      if (err?.status === 0) {
        setErrState({ kind: 'key', key: 'accessErrOffline' })
      } else if (err?.status === 503 || err?.message === 'restore_not_configured') {
        setErrState({ kind: 'key', key: 'accessErrNotConfigured' })
      } else if (err?.status === 429) {
        setErrState({ kind: 'key', key: 'accessErrRateLimit' })
      } else if (err?.status === 400 || err?.message === 'invalid_body') {
        setEmailTouched(true)
        setErrState({ kind: 'key', key: 'accessErrInvalidEmail' })
        emailRef.current?.focus()
      } else {
        setErrState({ kind: 'key', key: 'accessErrGeneric' })
      }
    } finally {
      setBusyMode('')
    }
  }

  const planLabel = p => {
    if (p === 'quarterly') {
      return t('accessPlanQuarterly', fmtEur(24.9, currentLang), fmtEur(8.3, currentLang))
    }
    if (p === 'annual') {
      return t('accessPlanAnnual', fmtEur(39.9, currentLang), fmtEur(3.32, currentLang))
    }
    return t('accessPlanMonthly', fmtEur(9.9, currentLang))
  }

  const boxStyle = {
    background: '#141915',
    border: '1px solid rgba(232, 240, 226, 0.14)',
    borderRadius: 16,
    padding: 18,
    marginBottom: 14
  }

  return (
    <div className="quiz-wrapper allow-scroll" style={{ minHeight: '100vh', padding: '24px 16px 36px' }}>
      <div style={{ maxWidth: 440, margin: '0 auto' }}>
        {/* Language switcher pill for returning buyers on new devices */}
        <div
          role="group"
          aria-label={t('accessLangLabel')}
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: 4,
            marginBottom: 20,
            background: '#1A201B',
            padding: 4,
            borderRadius: 999,
            width: 'fit-content',
            marginInline: 'auto'
          }}
        >
          {LANG_OPTIONS.map(item => {
            const active = currentLang === item.code
            return (
              <button
                key={item.code}
                type="button"
                aria-pressed={active}
                aria-label={item.label}
                onClick={() => changeLanguage(item.code)}
                style={{
                  minWidth: 44,
                  minHeight: 36,
                  padding: '6px 12px',
                  borderRadius: 999,
                  border: 'none',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: active ? '#FF6A1F' : 'transparent',
                  color: active ? '#1A0C03' : '#CDD4C9'
                }}
              >
                {item.short}
              </button>
            )
          })}
        </div>

        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <Lock size={30} color="#FF6A1F" aria-hidden="true" />
          <h1 style={{ fontSize: 22, margin: '10px 0 6px', color: '#F3F5EF' }}>
            {hasPlan ? t('accessTitleExpired') : t('accessTitleNew')}
          </h1>
          <p style={{ color: '#CDD4C9', fontSize: 14, margin: 0, lineHeight: 1.45 }}>
            {hasPlan ? t('accessSubExpired') : t('accessSubNew')}
          </p>
        </div>

        <form onSubmit={hasPlan ? handleReactivate : handleSendLink} noValidate>
          <div style={boxStyle} data-clarity-mask="true">
            <label
              htmlFor="access-email"
              style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#F3F5EF', marginBottom: 6 }}
            >
              {t('accessEmailLabel')} <span aria-hidden="true" style={{ color: '#FF6A1F' }}>*</span>
            </label>
            <input
              ref={emailRef}
              id="access-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="username"
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="none"
              enterKeyHint="done"
              required
              aria-invalid={showEmailErr ? 'true' : undefined}
              aria-describedby={showEmailErr ? 'access-email-help access-email-inline-err' : 'access-email-help'}
              className="p30-access-input"
              value={email}
              onChange={handleEmailChange}
              onBlur={handleEmailBlur}
              placeholder={t('accessEmailPlaceholder')}
            />
            <p
              id="access-email-help"
              style={{ margin: '8px 0 0', fontSize: 12.5, color: '#CDD4C9', lineHeight: 1.45 }}
            >
              {t('accessEmailHelp')}
            </p>
            {showEmailErr && (
              <p
                id="access-email-inline-err"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  margin: '8px 0 0',
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: '#FFB4AA'
                }}
              >
                <AlertCircle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{t('accessErrInvalidEmail')}</span>
              </p>
            )}
          </div>

          {hasPlan && (
            <div style={boxStyle}>
              <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
                <legend style={{ fontSize: 13.5, fontWeight: 700, color: '#F3F5EF', marginBottom: 10 }}>
                  {t('accessPlanLegend')}
                </legend>
                {PLAN_OPTIONS.map(p => {
                  const id = `access-plan-${p}`
                  return (
                    <div
                      key={p}
                      style={{
                        display: 'flex',
                        gap: 10,
                        alignItems: 'center',
                        minHeight: 44,
                        padding: '6px 0'
                      }}
                    >
                      <input
                        id={id}
                        type="radio"
                        name="plan"
                        value={p}
                        checked={plan === p}
                        onChange={() => setPlan(p)}
                        style={{ accentColor: '#FF6A1F', width: 18, height: 18, flexShrink: 0, cursor: 'pointer' }}
                      />
                      <label
                        htmlFor={id}
                        style={{ fontSize: 14, color: '#F3F5EF', lineHeight: 1.35, cursor: 'pointer', flex: 1 }}
                      >
                        {planLabel(p)}
                      </label>
                    </div>
                  )
                })}
              </fieldset>

              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  alignItems: 'flex-start',
                  marginTop: 12,
                  paddingTop: 12,
                  borderTop: '1px solid rgba(232, 240, 226, 0.14)'
                }}
              >
                <input
                  ref={consentRef}
                  id="access-consent"
                  name="consent"
                  type="checkbox"
                  checked={consent}
                  required
                  aria-invalid={consentTouched && !consent ? 'true' : undefined}
                  onChange={e => {
                    setConsent(e.target.checked)
                    setConsentTouched(false)
                    if (errState?.key === 'accessConsentRequired') setErrState(null)
                  }}
                  style={{ accentColor: '#FF6A1F', width: 18, height: 18, marginTop: 2, flexShrink: 0, cursor: 'pointer' }}
                />
                <label
                  htmlFor="access-consent"
                  style={{ fontSize: 12.5, color: '#CDD4C9', lineHeight: 1.45, cursor: 'pointer' }}
                >
                  {renewalDisclosure(plan, currentLang)}
                </label>
              </div>

              <button
                type="submit"
                className="btn-gate-cta"
                style={{ width: '100%', marginTop: 14, minHeight: 48 }}
                disabled={busy}
              >
                <ShieldCheck size={16} aria-hidden="true" />
                <span>
                  {busyMode === 'reactivate'
                    ? t('accessReactivateBusy')
                    : t('accessReactivateBtn', fmtEur(1, currentLang))}
                </span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            type={hasPlan ? 'button' : 'submit'}
            className={hasPlan ? 'btn-cancel-sub' : 'btn-gate-cta'}
            style={{ width: '100%', minHeight: 48 }}
            disabled={busy}
            onClick={hasPlan ? handleSendLink : undefined}
          >
            <Mail size={15} aria-hidden="true" />
            <span>
              {busyMode === 'link'
                ? t('accessSendingLink')
                : hasPlan
                  ? t('accessSendLinkExpired')
                  : t('accessSendLinkNew')}
            </span>
          </button>

          {sentEmail && (
            <p
              role="status"
              aria-live="polite"
              data-clarity-mask="true"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                color: '#FF8A45',
                background: '#332416',
                border: '1px solid #FF8A45',
                borderRadius: 12,
                padding: '10px 12px',
                fontSize: 13.5,
                lineHeight: 1.45,
                marginTop: 12
              }}
            >
              <CheckCircle2 size={17} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{t('accessSentMsg', sentEmail)}</span>
            </p>
          )}

          {errText && (
            <p
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                color: '#FFB4AA',
                background: '#33221C',
                border: '1px solid rgba(255, 92, 77, 0.42)',
                borderRadius: 12,
                padding: '10px 12px',
                fontSize: 13.5,
                lineHeight: 1.45,
                marginTop: 12
              }}
            >
              <AlertCircle size={17} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{errText}</span>
            </p>
          )}
        </form>

        {!hasPlan && (
          <button
            type="button"
            onClick={() => navigate('/quiz')}
            style={{
              marginTop: 18,
              width: '100%',
              minHeight: 48,
              background: 'none',
              border: 'none',
              color: '#FF6A1F',
              fontWeight: 700,
              fontSize: 14,
              cursor: 'pointer'
            }}
          >
            {t('accessNoPlanCta')}
          </button>
        )}
      </div>

      <EmbeddedCheckoutModal
        clientSecret={checkoutSecret}
        lang={currentLang}
        onClose={() => setCheckoutSecret('')}
      />
    </div>
  )
}
