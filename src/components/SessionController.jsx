import { useNavigate } from 'react-router-dom'
import { Play, Pause, Check, FileText } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import { getWorkoutProgress, pauseWorkout, resumeWorkout } from '../lib/workoutSession.js'
import { finishWorkout } from '../sheets.jsx'
import { tx } from '../lib/appText.js'

export default function SessionController({ onStart, onOpenSummary, compact = false }) {
  const navigate = useNavigate()
  const S = useStore(s => s.S)
  const active = S.active
  const progress = getWorkoutProgress(active)

  // Circumference for circular progress ring
  const radius = compact ? 26 : 38
  const strokeWidth = compact ? 3.5 : 4.5
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference * (1 - (progress.totalSets > 0 ? progress.doneSets / progress.totalSets : 0))

  // 1. NO ACTIVE WORKOUT
  if (!active) {
    return (
      <div className="session-controller-container" style={{ textAlign: 'center' }}>
        <button
          type="button"
          className="btn-circular-session-cta"
          onClick={onStart}
          aria-label={tx('Começar treino de hoje')}
          style={{
            width: '100%',
            background: 'linear-gradient(135deg, #FF6A1F 0%, #FF6A1F 100%)',
            color: '#1A0C03',
            border: 'none',
            borderRadius: 16,
            padding: '14px 20px',
            fontSize: 16,
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            cursor: 'pointer',
            boxShadow: '0 4px 14px rgba(255, 106, 31, 0.455)',
            userSelect: 'none'
          }}
        >
          <div style={{
            width: 32,
            height: 32,
            borderRadius: '50%',
            background: 'rgba(255, 255, 255, 0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Play size={18} fill="#141915" color="#FFFFFF" style={{ marginLeft: 2 }} />
          </div>
          <span>{tx('COMEÇAR TREINO')}</span>
        </button>
      </div>
    )
  }

  // 2. ACTIVE WORKOUT (RUNNING, PAUSED, OR COMPLETED)
  const isRunning = !progress.isPaused && !progress.allDone
  const isPaused = progress.isPaused && !progress.allDone
  const isAllDone = progress.allDone

  const handleMainButtonClick = () => {
    if (isAllDone) {
      finishWorkout()
    } else if (isRunning) {
      pauseWorkout()
      if (onOpenSummary) onOpenSummary()
    } else if (isPaused) {
      resumeWorkout()
      navigate('/workout')
    }
  }

  return (
    <div
      className="session-controller-box"
      style={{
        background: '#141915',
        border: '1.5px solid rgba(232, 240, 226, 0.14)',
        borderRadius: 16,
        padding: compact ? '12px 14px' : '16px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: isPaused ? '#FFB800' : isAllDone ? '#FF6A1F' : '#FF6A1F',
              boxShadow: isRunning ? '0 0 0 3px rgba(255, 106, 31, 0.26)' : 'none'
            }}
          />
          <span style={{ fontSize: 12, fontWeight: 700, color: isPaused ? '#FFD98A' : '#F3F5EF', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
            {isPaused ? tx('Treino Pausado') : isAllDone ? tx('Treino Concluído') : tx('Treino em Andamento')}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenSummary || (() => navigate('/workout'))}
          aria-label={tx('Ver resumo do treino')}
          style={{
            background: '#1A201B',
            border: 'none',
            borderRadius: 9999,
            padding: '3px 10px',
            fontSize: 11.5,
            fontWeight: 600,
            color: '#CDD4C9',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            cursor: 'pointer'
          }}
        >
          <FileText size={12} color="#FF6A1F" />
          <span>{tx('Resumo')}</span>
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        {/* CIRCULAR PROGRESS RING WITH PLAY/PAUSE/CHECK BUTTON */}
        <div style={{ position: 'relative', width: (radius + strokeWidth) * 2, height: (radius + strokeWidth) * 2, flexShrink: 0 }}>
          <svg
            width={(radius + strokeWidth) * 2}
            height={(radius + strokeWidth) * 2}
            style={{ transform: 'rotate(-90deg)', transformOrigin: '50% 50%' }}
          >
            {/* Background ring */}
            <circle
              cx={radius + strokeWidth}
              cy={radius + strokeWidth}
              r={radius}
              fill="transparent"
              stroke="rgba(232, 240, 226, 0.14)"
              strokeWidth={strokeWidth}
            />
            {/* Active progress ring */}
            <circle
              cx={radius + strokeWidth}
              cy={radius + strokeWidth}
              r={radius}
              fill="transparent"
              stroke={isPaused ? '#FFB800' : '#FF6A1F'}
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              style={{ transition: 'stroke-dashoffset 0.4s ease, stroke 0.3s ease' }}
            />
          </svg>

          {/* Central Play / Pause / Check Button */}
          <button
            type="button"
            onClick={handleMainButtonClick}
            aria-label={isPaused ? tx('Continuar treino') : isRunning ? tx('Pausar treino') : tx('Ver resultado')}
            style={{
              position: 'absolute',
              inset: strokeWidth * 2,
              borderRadius: '50%',
              background: isPaused ? '#2E2A13' : isAllDone ? '#332416' : '#FF6A1F',
              color: isPaused ? '#FFD98A' : isAllDone ? '#FF8A45' : '#1A0C03',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              boxShadow: isRunning ? '0 4px 10px rgba(255, 106, 31, 0.39)' : 'none',
              transition: 'transform 0.15s ease'
            }}
          >
            {isAllDone ? (
              <Check size={24} strokeWidth={3} />
            ) : isPaused ? (
              <Play size={22} fill="#FF6A1F" style={{ marginLeft: 2 }} />
            ) : (
              <Pause size={22} fill="#141915" />
            )}
          </button>
        </div>

        {/* PROGRESS TEXT & CONTEXT */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#F3F5EF', fontVariantNumeric: 'tabular-nums' }}>
            {tx('{0} / {1} séries', progress.doneSets, progress.totalSets)}
          </div>
          <div style={{ fontSize: 12, color: '#A0A99E', marginTop: 2 }}>
            {progress.remainingSets > 0 ? tx('{0} séries restantes', progress.remainingSets) : tx('Todas as séries concluídas!')}
          </div>

          <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
            <button
              type="button"
              onClick={handleMainButtonClick}
              style={{
                background: isPaused ? '#FFB800' : isAllDone ? '#FF6A1F' : '#FF6A1F',
                color: '#1A0C03',
                border: 'none',
                borderRadius: 8,
                padding: '6px 12px',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4
              }}
            >
              {isAllDone ? (
                <><span>{tx('Ver Resultado')}</span></>
              ) : isPaused ? (
                <><Play size={12} fill="#141915" /> <span>{tx('Continuar')}</span></>
              ) : (
                <><Pause size={12} fill="#141915" /> <span>{tx('Pausar')}</span></>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('/workout')}
              style={{
                background: '#1A201B',
                color: '#CDD4C9',
                border: 'none',
                borderRadius: 8,
                padding: '6px 10px',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {tx('Abrir Treino')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
