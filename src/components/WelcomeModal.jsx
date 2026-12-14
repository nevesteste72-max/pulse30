import { useEffect, useId, useRef, useState } from 'react'
import { Sparkles, CheckCircle2, ArrowRight, ShieldCheck, Smartphone, ChevronLeft } from 'lucide-react'
import { MOBILE } from '../lib/mobile.js'
import { usePwaInstall } from '../lib/pwaInstall.js'
import { useStore } from '../store/useStore.js'
import { getAccessText } from '../lib/accessTranslations.js'
import InstallAppGuide from './InstallAppGuide.jsx'

export default function WelcomeModal({ open, name, goal, currentDay = 1, lang, onStartDayOne }) {
  const dlgRef = useRef(null)
  const titleId = useId()
  const pwa = usePwaInstall()
  const storeLang = useStore(s => s.S.lang)
  const [step, setStep] = useState('welcome') // 'welcome' | 'install'
  const shouldOfferMobileInstall = !MOBILE && pwa.shouldPromptMobileInstall && !pwa.installed

  const activeLang = lang || storeLang || 'pt'
  const t = (key, ...args) => getAccessText(activeLang, key, ...args)

  useEffect(() => {
    const dlg = dlgRef.current
    if (!dlg) return
    if (open && !dlg.open) dlg.showModal?.()
    else if (!open && dlg.open) dlg.close?.()
  }, [open])

  if (!open) return null

  const firstName = name ? name.split(' ')[0] : t('welcomeDefaultName')
  const dayNum = currentDay > 1 ? currentDay : 1
  const dayLabel = t('welcomeDayLabel', dayNum)
  const dayLabelUpper = dayLabel.toUpperCase()
  const subParts = t('welcomeSub', '__PROG__').split('__PROG__')

  return (
    <dialog
      ref={dlgRef}
      className="crm-native-dialog pwa-welcome-dialog"
      aria-labelledby={titleId}
      onClose={onStartDayOne}
    >
      <div className="crm-modal-body pwa-welcome-body">
        {step === 'welcome' ? (
          <>
            <div className="pwa-welcome-icon-wrap">
              <Sparkles size={30} color="#FF6A1F" aria-hidden="true" />
            </div>

            <div className="pwa-welcome-pill">
              <ShieldCheck size={14} color="#FF6A1F" aria-hidden="true" />
              <span>{t('welcomeVipPill')}</span>
            </div>

            <h1 id={titleId} className="pwa-welcome-title">
              {t('welcomeCongrats', firstName)}
            </h1>

            <p className="pwa-welcome-sub">
              {subParts[0]}
              <strong>{t('welcomeProgramName')}</strong>
              {subParts[1] || ''}
            </p>

            <div className="pwa-welcome-checklist">
              <div className="pwa-welcome-check-row">
                <CheckCircle2 size={16} color="#FF6A1F" aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{t('welcomeCheck1')}</span>
              </div>
              <div className="pwa-welcome-check-row">
                <CheckCircle2 size={16} color="#FF6A1F" aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{t('welcomeCheck2')}</span>
              </div>
              <div className="pwa-welcome-check-row">
                <CheckCircle2 size={16} color="#FF6A1F" aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{t('welcomeCheck3')}</span>
              </div>
            </div>

            {shouldOfferMobileInstall ? (
              <>
                <div className="pwa-mobile-callout">
                  <Smartphone size={18} color="#FF6A1F" aria-hidden="true" style={{ flexShrink: 0 }} />
                  <span>
                    <strong>{t('welcomeMobileCalloutBefore')}</strong>{' '}
                    {pwa.isIOS ? t('welcomeMobileCalloutIOS') : t('welcomeMobileCalloutAndroid')}
                  </span>
                </div>

                <button
                  type="button"
                  className="stitch-cta-btn"
                  style={{ width: '100%', margin: 0, padding: '14px 18px', fontSize: 15, fontWeight: 800 }}
                  autoFocus
                  onClick={() => setStep('install')}
                >
                  <Smartphone size={18} aria-hidden="true" />
                  <span>{t('welcomeInstallBtn')}</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  className="pwa-skip-link"
                  onClick={onStartDayOne}
                >
                  {t('welcomeSkipBtn', dayLabel)}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="stitch-cta-btn"
                style={{ width: '100%', margin: 0, padding: '14px 20px', fontSize: 15, fontWeight: 800 }}
                autoFocus
                onClick={onStartDayOne}
              >
                <span>{t('welcomeStartNowBtn', dayLabelUpper)}</span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            )}
          </>
        ) : (
          <div className="pwa-install-step">
            <div className="pwa-install-step-top">
              <button
                type="button"
                className="pwa-back-btn"
                onClick={() => setStep('welcome')}
                aria-label={t('welcomeBackBtn')}
              >
                <ChevronLeft size={16} aria-hidden="true" />
                <span>{t('welcomeBackBtn')}</span>
              </button>
              <span className="pwa-welcome-pill" style={{ marginBottom: 0 }}>
                <Smartphone size={13} color="#FF6A1F" aria-hidden="true" />
                <span>{t('welcomeInstallTimePill')}</span>
              </span>
            </div>

            <h1 id={titleId} className="pwa-welcome-title" style={{ fontSize: 20, marginTop: 10 }}>
              {t('welcomeInstallTitle')}
            </h1>

            <p className="pwa-welcome-sub" style={{ marginBottom: 14 }}>
              {t('welcomeInstallSub')}
            </p>

            <InstallAppGuide compact lang={activeLang} />

            <button
              type="button"
              className="stitch-cta-btn"
              style={{ width: '100%', margin: '16px 0 0', padding: '14px 18px', fontSize: 15, fontWeight: 800 }}
              onClick={onStartDayOne}
            >
              <span>
                {pwa.installed
                  ? t('welcomeStartNowBtn', dayLabelUpper)
                  : t('welcomeInstalledStartBtn', dayLabelUpper)}
              </span>
              <ArrowRight size={18} aria-hidden="true" />
            </button>

            {!pwa.installed && (
              <button
                type="button"
                className="pwa-skip-link"
                onClick={onStartDayOne}
              >
                {t('welcomeLaterBrowserBtn')}
              </button>
            )}
          </div>
        )}
      </div>
    </dialog>
  )
}
