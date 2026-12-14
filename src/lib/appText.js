// Pulse30's own screens were written straight in European Portuguese. tx() keeps that text as
// the key (so the code still reads in Portuguese and pt stays exactly as written) and returns
// the customer's language from the dictionaries in lib/app-text/. Missing entries fall back to
// English for the languages without a pack, and to the Portuguese source otherwise.
//
//   tx('Começar treino')                 -> 'Start workout' / 'Rozpocznij trening' / …
//   tx('{0} séries restantes', n)        -> placeholders {0}, {1}… as in t()
//   txFor('pl', 'Começar treino')        -> when the language comes from a prop, not the app
//
// Until the app has set a language (first render, unit tests) the source language is used:
// that is what App.jsx does anyway (setLang(S.lang || 'pt')).
import { getLang, getVersion } from './i18n-core.js'
import coach from './app-text/coach.js'
import plan from './app-text/plan.js'
import workout from './app-text/workout.js'
import account from './app-text/account.js'
import todayRd from './app-text/redesign-today.js'
import planv2Rd from './app-text/redesign-planv2.js'
import progressRd from './app-text/redesign-progress.js'
import moreRd from './app-text/redesign-more.js'
import sessionRd from './app-text/redesign-session.js'

export const APP_TEXT_LANGS = ['en', 'fr', 'pl', 'es']
const GROUPS = [coach, plan, workout, account, todayRd, planv2Rd, progressRd, moreRd, sessionRd]

const DICTS = Object.fromEntries(APP_TEXT_LANGS.map(l => [l, Object.assign({}, ...GROUPS.map(g => g[l] || {}))]))

export const appLang = () => (getVersion() > 0 ? getLang() : 'pt')

export function txFor(lang, pt, ...args) {
  const l = String(lang || 'pt')
  const base = l.slice(0, 2)
  let v = pt
  // Object.hasOwn: a key such as 'constructor' must not return Object.prototype members.
  const own = d => (d && Object.hasOwn(d, pt) ? d[pt] : undefined)
  if (base !== 'pt') v = own(DICTS[l]) ?? own(DICTS[base]) ?? own(DICTS.en) ?? pt
  for (let i = 0; i < args.length; i++) v = v.replaceAll('{' + i + '}', args[i])
  return v
}

export const tx = (pt, ...args) => txFor(appLang(), pt, ...args)

// For tests and checks: every Portuguese key and the languages that still miss it.
export function missingAppText() {
  const keys = new Set(APP_TEXT_LANGS.flatMap(l => Object.keys(DICTS[l])))
  const out = {}
  for (const l of APP_TEXT_LANGS) out[l] = [...keys].filter(k => !(k in DICTS[l]))
  return out
}
