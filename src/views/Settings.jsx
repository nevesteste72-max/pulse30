import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore, DEF, hasData } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { ACCENTS, todayISO, localTZ } from '../lib/format.js'
import { effortOf } from '../lib/history.js'
import { api, webauthnOK, passkeyLogin, passkeyRegister, IS_ANDROID } from '../lib/api.js'
import { pushSupported, enablePush, disablePush, sendTestPush } from '../lib/push.js'
import { wakeLockSupported } from '../lib/wakelock.js'
import { t, LANGS } from '../lib/i18n.js'
import { tx } from '../lib/appText.js'
import { DEMO, REPO } from '../lib/demo.js'
import { SELLER } from '../lib/seller.js'
import { MOBILE, shareExport, syncReminder } from '../lib/mobile.js'
import { ConnectSheet } from './MobileOnboarding.jsx'
import { loadStarterPlan, confirmSheet, importFromApp, equipmentProfileSheet } from '../sheets.jsx'
import Icon from '../components/Icon.jsx'
import QI from '../components/QuizIcons.jsx'
import LangFlag, { PULSE_LANGS, LANG_NAMES } from '../components/LangFlag.jsx'
import { Switch, Button, TextField } from '../components/ui.jsx'
import { Chevron, Eyebrow, PageHead, Row, Sec, Seg, Sparkle } from '../components/P30.jsx'
import '../styles/screen-more.css'

/* ------------------------------------------------------------------------
   Drawn icons, one per setting (quiz style: 32×32, sand outline + one
   orange detail that shows what the setting does).
   ------------------------------------------------------------------------ */
