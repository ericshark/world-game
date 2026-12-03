import type { ReactNode } from 'react'
import { play } from '../audio/sound'
import { useApp } from '../app/AppContext'
import { formatNumber } from '../screens/format'
import { Icon } from './Icon'
import { useCountUp } from './useCountUp'

interface HudProps {
  mode: string
  /** E.g. "Round 3 / 10". */
  progress?: string
  score?: number
  /** Consecutive successes; shown from 2. */
  streak?: number
  /** Extra items, such as a timer. */
  children?: ReactNode
  onHelp?: () => void
  onQuit: () => void
}

/** Minimalist 48px HUD strip across the top of every active game. */
export function Hud({ mode, progress, score, streak = 0, children, onHelp, onQuit }: HudProps) {
  const shownScore = useCountUp(score ?? 0, 500)
  const { preferences, setPreferences } = useApp()
  return (
    <header className="hud">
      <div className="hud__left">
        <button
          type="button"
          className="hud__btn hud__quit"
          onClick={() => {
            play('uiClick')
            onQuit()
          }}
          aria-label="Quit"
          title="Back to menu"
        >
          <Icon name="back" size={16} />
          <span className="hud__quit-label">Quit</span>
        </button>
        <div className="hud__info">
          <span className="hud__mode">{mode}</span>
          {progress && <span className="hud__progress">{progress}</span>}
        </div>
      </div>

      <div className="hud__right">
        {streak >= 2 && (
          <span className="hud__streak" aria-label={`Streak of ${streak}`}>
            <Icon name="flame" size={14} />
            <span>{streak}</span>
          </span>
        )}
        {score !== undefined && (
          <span className="hud__score" aria-label={`Score ${formatNumber(score)}`}>
            {formatNumber(shownScore)}
          </span>
        )}
        {children}
        <button
          type="button"
          className="hud__btn hud__btn--toggle"
          aria-pressed={preferences.showBorders}
          aria-label="Country borders"
          title="Toggle country borders"
          onClick={() => {
            play('uiToggle')
            setPreferences({ showBorders: !preferences.showBorders })
          }}
        >
          <Icon name="borders" size={15} />
          <span className="hud__btn-label">Borders</span>
        </button>
        {onHelp && (
          <button
            type="button"
            className="hud__btn hud__btn--icon"
            onClick={() => {
              play('uiClick')
              onHelp()
            }}
            aria-label="How to play"
            title="How to play"
          >
            <Icon name="help" size={16} />
          </button>
        )}
      </div>
    </header>
  )
}
