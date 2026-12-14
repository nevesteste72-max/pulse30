import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { tx } from '../lib/appText.js'
import { workoutDetailSheet } from '../sheets.jsx'
import Icon from '../components/Icon.jsx'
import QI from '../components/QuizIcons.jsx'
import { PageHead, Sec, Card, Tile, Stat, Pill, Chevron } from '../components/P30.jsx'
import { fmtNum, fmtVol, durPart, MONTHS, MONTHS_LONG } from '../lib/format.js'
import { setsDone } from '../lib/history.js'
import { glyphOf } from '../lib/glyphs.js'
import { planText } from '../lib/challengePlan.js'
import '../styles/screen-progress.css'

// One finished workout as a quiz-answer-like row: a date badge, the session name, its time,
// sets and volume, and the PR count. Shared by History and the Progress tab's recent list.
export function SessionRow({ w, unit, routines = [], onClick }) {
  const glyph = glyphOf((routines.find(r => r.id === w.routineId) || {}).emoji)
  const date = new Date(String(w.d) + 'T12:00:00')
  const ok = !Number.isNaN(date.getTime())
  const dur = durPart((w.end || 0) - (w.start || 0))[0]
  const prs = (w.prs || []).length
  return (
    <button type="button" className={'prg-sess' + (prs ? ' has-pr' : '')} onClick={onClick}>
      <span className="prg-sess-date" aria-hidden="true">
        <small>{ok ? t(MONTHS[date.getMonth()]) : ''}</small>
        <b>{ok ? date.getDate() : '—'}</b>
      </span>
      <span className="prg-sess-txt">
        <span className="prg-sess-title"><Icon name={glyph} />{planText(w.name)}</span>
        <span className="prg-sess-meta">
          {dur && <span><Icon name="clock" />{dur}</span>}
          <span>{t('{0} sets', setsDone(w))}</span>
          {w.vol > 0 && <span>{fmtVol(w.vol, unit)}</span>}
        </span>
      </span>
      {prs > 0 && <Pill tone="acc" icon={<Icon name="trophy" />}>{prs} PR</Pill>}
      <Chevron />
    </button>
  )
}

export default function History() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const list = [...S.workouts].reverse()
  const totalMin = S.workouts.reduce((a, w) => a + Math.max(0, Math.round(((w.end || w.start || 0) - (w.start || 0)) / 60000)), 0)
  const totalPRs = S.workouts.reduce((a, w) => a + (w.prs || []).length, 0)
  const hours = Math.round(totalMin / 6) / 10
  // Newest first, one block per calendar month.
  const groups = []
  for (const w of list) {
    const key = String(w.d || '').slice(0, 7)
    if (!groups.length || groups.at(-1).key !== key) groups.push({ key, items: [] })
    groups.at(-1).items.push(w)
  }
  const thisYear = new Date().getFullYear()
  const monthLabel = key => {
    const [y, m] = key.split('-').map(Number)
    if (!y || !m) return key
    return t(MONTHS_LONG[m - 1]) + (y !== thisYear ? ' ' + y : '')
  }

  return <div className="prg prg-history">
    <div className="prg-topbar">
      <button type="button" className="p30-iconbtn" onClick={() => nav('/stats')} aria-label={t('Stats')}><Icon name="chevronLeft" /></button>
    </div>
    <PageHead eyebrow={tx('Registo de treinos')} title={t('History')} sub={t('{0} workouts', S.workouts.length)} />
    {list.length ? <>
      <div className="p30-stats is-3 prg-hstats p30-rise d1">
        <Stat className="prg-stat" icon={<span className="prg-stat-ico"><QI.Muscle size={24} /></span>} label={t('Workouts')} value={list.length} />
        <Stat className="prg-stat" icon={<span className="prg-stat-ico"><QI.Timer30 size={24} /></span>} label={tx('Tempo total')} value={fmtNum(hours)} unit="h" />
        <Stat className="prg-stat" tone={totalPRs ? 'acc' : undefined} icon={<span className="prg-stat-ico"><Icon name="trophy" /></span>} label={tx('Recordes')} value={totalPRs} />
      </div>
      {groups.map((g, gi) => <section key={g.key || gi} className={gi < 3 ? 'p30-rise d' + (gi + 2) : undefined}>
        <Sec right={t(g.items.length === 1 ? '{0} workout' : '{0} workouts', g.items.length)}>{monthLabel(g.key)}</Sec>
        <div className="prg-sessions" data-clarity-mask="true">{g.items.map(w =>
          <SessionRow key={w.id} w={w} unit={S.unit} routines={S.routines} onClick={() => workoutDetailSheet(w)} />)}</div>
      </section>)}
    </> : <Card className="prg-empty p30-rise d1">
      <Tile tone="acc" size={64}><QI.YearEnd size={34} /></Tile>
      <p>{t('No workouts yet.')}</p>
    </Card>}
  </div>
}
