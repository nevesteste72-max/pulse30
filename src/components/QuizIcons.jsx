// Ícones próprios do quiz Pulse30.
// Cada resposta tem um desenho que mostra o que ela diz (nada de ícones genéricos repetidos).
// Estilo: contorno na cor recebida em `color` + detalhe a laranja (acento) a dizer o essencial.
// Grelha 32x32. Uso: <QI.Knee size={26} color="var(--q-sand)" />
import { useId } from 'react'

const ACC = 'var(--qi-acc, var(--q-acc, #FF6A1F))'
const OK = 'var(--q-ok, #3DDC97)'
const DANGER = 'var(--q-danger, #FF5C4D)'
const WATER = '#5DB7DA'
const INK = '#1A0C03'

function Svg({ size = 26, color = 'currentColor', accent, sw = 2, children, className, style }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke={color}
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={'qi' + (className ? ' ' + className : '')}
      style={accent ? { ...style, '--qi-acc': accent } : style}
    >
      {children}
    </svg>
  )
}

// marca de dor/zona: ponto laranja com anel
const Spot = ({ x, y, r = 2.6 }) => (
  <g stroke="none">
    <circle cx={x} cy={y} r={r + 2.6} fill={ACC} opacity=".28" />
    <circle cx={x} cy={y} r={r} fill={ACC} />
  </g>
)


// silhueta de tronco (pescoço, ombros, peito, cintura, ancas), simétrica.
// xs/xc/xw/xh/xb = distância à esquerda (em x) no ombro, peito, cintura, anca e base.
function torso([xs, xc, xw, xh, xb]) {
  const L = [[14.3, 8.4], [xs + (14.3 - xs) * 0.42, 9.5], [xs, 11.6], [xc, 14.6], [xw, 18.6], [xh, 23], [xb, 28]]
  const spline = (pts) => {
    let d = ''
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
      d += `C${c1[0].toFixed(2)} ${c1[1].toFixed(2)} ${c2[0].toFixed(2)} ${c2[1].toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`
    }
    return d
  }
  const R = L.map(([x, y]) => [32 - x, y]).reverse()
  return `M${L[0][0]} ${L[0][1]}${spline(L)}L${R[0][0].toFixed(2)} ${R[0][1]}${spline(R)}`
}
// figura inteira (cabeça à parte): pescoço, ombros, peito, cintura, ancas e duas pernas curtas
function figure([xs, xc, xw, xh, xb]) {
  const L = [[14.4, 8.2], [xs + (14.4 - xs) * 0.3, 8.9], [xs, 10.6], [xc, 13.6], [xw, 17.2], [xh, 21.2], [xb, 24.4]]
  const R = L.map(([x, y]) => [32 - x, y]).reverse()
  const f = (n) => n.toFixed(2)
  const legs = `L${f(xb + 1.4)} 30L15.1 30L16 26L16.9 30L${f(32 - xb - 1.4)} 30L${f(32 - xb)} 24.4`
  return `M${L[0][0]} ${L[0][1]}${splineThrough(L)}${legs}${splineThrough(R)}`
}
function splineThrough(pts) {
  let d = ''
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += `C${c1[0].toFixed(2)} ${c1[1].toFixed(2)} ${c2[0].toFixed(2)} ${c2[1].toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`
  }
  return d
}
const T = {
  apple: figure([9.4, 8.4, 7.4, 8.4, 9.4]),
  pear: figure([11.2, 11.4, 11.4, 7.4, 7.8]),
  hourglass: figure([8.8, 9, 12.2, 8.6, 9.2]),
  rectangle: figure([10.4, 10.4, 10.6, 10.4, 10.4]),
  endo: figure([8.8, 7.4, 6.6, 7.8, 8.8]),
  meso: figure([6, 7, 10.4, 10.8, 10.6]),
  ecto: figure([11.8, 12.2, 12.5, 12.4, 12.2]),
  fit: torso([6.4, 7.4, 10.4, 10.6, 10.8]),
}