const ACC = '#FF6A1F'
function G({ children, size = 26, sw = 2 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={sw}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  )
}
const SI = {
  Globe: () => (
    <G>
      <circle cx="16" cy="16" r="11.5" />
      <path d="M4.5 16h23M6.6 10h18.8M6.6 22h18.8" strokeWidth="1.6" />
      <ellipse cx="16" cy="16" rx="5" ry="11.5" stroke={ACC} strokeWidth="2.4" />
    </G>
  ),
  Scale: () => (
    <G>
      <rect x="4" y="5" width="24" height="22" rx="5.5" />
      <path d="M9.6 15a6.4 6.4 0 0 1 12.8 0" />
      <path d="m16 15 3.2-4.2" stroke={ACC} strokeWidth="2.6" />
      <circle cx="16" cy="15" r="1.6" fill={ACC} stroke="none" />
      <path d="M12 21.5h8" />
    </G>
  ),
  Bolt: () => (
    <G>
      <path d="M18.4 3.5 7.5 18.2h7.6l-1.6 10.3 11-14.8h-7.6z" fill={ACC} stroke="currentColor" strokeWidth="1.8" />
    </G>
  ),
  ScreenOn: () => (
    <G>
      <rect x="8.5" y="3" width="15" height="26" rx="3.4" />
      <circle cx="16" cy="15.5" r="3" fill={ACC} stroke="none" />
      <path d="M16 9.4v1.4M16 20.2v1.4M9.9 15.5h1.4M20.7 15.5h1.4M11.7 11.2l1 1M19.3 18.8l1 1M11.7 19.8l1-1M19.3 12.2l1-1" stroke={ACC} strokeWidth="1.8" />
      <path d="M14 25.6h4" />
    </G>
  ),
  Sound: () => (
    <G>
      <path d="M4.5 12.5h4.6L15.6 7v18l-6.5-5.5H4.5z" />
      <path d="M19.8 12.2a5.2 5.2 0 0 1 0 7.6M23.4 8.6a10.2 10.2 0 0 1 0 14.8" stroke={ACC} strokeWidth="2.4" />
    </G>
  ),
  Gauge: () => (
    <G>
      <path d="M4.5 22a11.5 11.5 0 0 1 23 0" />
      <path d="M8 14.2l1.6 1.2M16 10.5v2M24 14.2l-1.6 1.2" strokeWidth="1.8" />
      <path d="m16 22 5.4-6.6" stroke={ACC} strokeWidth="2.8" />
      <circle cx="16" cy="22" r="2.4" fill="currentColor" stroke="none" />
    </G>
  ),
  Bell: () => (
    <G>
      <path d="M8.6 14.2a7.4 7.4 0 0 1 14.8 0c0 5.6 2 7.6 2 7.6H6.6s2-2 2-7.6z" />
      <path d="M13.4 25.6a2.8 2.8 0 0 0 5.2 0" />
      <circle cx="23.4" cy="7.6" r="3.4" fill={ACC} stroke="none" />
    </G>
  ),
  Clock: () => (
    <G>
      <circle cx="16" cy="16.5" r="11" />
      <path d="M16 10v6.5l4.4 2.8" stroke={ACC} strokeWidth="2.6" />
      <path d="M5.5 6.5 8.5 4M26.5 6.5 23.5 4" />
    </G>
  ),
  Theme: () => (
    <G>
      <path d="M15 5a7.6 7.6 0 0 0 11.4 11.4A11.4 11.4 0 1 1 15 5z" />
      <path d="M22.5 4.2c.3 2 1.1 2.8 3 3.1-1.9.3-2.7 1.1-3 3.1-.3-2-1.1-2.8-3-3.1 1.9-.3 2.7-1.1 3-3.1z" fill={ACC} stroke="none" />
    </G>
  ),
  Palette: () => (
    <G>
      <path d="M16 4.5C9.4 4.5 4.5 9.3 4.5 15.4c0 6.5 5 12.1 10.9 12.1 1.6 0 2.4-1 2.4-2.2 0-1.5-1.4-2.1-1.4-3.6 0-1.3 1.1-2.3 2.6-2.3h3.3c3.2 0 5.2-2.5 5.2-5.6 0-5.2-5.1-9.3-11.5-9.3z" />
      <circle cx="10" cy="14" r="2.1" fill={ACC} stroke="none" />
      <circle cx="14.6" cy="9.4" r="1.8" fill="currentColor" stroke="none" />
      <circle cx="20.6" cy="10.2" r="1.8" fill="currentColor" stroke="none" />
    </G>
  ),
  Starter: () => (
    <G>
      <rect x="6.5" y="5.5" width="19" height="23" rx="3" />
      <rect x="11.5" y="3.2" width="9" height="4.8" rx="1.6" fill="currentColor" stroke="none" />
      <path d="m16 12 1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill={ACC} stroke="none" />
    </G>
  ),
  Swap: () => (
    <G>
      <path d="M5 11h19M19.5 6.5 24 11l-4.5 4.5" />
      <path d="M27 21H8M12.5 16.5 8 21l4.5 4.5" stroke={ACC} strokeWidth="2.4" />
    </G>
  ),
  TrayUp: () => (
    <G>
      <path d="M5 19.5v4a3 3 0 0 0 3 3h16a3 3 0 0 0 3-3v-4" />
      <path d="M16 20.5V5M10.5 10.5 16 5l5.5 5.5" stroke={ACC} strokeWidth="2.6" />
    </G>
  ),
  TrayDown: () => (
    <G>
      <path d="M5 19.5v4a3 3 0 0 0 3 3h16a3 3 0 0 0 3-3v-4" />
      <path d="M16 5v15.5M10.5 15 16 20.5l5.5-5.5" stroke={ACC} strokeWidth="2.6" />
    </G>
  ),
  Trash: () => (
    <G>
      <path d="M6.5 9h19M12.5 9V6.5A1.5 1.5 0 0 1 14 5h4a1.5 1.5 0 0 1 1.5 1.5V9" />
      <path d="m8.8 9 1.3 16.3a2 2 0 0 0 2 1.7h7.8a2 2 0 0 0 2-1.7L23.2 9" />
      <path d="M13.8 13.5v8.5M18.2 13.5v8.5" />
    </G>
  ),
  PhoneAdd: () => (
    <G>
      <rect x="8.5" y="3" width="15" height="26" rx="3.4" />
      <path d="M14 6.6h4" />
      <rect x="11.5" y="11" width="9" height="9" rx="2.4" fill={ACC} stroke="none" />
      <path d="M16 13.2v4.6M13.7 15.5h4.6" stroke="#1A0C03" strokeWidth="2" />
    </G>
  ),
  Reset: () => (
    <G>
      <path d="M6.2 16.4a9.8 9.8 0 1 0 2.9-7" />
      <path d="M5.4 4.8v5.4h5.4" stroke={ACC} strokeWidth="2.6" />
    </G>
  ),
  Filter: () => (
    <G>
      <path d="M5 6h22l-8.6 10.2v7.6L13.6 27V16.2z" />
      <path d="M9 10.5h14" stroke={ACC} strokeWidth="2.4" />
    </G>
  ),
  Dumbbell: () => (
    <G>
      <path d="M11 16h10" strokeWidth="2.6" />
      <rect x="6.5" y="9" width="4.6" height="14" rx="1.6" fill={ACC} stroke="none" />
      <rect x="20.9" y="9" width="4.6" height="14" rx="1.6" fill={ACC} stroke="none" />
      <path d="M3.6 12.5v7M28.4 12.5v7" strokeWidth="2.6" />
    </G>
  ),
}

// Bottom-sheet picker (replaces ui.jsx SelectRow here): same behaviour — tap closes the sheet and
// saves — drawn as quiz answers, with the round flags for the language list.
function openPicker({ title, eyebrow, value, options, onChange }) {
  useUI.getState().openSheet(close => (
    <div className="p30m p30m-lsheet">
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h3>{title}</h3>
      {options.map(o => {
        const on = o.value === value
        return (
          <Row
            key={o.value}
            className={o.lead ? 'p30m-has-flag' : ''}
            icon={o.lead}
            hot={on}
            title={o.label}
            sub={o.subtitle}
            right={<span className={'p30m-check' + (on ? ' on' : '')}>{on && <Icon name="check" />}</span>}
            onClick={() => { close(); onChange(o.value) }}
          />
        )
      })}
      <div style={{ height: 8 }} />
    </div>
  ))
}

