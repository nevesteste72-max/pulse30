import { useEffect, useRef } from 'react'
import InstallAppGuide from './InstallAppGuide.jsx'
import Icon from './Icon.jsx'
import { Cta, Eyebrow, Tile } from './P30.jsx'
import { tx } from '../lib/appText.js'
import '../styles/screen-more.css'

// Phone with a download arrow, drawn in ink on the orange tile.
const PhoneDown = () => (
  <svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <rect x="8.5" y="3" width="15" height="26" rx="3.4" />
    <path d="M14 6.6h4" />
    <path d="M16 10.5v9M12.2 16l3.8 3.8 3.8-3.8" strokeWidth="2.6" />
    <path d="M12.5 24h7" />
  </svg>
)

// Standalone centered native <dialog> for installing Pulse30 on iPhone or Android anytime
// from Mais › Instalar App no Telemóvel.
export default function InstallAppModal({ open, onClose }) {
  const dlgRef = useRef(null)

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
    if (open && !dlg.open) { dlg.showModal?.(); dlg.focus?.({ preventScroll: true }) }
    else if (!open && dlg.open) dlg.close?.()
    return unbind
  }, [open])

  return (
    <dialog
      ref={dlgRef}
      className="crm-native-dialog pwa-install-dialog p30m-dlg"
      aria-labelledby="install-app-modal-title"
      closedby="any"
      tabIndex={-1}
      onClose={onClose}
    >
      <header className="p30m-dlg-head">
        <Tile tone="solid"><PhoneDown /></Tile>
        <div className="p30m-dlg-titles">
          <Eyebrow>{tx('Guia rápido para iPhone e Android')}</Eyebrow>
          <h3 id="install-app-modal-title" className="p30m-dlg-title">{tx('Instalar no Telemóvel')}</h3>
        </div>
        <button type="button" className="p30-iconbtn p30m-close" onClick={onClose} aria-label={tx('Fechar')}>
          <Icon name="xmark" />
        </button>
      </header>

      <div className="crm-modal-body p30m-dlg-body">
        <InstallAppGuide />
      </div>

      <footer className="p30m-dlg-foot">
        <Cta icon={<Icon name="check" />} onClick={onClose}>{tx('Concluído')}</Cta>
      </footer>
    </dialog>
  )
}