/* ---------- objetivo ---------- */
export const FatBurn = (p) => (
  <Svg {...p}>
    <path d="M16 3.5c.6 4.6 7.5 7.6 7.5 15.2a7.5 7.5 0 0 1-15 0c0-4 2.2-6.3 3.6-9.4 1.2 1.6 2 2.6 2.4 3.9 1.6-2.7 2.2-5.8 1.5-9.7z" />
    <path d="M16 15.6c1.7 2 3.4 3.5 3.4 6a3.4 3.4 0 0 1-6.8 0c0-2.2 1.7-3.8 3.4-6z" fill={ACC} stroke="none" />
  </Svg>
)

export const Muscle = (p) => (
  <Svg {...p}>
    <g transform="rotate(-35 16 16)">
      <path d="M9.5 16h13" strokeWidth="2.6" />
      <rect x="6.2" y="8.6" width="3.6" height="14.8" rx="1.4" fill={ACC} stroke="none" />
      <rect x="22.2" y="8.6" width="3.6" height="14.8" rx="1.4" fill={ACC} stroke="none" />
      <rect x="2.6" y="11.4" width="3" height="9.2" rx="1.2" />
      <rect x="26.4" y="11.4" width="3" height="9.2" rx="1.2" />
    </g>
  </Svg>
)

// figura a mostrar os bíceps (zona «braços»)
export const ZoneArms = (p) => (
  <Svg {...p}>
    <circle cx="16" cy="6.4" r="2.7" />
    <path d="M12.6 11h6.8l-1.2 11.5h-4.4z" />
    <path d="M13.6 22.5l-1 6M18.4 22.5l1 6" />
    <path d="M12.6 11.4L6.4 12.6l.6-6.4M19.4 11.4l6.2 1.2-.6-6.4" strokeWidth="2.4" />
    <ellipse cx="9.4" cy="10.4" rx="2.5" ry="1.9" fill={ACC} stroke="none" />
    <ellipse cx="22.6" cy="10.4" rx="2.5" ry="1.9" fill={ACC} stroke="none" />
    <circle cx="7" cy="5" r="1.7" fill="currentColor" stroke="none" style={{ color: p.color }} />
    <circle cx="25" cy="5" r="1.7" fill="currentColor" stroke="none" style={{ color: p.color }} />
  </Svg>
)

export const Tone = (p) => (
  <Svg {...p}>
    <circle cx="16" cy="4.6" r="2.7" />
    <path d={T.fit} />
    <g fill={ACC} stroke="none">
      <rect x="12.6" y="14.2" width="3" height="2.6" rx="1" />
      <rect x="16.4" y="14.2" width="3" height="2.6" rx="1" />
      <rect x="12.8" y="17.8" width="2.8" height="2.6" rx="1" />
      <rect x="16.4" y="17.8" width="2.8" height="2.6" rx="1" />
      <rect x="13" y="21.4" width="2.6" height="2.6" rx="1" />
      <rect x="16.4" y="21.4" width="2.6" height="2.6" rx="1" />
    </g>
  </Svg>
)

export const Mobility = (p) => (
  <Svg {...p}>
    <circle cx="16" cy="5" r="2.7" fill={ACC} stroke="none" />
    <path d="M16 9.6v9M16 11.6l-6-6M16 11.6l6-6M16 18.6l-5.2 9.6M16 18.6l5.2 9.6" />
    <path d="M5 14.5a12 12 0 0 0 1.6 6M27 14.5a12 12 0 0 1-1.6 6" stroke={ACC} strokeWidth="1.6" />
  </Svg>
)

/* ---------- tipo de corpo (mulher) ---------- */
const Head = () => <circle cx="16" cy="4.8" r="2.7" />

export const BodyApple = (p) => (
  <Svg {...p}>
    <Head />
    <path d={T.apple} />
    <ellipse cx="16" cy="17.4" rx="5.1" ry="4" fill={ACC} stroke="none" />
  </Svg>
)

export const BodyPear = (p) => (
  <Svg {...p}>
    <Head />
    <path d={T.pear} />
    <path d="M10.6 19.2h10.8c1.2 1.4 1.8 3 1.8 4.6H8.8c0-1.6.6-3.2 1.8-4.6z" fill={ACC} stroke="none" />
  </Svg>
)

export const BodyHourglass = (p) => (
  <Svg {...p}>
    <Head />
    <path d={T.hourglass} />
    <path d="M13.9 17.2h4.2" stroke={ACC} strokeWidth="3" />
  </Svg>
)

