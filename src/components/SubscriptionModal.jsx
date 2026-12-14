import { Fragment, useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { openBillingPortal } from '../lib/billing.js'
import { fmtEur as fmtEurLang } from '../lib/pricing.js'
import { tx, appLang } from '../lib/appText.js'
import Icon from './Icon.jsx'
import { Card, Cta, Eyebrow, Pill, Sparkle, Tile } from './P30.jsx'
import '../styles/screen-more.css'

const DATE_LOCALES = { en: 'en-GB', fr: 'fr-FR', pl: 'pl-PL', es: 'es-ES' }
const fmtDate = iso => (iso ? new Date(iso).toLocaleDateString(DATE_LOCALES[appLang().slice(0, 2)] || 'pt-PT', { day: '2-digit', month: 'long', year: 'numeric' }) : '—')
const fmtEur = n => fmtEurLang(Number(n || 0), appLang().slice(0, 2))
// "9,90 € a 12 de janeiro de 2027": the bare "{0} a {1}" is too generic to be a shared key.
const CHARGE_ON = { en: '{0} on {1}', fr: '{0} le {1}', pl: '{0}, {1}', es: '{0} el {1}' }
const chargeOn = (amount, date) => (CHARGE_ON[appLang().slice(0, 2)] || '{0} a {1}').replace('{0}', amount).replace('{1}', date)
// Fills {0}, {1}… of a translated sentence with React nodes (bold words).
const rich = (str, ...nodes) => str.split(/\{(\d+)\}/).map((part, i) => (i % 2 ? <Fragment key={i}>{nodes[+part]}</Fragment> : part))

// Bank card with a shield, drawn in ink on the orange tile.
const CardShield = () => (
  <svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M17.5 24.5H6.5a3 3 0 0 1-3-3v-12a3 3 0 0 1 3-3h19a3 3 0 0 1 3 3v4" />
    <path d="M3.5 11.6h25" strokeWidth="2.8" />
    <path d="M24 16.2l5 2v3.4c0 3-2.1 5.2-5 6.2-2.9-1-5-3.2-5-6.2v-3.4z" />
    <path d="m21.9 21.7 1.5 1.5 2.8-3" strokeWidth="2" />
  </svg>
)
// Status → pill colour (green only for a paying/active plan)
const STATUS_TONE = { subscribed: 'ok', active: 'ok', trial_active: 'acc' }

// "Gerir subscrição": native centered <dialog>, live state from Stripe, 1-click Monthly ⇄ Annual
// upgrade/switch, Stripe Billing Portal for invoices/cards, and real cancellation at period end.
export default function SubscriptionModal({ open, onClose }) {
  const navigate = useNavigate()
  const dlgRef = useRef(null)
  const sub = useStore(s => s.S.subscription)
  const refreshAccess = useStore(s => s.refreshAccess)
  const changeSubscription = useStore(s => s.changeSubscription)
  const [loading, setLoading] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [confirmSwitch, setConfirmSwitch] = useState(null)   // 'annual' | 'monthly' | null
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const dlg = dlgRef.current
    if (!dlg) return
    let unbind = () => {}
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false
      const outside = e => {
        const r = dlg.getBoundingClientRect()
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
      }
      const onDown = e => { pressedOutside = outside(e) }
      const onUp = e => { if (pressedOutside && outside(e)) dlg.close() }
      dlg.addEventListener('pointerdown', onDown)
      dlg.addEventListener('pointerup', onUp)
      unbind = () => { dlg.removeEventListener('pointerdown', onDown); dlg.removeEventListener('pointerup', onUp) }
    }
    if (open && !dlg.open) { dlg.showModal(); dlg.focus({ preventScroll: true }) }
    else if (!open && dlg.open) dlg.close()
    return unbind
  }, [open])

  useEffect(() => {
    if (open) { setFeedback(''); setError(''); setConfirming(false); setConfirmSwitch(null); refreshAccess() }
  }, [open, refreshAccess])

  const run = async (action, okMsg, extra) => {
    setLoading(true); setError('')
    try {
      await changeSubscription(action, extra)
      setFeedback(okMsg)
      setConfirming(false)
      setConfirmSwitch(null)
    } catch (e) {
      setError(e.status === 0 ? tx('Sem ligação à internet. Tenta outra vez.') : tx('Não foi possível alterar a subscrição. Tenta outra vez.'))
    } finally {
      setLoading(false)
    }
  }

  const handlePortal = async () => {
    setLoading(true); setError('')
    try {
      const url = await openBillingPortal()
      window.location.href = url
    } catch (e) {
      setError(
        e.message === 'portal_not_configured'
          ? tx('O portal de faturas ainda não está ativo na Stripe. Contacta o suporte para receber a fatura.')
          : e.status === 0
            ? tx('Sem ligação à internet. Tenta outra vez.')
            : tx('Não foi possível abrir o portal de faturação.')
      )
      setLoading(false)
    }
  }

  const isVipPass = !!sub?.is_vip_pass
  const isTrial = sub?.status === 'trial_active'
  const ending = !!sub?.cancel_at_period_end
  const active = !!sub?.has_access
  const isMonthly = sub?.plan_type === 'monthly'
  const isQuarterly = sub?.plan_type === 'quarterly'
  const planLabel = isVipPass ? (sub.vip_label || tx('Passe VIP Grátis')) : isMonthly ? tx('Mensal') : isQuarterly ? tx('Trimestral (12 semanas)') : tx('Anual')
  const statusLabel = !sub ? tx('Sem subscrição')
    : !active ? tx('Inativa')
    : isVipPass ? tx('Passe VIP grátis até {0}', fmtDate(sub.access_until))
    : ending ? tx('Cancelada — acesso até {0}', fmtDate(sub.access_until))
    : isTrial ? tx('Período de teste até {0}', fmtDate(sub.trial_ends_at))
    : tx('Ativa')
  const recurring = fmtEur(sub?.recurring_amount)
  const pricePer = isQuarterly ? tx('{0}/3 meses', recurring) : sub?.billing_interval === 'month' ? tx('{0}/mês', recurring) : tx('{0}/ano', recurring)

  const statusTone = !sub || !active ? 'muted' : ending ? 'muted' : isVipPass ? 'ok' : (STATUS_TONE[sub.status] || 'ok')

  return (
    <dialog
      ref={dlgRef}
      className="crm-native-dialog p30m-dlg"
      aria-labelledby="sub-modal-title"
      closedby="any"
      tabIndex={-1}
      onClose={onClose}
    >
      <header className="p30m-dlg-head">
        <Tile tone="solid"><CardShield /></Tile>
        <div className="p30m-dlg-titles">
          <Eyebrow>{tx('Pulse30 — Desafio 30 Dias')}</Eyebrow>
          <h3 id="sub-modal-title" className="p30m-dlg-title">{tx('Gerir subscrição')}</h3>
        </div>
        <button type="button" className="p30-iconbtn p30m-close" onClick={onClose} aria-label={tx('Fechar')}>
          <Icon name="xmark" />
        </button>
      </header>

      <div className="crm-modal-body p30m-dlg-body">
        {feedback && <div className="p30m-note is-ok" role="status"><Icon name="checkCircle" /><span>{feedback}</span></div>}
        {error && <div className="p30m-note is-err" role="alert"><Icon name="warning" /><span>{error}</span></div>}

        {sub ? (
          <Card className="p30m-kv">
            <div><span>{tx('Estado')}</span><Pill tone={statusTone}>{statusLabel}</Pill></div>
            <div><span>{tx('Plano')}</span><strong>{planLabel}{!isVipPass && ` — ${pricePer}`}</strong></div>
            <div>
              <span>{tx('Próxima cobrança')}</span>
              <span>{active && !ending && !isVipPass && sub.next_billing_date ? chargeOn(recurring, fmtDate(sub.next_billing_date)) : tx('Nenhuma')}</span>
            </div>
            {sub.email && <div><span>{tx('E-mail')}</span><span className="is-mail">{sub.email}</span></div>}
          </Card>
        ) : (
          <p className="p30m-up-txt" style={{ margin: 0 }}>{tx('Não encontrámos uma subscrição neste dispositivo.')}</p>
        )}

        {/* 1-Click Self-Service Upgrade Card (Monthly -> Annual) */}
        {sub && active && isMonthly && !isVipPass && !confirming && (
          <Card hot>
            <div className="p30m-up-head">
              <Eyebrow tone="acc" icon={<Sparkle size={12} />}>{tx('Upgrade recomendado')}</Eyebrow>
              <Pill tone="solid">{tx('POUPA 66%')}</Pill>
            </div>
            <p className="p30m-up-txt">
              {rich(tx('Passa para o {0} em vez de 118,80 €/ano no mensal.'), <strong>{tx('Plano Anual (39,90 €/ano · 0,11 €/dia)')}</strong>)}
              {' '}{isTrial ? tx('O teu teste mantém-se intacto.') : tx('O saldo dos dias restantes deste mês é creditado automaticamente.')}
            </p>
            {confirmSwitch === 'annual' ? (
              <div className="p30m-confirm-box">
                <Cta icon={<Icon name="check" />}
                  onClick={() => run('change_plan', tx('Upgrade concluído! O teu plano agora é Anual (39,90 €/ano).'), { plan: 'annual' })}
                  disabled={loading}>
                  {loading ? tx('A atualizar…') : tx('Confirmar upgrade')}
                </Cta>
                <button type="button" className="p30m-link" onClick={() => setConfirmSwitch(null)} disabled={loading}>
                  {tx('Cancelar')}
                </button>
              </div>
            ) : (
              <Cta onClick={() => setConfirmSwitch('annual')} disabled={loading}>
                {tx('Fazer upgrade para Anual (39,90 €/ano)')}
              </Cta>
            )}
          </Card>
        )}

        <div className="p30m-note">
          <Icon name="info" />
          <span>
            {isVipPass
              ? tx('Este acesso é um Passe VIP gratuito — não existe nenhum cartão associado nem renovação automática.')
              : ending
                ? tx('A renovação está desligada. Não haverá mais cobranças e mantens o acesso até à data indicada.')
                : tx('O teu plano renova automaticamente na data indicada acima.')}
          </span>
        </div>

        <div className="p30m-confirm-box">
          {sub && active && !isVipPass && !confirming && (
            <button type="button" className="p30m-btn2" style={{ marginTop: 0 }} onClick={handlePortal} disabled={loading}>
              <Icon name="link" /> {tx('Faturas e cartão de pagamento')}
            </button>
          )}

          {sub && active && !isMonthly && !isVipPass && !ending && !confirming && (
            confirmSwitch === 'monthly' ? (
              <Card flat className="p30m-confirm-box">
                <p className="p30m-confirm-q">
                  {rich(tx('Mudar para {0} na próxima renovação?'), <strong>{tx('Mensal (9,90 €/mês)')}</strong>)}
                </p>
                <div className="p30m-pair">
                  <button type="button" className="p30m-btn-danger"
                    onClick={() => run('change_plan', tx('Plano alterado para Mensal (9,90 €/mês) na próxima renovação.'), { plan: 'monthly' })}
                    disabled={loading}>
                    {loading ? tx('A guardar…') : tx('Confirmar Mensal')}
                  </button>
                  <Cta onClick={() => setConfirmSwitch(null)} disabled={loading}>
                    {tx('Manter Anual')}
                  </Cta>
                </div>
              </Card>
            ) : (
              <button type="button" className="p30m-link" onClick={() => setConfirmSwitch('monthly')} disabled={loading}>
                {tx('Trocar para plano Mensal (9,90 €/mês)')}
              </button>
            )
          )}

          {sub && active && !isVipPass && !ending && !confirming && (
            <button type="button" className="p30m-link is-dim" onClick={() => setConfirming(true)} disabled={loading}>
              {tx('Cancelar subscrição')}
            </button>
          )}
          {confirming && (
            <Card flat className="p30m-confirm-box">
              <p className="p30m-confirm-q">
                {tx('Confirmas o cancelamento? Mantens o acesso até {0}.', fmtDate(isTrial ? sub.trial_ends_at : sub.next_billing_date))}
              </p>
              <button type="button" className="p30m-btn-danger" onClick={() => run('cancel', tx('Subscrição cancelada. Não haverá mais cobranças.'))} disabled={loading}>
                {loading ? tx('A cancelar…') : tx('Sim, cancelar')}
              </button>
              <Cta autoFocus onClick={() => setConfirming(false)} disabled={loading}>
                {tx('Manter a subscrição')}
              </Cta>
            </Card>
          )}
          {sub && active && !isVipPass && ending && (
            <Cta icon={<Icon name="shield" />} onClick={() => run('resume', tx('Renovação reativada.'))} disabled={loading}>
              {tx('Retomar subscrição')}
            </Cta>
          )}
          {(!sub || !active) && (
            <Cta icon={<Icon name="shield" />} onClick={() => { onClose(); navigate('/entrar') }}>
              {tx('Reativar acesso')}
            </Cta>
          )}
        </div>
      </div>
    </dialog>
  )
}
