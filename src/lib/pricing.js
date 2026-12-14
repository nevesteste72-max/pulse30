// Prices shown in the app. The amounts actually charged are set server-side in api/_lib/core.js;
// keep both in step.
export const TRIAL_DAYS = 7
export const TRIAL_PRICE = 1.0
export const PLAN_PRICES = {
  annual: {
    amount: 39.9,
    days: 365,
    label: { pt: '39,90 €/ano', es: '39,90 €/año', en: '€39.90/year', fr: '39,90 €/an', pl: '39,90 €/rok' }
  },
  quarterly: {
    amount: 24.9,
    days: 90,
    label: { pt: '24,90 €/3 meses', es: '24,90 €/3 meses', en: '€24.90/3 months', fr: '24,90 €/3 mois', pl: '24,90 €/3 mies.' }
  },
  monthly: {
    amount: 9.9,
    days: 30,
    label: { pt: '9,90 €/mês', es: '9,90 €/mes', en: '€9.90/month', fr: '9,90 €/mois', pl: '9,90 €/mies.' }
  }
}

const LOCALES = { pt: 'pt-PT', es: 'es-ES', en: 'en-GB', fr: 'fr-FR', pl: 'pl-PL' }
const pick = lang => (LOCALES[lang] ? lang : 'pt')

export const fmtEur = (amount, lang = 'pt') => {
  const n = Number(amount).toFixed(2)
  return lang === 'en' ? `€${n}` : `${n.replace('.', ',')} €`
}

// Date of the first full charge if the trial started now.
export function firstChargeDate(lang = 'pt', from = new Date(), trialDays = TRIAL_DAYS) {
  const d = new Date(from.getTime() + trialDays * 86400000)
  return d.toLocaleDateString(LOCALES[pick(lang)], { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function planUnit(plan, lang) {
  if (plan === 'quarterly') {
    if (lang === 'es') return '/3 meses'
    if (lang === 'en') return '/3 months'
    if (lang === 'fr') return '/3 mois'
    if (lang === 'pl') return '/3 mies.'
    return '/3 meses'
  }
  const annual = plan !== 'monthly'
  if (lang === 'es') return annual ? '/año' : '/mes'
  if (lang === 'en') return annual ? '/year' : '/month'
  if (lang === 'fr') return annual ? '/an' : '/mois'
  if (lang === 'pl') return annual ? '/rok' : '/mies.'
  return annual ? '/ano' : '/mês'
}

const TEXT = {
  pt: (todayPrice, days, date, price) => `Pagas ${todayPrice} hoje por ${days} dias de acesso. Se não cancelares antes de ${date}, a subscrição renova automaticamente por ${price} até cancelares. Podes cancelar a qualquer momento na app, em "Gerir subscrição".`,
  es: (todayPrice, days, date, price) => `Pagas ${todayPrice} hoy por ${days} días de acceso. Si no cancelas antes del ${date}, la suscripción se renueva automáticamente por ${price} hasta que la canceles. Puedes cancelar en cualquier momento en la app, en "Gestionar suscripción".`,
  en: (todayPrice, days, date, price) => `You pay ${todayPrice} today for ${days} days of access. Unless you cancel before ${date}, the subscription renews automatically at ${price} until you cancel. You can cancel any time in the app under "Manage subscription".`,
  fr: (todayPrice, days, date, price) => `Tu paies ${todayPrice} aujourd'hui pour ${days} jours d'accès. Si tu n'annules pas avant le ${date}, l'abonnement se renouvelle automatiquement à ${price} jusqu'à résiliation. Tu peux annuler à tout moment dans l'app, dans « Gérer l'abonnement ».`,
  pl: (todayPrice, days, date, price) => `Płacisz ${todayPrice} dziś za ${days} dni dostępu. Jeśli nie anulujesz przed ${date}, subskrypcja odnowi się automatycznie w cenie ${price} do czasu rezygnacji. Możesz anulować w każdej chwili w aplikacji w sekcji „Zarządzaj subskrypcją”.`
}

// The auto-renewal terms, stated next to the pay button and agreed to with a checkbox.
// Dynamically adapts when a verified friend/VIP invite grants free trial days (€0 today)
// or when an invite / scratch-card promo discount applies to the first renewal cycle.
export function renewalDisclosure(plan, lang = 'pt', from = new Date(), invite = null, promoDiscountPct = 0) {
  const l = pick(lang)
  const p = PLAN_PRICES[plan] || PLAN_PRICES.annual
  const days = invite?.valid ? (invite.trialDays || 15) : TRIAL_DAYS
  const todayPrice = fmtEur(invite?.valid ? 0 : TRIAL_PRICE, l)
  const pct = invite?.valid && invite.discountPct > 0
    ? invite.discountPct
    : (!invite?.valid && promoDiscountPct > 0 ? promoDiscountPct : 0)
  const discounted = pct > 0 ? +(p.amount * (1 - pct / 100)).toFixed(2) : p.amount
  const renewalPrice = pct > 0
    ? `${fmtEur(discounted, l)}${planUnit(plan, l)} (−${pct}%)`
    : p.label[l]
  return TEXT[l](todayPrice, days, firstChargeDate(l, from, days), renewalPrice)
}