export const BodyRectangle = (p) => (
  <Svg {...p}>
    <Head />
    <path d={T.rectangle} />
    <path d="M12.6 17.2h6.8" stroke={ACC} strokeWidth="3" />
  </Svg>
)

/* ---------- tipo de corpo (homem) ---------- */
export const BodyEndo = (p) => (
  <Svg {...p}>
    <Head />
    <path d={T.endo} />
    <ellipse cx="16" cy="17.8" rx="6" ry="4.4" fill={ACC} stroke="none" />
  </Svg>
)

export const BodyMeso = (p) => (
  <Svg {...p}>
    <Head />
    <path d={T.meso} />
    <path d="M8.2 11.8h15.6l-1.3 3.4H9.5z" fill={ACC} stroke="none" />
  </Svg>
)

export const BodyEcto = (p) => (
  <Svg {...p}>
    <Head />
    <path d={T.ecto} />
    <path d="M4.6 17.2h4.8M7.2 14.8l2.2 2.4-2.2 2.4M27.4 17.2h-4.8M24.8 14.8l-2.2 2.4 2.2 2.4" stroke={ACC} strokeWidth="1.8" />
  </Svg>
)

/* ---------- zonas ---------- */
export const ZoneAbs = (p) => (
  <Svg {...p}>
    <rect x="8" y="4.5" width="16" height="23" rx="6.5" />
    <g fill={ACC} stroke="none">
      <rect x="11.3" y="8.4" width="4" height="4" rx="1.3" />
      <rect x="16.7" y="8.4" width="4" height="4" rx="1.3" />
      <rect x="11.3" y="14" width="4" height="4" rx="1.3" />
      <rect x="16.7" y="14" width="4" height="4" rx="1.3" />
      <rect x="11.6" y="19.6" width="3.7" height="4" rx="1.3" />
      <rect x="16.7" y="19.6" width="3.7" height="4" rx="1.3" />
    </g>
  </Svg>
)

export const ZoneGlutes = (p) => (
  <Svg {...p}>
    <path d="M6.5 6.5h19" />
    <path d="M7 8.5c-2 6.7-1.2 15.5 4.6 15.5 2.7 0 4-1.8 4.4-4.4.4 2.6 1.7 4.4 4.4 4.4 5.8 0 6.6-8.8 4.6-15.5" />
    <path d="M16 9v10.4" />
    <ellipse cx="11.4" cy="17" rx="2.9" ry="3.6" fill={ACC} stroke="none" />
    <ellipse cx="20.6" cy="17" rx="2.9" ry="3.6" fill={ACC} stroke="none" />
  </Svg>
)

const LEG = 'M3.2 3.5c-.4 5 1 9 2.2 12.1-.8 3.2-.8 6.2.6 10.6L3.2 28.4h6l.2-2.2c.8-4.4 1.2-7.4.8-10.6 1.1-4 2-8 2-12.1'
export const ZoneLegs = (p) => (
  <Svg {...p}>
    <path d={LEG} transform="translate(2.6 0)" />
    <path d={LEG} transform="translate(29.4 0) scale(-1 1)" />
    <ellipse cx="9.4" cy="8.6" rx="1.9" ry="3.4" fill={ACC} stroke="none" />
    <ellipse cx="22.6" cy="8.6" rx="1.9" ry="3.4" fill={ACC} stroke="none" />
  </Svg>
)

export const ZoneBack = (p) => (
  <Svg {...p}>
    <circle cx="16" cy="4.6" r="2.7" />
    <path d={T.fit} />
    <path d="M16 10.2v15.6" stroke={ACC} strokeWidth="2.4" strokeDasharray="1.6 2.3" />
    <path d="M10.6 12.4c1.3 2.6 3 3.4 4 2.6M21.4 12.4c-1.3 2.6-3 3.4-4 2.6" />
  </Svg>
)

/* ---------- energia à tarde ---------- */
const Battery = ({ bars, fill }) => (
  <>
    <rect x="3" y="9.5" width="23" height="13" rx="3" />
    <path d="M28.6 13.6v4.8" strokeWidth="2.6" />
    <g fill={fill} stroke="none">
      {[5.6, 10.2, 14.8, 19.4].slice(0, bars).map(x => <rect key={x} x={x} y="12" width="3.6" height="8" rx="1" />)}
    </g>
  </>
)
export const EnergyLow = (p) => <Svg {...p}><Battery bars={1} fill={DANGER} /></Svg>
export const EnergyMid = (p) => <Svg {...p}><Battery bars={2} fill={ACC} /></Svg>
export const EnergyFull = (p) => <Svg {...p}><Battery bars={4} fill={OK} /></Svg>