// Row with the current value and a chevron on the right, opening the picker above.
function PickRow({ icon, title, value, options, onChange, eyebrow, lead, fmt, ...rest }) {
  const cur = options.find(o => o.value === value)
  return (
    <Row
      icon={icon}
      title={title}
      right={<span className="p30m-val">{lead}<span>{cur ? cur.label : (fmt ? fmt(value) : value)}</span><Chevron /></span>}
      onClick={() => openPicker({ title, eyebrow, value, options, onChange })}
      {...rest}
    />
  )
}

export default function Settings() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  // 30-day challenge (web): hide the upstream gym-tracker options nobody here needs
  const simple = !!S.challenge && !MOBILE && !DEMO
  const user = useStore(s => s.user)
  const { update, replaceState, setUser, pullState, pushState, signOut, signOutAll, resetDemo, disconnectServer } = useStore()
  const toast = useUI(s => s.toast)
  const fileRef = useRef(null)
  const importRef = useRef(null)
  const wakeOK = wakeLockSupported()

  const doExport = async () => {
    const json = JSON.stringify(S, null, 2)
    const name = 'pulse30-backup-' + todayISO() + '.json'
    // WKWebView can't download blob URLs — the native build hands the file to the share sheet.
    if (MOBILE) {
      try { await shareExport(json, name); toast(t('Backup exported')) } catch (e) { /* share sheet dismissed */ }
      return
    }
    const blob = new Blob([json], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href)
    toast(t('Backup exported'))
  }
  const doImport = ev => {
    const f = ev.target.files[0]; if (!f) return
    const rd = new FileReader()
    rd.onload = () => {
      try {
        const data = JSON.parse(rd.result)
        if (!data.workouts || !data.routines) throw new Error('not an openGym backup')
        confirmSheet({ title: t('Import backup?'), message: t('This replaces all current data with the backup file.'), confirmText: t('Import'), danger: true, onConfirm: () => { replaceState(Object.assign(JSON.parse(JSON.stringify(DEF)), data), true); toast(t('Backup imported')) } })
      } catch (e) { toast(t('Import failed: {0}', e.message)) }
    }
    rd.readAsText(f)
  }
  const signInHere = async () => {
    try { const u = await passkeyLogin(); setUser(u); await pullState(); toast(t('Welcome back, {0}', u.name)) }
    catch (e) { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') toast(e.message || t('Sign-in failed')) }
  }
  const registerHere = () => useUI.getState().openSheet(close => <RegisterInline close={close} setUser={setUser} pushState={pushState} pullState={pullState} toast={toast} />)
  // Ends the profile's sessions on every device — this one included, so on success it lands in
  // the same place as the plain sign-out above (home, local data cleared). On failure nothing
  // local is touched: still signed in here, and say so rather than leaving a half-signed-out app.
  const signOutEverywhere = () => confirmSheet({
    title: t('Sign out everywhere?'),
    message: t('Signs this profile out on every device, including this one. Your passkeys keep working — sign in with them again anytime.'),
    confirmText: t('Sign out everywhere'), danger: true,
    onConfirm: async () => {
      try { await signOutAll(); nav('/home'); toast(t('Signed out on all devices')) }
      catch (e) { toast(t('Could not sign out everywhere — you are still signed in.')) }
    },
  })
  const wipeAll = () => confirmSheet({ title: t('Reset everything?'), message: t('Deletes your plan, workouts and body weight on this device. This cannot be undone.'), confirmText: t('Delete everything'), danger: true, onConfirm: () => {
    // RGPD: "apagar os meus dados" also clears the coach memory, health answers and consents
    try { Object.keys(localStorage).filter(k => k.startsWith('pulse30_') || k === 'gym_guest').forEach(k => localStorage.removeItem(k)) } catch { /* */ }
    replaceState(JSON.parse(JSON.stringify(DEF)), true); nav(simple ? '/quiz' : '/home'); toast(simple ? tx('Dados apagados') : t('All data reset')) } })

  const langCode = S.lang || 'en'

  return <div className="narrow p30m">
    <div className="p30m-top">
      <button type="button" className="p30-iconbtn" onClick={() => nav(simple ? '/more' : '/home')} aria-label={t('Home')}><Icon name="chevronLeft" /></button>
    </div>
    <PageHead eyebrow={tx('Mais')} title={t('Settings')} sub={tx('Língua, treino, aparência e os teus dados')} />

    {/* ---------- account (demo and mobile builds have nothing to sign in to) ---------- */}
    {!simple && <>
      <Sec className="p30-rise d1">{MOBILE ? (user ? t('Your server') : t('Your data')) : DEMO ? t('Demo') : t('Account')}</Sec>
      <div className="p30m-group p30-rise d1" data-clarity-mask="true">
        {MOBILE ? (user ? <>
          <Row icon={<Icon name="personCircle" />} title={user.name} sub={t('Synced with your openGym server.')} />
          {user.admin && <Row icon={<Icon name="wrench" />} title={t('Admin dashboard')} onClick={() => nav('/admin')} />}
          <Row className="p30m-danger" icon={<Icon name="signOut" />} title={t('Disconnect')} right={null} onClick={() => confirmSheet({
            title: t('Disconnect from your server?'),
            message: t('Your data is synced to your server first, then this device switches back to local-only.'),
            confirmText: t('Disconnect'), danger: true,
            onConfirm: async () => { await disconnectServer(); nav('/home'); toast(t('Disconnected — back to local-only')) },
          })} />
        </> : <>
          <Row icon={<Icon name="lock" />} title={t('All data stays on this phone')} sub={t('No account, no cloud — back it up anytime with Export below.')} />
          <Row icon={<Icon name="link" />} title={t('Connect to my server')} sub={t('Sync this device to your own self-hosted openGym instead.')}
            onClick={() => useUI.getState().openSheet(close => <ConnectSheet close={close} />)} />
        </>) : DEMO ? <>
          <Row hot tone="acc" icon={<Sparkle size={24} />} title={t('You’re in the demo')} sub={t('Example data, stored only in this browser — change anything you like.')} />
          <Row icon={<SI.Reset />} title={t('Reset demo data')}
            onClick={() => confirmSheet({ title: t('Reset demo data?'), message: t('Puts the example plan, workouts and weigh-ins back the way they started.'), confirmText: t('Reset'), onConfirm: () => { resetDemo(); nav('/home'); toast(t('Demo data reset')) } })} />
          <Row icon={<Icon name="rocket" />} title={t('Self-host openGym')} sub={t('Passkey sign-in, sync across your devices, your own data.')}
            onClick={() => window.open(REPO, '_blank', 'noopener')} />
        </> : user ? <>
          <Row icon={<Icon name="personCircle" />} title={user.name} sub={t('Signed in with passkey — data syncs to this profile.')} />
          {user.admin && <Row icon={<Icon name="wrench" />} title={t('Admin dashboard')} onClick={() => nav('/admin')} />}
          <Row icon={<Icon name="link" />} title={t('Pair the mobile app')} sub={t('Connect the openGym app on your phone to this account.')}
            onClick={() => useUI.getState().openSheet(close => <PairSheet close={close} />)} />
          <Row className="p30m-danger" icon={<Icon name="signOut" />} title={t('Sign out')} right={null} onClick={() => confirmSheet({ title: t('Sign out?'), message: t('Your data is synced to your profile first, then cleared from this device.'), confirmText: t('Sign out'), danger: true, onConfirm: () => { signOut(); nav('/home') } })} />
          <Row className="p30m-danger" icon={<Icon name="shield" />} title={t('Sign out everywhere')} sub={t('Ends this profile’s sessions on all your devices.')} right={null} onClick={signOutEverywhere} />
        </> : webauthnOK() ? <>
          <Row hot tone="acc" icon={<Icon name="key" />} title={t('Create passkey profile')} sub={t('Keeps your data safe and separate per person.')} onClick={registerHere} />
          <Row icon={<Icon name="person" />} title={t('Sign in with passkey')} onClick={signInHere} />
        </> : (
          <Row icon={<Icon name="lock" />} title={t('Passkeys not supported in this browser.')} />
        )}
      </div>
      {!user && !DEMO && !MOBILE && <p className="p30m-foot">{t('Guest mode — data lives only in this browser.')}</p>}
    </>}

    {/* ---------- general ---------- */}
    <Sec className="p30-rise d2">{t('General')}</Sec>
    <div className="p30m-group p30-rise d2">
      <PickRow
        data-set="lang"
        icon={<SI.Globe />} title={t('Language')} eyebrow={tx('Língua da app')}
        lead={<LangFlag code={langCode} size={22} className="p30m-flag" />}
        value={langCode} onChange={v => update(s => { s.lang = v })}
        // Pulse30 ships in five languages: same list, order and drawn flags as the quiz
        options={PULSE_LANGS.filter(l => LANGS[l.code]).map(({ code, label }) => {
          const sub = (LANG_NAMES[S.lang] || LANG_NAMES.en)[code]
          return { value: code, label, lead: <LangFlag code={code} size={30} />, subtitle: sub !== label ? sub : null }
        })}
      />
      <Row icon={<SI.Scale />} title={t('Weight unit')} right={
        <Seg className="p30m-seg-in" label={t('Weight unit')}
          items={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]}
          value={S.unit} onChange={v => update(s => { s.unit = v })} />
      } />
    </div>
    <p className="p30m-foot">{t('Note: switching units only changes the label — logged numbers are not converted.')}</p>

    {/* ---------- during a workout ---------- */}
    <Sec className="p30-rise d3">{t('During a workout')}</Sec>
    <div className="p30m-group p30-rise d3">
      <PickRow icon={<QI.Timer30 size={26} />} title={t('Rest timer')} fmt={v => (v ? v + 's' : t('Off'))}
        value={S.restSec} onChange={v => update(s => { s.restSec = v })}
        options={[{ value: 0, label: t('Off') }, ...[60, 90, 120, 150, 180].map(v => ({ value: v, label: v + 's' }))]} />
      {/* Default for a rest-pause burst added live on a plain set — a planned exercise's own
          "Rest (s)" (in its Intensifier config) overrides this, same as the main rest timer
          is the fallback whenever an exercise has no progression rule of its own. */}
      {!simple && <PickRow icon={<SI.Bolt />} title={t('Rest-pause rest')} fmt={v => v + 's'}
        value={S.restPauseSec} onChange={v => update(s => { s.restPauseSec = v })}
        options={[10, 15, 20, 30].map(v => ({ value: v, label: v + 's' }))} />}
      {(wakeOK || !MOBILE) && (
        <Row className="p30m-sw-row" icon={<SI.ScreenOn />} title={t('Keep screen awake')}
          sub={wakeOK ? null : t('Not supported in this browser.')}
          right={<Switch checked={wakeOK && S.keepAwake !== false} disabled={!wakeOK}
            onChange={v => update(s => { s.keepAwake = v })} />} />
      )}
      <Row className="p30m-sw-row" icon={<SI.Sound />} title={t('Sounds')}
        right={<Switch checked={!!S.sound} onChange={v => update(s => { s.sound = v })} />} />
      {/* Two names for the same judgement, so the column asks in the scale you already think in.
          The (i) sits before the control — you read it on the way to the choice, not after it. */}
      {!simple && <Row className="p30m-stack" icon={<SI.Gauge />} title={t('Effort per set')} right={<>
        <button type="button" className="p30m-help" aria-label={t('What are RIR and RPE?')} onClick={effortHelpSheet}><Icon name="info" /></button>
        <Seg label={t('Effort per set')}
          items={[{ value: 'none', label: t('Off') }, { value: 'rir', label: t('RIR') }, { value: 'rpe', label: t('RPE') }]}
          value={effortOf(S)} onChange={v => update(s => { s.effort = v; delete s.showRir })} />
      </>} />}
    </div>
    {wakeOK && <p className="p30m-foot">{t('The screen stays on while a workout is running, so you don’t have to unlock your phone between sets.')}</p>}

    {(user || MOBILE) && <NotificationsCard S={S} update={update} toast={toast} />}

    {/* ---------- equipment ---------- */}
    {!simple && <EquipmentCard S={S} update={update} />}

    {/* ---------- appearance ---------- */}
    <Sec className="p30-rise d4">{t('Appearance')}</Sec>
    <div className="p30m-group p30-rise d4">
      {!simple && <Row className="p30m-stack" icon={<SI.Theme />} title={t('Theme')} right={
        <Seg label={t('Theme')}
          items={[
            { value: 'dark', icon: <Icon name="moon" />, label: t('Dark') },
            { value: 'light', icon: <Icon name="sun" />, label: t('Light') },
            { value: 'system', icon: <Icon name="gear" />, label: t('System') },
          ]}
          value={S.theme || 'dark'}
          onChange={v => update(s => { s.theme = v })}
        />
      } />}
      {/* Purely how the muscle map is drawn — nothing else in the app reads this. */}
      <Row className="p30m-stack" icon={<QI.ZoneArms size={26} />} title={t('Body diagram')} right={
        <Seg label={t('Body diagram')}
          items={[{ value: 'male', label: t('Male') }, { value: 'female', label: t('Female') }]}
          value={S.body === 'female' ? 'female' : 'male'}
          onChange={v => update(s => { s.body = v })}
        />
      } />
      {!simple && <Row className="p30m-stack" icon={<SI.Palette />} title={t('Accent color')} right={
        <div className="p30m-swatches">
          {Object.entries(ACCENTS).map(([k, c]) => (
            <button type="button" key={k} className={(S.accent || 'lime') === k ? 'on' : ''}
              style={{ background: c }} onClick={() => update(s => { s.accent = k })} aria-label={k} />
          ))}
        </div>
      } />}
    </div>
    {!(DEMO || MOBILE) && <p className="p30m-foot">{t('synced with your profile')}</p>}

    {/* ---------- data: fill it, bring things over, back it up, wipe it ---------- */}
    <Sec className="p30-rise d5">{t('Data')}</Sec>
    <div className="p30m-group p30-rise d5">
      {!simple && <Row icon={<SI.Starter />} title={t('Load starter plan (PPL)')} onClick={loadStarterPlan} />}
      {!simple && <Row icon={<SI.Swap />} title={t('Import from another app')}
        sub={t('FitNotes, Strong, Hevy — or body weight from Apple Health')}
        onClick={() => importRef.current.click()} />}
      <Row icon={<SI.TrayUp />} title={t('Import backup')} onClick={() => fileRef.current.click()} />
      <Row icon={<SI.TrayDown />} title={t('Export backup (JSON)')} onClick={doExport} />
      {MOBILE && <Row className="p30m-sw-row" icon={<Icon name="history" />} title={t('Auto-backup on changes')}
        sub={t('Saves a dated copy to the Documents folder after finishing a workout or editing a routine — point a sync app at it, or copy it out by hand.')}
        right={<Switch checked={!!S.autoBackup} onChange={v => update(s => { s.autoBackup = v })} />} />}
      <Row className="p30m-danger" icon={<SI.Trash />} title={simple ? tx('Apagar os meus dados') : t('Reset everything')} right={null} onClick={wipeAll} />
    </div>
    <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={doImport} />
    {/* Reset after reading so picking the same file twice still fires onChange. */}
    <input ref={importRef} type="file" accept=".csv,.xml,text/csv,text/xml" style={{ display: 'none' }}
      onChange={ev => { const f = ev.target.files[0]; if (f) importFromApp(f); ev.target.value = '' }} />

    {/* "Add to Home screen" makes no sense inside the native app */}
    {!MOBILE && <>
      <Sec className="p30-rise d6">{t('Tip')}</Sec>
      <div className="p30m-group p30-rise d6">
        <Row hot tone="acc" icon={<SI.PhoneAdd />}
          title={IS_ANDROID ? t('In Chrome: ⋮ menu → Add to Home screen') : t('In Safari: Share → Add to Home Screen')}
          sub={t('to install Pulse30 as a full-screen app.') + ' ' + (user ? t('Your data syncs with your profile — sign in anywhere to see it.') : t('Guest data stays on this device — export a backup now and then!'))} />
      </div>
    </>}

    {/* The version, at the bottom of Settings — which is where the support template has been
        telling people to look for it, and where it was not. On the phone build there is no
        address bar and no about box, so without this there is no way to tell which build you
        are running, or whether an update actually installed. */}
    <div className="p30m-ver">
      <b>Pulse30 v{__APP_VERSION__}</b>
      {t('based on openGym (AGPL v3)')} · <a href={SELLER.sourceUrl || REPO} target="_blank" rel="noopener">{t('Source code')}</a><br />
      {tx('dados dos exercícios')}: hasaneyldrm/exercises-dataset (MIT)<br />
      {tx('imagens e animações dos exercícios')} © <a href="https://gymvisual.com/" target="_blank" rel="noopener">Gym visual</a>
    </div>
  </div>
}

