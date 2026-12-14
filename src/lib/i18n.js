// Browser-only shell of the i18n module. The runtime-agnostic state and readers live
// in i18n-core.js (plain Node-loadable); this file adds the two pieces that genuinely need
// the browser: `setLang` (which lazy-loads locale packs via import.meta.glob) and the React
// subscription hook `useLang`.

import { useSyncExternalStore } from 'react'
import {
  LANGS, INSTR_LANGS, EXERCISE_NAME_LANGS, DATE_LOCALES,
  getLang, dateLocale, t, instrFor, exerciseNameFor, exerciseNameSearchText, getVersion, _setLangState
} from './i18n-core.js'

export {
  LANGS, INSTR_LANGS, EXERCISE_NAME_LANGS, DATE_LOCALES,
  getLang, dateLocale, t, instrFor, exerciseNameFor, exerciseNameSearchText
}

// Vite code-splits locale, instruction and exercise-name packs via import.meta.glob. They are
// lazy, so the production bundle ships English only until another language is selected.
const localePacks = import.meta.glob('../locales/*.js')
const instrPacks = import.meta.glob('../instr/*.js')
const exerciseNamePacks = import.meta.glob('../exercise-names/*.js')

// React subscription bookkeeping — kept here, not in core, so core has zero React coupling.
const subs = new Set()
const notify = () => { subs.forEach(f => f()) }

export async function setLang(l) {
  if (!LANGS[l]) l = 'en'
  if (l === getLang() && getVersion() > 0) return
  let dict = {}, instr = null, exerciseNames = null
  try { dict = l === 'en' ? {} : (await localePacks['../locales/' + l + '.js']()).default } catch (e) { dict = {} }
  try {
    instr = l === 'en' ? null : (
      INSTR_LANGS.includes(l)
        ? (await instrPacks['../instr/' + l + '.js']()).default
        : (l.startsWith('pt') && INSTR_LANGS.includes('pt-BR') ? (await instrPacks['../instr/pt-BR.js']()).default : null)
    )
  } catch (e) { instr = null }
  try {
    exerciseNames = l === 'en' ? null : (
      EXERCISE_NAME_LANGS.includes(l)
        ? (await exerciseNamePacks['../exercise-names/' + l + '.js']()).default
        : (l.startsWith('pt') && EXERCISE_NAME_LANGS.includes('pt-BR') ? (await exerciseNamePacks['../exercise-names/pt-BR.js']()).default : null)
    )
  } catch (e) { exerciseNames = null }
  _setLangState(l, dict, instr, exerciseNames)
  notify()
}

// Re-renders the subscribing component (and its children) whenever the language changes.
export function useLang() {
  return useSyncExternalStore(fn => { subs.add(fn); return () => subs.delete(fn) }, getVersion)
}