/* ---------- motivação ---------- */
export const YearEnd = (p) => (
  <Svg {...p}>
    <rect x="5" y="7" width="22" height="20.5" rx="3" />
    <path d="M5 12.5h22M11 4.5v5M21 4.5v5" />
    <g fill="currentColor" stroke="none" style={{ color: p.color }}>
      <circle cx="10.5" cy="17" r="1.25" /><circle cx="16" cy="17" r="1.25" /><circle cx="21.5" cy="17" r="1.25" />
      <circle cx="10.5" cy="22.2" r="1.25" /><circle cx="16" cy="22.2" r="1.25" />
    </g>
    <rect x="19.1" y="19.9" width="4.8" height="4.8" rx="1.3" fill={ACC} stroke="none" />
  </Svg>
)

export const Mirror = (p) => (
  <Svg {...p}>
    <ellipse cx="16" cy="12.6" rx="7.6" ry="9.1" />
    <path d="M16 21.7v5M11 28h10" />
    <path d="M12.6 10l3.2-3.2M12.8 14.6l6.4-6.4" stroke={ACC} strokeWidth="2.2" />
  </Svg>
)

export const Beach = (p) => (
  <Svg {...p}>
    <circle cx="21" cy="9.5" r="3.6" fill={ACC} stroke="none" />
    <path d="M21 2.6v1.4M21 15v1.4M14.1 9.5h1.4M26.5 9.5h1.4M16.1 4.6l1 1M24.9 13.4l1 1M25.9 4.6l-1 1M17.1 13.4l-1 1" stroke={ACC} strokeWidth="1.6" />
    <path d="M3.5 20.5c2 0 2-1.6 4-1.6s2 1.6 4 1.6 2-1.6 4-1.6 2 1.6 4 1.6 2-1.6 4-1.6 2 1.6 4 1.6" />
    <path d="M3.5 26c2 0 2-1.6 4-1.6s2 1.6 4 1.6 2-1.6 4-1.6 2 1.6 4 1.6 2-1.6 4-1.6 2 1.6 4 1.6" />
  </Svg>
)

const Flute = () => (
  <>
    <path d="M-3 4h6l-.6 9c-.2 2.2-1.2 3-2.4 3s-2.2-.8-2.4-3z" />
    <path d="M-2.75 8.2h5.5l-.35 4.8c-.2 2.2-1.2 3-2.4 3s-2.2-.8-2.4-3z" fill={ACC} stroke="none" />
    <path d="M0 16v7.5M-3 24h6" />
  </>
)
export const Celebrate = (p) => (
  <Svg {...p} sw={1.9}>
    <g transform="translate(9.6 4) rotate(13 0 24)"><Flute /></g>
    <g transform="translate(22.4 4) rotate(-13 0 24)"><Flute /></g>
    <path d="M16 1.5v3.4M14.3 3.2h3.4" stroke={ACC} strokeWidth="1.6" />
  </Svg>
)

export const Cake = (p) => (
  <Svg {...p}>
    <rect x="6" y="15.5" width="20" height="11" rx="2.5" />
    <path d="M6 20c1.7 1.4 3.3 1.4 5 0s3.3-1.4 5 0 3.3 1.4 5 0 3.3-1.4 5 0" />
    <path d="M16 10.5v5" strokeWidth="2.6" />
    <path d="M16 3.6c1.4 1.6 2.2 2.7 2.2 3.8a2.2 2.2 0 0 1-4.4 0c0-1.1.8-2.2 2.2-3.8z" fill={ACC} stroke="none" />
    <path d="M3.5 28.5h25" />
  </Svg>
)