// The whole point is that the two scales are one judgement counted from opposite ends, and a
// paragraph is a bad way to say that — the conversion table shows it in one look. Reading down
// a column is the answer to "what do I put here", so the numbers get their own aligned columns.
const EFFORT_ROWS = [
  ['0', '10', 'Nothing left — went to failure'],
  ['1', '9', 'One more rep in the tank'],
  ['2', '8', 'Two more reps'],
  ['3', '7', 'Three more reps'],
  ['4+', '≤6', 'Easy — warm-up territory'],
]
// RIR 2 / RPE 8: the row a working set usually lands on — the anchor the others are read
// against. Not where the stepper starts; + walks up from the bottom of the scale.
const EFFORT_TYPICAL = 2

function effortHelpSheet() {
  useUI.getState().openSheet(close => <>
    <h3>{t('Effort per set')}</h3>
    <div className="muted small" style={{ lineHeight: 1.5 }}>
      {t('How hard a set was, logged next to weight and reps. Two scales for the same judgement, counted from opposite ends.')}
    </div>
    <div className="efftbl">
      <div className="r hd"><span className="n">{t('RIR')}</span><span className="n">{t('RPE')}</span><span className="f">{t('How it felt')}</span></div>
      {EFFORT_ROWS.map(([rir, rpe, feel], i) => (
        <div key={rir} className={'r' + (i === EFFORT_TYPICAL ? ' on' : '')}>
          <span className="n">{rir}</span><span className="n">{rpe}</span><span className="f">{t(feel)}</span>
        </div>
      ))}
    </div>
    <div className="dim small" style={{ lineHeight: 1.5, display: 'grid', gap: 8 }}>
      <div>{t('RIR counts the reps you left; RPE reads the same effort off a 10-point scale — so RPE ≈ 10 − RIR. Pick the one you already think in.')}</div>
      <div>{t('The highlighted row is where most working sets land. Sets you have already logged keep their own scale, and nothing else reads the value — progression and estimated 1RM are unaffected.')}</div>
    </div>
    <div style={{ height: 8 }} />
  </>)
}

