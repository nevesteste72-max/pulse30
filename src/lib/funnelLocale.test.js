import { describe, it, expect } from 'vitest'
import {
  detectInitialLang,
  detectFunnelBranch,
  detectInitialGender,
  computeFitnessScore,
  buildPromoCode
} from './funnelLocale.js'
import { getQuizText } from './quizTranslations.js'
import { renewalDisclosure } from './pricing.js'

describe('funnelLocale routing & personalization', () => {
  it('prioritizes explicit ?lang= over saved and browser languages, supporting PL/FR/EN/ES/PT', () => {
    expect(detectInitialLang({ search: '?lang=pl', savedLang: 'pt', browserLangs: ['en-GB'] })).toBe('pl')
    expect(detectInitialLang({ search: '', hash: '#/quiz?lang=fr', savedLang: 'pt', browserLangs: ['pt-PT'] })).toBe('fr')
    expect(detectInitialLang({ search: '', savedLang: 'en', browserLangs: ['pt-PT'] })).toBe('en')
    expect(detectInitialLang({ search: '', savedLang: '', browserLangs: ['pl-PL', 'en-US'] })).toBe('pl')
    expect(detectInitialLang({ search: '', savedLang: '', browserLangs: ['de-DE'] })).toBe('pt')
  })

  it('detects military branch and optional gender from URL params', () => {
    expect(detectFunnelBranch({ search: '?lang=pl&branch=military' })).toBe('military')
    expect(detectFunnelBranch({ search: '?branch-name=military_workout&gender=male' })).toBe('military')
    expect(detectFunnelBranch({ search: '?utm_campaign=trening_wojskowy_pl' })).toBe('military')
    expect(detectFunnelBranch({ search: '' })).toBe('default')
    expect(detectInitialGender({ search: '?gender=male' })).toBe('male')
    expect(detectInitialGender({ hash: '#/quiz?gender=female' })).toBe('female')
  })

  it('computes deterministic 0-100 fitness score with 3 bounded sub-bars', () => {
    const beginner = computeFitnessScore({ activityLevel: 'sedentary', dailyTime: 15, energyDip: 'often', sleepQuality: 'poor', age: 40, currentWeight: 95, height: 175 })
    const active = computeFitnessScore({ activityLevel: 'active', dailyTime: 30, energyDip: 'rare', sleepQuality: 'good', age: 28, currentWeight: 75, height: 180 })
    expect(beginner.total).toBeGreaterThanOrEqual(25)
    expect(beginner.total).toBeLessThan(active.total)
    expect(beginner.levelKey).toBe('beginner')
    expect(active.levelKey).toBe('advanced')
    expect(beginner.projectedTotal).toBeGreaterThan(beginner.total)
  })

  it('generates clean ASCII dynamic promo codes including Polish/Portuguese diacritics', () => {
    expect(buildPromoCode('Łukasz Kowalski')).toBe('lukasz_30d')
    expect(buildPromoCode('João Silva')).toBe('joao_30d')
    expect(buildPromoCode('François')).toBe('francois_30d')
    expect(buildPromoCode('')).toBe('pulse_30d')
  })

  it('serves native Polish Funnel 2.0 translations and 3-tier quarterly + scratch-card disclosures', () => {
    expect(getQuizText('pl', 's0MilitaryTitle')).toContain('Wojskowy')
    expect(getQuizText('pl', 'scratchTitle')).toContain('Zdrap')
    expect(getQuizText('fr', 'planQuarterlyBadge')).toBe('PLUS POPULAIRE')
    expect(getQuizText('en', 'planQuarterlyBadge')).toBe('MOST POPULAR')

    const plDisc = renewalDisclosure('quarterly', 'pl', new Date('2026-11-29T12:00:00Z'), null, 30)
    expect(plDisc).toContain('1,00 €')
    expect(plDisc).toContain('17,43 €')
    expect(plDisc).toContain('−30%')
    expect(plDisc).toContain('/3 mies.')
  })

  it('serves Gender-First Screen 1 & Screen 2 translations across all 5 languages (PT-PT uses tu)', () => {
    const genderKeys = [
      's1GenderBadge',
      's1GenderMilitaryBadge',
      's1GenderTitle',
      's1GenderMilitaryTitle',
      's1GenderSub',
      'genderMaleCard',
      'genderFemaleCard',
      's0AgeTitle',
      'age1829',
      'age50plus'
    ]
    for (const lang of ['pt', 'pl', 'fr', 'en', 'es']) {
      for (const key of genderKeys) {
        const val = getQuizText(lang, key)
        expect(val, `missing ${lang}.${key}`).toBeTruthy()
        expect(val).not.toBe(key)
      }
    }
    expect(getQuizText('pt', 's1GenderTitle')).toBe('Qual é o teu género?')
    expect(getQuizText('pt', 's1GenderSub').toLowerCase()).not.toContain('você')
    expect(getQuizText('pl', 'genderMaleCard')).toBe('Mężczyzna')
    expect(getQuizText('pl', 'genderFemaleCard')).toBe('Kobieta')
    expect(getQuizText('fr', 'genderMaleCard')).toBe('Homme')
    expect(getQuizText('en', 'genderMaleCard')).toBe('Men')
    expect(getQuizText('es', 'genderFemaleCard')).toBe('Mujer')
  })
})
