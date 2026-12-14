import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { webauthnOK, passkeyLogin, passkeyRegister, BIO } from '../lib/api.js'
import { hasData } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { tx } from '../lib/appText.js'
import { DEMO, REPO } from '../lib/demo.js'
import { guestAllowed } from '../lib/guest.js'
import { useState, useRef, useEffect } from 'react'
import Icon from '../components/Icon.jsx'
import { Button } from '../components/ui.jsx'
import { Flame, Mail } from 'lucide-react'

function EmailAuthSheet({ close }) {
  const { loginWithEmail, pushState } = useStore()
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const ref = useRef(null)

  useEffect(() => { setTimeout(() => ref.current?.focus(), 250) }, [])

  const go = async () => {
    const em = email.trim().toLowerCase()
    if (!em || !em.includes('@')) {
      useUI.getState().toast('Insira um e-mail válido')
      return
    }
    setLoading(true)
    try {
      const u = await loginWithEmail(em, name.trim())
      close()
      if (hasData(useStore.getState().S)) {
        await pushState()
        useUI.getState().toast(tx('Conta conectada: {0} — Dados sincronizados!', u.name || em))
      } else {
        useUI.getState().toast(tx('Bem-vindo de volta, {0}!', u.name || em))
      }
    } catch (e) {
      useUI.getState().toast(e.message || 'Erro ao entrar com e-mail')
    } finally {
      setLoading(false)
    }
  }

  return <>
    <h3>Entrar ou Criar Conta</h3>
    <div className="muted small" style={{ marginBottom: 14 }}>
      Digite o seu e-mail para sincronizar todos os seus treinos, planos e exercícios salvos.
    </div>
    <input
      ref={ref}
      type="email"
      className="input"
      placeholder="Seu e-mail (ex: ana@gmail.com)"
      value={email}
      onChange={e => setEmail(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter') go() }}
    />
    <div style={{ height: 10 }} />
    <input
      type="text"
      className="input"
      placeholder="Seu nome (opcional)"
      value={name}
      onChange={e => setName(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter') go() }}
    />
    <div style={{ height: 14 }} />
    <Button variant="primary" onClick={go} disabled={loading}>
      {loading ? 'A sincronizar...' : 'Entrar e Sincronizar'}
    </Button>
  </>
}

function RegisterSheet({ close }) {
  const { setUser, pushState, pullState, loadConfig } = useStore()
  const config = useStore(s => s.config)
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const inviteOnly = !!config?.invite_only
  const ref = useRef(null)
  useEffect(() => { setTimeout(() => ref.current?.focus(), 250) }, [])
  // Boot already fetched this; retry here only if that attempt failed, so the invite field still
  // appears on an instance whose config arrived late rather than never.
  useEffect(() => { loadConfig() }, [loadConfig])
  const go = async () => {
    const n = name.trim()
    if (!n) { useUI.getState().toast(t('Enter a name')); return }
    if (inviteOnly && !code.trim()) { useUI.getState().toast(t('An invite code is required')); return }
    try {
      const u = await passkeyRegister(n, code.trim())
      setUser(u); close()
      if (hasData(useStore.getState().S)) { await pushState(); useUI.getState().toast(t('Profile created — data from this device moved into it')) }
      else { await pullState(); useUI.getState().toast(t('Welcome, {0}', u.name)) }
    } catch (e) { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') useUI.getState().toast(e.message || t('Registration failed')) }
  }
  return <>
    <h3>{t('Create your profile')}</h3>
    <div className="muted small" style={{ marginBottom: 14 }}>{t('Pick a name, then confirm with {0}. The passkey is saved in your device — no password needed.', BIO)}</div>
    <input ref={ref} className="input" placeholder={t('Your name')} maxLength={40} value={name} onChange={e => setName(e.target.value)} />
    {inviteOnly && <>
      <div style={{ height: 10 }} />
      <input className="input" placeholder={t('Invite code')} maxLength={40} value={code}
        onChange={e => setCode(e.target.value.toUpperCase())} style={{ letterSpacing: '.14em', fontWeight: 600, textAlign: 'center' }} />
      <div className="dim small" style={{ marginTop: 6 }}>{t('This app is invite-only — enter the code you were given.')}</div>
    </>}
    <div style={{ height: 12 }} />
    <Button variant="primary" onClick={go}>{t('Create passkey')}</Button>
  </>
}

export default function Login() {
  const { setUser, pullState, setGuest } = useStore()
  const config = useStore(s => s.config)
  const canGuest = guestAllowed(config)
  const signIn = async () => {
    try { const u = await passkeyLogin(); setUser(u); await pullState(); useUI.getState().toast(t('Welcome back, {0}', u.name)) }
    catch (e) { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') useUI.getState().toast(e.message || t('Sign-in failed')) }
  }
  const head = <>
    <div style={{ fontSize: 54, display: 'flex', justifyContent: 'center', color: 'var(--acc)' }}><Icon name="dumbbell" /></div>
    <h1 style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-.028em', margin: '10px 0 4px' }}>openGym</h1>
  </>
  const wrap = { display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: '78vh', textAlign: 'center' }

  // Demo build: no backend to sign in against — the only way in is the local guest profile.
  if (DEMO) return (
    <div className="narrow" style={wrap}>
      {head}
      <div className="muted" style={{ marginBottom: 30 }}>{t('Live demo — everything stays in this browser.')}</div>
      <Button variant="primary" icon="sparkles" onClick={() => setGuest(true)}>{t('Start the demo')}</Button>
      <div className="card small muted" style={{ textAlign: 'left', marginTop: 16 }}>
        {t('This demo runs entirely in your browser on example data — nothing is sent anywhere. Passkey sign-in and sync across your devices come with the openGym server, which you get by self-hosting it.')}
      </div>
      <div className="dim small" style={{ marginTop: 22, lineHeight: 1.6 }}>
        <a href={REPO} target="_blank" rel="noopener">{t('Self-host it in a minute →')}</a>
      </div>
    </div>
  )

  return (
    <div className="narrow" style={wrap}>
      {head}
      <div className="muted" style={{ marginBottom: 24 }}>{t('Your workouts. Your weights. Your profile.')}</div>

      {/* High-Impact Quiz Launcher */}
      <div style={{ marginBottom: 20 }}>
        <button
          className="quiz-btn-primary"
          style={{ margin: 0, background: '#FF6A1F', color: '#FFFFFF', fontSize: 15, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 4px 16px rgba(255, 106, 31, 0.455)' }}
          onClick={() => { window.location.hash = '#/quiz' }}
        >
          <Flame size={18} color="#FF8A45" /> Iniciar Quiz & Montar Meu Plano Pulse30
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0', color: 'var(--label-4)' }}>
        <div style={{ height: 1, flex: 1, background: 'var(--sep)' }} />
        <span style={{ fontSize: 11, fontWeight: 600 }}>OU ACESSE SUA CONTA</span>
        <div style={{ height: 1, flex: 1, background: 'var(--sep)' }} />
      </div>

      <Button
        variant="primary"
        icon="person"
        onClick={() => useUI.getState().openSheet(close => <EmailAuthSheet close={close} />)}
        style={{ marginBottom: 10 }}
      >
        Entrar com E-mail
      </Button>

      {webauthnOK() && (
        <>
          <Button icon="lock" onClick={signIn} style={{ marginBottom: 10 }}>
            {t('Sign in with passkey')}
          </Button>
          <Button icon="sparkles" onClick={() => useUI.getState().openSheet(close => <RegisterSheet close={close} />)}>
            {t('Create new profile')}
          </Button>
        </>
      )}

      {canGuest && (
        <div style={{ marginTop: 12 }}>
          <Button variant="ghost" className="dim" onClick={() => setGuest(true)}>
            {t('Continue without account')}
          </Button>
        </div>
      )}

      <div className="dim small" style={{ marginTop: 26, lineHeight: 1.5 }}>
        Cada conta mantém o seu próprio plano de 30 dias, rotinas personalizadas e histórico de evolução salvo em segurança.
      </div>
    </div>
  )
}