function NotificationsCard({ S, update, toast }) {
  if (MOBILE) return <MobileReminderCard S={S} update={update} toast={toast} />
  return <PushCard S={S} update={update} toast={toast} />
}

// Mobile build: the reminder is a native local notification scheduled on planned weekdays —
// no push server involved. The schedule itself is (re)synced by the store on every persist;
// this card only owns the OS permission prompt when the switch turns on.
function MobileReminderCard({ S, update, toast }) {
  const setReminder = patch => update(s => { s.reminder = { ...(s.reminder || DEF.reminder), ...patch, tz: localTZ() } })
  const toggle = async () => {
    const on = !S.reminder?.on
    if (on) {
      const ok = await syncReminder({ ...S, reminder: { ...(S.reminder || DEF.reminder), on: true } }, true)
      if (!ok) { toast(t('Could not change notification settings')); return }
    }
    setReminder({ on })
  }
  return <>
    <Sec>{t('Notifications')}</Sec>
    <div className="p30m-group">
      <Row className="p30m-sw-row" icon={<QI.YearEnd size={26} />} title={t('Workout day reminder')}
        right={<Switch checked={!!S.reminder?.on} onChange={toggle} />} />
      {S.reminder?.on && (
        <Row icon={<SI.Clock />} title={t('Reminder time')} right={
          <input type="time" className="p30m-time" value={S.reminder?.time || DEF.reminder.time}
            onChange={e => setReminder({ time: e.target.value })} />
        } />
      )}
    </div>
    {S.reminder?.on && <p className="p30m-foot">{t('Reminds you at this time on days that have a routine planned.')}</p>}
  </>
}

