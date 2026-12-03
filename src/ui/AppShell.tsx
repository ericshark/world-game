import type { ReactNode } from 'react'
import type { Route } from '../app/router'
import { useGlobeShift } from '../app/useLayoutShift'
import { RotationControl } from './RotationControl'
import { TopNav } from './TopNav'

/**
 * Shared application chrome for all non-gameplay views:
 * - Minimal 48px TopNav with hover/click category dropdowns
 * - Consistent left-docked contextual panel slot
 * - Consistent right-shifted globe framing (never flips left/right between screens)
 * - Minimalist bottom-right globe rotation pause/resume control
 */
export function AppShell({ route, children }: { route: Route; children: ReactNode }) {
  useGlobeShift({ x: 0.14, y: 0 }, { x: 0, y: 0.22 })

  return (
    <div className="screen screen--shell">
      <TopNav route={route} />
      <div className="shell__stage">{children}</div>
      <RotationControl />
      <footer className="credit">
        NASA Blue &amp; Black Marble · Natural Earth · <a href="#/privacy">Privacy</a> ·{' '}
        <a href="#/credits">Credits</a>
      </footer>
    </div>
  )
}