/* ---------- tempo por dia (cronómetro com a parte do tempo pintada) ---------- */
const Stopwatch = ({ end }) => (
  <>
    <circle cx="16" cy="18" r="10.5" />
    <path d="M13 3.5h6M16 3.5v4M24.3 8.6l1.9-1.9" />
    <path d={end} fill={ACC} stroke="none" />
    <circle cx="16" cy="18" r="1.3" fill={INK} stroke="none" />
  </>
)
export const Timer15 = (p) => <Svg {...p}><Stopwatch end="M16 18V10a8 8 0 0 1 8 8z" /></Svg>
export const Timer20 = (p) => <Svg {...p}><Stopwatch end="M16 18V10a8 8 0 0 1 6.93 12z" /></Svg>
export const Timer30 = (p) => <Svg {...p}><Stopwatch end="M16 18V10a8 8 0 0 1 0 16z" /></Svg>

/* ---------- lesões ---------- */
export const NoInjury = (p) => (
  <Svg {...p}>
    <path d="M16 3.8l9.5 3.7v7.3c0 6.3-4 10.9-9.5 13.4-5.5-2.5-9.5-7.1-9.5-13.4V7.5z" />
    <path d="M11.4 16.1l3.3 3.3 6.1-6.9" stroke={OK} strokeWidth="2.6" />
  </Svg>
)

export const Knee = (p) => (
  <Svg {...p}>
    <path d={LEG} transform="translate(9.4 0)" />
    <Spot x={15.4} y={15.4} r={2.3} />
  </Svg>
)

export const LowerBack = (p) => (
  <Svg {...p}>
    <circle cx="16" cy="4.6" r="2.7" />
    <path d={T.fit} />
    <path d="M16 10.4v8" strokeDasharray="1.4 2.2" />
    <Spot x={16} y={22.2} r={2.4} />
  </Svg>
)

export const Shoulder = (p) => (
  <Svg {...p}>
    <circle cx="16" cy="8" r="3.8" />
    <path d="M4.5 28.5c0-6 3.2-10.3 7.5-11.3h8c4.3 1 7.5 5.3 7.5 11.3" />
    <Spot x={22.6} y={19.4} r={2.4} />
  </Svg>
)

export const Wrist = (p) => (
  <Svg {...p} sw={1.8}>
    <path d="M11.6 15.5V6.8a1.7 1.7 0 0 1 3.4 0v7.6M15 13.6V5a1.7 1.7 0 0 1 3.4 0v8.6M18.4 13.8V6.6a1.7 1.7 0 0 1 3.4 0v8.2" />
    <path d="M21.8 11.4a1.7 1.7 0 0 1 3.4 0v6c0 4.2-2.9 6.8-6.6 6.8h-3c-2.4 0-4-.9-5.4-2.5l-3.4-4.2a1.7 1.7 0 0 1 2.7-2l2.1 2.1" />
    <path d="M12.6 24.2l-.6 5M19.4 24.2l.4 5" />
    <Spot x={16} y={24.6} r={2.1} />
  </Svg>
)

/* ---------- o que te travou ---------- */
export const NoTime = (p) => (
  <Svg {...p}>
    <circle cx="18" cy="16.5" r="10" />
    <path d="M18 10.6v6l4 2.6" stroke={ACC} strokeWidth="2.4" />
    <path d="M3 12h3.4M2 16.5h4M3 21h3.4" />
  </Svg>
)

export const GiveUp = (p) => (
  <Svg {...p}>
    <rect x="1.8" y="11.6" width="8.6" height="8.6" rx="2.2" fill={ACC} stroke="none" />
    <rect x="11.7" y="11.6" width="8.6" height="8.6" rx="2.2" fill={ACC} stroke="none" />
    <path d="M3.9 15.9l2 2 3.2-3.6M13.8 15.9l2 2 3.2-3.6" stroke={INK} strokeWidth="1.9" />
    <rect x="21.6" y="11.6" width="8.6" height="8.6" rx="2.2" stroke={DANGER} />
    <path d="M24 14l3.8 3.8M27.8 14L24 17.8" stroke={DANGER} strokeWidth="1.9" />
  </Svg>
)

export const DontKnow = (p) => (
  <Svg {...p}>
    <rect x="7" y="5.5" width="18" height="23" rx="3" />
    <rect x="12" y="3.4" width="8" height="4.6" rx="1.6" fill="currentColor" stroke="none" style={{ color: p.color }} />
    <path d="M13 14.4c0-2 1.4-3.1 3-3.1s3 1.1 3 2.9c0 2.3-3 2.5-3 4.8" stroke={ACC} strokeWidth="2.4" />
    <circle cx="16" cy="22.6" r="1.5" fill={ACC} stroke="none" />
  </Svg>
)