function PushCard({ S, update, toast }) {
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const supported = pushSupported()

  useEffect(() => {
    if (!supported) return
    navigator.serviceWorker.ready.then(reg => reg.pushManager.getSubscription()).then(sub => setOn(!!sub)).catch(() => {})
  }, [supported])

  const toggle = async v => {
    setBusy(true)
    try {
      if (!v) { await disablePush(); setOn(false); toast(t('Notifications off')) }
      else { await enablePush(); setOn(true); toast(t('Notifications on')) }
    } catch (e) { toast(e.message || t('Could not change notification settings')) }
    setBusy(false)
  }
  const test = async () => {
    try { await sendTestPush(); toast(t('Test sent — should arrive any second')) }
    catch (e) { toast(e.message || t('Test failed')) }
  }

  if (!supported) return <>
    <Sec>{t('Notifications')}</Sec>
    <div className="p30m-group">
      <Row icon={<Icon name="bellSlash" />} title={t('Not supported in this browser.')} />
    </div>
  </>

  return <>
    <Sec>{t('Notifications')}</Sec>
    <div className="p30m-group">
      <Row className="p30m-sw-row" icon={<SI.Bell />} title={t('Push notifications')} sub={t('Rest-timer alerts, even if Pulse30 is closed.')}
        right={<Switch checked={on} disabled={busy} onChange={toggle} />} />
      {on && (
        <Row className="p30m-sw-row" icon={<QI.YearEnd size={26} />} title={t('Workout day reminder')}
          right={<Switch checked={!!S.reminder?.on} onChange={() => update(s => { s.reminder = { ...(s.reminder || DEF.reminder), on: !s.reminder?.on, tz: localTZ() } })} />} />
      )}
      {on && S.reminder?.on && (
        <Row icon={<SI.Clock />} title={t('Reminder time')} right={
          <input type="time" className="p30m-time" value={S.reminder?.time || DEF.reminder.time}
            onChange={e => update(s => { s.reminder = { ...(s.reminder || DEF.reminder), time: e.target.value, tz: localTZ() } })} />
        } />
      )}
    </div>
    {on && S.reminder?.on && <p className="p30m-foot">
      {t("Only sent on days you have a routine planned and haven't logged a workout yet.") +
        (S.reminder?.tz ? ' ' + t('Timezone: {0} (auto-detected, updates if you travel).', S.reminder.tz) : '')}
    </p>}
    {on && <button type="button" className="p30m-test-btn" onClick={test}><Icon name="bell" />{t('Send test notification')}</button>}
  </>
}

