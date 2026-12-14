import { Fragment, useEffect, useState, useRef } from 'react'
import { Copy, Check, Send } from 'lucide-react'
import { fetchMyReferral } from '../lib/billing.js'
import { fmtEur as fmtEurLang } from '../lib/pricing.js'
import { tx, appLang } from '../lib/appText.js'
import Icon from './Icon.jsx'
import { Bar, Card, Cta, Eyebrow, Row, Sparkle, Stat, Tile } from './P30.jsx'
import '../styles/screen-more.css'

const ACC = '#FF6A1F'
const svgProps = { viewBox: '0 0 32 32', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false }
// gift box, drawn in ink on the orange tile
const GiftInk = () => (
  <svg width="30" height="30" {...svgProps}>
    <rect x="5" y="13" width="22" height="14.5" rx="2.4" />
    <rect x="3.8" y="8.8" width="24.4" height="5" rx="1.6" />
    <path d="M16 8.8v18.7" strokeWidth="3" />
    <path d="M16 8.6c-1.6-3.9-7-4.9-7-1.8 0 1.7 3.4 1.8 7 1.8zM16 8.6c1.6-3.9 7-4.9 7-1.8 0 1.7-3.4 1.8-7 1.8z" />
  </svg>
)
// a friend with an orange "+15 days" ticket
const FriendTicket = () => (
  <svg width="26" height="26" {...svgProps} strokeWidth="2">
    <circle cx="11" cy="9.5" r="4.2" />
    <path d="M3.5 26.5a7.5 7.5 0 0 1 15 0" />
    <rect x="18" y="13" width="11" height="8" rx="2" fill={ACC} stroke="none" />
    <path d="M23.5 15.2v3.6M21.7 17h3.6" stroke="#1A0C03" strokeWidth="1.8" />
  </svg>
)
// a coin with the euro sign: your credit
const Coin = () => (
  <svg width="26" height="26" {...svgProps} strokeWidth="2">
    <circle cx="16" cy="16" r="11.5" />
    <circle cx="16" cy="16" r="7.6" fill={ACC} stroke="none" />
    <path d="M19 12.6a4 4 0 1 0 0 6.8M11.4 15h5.2M11.4 17.4h5.2" stroke="#1A0C03" strokeWidth="1.8" />
  </svg>
)

const fmtEur = n => fmtEurLang(Number(n || 0), appLang().slice(0, 2))
// Fills {0}, {1}… of a translated sentence with React nodes (bold words).
const rich = (str, ...nodes) => str.split(/\{(\d+)\}/).map((part, i) => (i % 2 ? <Fragment key={i}>{nodes[+part]}</Fragment> : part))

