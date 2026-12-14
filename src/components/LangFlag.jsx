import { useId } from 'react'

// Round, hand-drawn flags for the language picker (no emoji: they render differently on every
// phone and the owner's rule is no emoji on the pages). Simplified on purpose so they stay crisp
// at 18–36 px.
const FLAGS = {
  pt: (
    <>
      <rect width="24" height="24" fill="#DA291C" />
      <rect width="9.6" height="24" fill="#046A38" />
      <circle cx="9.6" cy="12" r="4.3" fill="none" stroke="#FFE000" strokeWidth="1.5" />
      <path d="M7.9 9.7h3.4v3.1a1.7 1.7 0 0 1-3.4 0z" fill="#fff" stroke="#DA291C" strokeWidth=".8" />
    </>
  ),
  pl: (
    <>
      <rect width="24" height="24" fill="#DC143C" />
      <rect width="24" height="12" fill="#F7F7F7" />
    </>
  ),
  fr: (
    <>
      <rect width="24" height="24" fill="#F7F7F7" />
      <rect width="8" height="24" fill="#0055A4" />
      <rect x="16" width="8" height="24" fill="#EF4135" />
    </>
  ),
  en: (
    <>
      <rect width="24" height="24" fill="#012169" />
      <path d="M0 0l24 24M24 0L0 24" stroke="#fff" strokeWidth="4.8" />
      <path d="M0 0l24 24M24 0L0 24" stroke="#C8102E" strokeWidth="1.6" />
      <path d="M12 0v24M0 12h24" stroke="#fff" strokeWidth="7" />
      <path d="M12 0v24M0 12h24" stroke="#C8102E" strokeWidth="4" />
    </>
  ),
  es: (
    <>
      <rect width="24" height="24" fill="#AA151B" />
      <rect y="6" width="24" height="12" fill="#F1BF00" />
      <rect x="5.2" y="9.6" width="3.2" height="4.4" rx=".8" fill="#AA151B" opacity=".85" />
    </>
  )
}

export default function LangFlag({ code, size = 24, className = '' }) {
  const id = 'lf' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const art = FLAGS[code] || FLAGS.en
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={id}><circle cx="12" cy="12" r="12" /></clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>{art}</g>
      <circle cx="12" cy="12" r="11.4" fill="none" stroke="rgba(0,0,0,.28)" strokeWidth="1.2" />
    </svg>
  )
}

// The five Pulse30 languages (same order as the quiz), and each one's name in every language
export const PULSE_LANGS = [
  { code: 'pt', label: 'Português' },
  { code: 'pl', label: 'Polski' },
  { code: 'fr', label: 'Français' },
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' }
]
export const LANG_NAMES = {
  pt: { pt: 'Português', pl: 'Polaco', fr: 'Francês', en: 'Inglês', es: 'Espanhol' },
  pl: { pt: 'Portugalski', pl: 'Polski', fr: 'Francuski', en: 'Angielski', es: 'Hiszpański' },
  fr: { pt: 'Portugais', pl: 'Polonais', fr: 'Français', en: 'Anglais', es: 'Espagnol' },
  en: { pt: 'Portuguese', pl: 'Polish', fr: 'French', en: 'English', es: 'Spanish' },
  es: { pt: 'Portugués', pl: 'Polaco', fr: 'Francés', en: 'Inglés', es: 'Español' }
}