// Equipment profiles ("Home", "Gym", ...) — each an id/name/eq-list; the active one filters
// the Library, exercise picker, and flags routine entries that need something outside it
// (see lib/equipment.js). Purely local/synced state — no server changes needed.
function EquipmentCard({ S, update }) {
  const profiles = S.equipProfiles || []
  const remove = p => confirmSheet({
    title: t('Delete profile?'), message: t('"{0}" and its equipment list will be removed.', p.name),
    confirmText: t('Delete'), danger: true,
    onConfirm: () => update(s => {
      s.equipProfiles = (s.equipProfiles || []).filter(x => x.id !== p.id)
      if (s.activeEquipId === p.id) s.activeEquipId = (s.equipProfiles[0] && s.equipProfiles[0].id) || null
    }),
  })
  return <>
    <Sec>{t('Equipment')}</Sec>
    <div className="p30m-group">
      {profiles.length > 0 && <Row className="p30m-sw-row" icon={<SI.Filter />} title={t('Filter by equipment')}
        right={<Switch checked={!!S.equipFilterOn} onChange={v => update(s => { s.equipFilterOn = v })} />} />}
      {profiles.length > 0 && <PickRow icon={<Icon name="list" />} title={t('Active profile')}
        value={S.activeEquipId || ''} onChange={v => update(s => { s.activeEquipId = v })}
        options={profiles.map(p => ({ value: p.id, label: p.name }))} />}
      {profiles.map(p => (
        // The row opens the profile; the bin sits beside it (not inside), so no button nests in a button.
        <div key={p.id} className="p30m-eqrow">
          <Row style={{ flex: 1, minWidth: 0 }} icon={<SI.Dumbbell />} title={p.name}
            sub={t('{0} equipment types', p.equipment.length)}
            onClick={() => equipmentProfileSheet(p)} />
          <button type="button" className="p30m-iconbtn-sm" aria-label={t('Delete')} onClick={() => remove(p)}><Icon name="trash" /></button>
        </div>
      ))}
      <Row tone="acc" icon={<Icon name="plus" />} title={t('Add equipment profile')} onClick={() => equipmentProfileSheet(null)} />
    </div>
    <p className="p30m-foot">{t('Filters the exercise library and picker, and flags routine exercises that need something you don’t have in the active profile.')}</p>
  </>
}

