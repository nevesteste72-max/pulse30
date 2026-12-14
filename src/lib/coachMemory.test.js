// @vitest-environment happy-dom
// frontend/src/lib/coachMemory.test.js
import { describe, it, expect, beforeEach } from 'vitest'
import {
  loadCoachMemory,
  saveCoachMemory,
  recordMemoryFact,
  recordUserNote,
  recordSubstitution,
  recordSessionCompleted,
  recordChatTurn,
  extractAutoFacts,
  clearCoachMemory,
  formatMemoryPrompt,
  loadCustomShortcuts,
  saveCustomShortcuts,
  loadTutorSettings,
  saveTutorSettings,
  updateChatMessage,
  buildPersonalizedPlan,
  saveWorkoutFeedback,
  getLatestWorkoutFeedback,
  MEMORY_STORAGE_KEY
} from './coachMemory.js'

describe('coachMemory module', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('loads default structure when storage is empty', () => {
    const mem = loadCoachMemory()
    expect(mem.athleteProfile).toBeDefined()
    expect(mem.exercisePreferences.substitutionsHistory).toEqual([])
    expect(mem.memoryFacts).toEqual([])
    expect(mem.conversationHistory).toEqual([])
  })

  it('records memory facts without duplication', () => {
    recordMemoryFact('Atleta prefere treinar sem salto')
    recordMemoryFact('Atleta prefere treinar sem salto') // duplicate
    recordMemoryFact('Dor no joelho esquerdo')

    const mem = loadCoachMemory()
    expect(mem.memoryFacts.length).toBe(2)
    expect(mem.memoryFacts[0]).toBe('Dor no joelho esquerdo')
    expect(mem.memoryFacts[1]).toBe('Atleta prefere treinar sem salto')
  })

  it('records exercise substitutions and generates memory facts', () => {
    recordSubstitution({
      fromId: '0987',
      fromName: 'Agachamento Búlgaro',
      toId: '1408',
      toName: 'Elevação Pélvica',
      reason: 'Proteção do tendão patelar'
    })

    const mem = loadCoachMemory()
    expect(mem.exercisePreferences.avoided).toContain('0987')
    expect(mem.exercisePreferences.preferred).toContain('1408')
    expect(mem.exercisePreferences.substitutionsHistory.length).toBe(1)
    expect(mem.memoryFacts.some(f => f.includes('Elevação Pélvica'))).toBe(true)
  })

  it('extracts auto-facts from user chat messages for injuries and preferences', () => {
    extractAutoFacts('Olá coach, o meu joelho está a doer muito hoje')
    const mem1 = loadCoachMemory()
    expect(mem1.athleteProfile.injuries).toContain('knee')
    expect(mem1.memoryFacts.some(f => f.includes('joelho'))).toBe(true)

    extractAutoFacts('Eu costumo treinar de manhã antes de ir trabalhar')
    const mem2 = loadCoachMemory()
    expect(mem2.memoryFacts.some(f => f.includes('manhã'))).toBe(true)
  })

  it('records session completion and logs in history', () => {
    recordSessionCompleted({
      day: 3,
      durationMinutes: 25,
      completedCount: 4,
      feedback: 'Ótima sensação no core'
    })

    const mem = loadCoachMemory()
    expect(mem.sessionHistory.length).toBe(1)
    expect(mem.sessionHistory[0].day).toBe(3)
    expect(mem.memoryFacts.some(f => f.includes('Dia 3 concluído'))).toBe(true)
    expect(mem.memoryFacts.some(f => f.includes('Ótima sensação'))).toBe(true)
  })

  it('formats prompt block with facts and substitutions', () => {
    recordMemoryFact('Sensibilidade lombar')
    recordSubstitution({
      fromId: '0001',
      fromName: 'Sit-up',
      toId: '1408',
      toName: 'Ponte',
      reason: 'Descompressão lombar'
    })

    const prompt = formatMemoryPrompt()
    expect(prompt).toContain('FATOS MEMORIZADOS SOBRE O ATLETA')
    expect(prompt).toContain('Sensibilidade lombar')
    expect(prompt).toContain('SUBSTITUIÇÕES DE EXERCÍCIOS JÁ EFETUADAS')
    expect(prompt).toContain('Sit-up ➔ Ponte')
  })

  it('clears memory cleanly when requested', () => {
    recordMemoryFact('Teste para apagar')
    expect(loadCoachMemory().memoryFacts.length).toBe(1)

    clearCoachMemory()
    expect(loadCoachMemory().memoryFacts.length).toBe(0)
  })

  it('manages custom shortcuts and persists them', () => {
    const defaults = loadCustomShortcuts()
    expect(defaults.length).toBeGreaterThanOrEqual(3)
    expect(defaults.some(s => s.label === 'Proteger joelho')).toBe(true)

    const updated = [
      ...defaults,
      { id: 'custom_1', label: 'Alongar pescoço', icon: 'Shield', prompt: 'Como alongar o pescoço?' }
    ]
    saveCustomShortcuts(updated)

    const reloaded = loadCustomShortcuts()
    expect(reloaded.length).toBe(defaults.length + 1)
    expect(reloaded.some(s => s.label === 'Alongar pescoço')).toBe(true)
  })

  it('manages tutor settings and persists them', () => {
    const defaultSettings = loadTutorSettings()
    expect(defaultSettings.name).toBe('Pulse30 Coach')
    expect(defaultSettings.tone).toBe('balanced')

    saveTutorSettings({ name: 'Coach VIP', tone: 'energetic' })
    const reloaded = loadTutorSettings()
    expect(reloaded.name).toBe('Coach VIP')
    expect(reloaded.tone).toBe('energetic')
  })

  it('manages workout feedback and adjusts memory', () => {
    const fb = saveWorkoutFeedback({ day: 3, rating: 'heavy', label: 'Muito Puxado' })
    expect(fb).toBeDefined()
    expect(fb.rating).toBe('heavy')
    expect(fb.day).toBe(3)

    const latest = getLatestWorkoutFeedback()
    expect(latest).toBeDefined()
    expect(latest.rating).toBe('heavy')
    expect(latest.label).toBe('Muito Puxado')
  })

  it('persists chat messages with metadata and updates applied status', () => {
    const plan = buildPersonalizedPlan({ day: 2, goal: 'burn', painReport: 'dor no joelho' })
    expect(plan).toBeDefined()
    expect(plan.reason).toContain('joelho')
    expect(plan.exercises.length).toBeGreaterThanOrEqual(3)

    recordChatTurn('ai', 'Aqui tens o teu plano adaptado', {
      id: 'ai_msg_1',
      suggestedPlan: plan,
      applied: false
    })

    let mem = loadCoachMemory()
    expect(mem.conversationHistory.length).toBe(1)
    expect(mem.conversationHistory[0].id).toBe('ai_msg_1')
    expect(mem.conversationHistory[0].applied).toBe(false)
    expect(mem.conversationHistory[0].suggestedPlan).toBeDefined()

    // Now update message to applied
    updateChatMessage('ai_msg_1', { applied: true })
    mem = loadCoachMemory()
    expect(mem.conversationHistory[0].applied).toBe(true)
  })
})

