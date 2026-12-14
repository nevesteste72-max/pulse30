// Generates a clean, offline-ready printable A4/PDF 30-Day Pulse30 Wall Checklist directly
// from the subscriber's personalized challenge plan (zero external PDF library bloat).
import { exOr } from './exercises.js'
import { exerciseNameFor } from './i18n.js'
import { planText } from './challengePlan.js'

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const LABELS = {
  pt: {
    title: 'Pulse30 · Plano de 30 Dias Imprimível',
    sub: 'Cola este plano na parede e marca cada dia concluído. 15–20 min em casa · Sem equipamento.',
    day: 'Dia',
    rest: 'Recuperação ativa / Mobilidade',
    done: 'Feito',
    printBtn: 'Guardar em PDF / Imprimir',
    athlete: 'Atleta'
  },
  en: {
    title: 'Pulse30 · Printable 30-Day Workout Plan',
    sub: 'Print or save as PDF and tick off every completed day. 15–20 min at home · Zero equipment.',
    day: 'Day',
    rest: 'Active recovery & mobility',
    done: 'Done',
    printBtn: 'Save as PDF / Print',
    athlete: 'Athlete'
  },
  fr: {
    title: 'Pulse30 · Plan 30 Jours Imprimable',
    sub: 'Imprime ou enregistre en PDF et coche chaque séance terminée. 15–20 min chez toi · Sans matériel.',
    day: 'Jour',
    rest: 'Récupération active & mobilité',
    done: 'Fait',
    printBtn: 'Enregistrer en PDF / Imprimer',
    athlete: 'Athlète'
  },
  pl: {
    title: 'Pulse30 · 30-Dniowy Plan Treningowy (PDF)',
    sub: 'Wydrukuj lub zapisz jako PDF i odhaczaj każdy ukończony dzień. 15–20 min w domu · Bez sprzętu.',
    day: 'Dzień',
    rest: 'Aktywna regeneracja i mobilność',
    done: 'Gotowe',
    printBtn: 'Zapisz jako PDF / Drukuj',
    athlete: 'Zawodnik'
  },
  es: {
    title: 'Pulse30 · Plan de 30 Días Imprimible',
    sub: 'Imprime o guarda en PDF y marca cada día completado. 15–20 min en casa · Sin equipo.',
    day: 'Día',
    rest: 'Recuperación activa y movilidad',
    done: 'Hecho',
    printBtn: 'Guardar en PDF / Imprimir',
    athlete: 'Atleta'
  }
}

export function openPrintablePlanPdf(challenge = {}, lang = 'pt') {
  const L = LABELS[lang] || LABELS.pt
  const days = Array.isArray(challenge.days) ? challenge.days : []
  const completed = new Set(challenge.completedDays || [])
  const athleteName = challenge.name || L.athlete

  const cardsHtml = days.map((d, idx) => {
    const num = d.day || idx + 1
    const isDone = completed.has(num)
    const exList = (d.exerciseIds || [])
      .slice(0, 6)
      .map(id => {
        const ex = exOr(id)
        return `<li>${esc(ex ? exerciseNameFor(ex) : id)}</li>`
      })
      .join('')
    return `
      <div class="day-card ${isDone ? 'is-done' : ''}">
        <div class="day-top">
          <span class="day-num">${esc(L.day)} ${num}</span>
          <span class="day-box">${isDone ? '✓' : ''}</span>
        </div>
        <div class="day-title">${esc(d.isRest ? L.rest : (d.title ? planText(d.title, lang) : `${L.day} ${num}`))}</div>
        ${exList ? `<ul class="ex-list">${exList}</ul>` : `<p class="rest-txt">${esc(L.rest)}</p>`}
      </div>`
  }).join('')

  const html = `<!DOCTYPE html>
<html lang="${esc(lang)}">
<head>
<meta charset="UTF-8">
<title>${esc(L.title)} — ${esc(athleteName)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0F172A; margin: 0; padding: 24px; background: #F8FAFC; }
  .sheet { max-width: 980px; margin: 0 auto; background: #FFFFFF; border-radius: 16px; padding: 26px 28px; box-shadow: 0 8px 28px rgba(15,23,42,0.08); }
  .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #ECFDF5; padding-bottom: 14px; margin-bottom: 18px; }
  .brand { display: inline-block; background: #059669; color: #FFFFFF; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; padding: 4px 10px; border-radius: 999px; margin-bottom: 6px; }
  h1 { margin: 0; font-size: 22px; color: #0F172A; }
  .sub { margin: 4px 0 0; font-size: 13px; color: #475569; }
  .print-btn { background: #059669; color: #FFFFFF; border: none; border-radius: 10px; padding: 10px 16px; font-size: 13px; font-weight: 800; cursor: pointer; white-space: nowrap; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .day-card { border: 1px solid #CBD5E1; border-radius: 10px; padding: 10px 11px; break-inside: avoid; background: #FFFFFF; }
  .day-card.is-done { border-color: #059669; background: #F0FDF4; }
  .day-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
  .day-num { font-size: 11px; font-weight: 800; color: #047857; text-transform: uppercase; letter-spacing: 0.04em; }
  .day-box { width: 18px; height: 18px; border: 1.5px solid #059669; border-radius: 4px; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800; color: #059669; }
  .day-title { font-size: 12.5px; font-weight: 800; color: #0F172A; margin-bottom: 5px; }
  .ex-list { margin: 0; padding-left: 15px; font-size: 11px; color: #334155; line-height: 1.4; }
  .rest-txt { margin: 0; font-size: 11px; color: #64748B; font-style: italic; }
  @media print {
    body { background: #FFFFFF; padding: 0; }
    .sheet { box-shadow: none; padding: 10px; max-width: none; }
    .print-btn { display: none; }
  }
  @media (max-width: 680px) { .grid { grid-template-columns: repeat(2, 1fr); } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div>
        <span class="brand">PULSE30 · ${esc(athleteName.toUpperCase())}</span>
        <h1>${esc(L.title)}</h1>
        <p class="sub">${esc(L.sub)}</p>
      </div>
      <button type="button" class="print-btn" onclick="window.print()">${esc(L.printBtn)}</button>
    </div>
    <div class="grid">${cardsHtml}</div>
  </div>
</body>
</html>`

  const win = window.open('', '_blank', 'noopener,noreferrer')
  if (!win) {
    // Fallback download as standalone printable HTML if popup blocked
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'pulse30-plano-30-dias.html'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
    return
  }
  win.document.open()
  win.document.write(html)
  win.document.close()
}
