// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import AICoachModal, { getShortcutIcon, AVAILABLE_SHORTCUT_ICONS } from './AICoachModal.jsx'

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn()
}))

vi.mock('../store/useStore.js', () => ({
  useStore: (selector) => selector({
    S: {
      challenge: {
        name: 'Maria',
        currentDay: 2,
        streak: 2,
        gender: 'female',
        injuries: ['knee']
      },
      workouts: []
    },
    user: { name: 'Maria' }
  })
}))

vi.mock('../lib/api.js', () => ({
  api: vi.fn().mockResolvedValue({
    ok: true,
    advice: '**Vamos proteger o joelho hoje.**\n\nFoco no tronco e braços sem impacto.'
  })
}))

globalThis.IS_REACT_ACT_ENVIRONMENT = true

describe('AICoachModal Component', () => {
  let container
  let root

  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('pulse30_coach_ok', '1')   // first-use notice already accepted
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  it('renders header, context bar, and shortcuts matching the mockup', async () => {
    await act(async () => {
      root.render(
        <AICoachModal
          open={true}
          onClose={() => {}}
          currentDay={2}
          todayExercises={[{ name: 'Prancha' }]}
        />
      )
    })

    const html = container.innerHTML

    // Header elements
    expect(html).toContain('Pulse30 Coach')
    expect(html).toContain('Tutor de treino')
    expect(html).not.toContain('Gemini ativo')
    expect(container.querySelector('.coach-avatar-circle')).not.toBeNull()

    // Context bar
    expect(html).toContain('Dia 2/30')

    // Shortcuts section matching mockup
    expect(html).toContain('Atalhos')
    expect(html).toContain('Proteger joelho')
    expect(html).toContain('Proteger lombar')
    expect(html).toContain('Ombros')

    // Input bar
    expect(html).toContain('Escreve ao teu tutor...')

    // Gemini API key should NOT be present anywhere in the UI
    expect(html).not.toContain('Chave Google Gemini')
    expect(html).not.toContain('Insira a sua chave Gemini')
  })

  it('provides available shortcut icons including Shield, Dumbbell, and HeartPulse', () => {
    expect(AVAILABLE_SHORTCUT_ICONS.length).toBeGreaterThanOrEqual(5)
    expect(AVAILABLE_SHORTCUT_ICONS.some(i => i.id === 'Shield')).toBe(true)
    expect(AVAILABLE_SHORTCUT_ICONS.some(i => i.id === 'Dumbbell')).toBe(true)
    expect(AVAILABLE_SHORTCUT_ICONS.some(i => i.id === 'HeartPulse')).toBe(true)
  })

  it('opens customization dialog when settings gear is clicked', async () => {
    await act(async () => {
      root.render(
        <AICoachModal
          open={true}
          onClose={() => {}}
          currentDay={2}
        />
      )
    })

    // Click settings button
    const settingsBtn = container.querySelector('.coach-settings-btn')
    expect(settingsBtn).not.toBeNull()

    await act(async () => {
      settingsBtn.click()
    })

    // Customization dialog should appear
    expect(container.innerHTML).toContain('Definições do Tutor &amp; Atalhos')
    expect(container.innerHTML).toContain('Nome do Tutor:')
    expect(container.innerHTML).toContain('Meus Atalhos')
  })
})