export const Tired = (p) => (
  <Svg {...p}>
    <rect x="3" y="14" width="20" height="11.5" rx="2.6" />
    <path d="M25.6 17.8v4" strokeWidth="2.6" />
    <rect x="5.6" y="16.6" width="3.6" height="6.3" rx=".9" fill={DANGER} stroke="none" />
    <path d="M19 3.5h4.6l-4.6 5h4.6" stroke={ACC} strokeWidth="1.9" />
    <path d="M25.6 8.2h3l-3 3.4h3" stroke={ACC} strokeWidth="1.6" />
  </Svg>
)

/* ---------- água (copo com o nível) ---------- */
const GLASS = 'M7.5 5.5h17l-2.2 21.3a2 2 0 0 1-2 1.7h-8.6a2 2 0 0 1-2-1.7z'
function Glass({ level, drop, ...p }) {
  const id = 'qg' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  return (
    <Svg {...p}>
      <defs><clipPath id={id}><path d={GLASS} /></clipPath></defs>
      <rect x="0" y={level} width="32" height={32 - level} fill={WATER} stroke="none" clipPath={`url(#${id})`} />
      <path d={GLASS} />
      {drop && <path d="M27.4 2.6c1 1.3 1.6 2.2 1.6 3a1.6 1.6 0 0 1-3.2 0c0-.8.6-1.7 1.6-3z" fill={WATER} stroke="none" />}
    </Svg>
  )
}
export const Water1 = (p) => <Glass level={23.6} {...p} />
export const Water2 = (p) => <Glass level={16.8} {...p} />
export const Water3 = (p) => <Glass level={9.6} drop {...p} />

/* ---------- sono ---------- */
const MOON = 'M15 5a7.6 7.6 0 0 0 11.4 11.4A11.4 11.4 0 1 1 15 5z'
export const SleepPoor = (p) => (
  <Svg {...p}>
    <path d={MOON} />
    <path d="M3.5 29l2.6-2.2 2.6 2.2 2.6-2.2 2.6 2.2 2.6-2.2 2.6 2.2" stroke={DANGER} strokeWidth="1.8" />
  </Svg>
)
export const SleepFair = (p) => (
  <Svg {...p}>
    <path d={MOON} />
    <path d="M22 4.5h4.4l-4.4 4.8h4.4" stroke={ACC} strokeWidth="1.9" />
  </Svg>
)
export const SleepGood = (p) => (
  <Svg {...p}>
    <path d={MOON} fill={ACC} stroke={ACC} />
    <path d="M21.5 3.5h4.4l-4.4 4.8h4.4" stroke={OK} strokeWidth="1.9" />
    <path d="M27.6 11.5v3.2M26 13.1h3.2" stroke={OK} strokeWidth="1.6" />
  </Svg>
)

/* ---------- foco do plano ---------- */
export const Balance = (p) => (
  <Svg {...p}>
    <path d="M16 5v21.5M10 27h12M6.5 8.5h19" />
    <circle cx="16" cy="5" r="1.6" fill="currentColor" stroke="none" style={{ color: p.color }} />
    <path d="M6.5 8.5l-3.6 8M6.5 8.5l3.6 8M25.5 8.5l-3.6 8M25.5 8.5l3.6 8" strokeWidth="1.6" />
    <path d="M2.4 16.5h8.2a4.1 4.1 0 0 1-8.2 0zM21.4 16.5h8.2a4.1 4.1 0 0 1-8.2 0z" fill={ACC} stroke="none" />
  </Svg>
)

const QI = {
  FatBurn, Muscle, Tone, Mobility,
  BodyApple, BodyPear, BodyHourglass, BodyRectangle, BodyEndo, BodyMeso, BodyEcto,
  ZoneAbs, ZoneGlutes, ZoneLegs, ZoneArms, ZoneBack,
  EnergyLow, EnergyMid, EnergyFull,
  YearEnd, Mirror, Beach, Celebrate, Cake,
  Timer15, Timer20, Timer30,
  NoInjury, Knee, LowerBack, Shoulder, Wrist,
  NoTime, GiveUp, DontKnow, Tired,
  Water1, Water2, Water3,
  SleepPoor, SleepFair, SleepGood,
  Balance,
}
export default QI
