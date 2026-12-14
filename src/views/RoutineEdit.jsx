import { useNavigate, useParams } from 'react-router-dom'
import { useEffect } from 'react'
import { useStore } from '../store/useStore.js'
import { exOr } from '../lib/exercises.js'
import { activeProfile, exAvailable } from '../lib/equipment.js'
import { uid } from '../lib/format.js'
import { t, exerciseNameFor } from '../lib/i18n.js'
import { tx } from '../lib/appText.js'
import { supersetUnits, cleanupSg, exLine } from '../lib/history.js'
import { Thumb } from '../components/Media.jsx'
import { glyphPicker, exercisePicker, exConfigSheet, confirmSheet } from '../sheets.jsx'
import Icon from '../components/Icon.jsx'
import { glyphOf } from '../lib/glyphs.js'
import { SelectRow } from '../components/ui.jsx'
import { POLICIES_FOR, POLICY_NAME, POLICY_DESC } from '../lib/progression.js'
import BodyMap from '../components/BodyMap.jsx'
import { loadOfRoutine, rankOf, MUSCLE_NAME } from '../lib/muscles.js'
import { planText } from '../lib/challengePlan.js'
import { Eyebrow, Sec, Card, Tile, Stat, Cta, Chevron } from '../components/P30.jsx'
import { PlanFocusIcon } from '../components/AdjustPlanModal.jsx'
import '../styles/screen-plan.css'

// Up/down arrows for "swap with the exercise above" (the old ↑/↓ pair, as one control).
const SwapIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 19V5M4.5 8.5 8 5l3.5 3.5M16 5v14M12.5 15.5 16 19l3.5-3.5" />
  </svg>
)

