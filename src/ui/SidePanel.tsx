import { useId, type ReactNode } from 'react'
import { play } from '../audio/sound'
import { Icon } from './Icon'

interface SidePanelProps {
  title: string
  subtitle?: string
  badge?: string
  /** Back action shown above title (e.g. returning to Home or Learn). */
  backLabel?: string
  onBack?: () => void
  /** Optional right-aligned header action. */
  headerAction?: ReactNode
  footer?: ReactNode
  /** Visual variant for wider data views when needed (e.g. leaderboards/tables). */
  wide?: boolean
  /** Accessible test id or custom class. */
  className?: string
  testId?: string
  children: ReactNode
}

/**
 * Persistent left-side contextual HUD panel.
 * Displays Home by default and smoothly adapts to show mode configuration, hubs, or settings
 * without popping modal overlays across the globe.
 */
export function SidePanel({
  title,
  subtitle,
  badge,
  backLabel,
  onBack,
  headerAction,
  footer,
  wide = false,
  className = '',
  testId,
  children,
}: SidePanelProps) {
  const titleId = useId()
  return (
    <section
      className={`panel side-panel${wide ? ' side-panel--wide' : ''}${className ? ` ${className}` : ''}`}
      aria-labelledby={titleId}
      data-testid={testId}
    >
      <header className="side-panel__header">
        {onBack && (
          <button
            type="button"
            className="side-panel__back"
            onClick={() => {
              play('uiClick')
              onBack()
            }}
          >
            <Icon name="back" size={14} />
            <span>{backLabel ?? 'Home'}</span>
          </button>
        )}
        <div className="side-panel__title-row">
          <div className="side-panel__headings">
            <div className="side-panel__title-line">
              <h1 className="side-panel__title" id={titleId}>
                {title}
              </h1>
              {badge && <span className="hud-badge hud-badge--accent">{badge}</span>}
            </div>
            {subtitle && <p className="side-panel__subtitle">{subtitle}</p>}
          </div>
          {headerAction}
        </div>
      </header>
      <div
        className="side-panel__body hud-scroll"
        role="region"
        aria-labelledby={titleId}
        tabIndex={0}
      >
        {children}
      </div>
      {footer && <footer className="side-panel__footer">{footer}</footer>}
    </section>
  )
}
