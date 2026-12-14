import { useStore } from '../store/useStore.js'
import { setsDoneActive } from './history.js'

/**
 * Calculates honest elapsed seconds for an active workout session,
 * factoring in accumulated pause duration and current pause state.
 */
export function getWorkoutElapsedSec(active) {
  if (!active || !active.start) return 0
  const now = Date.now()
  const totalPaused = active.totalPausedMs || 0
  const currentPause = active.isPaused && active.pausedAt ? Math.max(0, now - active.pausedAt) : 0
  return Math.max(0, Math.floor((now - active.start - totalPaused - currentPause) / 1000))
}

/**
 * Returns clean progress metrics for the session controller and summary.
 */
export function getWorkoutProgress(active) {
  if (!active || !Array.isArray(active.entries)) {
    return {
      totalSets: 0,
      doneSets: 0,
      remainingSets: 0,
      progressPct: 0,
      allDone: false,
      isPaused: false,
      currentExIdx: 0,
      totalExercises: 0
    }
  }

  const totalSets = active.entries.reduce((n, e) => n + (e.sets?.length || 0), 0)
  const doneSets = setsDoneActive(active)
  const remainingSets = Math.max(0, totalSets - doneSets)
  const progressPct = totalSets > 0 ? Math.round((doneSets / totalSets) * 100) : 0
  const allDone = totalSets > 0 && doneSets >= totalSets
  const isPaused = !!active.isPaused
  const currentExIdx = Math.min(active.cur || 0, Math.max(0, active.entries.length - 1))
  const totalExercises = active.entries.length

  return {
    totalSets,
    doneSets,
    remainingSets,
    progressPct,
    allDone,
    isPaused,
    currentExIdx,
    totalExercises
  }
}

/**
 * Pauses the active workout timer and freezes session state without completing sets.
 */
export function pauseWorkout() {
  const S = useStore.getState().S
  if (!S.active || S.active.isPaused) return
  useStore.getState().update(s => {
    if (s.active && !s.active.isPaused) {
      s.active.isPaused = true
      s.active.pausedAt = Date.now()
    }
  })
}

/**
 * Resumes the active workout timer and returns user to exact exercise & series.
 */
export function resumeWorkout() {
  const S = useStore.getState().S
  if (!S.active) return
  useStore.getState().update(s => {
    if (s.active && s.active.isPaused) {
      const now = Date.now()
      const pausedAt = s.active.pausedAt || now
      s.active.totalPausedMs = (s.active.totalPausedMs || 0) + Math.max(0, now - pausedAt)
      s.active.isPaused = false
      s.active.pausedAt = null
    }
  })
}

/**
 * Toggles pause/resume state.
 */
export function togglePlayPauseWorkout() {
  const S = useStore.getState().S
  if (!S.active) return
  if (S.active.isPaused) {
    resumeWorkout()
  } else {
    pauseWorkout()
  }
}
