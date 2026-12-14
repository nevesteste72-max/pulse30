import { useEffect, useRef, useState } from 'react'
import { Sparkles, Ticket, CheckCircle2 } from 'lucide-react'
import { tx } from '../lib/appText.js'

// Interactive tactile scratch-off welcome discount card modeled on BetterMe's highest-converting
// pre-paywall step. Supports touch/mouse pointer scratching AND a 1-click accessible reveal button.
export default function ScratchCard({
  promoCode = 'pulse_30d',
  discountPct = 30,
  surfaceTitle = tx('RASPA AQUI'),
  surfaceSub = tx('Desliza o dedo para revelar'),
  revealBtnLabel = tx('Revelar o meu desconto agora'),
  unlockedTitle = tx('30% DE DESCONTO DESBLOQUEADO!'),
  unlockedSub = tx('Código aplicado automaticamente:'),
  onReveal
}) {
  const canvasRef = useRef(null)
  const drawing = useRef(false)
  const strokes = useRef(0)
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || revealed) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const w = canvas.width
    const h = canvas.height

    // Olive / tactical foil coating (quiz theme)
    const grad = ctx.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, '#3B4630')
    grad.addColorStop(0.5, '#59683F')
    grad.addColorStop(1, '#2C3524')
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)

    // Subtle diagonal foil shine stripes
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
    for (let x = -h; x < w + h; x += 28) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + 12, 0)
      ctx.lineTo(x + 12 - h, h)
      ctx.lineTo(x - h, h)
      ctx.closePath()
      ctx.fill()
    }

    // Center prompt copy on foil
    ctx.fillStyle = '#FFFFFF'
    ctx.font = '800 26px "Barlow Condensed", system-ui, -apple-system, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(surfaceTitle, w / 2, h / 2 - 12)

    ctx.fillStyle = 'rgba(220, 205, 162, 0.95)'
    ctx.font = '600 13px system-ui, -apple-system, sans-serif'
    ctx.fillText(surfaceSub, w / 2, h / 2 + 16)
  }, [revealed, surfaceTitle, surfaceSub])

  const completeReveal = () => {
    if (revealed) return
    setRevealed(true)
    onReveal?.()
  }

  const scratchAt = e => {
    const canvas = canvasRef.current
    if (!canvas || revealed) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const rect = canvas.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height

    ctx.globalCompositeOperation = 'destination-out'
    ctx.beginPath()
    ctx.arc(x, y, 28, 0, Math.PI * 2)
    ctx.fill()

    strokes.current += 1
    if (strokes.current % 8 === 0) {
      try {
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
        let cleared = 0
        const total = data.length / 4
        for (let i = 3; i < data.length; i += 16) {
          if (data[i] < 128) cleared += 4
        }
        if (cleared / total >= 0.34) completeReveal()
      } catch {
        if (strokes.current >= 24) completeReveal()
      }
    }
  }

  return (
    <div className={`p30-scratch-wrap ${revealed ? 'is-revealed' : ''}`}>
      <div className="p30-scratch-ticket">
        {/* Underlying Prize Layer */}
        <div className="p30-scratch-prize" aria-live="polite">
          <div className="p30-scratch-pct">
            <Sparkles size={18} color="var(--q-acc-2)" />
            <span>−{discountPct}% OFF</span>
          </div>
          <div className="p30-scratch-code-pill">
            <Ticket size={15} color="var(--q-acc)" />
            <code>{promoCode}</code>
          </div>
          {revealed && (
            <div className="p30-scratch-confirmed">
              <CheckCircle2 size={15} color="var(--q-ok)" />
              <span>{unlockedTitle}</span>
            </div>
          )}
        </div>

        {/* Foil Canvas Overlay */}
        {!revealed && (
          <canvas
            ref={canvasRef}
            width={340}
            height={164}
            className="p30-scratch-canvas"
            aria-hidden="true"
            onPointerDown={e => {
              drawing.current = true
              e.currentTarget.setPointerCapture?.(e.pointerId)
              scratchAt(e)
            }}
            onPointerMove={e => {
              if (drawing.current) scratchAt(e)
            }}
            onPointerUp={() => { drawing.current = false }}
            onPointerCancel={() => { drawing.current = false }}
          />
        )}
      </div>

      {revealed ? (
        <p className="p30-scratch-note" role="status">
          {unlockedSub} <strong>{promoCode}</strong>
        </p>
      ) : (
        <button
          type="button"
          className="p30-scratch-fallback-btn"
          onClick={completeReveal}
        >
          <Sparkles size={15} />
          <span>{revealBtnLabel}</span>
        </button>
      )}
    </div>
  )
}
