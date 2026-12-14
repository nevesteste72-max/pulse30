// Owner login for the Pulse30 CRM: one code, ADMIN_KEY on Vercel, chosen by the owner.
// The right code leaves a 7-day session on this device; the code itself is never stored.
import { useState } from 'react'
import { Lock, KeyRound, Eye, EyeOff } from 'lucide-react'
import { loginWithKey } from '../lib/crmService.js'

const ERRORS = {
  wrong_key: 'Código errado.',
  admin_not_configured: 'O código do CRM ainda não está definido na Vercel.',
  offline: 'Sem ligação à internet. Tenta outra vez.'
}
const errorText = e => ERRORS[e?.message] || (typeof e === 'string' && e ? e : 'Não deu para entrar. Tenta outra vez.')

const card = { width: '100%', maxWidth: 380, background: '#fff', border: '1px solid #E2E8F0', borderRadius: 18, padding: '26px 22px', boxShadow: '0 12px 32px rgba(15,23,42,0.07)' }
const input = { flex: 1, minWidth: 0, boxSizing: 'border-box', padding: '12px 13px', border: 0, outline: 'none', fontSize: 16, background: 'transparent', color: '#0F172A' }

export default function CRMLogin({ onLoggedIn, initialError = '' }) {
  const [code, setCode] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(initialError ? errorText(initialError) : '')

  const enter = async e => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      await loginWithKey(code.trim())
      setCode('')
      onLoggedIn()
    } catch (err) {
      setError(errorText(err))
    } finally { setBusy(false) }
  }

  return (
    <div className="crm-root-view vfade" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100dvh', padding: 16, boxSizing: 'border-box' }}>
      <form onSubmit={enter} style={card}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <span style={{ width: 34, height: 34, borderRadius: 10, background: '#ECFDF5', display: 'grid', placeItems: 'center' }}>
            <Lock size={17} color="#047857" />
          </span>
          <strong style={{ fontSize: 18, color: '#0F172A' }}>Entrar no CRM</strong>
        </div>
        <p style={{ margin: '0 0 18px', fontSize: 14, color: '#64748B' }}>Só para o dono do Pulse30.</p>

        <label htmlFor="crm-admin-key" style={{ fontSize: 13, color: '#475569', fontWeight: 600 }}>Código do CRM</label>
        <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #CBD5E1', borderRadius: 11, margin: '6px 0 14px', background: '#fff' }}>
          <input id="crm-admin-key" type={show ? 'text' : 'password'} autoComplete="current-password" autoCapitalize="off" autoCorrect="off"
            spellCheck={false} required value={code} onChange={e => setCode(e.target.value)} style={input} />
          <button type="button" onClick={() => setShow(v => !v)} aria-label={show ? 'Esconder o código' : 'Mostrar o código'}
            style={{ background: 'none', border: 0, padding: '0 12px', height: 44, cursor: 'pointer', color: '#64748B', display: 'grid', placeItems: 'center' }}>
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        <button type="submit" className="crm-btn primary" style={{ width: '100%', justifyContent: 'center', minHeight: 46 }} disabled={busy || !code.trim()}>
          <KeyRound size={15} /> {busy ? 'A verificar…' : 'Entrar'}
        </button>

        {error && <p role="alert" style={{ color: '#B91C1C', fontSize: 13, margin: '12px 0 0' }}>{error}</p>}

        <p style={{ borderTop: '1px solid #E2E8F0', marginTop: 18, paddingTop: 14, fontSize: 12, color: '#64748B', marginBottom: 0 }}>
          Ficas com a sessão aberta 7 dias neste aparelho. Se mudares o código na Vercel, todos os aparelhos saem.
        </p>
      </form>
    </div>
  )
}