// "Convida & Ganha": subscriber referral & revenue-share credit loop.
// Friend gets 15 days free (€0 today); referrer earns 5,00 € Stripe invoice credit per friend
// (2 friends = 1 free month · 8 friends = 1 free year).
export default function ReferralModal({ open, onClose }) {
  const dlgRef = useRef(null)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const dlg = dlgRef.current
    if (!dlg) return
    if (open && !dlg.open) { dlg.showModal(); dlg.focus({ preventScroll: true }) }
    else if (!open && dlg.open) dlg.close()
  }, [open])

  useEffect(() => {
    if (!open) return
    setLoading(true); setError(''); setCopied(false)
    fetchMyReferral()
      .then(d => setData(d))
      .catch(e => {
        setError(
          e.status === 401 || e.status === 402
            ? tx('Ativa primeiro a tua subscrição Pulse30 para gerar o teu link pessoal de convite.')
            : e.status === 0
              ? tx('Sem ligação à internet. Tenta outra vez.')
              : tx('Não foi possível carregar o teu link de convite agora.')
        )
      })
      .finally(() => setLoading(false))
  }, [open])

  const shareText = data
    ? tx('Estou a fazer o Desafio 30 Dias do Pulse30 em casa (15 min/dia, sem equipamento) e consegui um convite de {0} dias grátis para ti! Experimenta aqui: {1}', data.friendTrialDays, data.shareUrl)
    : ''

  const handleCopy = () => {
    if (!data?.shareUrl) return
    navigator.clipboard?.writeText(data.shareUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  const handleWhatsApp = () => {
    if (!data?.shareUrl) return
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener')
  }

  const count = data?.referralsCount || 0
  const towardMonth = Math.min(2, count % 2 || (count > 0 && count % 2 === 0 ? 2 : 0))
  const monthPct = Math.round((towardMonth / 2) * 100)

  return (
    <dialog
      ref={dlgRef}
      className="crm-native-dialog p30m-dlg"
      aria-labelledby="ref-modal-title"
      closedby="any"
      tabIndex={-1}
      onClose={onClose}
    >
      <header className="p30m-dlg-head">
        <Tile tone="solid"><GiftInk /></Tile>
        <div className="p30m-dlg-titles">
          <Eyebrow tone="acc">{tx('Dá 15 dias grátis · Recebe 5,00 € por amigo')}</Eyebrow>
          <h3 id="ref-modal-title" className="p30m-dlg-title">{tx('Convida & Ganha')}</h3>
        </div>
        <button type="button" className="p30-iconbtn p30m-close" onClick={onClose} aria-label={tx('Fechar')}>
          <Icon name="xmark" />
        </button>
      </header>

      <div className="crm-modal-body p30m-dlg-body">
        {loading && (
          <div className="p30m-loading" role="status">
            <svg className="p30m-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
              <path d="M12 3a9 9 0 1 1-9 9" />
            </svg>
            <span>{tx('A preparar o teu link pessoal…')}</span>
          </div>
        )}

        {error && !loading && (
          <div className="p30m-note is-err" role="alert"><Icon name="warning" /><span>{error}</span></div>
        )}

        {data && !loading && (
          <>
            {/* How it works — clear dual-sided reward */}
            <div className="p30-stats is-3">
              <Stat label={tx('Convidados')} value={count} />
              <Stat label={tx('Crédito Ganho')} value={fmtEur(data.totalEarnedEur)} tone="acc" />
              <Stat label={tx('Saldo Fatura')} value={fmtEur(data.balanceCreditEur)} />
            </div>

            <Card hot className="p30m-goal">
              <div className="p30m-goal-top">
                <span><Sparkle size={16} />{tx('Meta: 1 Mês Grátis (2 amigos)')}</span>
                <b>{towardMonth}/2</b>
              </div>
              <Bar value={Math.max(8, monthPct)} max={100} label={tx('Meta: 1 Mês Grátis (2 amigos)')} />
            </Card>

            {/* Tier milestones */}
            <div>
              <Row className="p30m-perk" icon={<FriendTicket />} title={tx('O teu amigo recebe:')}
                sub={tx('{0} dias grátis (0,00 € hoje) para experimentar o plano completo.', data.friendTrialDays)} />
              <Row className="p30m-perk" icon={<Coin />} title={tx('Tu recebes:')}
                sub={rich(tx('{0} de crédito automático na Stripe por cada amigo (2 amigos = {1} · 8 amigos = {2}).'), fmtEur(data.rewardPerFriendEur), <strong>{tx('1 mês grátis')}</strong>, <strong>{tx('1 ano grátis')}</strong>)} />
            </div>

            {/* Copyable URL */}
            <div>
              <label className="p30m-field-lbl" htmlFor="ref-share-url">{tx('O teu link exclusivo de convite')}</label>
              <input
                id="ref-share-url"
                type="text"
                readOnly
                value={data.shareUrl}
                onFocus={e => e.target.select()}
                className="p30m-field"
              />
            </div>
          </>
        )}
      </div>

      {data && !loading && (
        <footer className="p30m-dlg-foot">
          <Cta icon={<Send size={20} />} onClick={handleWhatsApp}>{tx('Partilhar no WhatsApp')}</Cta>
          <button type="button" className="p30m-btn2" style={{ marginTop: 0 }} onClick={handleCopy}>
            {copied ? <><Check size={18} /> {tx('Link Copiado')}</> : <><Copy size={18} /> {tx('Copiar Link')}</>}
          </button>
        </footer>
      )}
    </dialog>
  )
}
