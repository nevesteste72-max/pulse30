import { useEffect, useId, useRef, useState } from 'react'
import { loadStripe } from '@stripe/stripe-js'
import { X, Lock, Loader2, AlertTriangle } from 'lucide-react'
import { STRIPE_PK } from '../lib/billing.js'
import { getAccessText } from '../lib/accessTranslations.js'

let stripePromise = null
function getStripe() {
  if (!stripePromise && STRIPE_PK) {
    stripePromise = loadStripe(STRIPE_PK).catch(err => {
      stripePromise = null
      throw err
    })
  }
  return stripePromise
}

// Native modal <dialog> hosting Stripe Embedded Checkout (ui_mode: 'embedded').
// Relies on native showModal() for top-layer rendering, inert page, focus containment,
// Esc/back-gesture dismissal, and focus restoration — no manual focus traps or root scroll locks.
export default function EmbeddedCheckoutModal({ clientSecret, lang = 'pt', onClose }) {
  const dialogRef = useRef(null)
  const mountRef = useRef(null)
  const onCloseRef = useRef(onClose)
  const closingFromPropRef = useRef(false)
  const titleId = useId()
  const [status, setStatus] = useState('loading') // 'loading' | 'ready' | 'error'

  onCloseRef.current = onClose
  const t = (key, ...args) => getAccessText(lang, key, ...args)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const handleClose = () => {
      dialog.returnValue = ''
      if (closingFromPropRef.current) {
        closingFromPropRef.current = false
        return
      }
      onCloseRef.current?.()
    }
    dialog.addEventListener('close', handleClose)
    return () => dialog.removeEventListener('close', handleClose)
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!clientSecret) {
      if (dialog?.open) {
        closingFromPropRef.current = true
        dialog.close()
      }
      return
    }

    if (dialog && !dialog.open) {
      dialog.showModal()
    }

    let cancelled = false
    let checkoutInstance = null
    setStatus('loading')

    ;(async () => {
      try {
        const stripe = await getStripe()
        if (cancelled) return
        if (!stripe || !mountRef.current) {
          setStatus('error')
          return
        }
        const createEmbedded =
          typeof stripe.createEmbeddedCheckoutPage === 'function'
            ? stripe.createEmbeddedCheckoutPage.bind(stripe)
            : stripe.initEmbeddedCheckout.bind(stripe)
        const checkout = await createEmbedded({
          fetchClientSecret: () => Promise.resolve(clientSecret)
        })
        if (cancelled) {
          try { checkout?.destroy?.() } catch { /* ignore */ }
          return
        }
        checkoutInstance = checkout
        checkout.mount(mountRef.current)
        setStatus('ready')
      } catch (err) {
        console.error('[EmbeddedCheckout]', err)
        if (!cancelled) setStatus('error')
      }
    })()

    return () => {
      cancelled = true
      if (checkoutInstance) {
        try { checkoutInstance.destroy() } catch { /* ignore */ }
      }
      if (mountRef.current) {
        mountRef.current.innerHTML = ''
      }
    }
  }, [clientSecret])

  return (
    <dialog
      ref={dialogRef}
      className="p30-checkout-dialog"
      aria-labelledby={titleId}
    >
      <div className="p30-checkout-dialog-head">
        <h1 id={titleId} className="p30-checkout-dialog-title">
          <Lock size={16} color="#059669" aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>{t('embeddedTitle')}</span>
        </h1>
        <button
          type="button"
          className="p30-checkout-dialog-close"
          aria-label={t('embeddedCloseAria')}
          onClick={() => dialogRef.current?.close()}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="p30-checkout-dialog-body">
        {status === 'loading' && (
          <div className="p30-checkout-loading" role="status" aria-live="polite">
            <Loader2 size={24} color="#059669" aria-hidden="true" style={{ animation: 'spin 1s linear infinite' }} />
            <span>{t('embeddedLoading')}</span>
          </div>
        )}

        {status === 'error' && (
          <div
            className="p30-checkout-loading"
            role="alert"
            style={{ color: '#92400E', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 12, padding: 18 }}
          >
            <AlertTriangle size={22} color="#B45309" aria-hidden="true" style={{ flexShrink: 0 }} />
            <p style={{ margin: 0 }}>{t('embeddedMountErr')}</p>
          </div>
        )}

        <div ref={mountRef} className="p30-checkout-dialog-mount" />
      </div>
    </dialog>
  )
}
