import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { BODYPARTS, allExercises, equipmentOf, matchExercise } from '../lib/exercises.js'
import { activeProfile, exAvailable } from '../lib/equipment.js'
import { bestWeightFor } from '../lib/history.js'
import { fmtNum } from '../lib/format.js'
import { t, exerciseNameFor, DATE_LOCALES } from '../lib/i18n.js'
import { tx, appLang } from '../lib/appText.js'
import { Thumb } from '../components/Media.jsx'
import { exerciseDetailSheet, addToRoutineSheet, customExSheet } from '../sheets.jsx'
import Icon from '../components/Icon.jsx'
import QI from '../components/QuizIcons.jsx'
import { PageHead, Pill, Row, Sec, Tile } from '../components/P30.jsx'
import '../styles/screen-more.css'

// Counts follow the customer's language (pt-PT until the app has set one, as before).
const fmtCount = n => n.toLocaleString(DATE_LOCALES[appLang()] || 'en-GB')

/* Drawn icons for the quick filters (quiz style: sand outline + one orange detail). */
const ACC = '#FF6A1F'
function G({ children, size = 19, sw = 2.2 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={sw}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  )
}
const LI = {
  Home: () => (
    <G>
      <path d="M4.5 15 16 5.5 27.5 15" />
      <path d="M7.8 12.6V26a1.5 1.5 0 0 0 1.5 1.5h13.4a1.5 1.5 0 0 0 1.5-1.5V12.6" />
      <rect x="13.2" y="18" width="5.6" height="9.5" rx="1.2" fill={ACC} stroke="none" />
    </G>
  ),
  // level 1 of 3
  Level: () => (
    <G>
      <rect x="4.5" y="19" width="6" height="8.5" rx="1.6" fill={ACC} stroke="none" />
      <rect x="13" y="12.5" width="6" height="15" rx="1.6" />
      <rect x="21.5" y="5" width="6" height="22.5" rx="1.6" />
    </G>
  ),
  // chair with an orange seat
  Chair: () => (
    <G>
      <path d="M9 4v24M9 17h14v11" />
      <rect x="8" y="14.4" width="16" height="4.6" rx="1.6" fill={ACC} stroke="none" />
      <path d="M9 9.5h9" />
    </G>
  ),
  // barbell with orange plates
  Gym: () => (
    <G>
      <path d="M3 16h26" />
      <rect x="6.5" y="8.5" width="4" height="15" rx="1.4" fill={ACC} stroke="none" />
      <rect x="21.5" y="8.5" width="4" height="15" rx="1.4" fill={ACC} stroke="none" />
    </G>
  ),
}

