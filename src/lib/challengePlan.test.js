import { describe, it, expect } from 'vitest'
import { buildChallenge, buildPlanDays, normalizeAnswers, TARGET_EXERCISES, LEGACY_EXERCISE_SWAP } from './challengePlan.js'
import { EXIDX } from './exercises.js'

describe('normalizeAnswers', () => {
  it('turns Stripe metadata strings back into typed answers', () => {
    const a = normalizeAnswers({ goal: 'tone', gender: 'male', age: '41', height: '180', currentWeight: '92', targetWeight: '84', dailyTime: '15', targetZones: 'abs,arms', injuries: 'knee' })
    expect(a).toMatchObject({ goal: 'tone', gender: 'male', age: 41, height: 180, currentWeight: 92, targetWeight: 84, dailyTime: 15, targetZones: ['abs', 'arms'], injuries: ['knee'], impactPreference: 'low_impact' })
  })

  it('falls back to safe defaults on missing or bogus values', () => {
    const a = normalizeAnswers({ goal: 'hack', age: 'abc', height: '9999', targetZones: 'abs,<script>' })
    expect(a.goal).toBe('burn')
    expect(a.age).toBe(30)
    expect(a.height).toBe(165)
    expect(a.targetZones).toEqual(['abs'])
  })
})

describe('buildPlanDays', () => {
  it('builds 30 days with a rest day every 7th', () => {
    const days = buildPlanDays({ goal: 'burn', targetZones: ['abs', 'glutes'], injuries: [], dailyTime: 20 })
    expect(days).toHaveLength(30)
    expect(days.filter(d => d.isRest).map(d => d.day)).toEqual([7, 14, 21, 28])
  })

  it('never repeats an exercise inside a day', () => {
    for (const injuries of [[], ['knee'], ['shoulder', 'wrist'], ['knee', 'lower_back']]) {
      for (const d of buildPlanDays({ goal: 'muscle', targetZones: ['legs', 'arms', 'back'], injuries, dailyTime: 30 })) {
        expect(new Set(d.exerciseIds).size).toBe(d.exerciseIds.length)
        expect(d.exerciseIds.length).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('keeps squats, lunges and jumps out of a plan for a bad knee', () => {
    const ids = buildPlanDays({ goal: 'burn', targetZones: ['legs', 'glutes'], injuries: ['knee'], dailyTime: 20 }).flatMap(d => d.exerciseIds)
    for (const banned of ['3769', '1685', '3470', '2368', '3220']) expect(ids).not.toContain(banned)
  })

  it('uses only body-weight exercises that exist in the catalogue', () => {
    const ids = new Set([...Object.values(TARGET_EXERCISES).flat().map(e => e.id), ...Object.values(LEGACY_EXERCISE_SWAP)])
    for (const days of [buildPlanDays({ goal: 'burn', targetZones: ['abs', 'glutes', 'legs', 'arms', 'back'], dailyTime: 30 })])
      for (const d of days) d.exerciseIds.forEach(id => ids.add(id))
    for (const id of ids) {
      expect(EXIDX[id], id).toBeTruthy()
      expect(EXIDX[id].eq, id).toBe('body weight')
    }
  })

  it('gives more exercises to longer workouts, a short day 1 and varied repeats', () => {
    const short = buildPlanDays({ goal: 'burn', targetZones: ['abs'], dailyTime: 15 })
    const long = buildPlanDays({ goal: 'burn', targetZones: ['abs'], dailyTime: 30 })
    // warm-up + main block + cool-down
    expect(short[0].exerciseIds).toHaveLength(5)      // day 1: 3 main moves only
    expect(short[1].exerciseIds).toHaveLength(6)      // 4 main
    expect(long[1].exerciseIds).toHaveLength(8)       // 6 main
    expect(short[1].exerciseIds).not.toEqual(short[2].exerciseIds)
  })

  it('pregnancy: nothing lying down, no impact, no crunches or holds', () => {
    const tagged = Object.fromEntries(Object.values(TARGET_EXERCISES).flat().map(e => [e.id, e.avoid || []]))
    const days = buildPlanDays({ goal: 'tone', targetZones: ['abs', 'glutes', 'legs', 'arms', 'back'], conditions: ['gravidez'], dailyTime: 20 })
    for (const id of days.flatMap(d => d.exerciseIds)) {
      for (const tag of ['sup', 'pro', 'imp', 'fx', 'iso', 'abd']) expect(tagged[id] || [], id).not.toContain(tag)
    }
  })

  it('scoliosis: no twisting moves', () => {
    const tagged = Object.fromEntries(Object.values(TARGET_EXERCISES).flat().map(e => [e.id, e.avoid || []]))
    const ids = buildPlanDays({ goal: 'burn', targetZones: ['abs', 'back'], conditions: ['escoliose'], dailyTime: 20 }).flatMap(d => d.exerciseIds)
    for (const id of ids) expect(tagged[id] || [], id).not.toContain('rot')
  })

  it('progresses: week 1 two sets, then three with more reps', () => {
    const { routines } = buildChallenge({ goal: 'burn', targetZones: 'abs', dailyTime: 20 })
    const reps = r => r.ex.find(e => e.mode === 'reps')
    expect(reps(routines[1]).sets).toBe(2)
    expect(reps(routines[15]).sets).toBe(3)
    expect(reps(routines[22]).reps).toBeGreaterThan(reps(routines[1]).reps)
    expect(routines[1].ex.every(e => e.restSec === 30)).toBe(true)
  })
})

describe('buildChallenge', () => {
  it('gives the same plan from the quiz state and from its metadata round-trip', () => {
    const quiz = { goal: 'burn', gender: 'female', age: 30, height: 165, currentWeight: 70, targetWeight: 62, dailyTime: 20, targetZones: ['abs', 'glutes'], injuries: [] }
    const meta = Object.fromEntries(Object.entries(quiz).map(([k, v]) => [k, Array.isArray(v) ? v.join(',') : String(v)]))
    expect(buildChallenge(meta).challenge.days).toEqual(buildChallenge(quiz).challenge.days)
  })

  it('creates one routine per day and a first weigh-in', () => {
    const { challenge, routines, bodyweight } = buildChallenge({ currentWeight: 80 })
    expect(routines).toHaveLength(30)
    expect(routines[0].id).toBe('chal_d1')
    expect(challenge.currentDay).toBe(1)
    expect(bodyweight.w).toBe(80)
  })
})
