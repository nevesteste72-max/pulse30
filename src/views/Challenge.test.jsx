import { describe, it, expect, vi } from 'vitest'

vi.mock('../store/useStore.js', () => ({
  useStore: () => ({ S: {}, update: () => {} })
}))

import { getHeroImageForDay, getTodayMusclesLoad, getMuscleChipsForDay } from './Challenge.jsx'

describe('Challenge View - Mockup & Gender Image Mapping', () => {
  it('correctly maps images for Mulher (Female)', () => {
    expect(getHeroImageForDay('female', { title: 'Postura Elegante & Costas Firmes', isRest: false }))
      .toBe('/gyn/costas_mulher.webp')

    expect(getHeroImageForDay('female', { title: 'Queima & Definição do Abdómen', isRest: false }))
      .toBe('/gyn/abdomem_mulher.webp')

    expect(getHeroImageForDay('female', { title: 'Glúteos Firmes & Tonificados', isRest: false }))
      .toBe('/gyn/gluteo_mulher.webp')

    expect(getHeroImageForDay('female', { title: 'Pernas Firmes & Sem Celulite', isRest: false }))
      .toBe('/gyn/pernas_mulher.webp')

    expect(getHeroImageForDay('female', { title: 'Definição de Braços & Firmeza', isRest: false }))
      .toBe('/gyn/biceps_mulher.webp')

    expect(getHeroImageForDay('female', { title: 'Recuperação Ativa & Mobilidade', isRest: true }))
      .toBe('/gyn/descanso_mulher.webp')
  })

  it('correctly maps images for Homem (Male)', () => {
    expect(getHeroImageForDay('male', { title: 'Dorsal Larga & Costas Fortes', isRest: false }))
      .toBe('/gyn/costas_homem.webp')

    expect(getHeroImageForDay('male', { title: 'Core & Abdómen Rasgado', isRest: false }))
      .toBe('/gyn/abdomem_homem.webp')

    expect(getHeroImageForDay('male', { title: 'Glúteos & Posterior de Aço', isRest: false }))
      .toBe('/gyn/gluteo_homem.webp')

    expect(getHeroImageForDay('male', { title: 'Pernas & Coxas Potentes', isRest: false }))
      .toBe('/gyn/pernas_homem.webp')

    expect(getHeroImageForDay('male', { title: 'Volume Muscular de Braços & Peitoral', isRest: false }))
      .toBe('/gyn/musculo_homem.webp')

    expect(getHeroImageForDay('male', { title: 'Descanso Ativo', isRest: true }))
      .toBe('/gyn/descanso_homem.webp')
  })

  it('correctly calculates targeted muscles load for Zonas Trabalhadas', () => {
    const backLoad = getTodayMusclesLoad({ title: 'Postura Elegante & Costas Firmes', isRest: false })
    expect(backLoad['upper-back']).toBeGreaterThanOrEqual(14)
    expect(backLoad.trapezius).toBeGreaterThanOrEqual(14)

    const absLoad = getTodayMusclesLoad({ title: 'Queima & Definição do Abdómen', isRest: false })
    expect(absLoad.abs).toBeGreaterThanOrEqual(14)
    expect(absLoad.obliques).toBeGreaterThanOrEqual(14)

    const glutesLoad = getTodayMusclesLoad({ title: 'Glúteos Firmes & Tonificados', isRest: false })
    expect(glutesLoad.gluteal).toBeGreaterThanOrEqual(14)

    const restLoad = getTodayMusclesLoad({ title: 'Descanso', isRest: true })
    expect(Object.keys(restLoad).length).toBe(0)
  })

  it('provides descriptive muscle chips for each day focus', () => {
    const chipsBack = getMuscleChipsForDay({ title: 'Costas & Postura' })
    expect(chipsBack).toContain('Costas Superior')
    expect(chipsBack).toContain('Dorsal')

    const chipsRest = getMuscleChipsForDay({ title: 'Descanso', isRest: true })
    expect(chipsRest).toContain('Recuperação Ativa')
  })
})