export default function Library() {
  const S = useStore(s => s.S)
  const [q, setQ] = useState('')
  const [bp, setBp] = useState('')
  const [eq, setEq] = useState('')
  // With a 30-day plan, open on the plan's own exercises — not 1 300 gym moves in A–Z order
  const planIds = new Set((S.challenge?.days || []).flatMap(d => d.exerciseIds || []))
  const [preset, setPreset] = useState(planIds.size ? 'plan' : 'no-equipment') // 'plan' | 'all' | 'beginner' | 'no-equipment' | 'low-impact' | 'supported'
  const [showAll, setShowAll] = useState(false)   // ignore the active equipment profile for this session
  const [shown, setShown] = useState(40)
  const profile = activeProfile(S)

  const matchesPreset = (e) => {
    if (preset === 'all') return true
    if (preset === 'plan') return planIds.has(e.id)
    const nameLower = (e.n || e.name || '').toLowerCase()   // the catalogue field is "n"
    const eqLower = (e.eq || '').toLowerCase()

    if (preset === 'no-equipment') {
      return eqLower === 'body weight' || eqLower === 'none'
    }

    if (preset === 'low-impact') {
      // Exclude high-impact jumping, burpees, plyometrics
      const isHighImpact = nameLower.includes('jump') || nameLower.includes('burpee') ||
                           nameLower.includes('hop') || nameLower.includes('plyo') ||
                           nameLower.includes('skip') || nameLower.includes('bound')
      return !isHighImpact
    }

    if (preset === 'supported') {
      // Support with chair, wall, seated, lying, bench or floor
      return nameLower.includes('chair') || nameLower.includes('wall') ||
             nameLower.includes('seat') || nameLower.includes('bench') ||
             nameLower.includes('lying') || nameLower.includes('floor') ||
             nameLower.includes('bridge') || eqLower.includes('bench')
    }

    if (preset === 'beginner') {
      // Gentle beginner: bodyweight or machine or basic dumbbell
      const isComplex = nameLower.includes('barbell') || nameLower.includes('olympic') ||
                        nameLower.includes('snatch') || nameLower.includes('clean') ||
                        nameLower.includes('pistol')
      return (eqLower === 'body weight' || eqLower === 'dumbbell' || eqLower === 'machine') && !isComplex
    }

    return true
  }

  const all = allExercises(S)
  const base = all.filter(e => (!bp || e.bp === bp) && matchExercise(e, q) && matchesPreset(e))
  const eqFiltered = (profile && !showAll) ? base.filter(e => exAvailable(S, e)) : base
  const eqOpts = equipmentOf(eqFiltered)
  // Drop the equipment filter if the search narrowed it away, so you never hit a dead end.
  const eqOn = eqOpts.includes(eq) ? eq : ''
  const f = eqOn ? eqFiltered.filter(e => e.eq === eqOn) : eqFiltered

  const presets = [
    ...(planIds.size ? [{ id: 'plan', label: tx('Do teu plano'), icon: <QI.YearEnd size={19} /> }] : []),
    { id: 'no-equipment', label: tx('Em casa, sem material'), icon: <LI.Home /> },
    { id: 'beginner', label: tx('Iniciante'), icon: <LI.Level /> },
    { id: 'low-impact', label: tx('Baixo Impacto'), icon: <QI.NoInjury size={19} /> },
    { id: 'supported', label: tx('Com apoio / cadeira'), icon: <LI.Chair /> },
    { id: 'all', label: tx('Todos (inclui ginásio)'), icon: <LI.Gym /> }
  ]
  const presetLabel = (presets.find(p => p.id === preset) || presets[0]).label
  const createOwn = () => customExSheet(null, ex => exerciseDetailSheet(ex), q.trim())

  return (
    <div className="view-content p30m">
      <PageHead
        eyebrow={tx('Biblioteca de exercícios')}
        title={t('Exercises')}
        sub={f.length < all.length
          ? tx('{0} de {1} encontrados', fmtCount(f.length), fmtCount(all.length))
          : tx('{0} exercícios com demonstração', fmtCount(all.length))}
        actions={(
          <button type="button" className="p30-iconbtn" onClick={createOwn} aria-label={t('Create your own exercise')}>
            <Icon name="plus" />
          </button>
        )}
      />

      {/* SEARCH — like the quiz's input fields */}
      <label className="p30m-search p30-rise d1">
        <Tile><Icon name="magnifier" /></Tile>
        <input
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          placeholder={t('Search…')}
          value={q}
          onChange={e => { setQ(e.target.value); setShown(40) }}
        />
        {q && (
          <button type="button" className="p30m-clear" onClick={() => { setQ(''); setShown(40) }} aria-label={tx('Limpar pesquisa')}>
            <Icon name="xmark" />
          </button>
        )}
      </label>

      {/* SMART PRESET FILTERS — quiz chips */}
      <div className="p30m-chips p30-rise d2" role="group" aria-label={tx('Filtros rápidos')}>
        {presets.map(p => (
          <button
            key={p.id}
            type="button"
            aria-pressed={preset === p.id}
            className={'p30m-chip' + (preset === p.id ? ' on' : '')}
            onClick={() => { setPreset(p.id); setShown(40) }}
          >
            {p.icon}{p.label}
          </button>
        ))}
      </div>

      {profile && <div className="p30m-eqline">
        <Icon name="dumbbell" />
        <span>{showAll ? t('Showing all equipment') : t('Showing what you have in "{0}"', profile.name)}</span>
        <button type="button" onClick={() => setShowAll(v => !v)}>
          {showAll ? t('Filter by "{0}"', profile.name) : t('Show all equipment')}
        </button>
      </div>}

      <div className="p30m-chips p30-rise d3" role="group" aria-label={tx('Zona do corpo')}>
        <button type="button" aria-pressed={!bp} className={'p30m-chip is-sm' + (!bp ? ' on' : '')} onClick={() => { setBp(''); setEq(''); setShown(40) }}>{t('All')}</button>
        {BODYPARTS.map(b => <button type="button" key={b} aria-pressed={bp === b} className={'p30m-chip is-sm is-cap' + (bp === b ? ' on' : '')} onClick={() => { setBp(b); setEq(''); setShown(40) }}>{t(b)}</button>)}
      </div>

      {eqOpts.length > 1 && <div className="p30m-chips" role="group" aria-label={t('Any equipment')}>
        <button type="button" aria-pressed={!eqOn} className={'p30m-chip is-sm' + (!eqOn ? ' on' : '')} onClick={() => { setEq(''); setShown(40) }}>{t('Any equipment')}</button>
        {eqOpts.map(x => <button type="button" key={x} aria-pressed={eqOn === x} className={'p30m-chip is-sm is-cap' + (eqOn === x ? ' on' : '')} onClick={() => { setEq(x); setShown(40) }}>{t(x)}</button>)}
      </div>}

      <Sec className="p30-rise d4" right={fmtCount(f.length)}>{presetLabel}</Sec>

      <Row
        className="p30m-create p30-rise d4"
        tone="solid"
        icon={<Icon name="plus" />}
        title={t('Create your own exercise')}
        sub={t('name + body part, no animation')}
        onClick={createOwn}
      />

      <div className="p30m-list p30-rise d5">
        {f.slice(0, shown).map(e => {
          const best = bestWeightFor(S, e.id)
          const inPlan = preset !== 'plan' && planIds.has(e.id)
          const open = () => exerciseDetailSheet(e)
          return (
            <div
              key={e.id}
              className={'p30m-ex' + (inPlan ? ' is-plan' : '')}
              role="button"
              tabIndex={0}
              onClick={open}
              onKeyDown={ev => { if (ev.target === ev.currentTarget && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); open() } }}
            >
              <span className="p30m-media"><Thumb ex={e} /></span>
              <span className="p30m-ex-txt">
                <span className="p30m-ex-name">{exerciseNameFor(e)}</span>
                <span className="p30m-ex-sub">
                  <span>{t(e.tg || e.bp)}</span><i aria-hidden="true" /><span>{t(e.eq)}</span>
                  {inPlan && <Pill tone="muted">{tx('Do teu plano')}</Pill>}
                  {best > 0 && <Pill tone="acc">{fmtNum(best)}</Pill>}
                </span>
              </span>
              <button type="button" className="p30m-add" onClick={ev => { ev.stopPropagation(); addToRoutineSheet(e) }}>
                <Icon name="plus" />{t('Plan')}
              </button>
            </div>
          )
        })}
        {f.length === 0 && (
          <div className="p30m-empty">
            <Tile><Icon name="magnifier" /></Tile>
            {t('No match')}
          </div>
        )}
      </div>

      {f.length > shown && (
        <button type="button" className="p30m-btn2" onClick={() => setShown(s => s + 40)}>
          <Icon name="chevronDown" />{t('Show more')}
        </button>
      )}
    </div>
  )
}