// Lets the mobile app's "connect to my server" mode (lib/remote.js) authenticate without a
// WebAuthn ceremony of its own — the code is minted here, from an already signed-in session,
// and redeemed by the app for a bearer token. See /api/pair/create in api/server.js.
function PairSheet({ close }) {
  const [code, setCode] = useState(null)
  const [err, setErr] = useState(null)
  useEffect(() => { api('/api/pair/create', { method: 'POST', body: '{}' }).then(r => setCode(r.code)).catch(e => setErr(e.message || t('Could not generate a code'))) }, [])
  return <>
    <h3>{t('Pair the mobile app')}</h3>
    <div className="muted small" style={{ marginBottom: 14 }}>
      {t('On the openGym app, choose “Connect to my server”, then enter this address and the code below. It expires in 5 minutes.')}
    </div>
    {err ? <div className="dim small">{err}</div> : (
      <div className="card" style={{ textAlign: 'center', fontSize: 30, fontWeight: 700, letterSpacing: '.16em', padding: '18px 0' }}>
        {code || '········'}
      </div>
    )}
    <div style={{ height: 12 }} />
    <Button onClick={close}>{t('Done')}</Button>
  </>
}

// The same registration as the sign-in screen's, reached from Settings instead. It asks for
// the invite code on the same terms: an invite-only instance rejects a registration without
// one, so a form that cannot collect it is a form that cannot succeed.
function RegisterInline({ close, setUser, pushState, pullState, toast }) {
  const nameRef = useRef(null)
  const [code, setCode] = useState('')
  const [inviteOnly, setInviteOnly] = useState(false)
  useEffect(() => { api('/api/config').then(c => setInviteOnly(!!c.invite_only)).catch(() => {}) }, [])
  const go = async () => {
    const n = (nameRef.current.value || '').trim()
    if (!n) { toast(t('Enter a name')); return }
    if (inviteOnly && !code.trim()) { toast(t('An invite code is required')); return }
    try {
      const u = await passkeyRegister(n, code.trim()); setUser(u); close()
      if (hasData(useStore.getState().S)) { await pushState(); toast(t('Profile created — data moved into it')) }
      else { await pullState(); toast(t('Welcome, {0}', u.name)) }
    } catch (e) { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') toast(e.message || t('Registration failed')) }
  }
  return <>
    <h3>{t('Create your profile')}</h3>
    <div className="muted small" style={{ marginBottom: 14 }}>{t('Pick a name, then confirm with your device.')}</div>
    <TextField ref={nameRef} placeholder={t('Your name')} maxLength={40} />
    {inviteOnly && <>
      <div style={{ height: 10 }} />
      <input className="input" placeholder={t('Invite code')} maxLength={40} value={code}
        onChange={e => setCode(e.target.value.toUpperCase())} style={{ letterSpacing: '.14em', fontWeight: 600, textAlign: 'center' }} />
      <div className="dim small" style={{ marginTop: 6 }}>{t('This app is invite-only — enter the code you were given.')}</div>
    </>}
    <div style={{ height: 12 }} /><Button variant="primary" onClick={go}>{t('Create passkey')}</Button>
  </>
}
