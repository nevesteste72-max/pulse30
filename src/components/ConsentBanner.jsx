import { useState } from 'react'
import { pixelConfigured, consentState, setConsent } from '../lib/pixel.js'
import { clarityConfigured } from '../lib/clarity.js'
import { useStore } from '../store/useStore.js'
import { txFor } from '../lib/appText.js'

// Cookie choice for the Meta pixel & Microsoft Clarity (ePrivacy). Shown only when tracking is
// configured and the visitor hasn't chosen yet; both buttons are equally easy to tap.
// Language: S.lang, the same value the quiz shows. The store sets it synchronously at load from
// detectInitialLang (?lang= first), so the banner is in the ad's language from the first paint —
// the app language (tx) only switches once setLang has loaded its pack — and it follows the quiz's
// language switcher.
export default function ConsentBanner() {
  const [choice, setChoice] = useState(consentState())
  const lang = useStore(s => s.S.lang) || 'pt'
  if ((!pixelConfigured() && !clarityConfigured()) || choice) return null
  const t = pt => txFor(lang, pt)
  const pick = ok => { setConsent(ok); setChoice(ok ? 'ok' : 'no') }
  const btn = { flex: 1, minHeight: 44, borderRadius: 12, fontSize: 14, fontWeight: 700, cursor: 'pointer' }
  return (
    <div role="dialog" aria-label={t('Cookies')} lang={lang} style={{ position: 'fixed', left: 12, right: 12, bottom: 12, zIndex: 2000, background: '#141915', border: '1px solid rgba(232,240,226,0.16)', borderRadius: 16, padding: 14, boxShadow: '0 16px 40px rgba(0,0,0,0.55)', maxWidth: 480, margin: '0 auto' }}>
      <p style={{ margin: '0 0 10px', fontSize: 13.5, lineHeight: 1.5, color: '#CDD4C9' }}>
        {t('Usamos cookies da Meta e do Microsoft Clarity para medir anúncios e melhorar o site. As tuas respostas de saúde ficam ocultas e não são partilhadas. Aceitas?')}
      </p>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" onClick={() => pick(false)} style={{ ...btn, background: 'transparent', border: '1px solid rgba(232,240,226,0.24)', color: '#F3F5EF' }}>{t('Recusar')}</button>
        <button type="button" onClick={() => pick(true)} style={{ ...btn, background: 'linear-gradient(180deg,#FF8442 0%,#FF6A1F 52%,#F0560D 100%)', border: 'none', color: '#1A0C03' }}>{t('Aceitar')}</button>
      </div>
    </div>
  )
}