export default function RoutineEdit() {
  const nav = useNavigate()
  const { id } = useParams()
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const r = S.routines.find(x => x.id === id)
  useEffect(() => { if (!r) nav('/plan') }, [!!r])
  // Editing here has no explicit "save" — every field change persists immediately. A single
  // auto-backup on the way out (not per keystroke) covers the whole editing session, deletion
  // included: this still unmounts after the delete button navigates away.
  useEffect(() => () => useStore.getState().autoBackupNow(), [])
  if (!r) return null

  const edit = fn => update(s => { fn(s.routines.find(x => x.id === id).ex) })
  const move = (i, dir) => edit(ex => { const j = i + dir; if (j < 0 || j >= ex.length) return;[ex[i], ex[j]] = [ex[j], ex[i]]; cleanupSg(ex) })
  const toggleLink = i => edit(ex => {
    if (i < 1) return
    const cur = ex[i], prev = ex[i - 1]
    if (cur.sg && prev.sg && cur.sg === prev.sg) delete cur.sg
    else { const gid = prev.sg || ('sg' + uid()); prev.sg = gid; cur.sg = gid }
    cleanupSg(ex)
  })

  const units = supersetUnits(r.ex)
  const inSS = new Set(units.filter(u => u.length > 1).flat())
  const profile = activeProfile(S)
  const missingCount = profile ? r.ex.filter(e => !exAvailable(S, exOr(e.id))).length : 0

  // A plan routine (chal_dN) knows its day: number, focus and whether it is done.
  const m = /^chal_d(\d+)$/.exec(r.id || '')
  const dayNum = m ? Number(m[1]) : null
  const planDay = dayNum ? (S.challenge?.days || []).find(d => d.day === dayNum) : null
  const isDone = !!planDay && (S.challenge?.completedDays || []).includes(dayNum)
  const totalSets = r.ex.reduce((a, e) => a + (Number(e.sets) || 0), 0)

  return <div className="narrow pl2 pl2-routine">
    <header className="pl2-r-top p30-rise">
      <button type="button" className="p30-iconbtn pl2-ib" onClick={() => nav('/plan')} aria-label={t('Plan')}><Icon name="chevronLeft" /></button>
      <Eyebrow tone={isDone ? 'ok' : 'olive'} icon={isDone ? <Icon name="check" /> : null}>
        {dayNum ? tx('Dia {0} de 30', dayNum) : t('Routine')}
      </Eyebrow>
      <button type="button" className="p30-iconbtn pl2-ib" aria-label={t('Pick an icon')} onClick={() => glyphPicker(r.emoji, g => update(s => { s.routines.find(x => x.id === id).emoji = g }))}><Icon name={glyphOf(r.emoji)} /></button>
    </header>

    <div className="pl2-r-name p30-rise d1">
      {planDay && (
        <Tile tone="solid" className="pl2-r-tile">
          <PlanFocusIcon target={planDay.target} isRest={planDay.isRest} size={34} color="#1A0C03" accent="#1A0C03" fallback={<Icon name={glyphOf(r.emoji)} />} />
        </Tile>
      )}
      <label className="pl2-r-field">
        <span className="pl2-k">{tx('Nome da rotina')}</span>
        {/* A textarea so a long day title wraps like a poster headline; Enter just closes it. */}
        <textarea className="pl2-r-input" rows={2} defaultValue={planText(r.name)} aria-label={tx('Nome da rotina')} enterKeyHint="done"
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }}
          onChange={e => update(s => { s.routines.find(x => x.id === id).name = e.target.value.replace(/\s*\n\s*/g, ' ').trim() || t('Routine') })} />
      </label>
      <Icon name="pencil" className="pl2-r-pen" />
    </div>

    <div className="p30-stats is-3 pl2-r-stats p30-rise d2">
      <Stat label={t('Exercises')} value={r.ex.length} />
      <Stat label={t('Sets')} value={totalSets} />
      <Stat label={tx('Duração')} value={planDay?.duration ? parseInt(planDay.duration, 10) || '—' : '—'} unit={planDay?.duration ? 'min' : undefined} tone={planDay ? 'acc' : undefined} />
    </div>

    <div className="p30-rise d3">
      <Sec icon={<Icon name="chartLine" />}>{t('Progression')}</Sec>
      <div className="pl2-r-prog">
        <div className="sect-b">
          <SelectRow icon="chartLine" title={t('Progression')} sheetTitle={t('Progression')}
            value={r.prog || 'linear'} onChange={v => update(s => { s.routines.find(x => x.id === id).prog = v })}
            options={POLICIES_FOR.reps.map(p => ({ value: p, label: t(POLICY_NAME[p]), subtitle: t(POLICY_DESC[p]) }))} />
        </div>
        <p className="pl2-hint is-left">{t('Applies to every exercise in this routine that does not set its own rule.')}</p>
      </div>
    </div>

    {missingCount > 0 && <Card className="pl2-r-warn">
      <Tile tone="acc"><Icon name="warning" /></Tile>
      <p>{t('{0} of {1} exercises need equipment outside "{2}"', missingCount, r.ex.length, profile.name)}</p>
    </Card>}

    <div className="p30-rise d4">
      <Sec icon={<Icon name="dumbbell" />} right={r.ex.length ? <span>{r.ex.length}</span> : null}>{t('Exercises')}</Sec>
      {r.ex.length ? <div className="pl2-exlist">{r.ex.map((e, i) => {
        // An unresolvable id is shown rather than skipped — hiding it left an entry you
        // could neither see nor delete, but that still turned up in the workout.
        const ex = exOr(e.id)
        const noEquip = profile && !exAvailable(S, ex)
        const linkedPrev = i > 0 && e.sg && r.ex[i - 1].sg === e.sg
        return <div key={i} className="pl2-exwrap">
          {/* Between two exercises: swap their order, or link them as a superset. */}
          {i > 0 && <div className={'pl2-link' + (linkedPrev ? ' is-on' : '')}>
            <button type="button" className="pl2-link-btn" aria-label={tx('Trocar a ordem')} title={tx('Trocar a ordem')}
              onClick={() => move(i, -1)}><SwapIcon /></button>
            <button type="button" className="pl2-link-btn is-ss" aria-pressed={!!linkedPrev} title={t('Superset with exercise above')} aria-label={t('Superset with exercise above')}
              onClick={() => toggleLink(i)}><Icon name="link" /><span>{t('Superset')}</span></button>
          </div>}
          <button type="button" className={'pl2-ex' + (inSS.has(i) ? ' in-ss' : '')} onClick={() => {
            exConfigSheet(ex, e, cfg => edit(x => { x[i] = { id: x[i].id, sg: x[i].sg, ...cfg } }), () => edit(x => { x.splice(i, 1); cleanupSg(x) }), r)
          }}>
            <span className="pl2-ex-n">{i + 1}</span>
            <Thumb ex={ex} />
            <span className="pl2-ex-txt">
              <span className="pl2-ex-name capitalize">{exerciseNameFor(ex)}</span>
              <span className="pl2-ex-line">{exLine(e, S.unit)}</span>
              {e.note && <span className="pl2-ex-note">{e.note}</span>}
            </span>
            {noEquip && <span className="pl2-ex-warn" title={t('Needs {0} — not in your active profile', t(ex.eq))}><Icon name="warning" /></span>}
            <Chevron />
          </button>
        </div>
      })}</div> : <Card flat className="pl2-empty"><Tile><Icon name="dumbbell" /></Tile><p>{t('No exercises yet — add your first one.')}</p></Card>}
    </div>

    {/* Coverage of the routine as planned, so a gap shows up while you're building it
        rather than after a month of training around it. */}
    {r.ex.length > 0 && (() => {
      const load = loadOfRoutine(r)
      const { worked } = rankOf(load)
      return <div className="p30-rise d5">
        <Sec icon={<Icon name="target" />}>{t('What this session hits')}</Sec>
        <Card className="pl2-r-map">
          <BodyMap load={load} body={S.body} />
          <div className="pl2-r-chips">
            {worked.slice(0, 6).map(m => <span key={m} className="p30-pill is-muted">{t(MUSCLE_NAME[m])}</span>)}
          </div>
        </Card>
      </div>
    })()}

    <p className="pl2-hint is-left pl2-r-tip"><Icon name="link" />{t('Tap the link button on an exercise to superset it with the one above — you’ll do them back-to-back.')}</p>
    <Cta icon={<Icon name="plus" />} onClick={() => exercisePicker(ex => exConfigSheet(ex, null, cfg => edit(x => { x.push({ id: ex.id, ...cfg }) }), null, r))}>{t('Add exercise')}</Cta>
    <button type="button" className="pl2-danger" onClick={() => confirmSheet({
      title: t('Delete routine?'), message: t('“{0}” and its exercises will be removed.', planText(r.name)), confirmText: t('Delete'), danger: true,
      onConfirm: () => {
        update(s => {
          s.routines = s.routines.filter(x => x.id !== id)
          Object.keys(s.week).forEach(k => { if (s.week[k] === id) delete s.week[k] })
          Object.keys(s.dayPlan).forEach(k => { if (s.dayPlan[k] === id) delete s.dayPlan[k] })
        })
        nav('/plan')
      }
    })}><Icon name="trash" /><span>{t('Delete routine')}</span></button>
  </div>
}
