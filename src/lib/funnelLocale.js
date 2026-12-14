// Dynamic URL language & campaign branch routing (?lang=pl|fr|en|es|pt & ?branch=military),
// deterministic Fitness Score (0-100), and personalized dynamic promo code generation.

export const SUPPORTED_QUIZ_LANGS = ['pt', 'en', 'fr', 'pl', 'es']

function readParam(key, search = '', hash = '') {
  const fromSearch = new URLSearchParams(search || '').get(key)
  if (fromSearch) return fromSearch
  const h = String(hash || '')
  const qIdx = h.indexOf('?')
  if (qIdx !== -1) {
    const fromHash = new URLSearchParams(h.slice(qIdx)).get(key)
    if (fromHash) return fromHash
  }
  return ''
}

export function normalizeQuizLang(raw) {
  const code = String(raw || '').trim().toLowerCase().slice(0, 2)
  return SUPPORTED_QUIZ_LANGS.includes(code) ? code : ''
}

// Priority: 1. Explicit URL ?lang= (from Meta/Google Ads) -> 2. Saved preference -> 3. Browser language -> 'pt'
export function detectInitialLang({
  search = typeof window !== 'undefined' ? window.location.search : '',
  hash = typeof window !== 'undefined' ? window.location.hash : '',
  savedLang = '',
  browserLangs = typeof navigator !== 'undefined'
    ? (Array.isArray(navigator.languages) && navigator.languages.length ? navigator.languages : [navigator.language || ''])
    : []
} = {}) {
  const fromUrl = normalizeQuizLang(readParam('lang', search, hash))
  if (fromUrl) return fromUrl

  const fromSaved = normalizeQuizLang(savedLang)
  if (fromSaved) return fromSaved

  for (const bl of browserLangs || []) {
    const m = normalizeQuizLang(bl)
    if (m) return m
  }
  return 'pt'
}

export function detectFunnelBranch({
  search = typeof window !== 'undefined' ? window.location.search : '',
  hash = typeof window !== 'undefined' ? window.location.hash : ''
} = {}) {
  const raw = readParam('branch', search, hash) || readParam('branch-name', search, hash) || readParam('utm_campaign', search, hash)
  if (/militar|military|wojsk|calisth|calisten/i.test(raw)) return 'military'
  return 'default'
}

export function detectInitialGender({
  search = typeof window !== 'undefined' ? window.location.search : '',
  hash = typeof window !== 'undefined' ? window.location.hash : ''
} = {}) {
  const raw = readParam('gender', search, hash).trim().toLowerCase()
  if (raw === 'male' || raw === 'm' || raw === 'homem') return 'male'
  if (raw === 'female' || raw === 'f' || raw === 'mulher') return 'female'
  return ''
}

// Honest, deterministic 0-100 Fitness Score modeled on Muscle Booster's diagnostic interstitial:
// Strength (0-30), Endurance (0-30), Consistency (0-40).
export function computeFitnessScore({
  activityLevel = 'sedentary',
  dailyTime = 20,
  energyDip = 'often',
  sleepQuality = 'fair',
  age = 35,
  currentWeight = 78,
  height = 175
} = {}) {
  const hM = Math.max(1.2, Number(height || 175) / 100)
  const bmi = Number(currentWeight || 78) / (hM * hM)

  // Strength (0-30)
  let strength = activityLevel === 'active' ? 24 : activityLevel === 'light' ? 17 : 11
  if (age >= 50) strength = Math.max(8, strength - 2)
  if (bmi > 30) strength = Math.max(8, strength - 2)

  // Endurance (0-30)
  let endurance = energyDip === 'rare' ? 25 : energyDip === 'sometimes' ? 18 : 12
  if (sleepQuality === 'good') endurance = Math.min(30, endurance + 3)
  else if (sleepQuality === 'poor') endurance = Math.max(8, endurance - 3)

  // Consistency potential (0-40)
  let consistency = activityLevel === 'active' ? 32 : activityLevel === 'light' ? 25 : 18
  if (dailyTime >= 20) consistency = Math.min(40, consistency + 4)
  if (dailyTime >= 30) consistency = Math.min(40, consistency + 2)

  const total = Math.max(25, Math.min(95, strength + endurance + consistency))
  const levelKey = total >= 72 ? 'advanced' : total >= 50 ? 'intermediate' : 'beginner'
  const projectedTotal = Math.min(96, Math.max(total + 18, 82))

  return {
    total,
    projectedTotal,
    levelKey,
    strength: { score: strength, max: 30 },
    endurance: { score: endurance, max: 30 },
    consistency: { score: consistency, max: 40 }
  }
}

// Personalized dynamic promo code (e.g. "Marek" -> "marek_30d", "João" -> "joao_30d")
export function buildPromoCode(name = '') {
  const first = String(name || '')
    .trim()
    .split(/\s+/)[0] || ''
  const clean = first
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/gi, 'l')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase()
    .slice(0, 12)
  return `${clean || 'pulse'}_30d`
}
