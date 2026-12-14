// Pulse30 app — shared building blocks in the quiz's visual language (13/12/2026).
// Every screen after purchase is built from these so the app reads as the quiz's next step:
// olive eyebrow tags, condensed poster headlines, dark cards with an orange glow when "hot",
// sand icon tiles, score rings and thin glowing progress bars. Styles: styles/p30-ui.css.
import { useId } from 'react'

const cx = (...a) => a.filter(Boolean).join(' ')

// Small uppercase tag above a title ("PLANO DE 30 DIAS", "SEMANA 2"). tone: 'olive' | 'acc' | 'ok'
export function Eyebrow({ children, tone = 'olive', icon, className, ...rest }) {
  return (
    <span className={cx('p30-eyebrow', tone !== 'olive' && `is-${tone}`, className)} {...rest}>
      {icon}{children}
    </span>
  )
}

// Page header: eyebrow, poster title, one line under it, buttons on the right.
export function PageHead({ eyebrow, eyebrowTone, title, sub, actions, className }) {
  return (
    <header className={cx('p30-head', 'p30-rise', className)}>
      <div className="p30-head-main">
        {eyebrow && <Eyebrow tone={eyebrowTone}>{eyebrow}</Eyebrow>}
        <h1 className="p30-h1">{title}</h1>
        {sub && <p className="p30-sub">{sub}</p>}
      </div>
      {actions && <div className="p30-head-actions">{actions}</div>}
    </header>
  )
}

// Section label with a hairline running to the right edge ("A TUA SEMANA ———— ver tudo").
export function Sec({ children, right, icon, className }) {
  return (
    <div className={cx('p30-sec', className)}>
      <span className="p30-sec-label">{icon}{children}</span>
      <span className="p30-sec-line" aria-hidden="true" />
      {right && <span className="p30-sec-right">{right}</span>}
    </div>
  )
}

// Card. hot = the quiz's selected state (orange line + glow). as='button' for tappable cards.
export function Card({ as: Tag = 'div', hot, flat, className, children, ...rest }) {
  return (
    <Tag className={cx('p30-card', hot && 'is-hot', flat && 'is-flat', className)} {...rest}>
      {children}
    </Tag>
  )
}

// Icon box like the quiz options (sand glyph on a dark tile). tone: 'sand' | 'acc' | 'ok' | 'solid'
export function Tile({ children, tone = 'sand', size, className }) {
  const style = size ? { width: size, height: size } : undefined
  return <span className={cx('p30-tile', tone !== 'sand' && `is-${tone}`, className)} style={style} aria-hidden="true">{children}</span>
}

// Tappable list row like a quiz answer: tile, title, one line, chevron (or anything in right).
export function Row({ icon, tone, title, sub, right, hot, onClick, className, ...rest }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag type={onClick ? 'button' : undefined} className={cx('p30-row', hot && 'is-hot', className)} onClick={onClick} {...rest}>
      {icon && <Tile tone={tone}>{icon}</Tile>}
      <span className="p30-row-txt">
        <span className="p30-row-title">{title}</span>
        {sub && <span className="p30-row-sub">{sub}</span>}
      </span>
      {right !== undefined ? right : (onClick && <Chevron />)}
    </Tag>
  )
}

export function Chevron({ className }) {
  return (
    <svg className={cx('p30-chev', className)} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 5 7 7-7 7" />
    </svg>
  )
}

// Number tile: small label, big condensed number. tone: undefined | 'acc' | 'ok' | 'danger'
export function Stat({ label, value, unit, icon, tone, foot, className }) {
  return (
    <div className={cx('p30-stat', tone && `is-${tone}`, className)}>
      <span className="p30-stat-label">{icon}{label}</span>
      <span className="p30-stat-value">{value}{unit && <small>{unit}</small>}</span>
      {foot && <span className="p30-stat-foot">{foot}</span>}
    </div>
  )
}

// Thin progress bar with a glowing end dot, like the quiz's step bar. value/max.
export function Bar({ value = 0, max = 100, tone, label, className }) {
  const pct = Math.max(0, Math.min(100, max ? (value / max) * 100 : 0))
  return (
    <div className={cx('p30-bar', tone && `is-${tone}`, className)} role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}>
      <span className="p30-bar-fill" style={{ width: `${pct}%` }} />
    </div>
  )
}

// Score ring (quiz screen 18: "45 → 82"). value/max; big = the number in the middle.
export function Ring({ value = 0, max = 100, size = 96, stroke = 7, big, small, tone = 'acc', className }) {
  const id = useId().replace(/:/g, '')
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(1, max ? value / max : 0))
  const col = tone === 'ok' ? '#3DDC97' : tone === 'sand' ? '#DCCDA2' : '#FF6A1F'
  const col2 = tone === 'ok' ? '#8BF0C2' : tone === 'sand' ? '#F1E6C6' : '#FF9A5C'
  return (
    <div className={cx('p30-ring', `is-${tone}`, className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={`rg${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={col2} />
            <stop offset="1" stopColor={col} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(232,240,226,0.09)" strokeWidth={stroke} />
        <circle
          className="p30-ring-arc"
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={`url(#rg${id})`} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ '--p30-ring-c': c }}
        />
      </svg>
      <span className="p30-ring-txt">
        {big !== undefined && <b>{big}</b>}
        {small && <small>{small}</small>}
      </span>
    </div>
  )
}

// Small pill: 'acc' (orange), 'ok' (green), 'muted'. wk = the quiz's "W1" square badge.
export function Pill({ children, tone = 'acc', className, icon }) {
  return <span className={cx('p30-pill', `is-${tone}`, className)}>{icon}{children}</span>
}

export function WeekBadge({ n, state }) {
  return <span className={cx('p30-wk', state && `is-${state}`)}>W{n}</span>
}

// Segmented control like the quiz's "Plan focus: Burn / Tone / Balance".
export function Seg({ items, value, onChange, className, label }) {
  return (
    <div className={cx('p30-seg', className)} role="tablist" aria-label={label}>
      {items.map(it => (
        <button
          key={it.value}
          type="button"
          role="tab"
          aria-selected={value === it.value}
          className={value === it.value ? 'on' : ''}
          onClick={() => onChange?.(it.value)}
        >
          {it.icon}{it.label}
        </button>
      ))}
    </div>
  )
}

// The quiz's big orange call-to-action.
export function Cta({ children, icon, className, ...rest }) {
  return (
    <button type="button" className={cx('p30-cta', className)} {...rest}>
      {icon}<span>{children}</span>
    </button>
  )
}

// Sparkle mark drawn in SVG (used where the old UI had an emoji).
export function Sparkle({ size = 14, color = 'currentColor', className }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true">
      <path d="M12 2.5c.5 4.6 2.4 6.9 7 7.5-4.6.6-6.5 2.9-7 7.5-.5-4.6-2.4-6.9-7-7.5 4.6-.6 6.5-2.9 7-7.5Z" />
      <path d="M19 15.5c.2 1.8 1 2.7 2.8 3-1.8.2-2.6 1.1-2.8 3-.2-1.9-1-2.8-2.8-3 1.8-.3 2.6-1.2 2.8-3Z" opacity=".8" />
    </svg>
  )
}
