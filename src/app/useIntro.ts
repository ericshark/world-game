import { useState } from 'react'
import type { GuideMode } from '../game/profile/settings'
import { useApp } from './AppContext'

export function useIntro(mode: GuideMode | 'tutorial', available = true, autoReplay = true) {
  const { preferences, setPreferences } = useApp()
  const pending = mode !== 'tutorial' && preferences.pendingGuides.includes(mode)
  const [open, setOpen] = useState(() => available && autoReplay && pending)
  return {
    open,
    show: () => setOpen(true),
    close: () => {
      setOpen(false)
      if (pending && autoReplay) {
        setPreferences({ pendingGuides: preferences.pendingGuides.filter((key) => key !== mode) })
      }
    },
  }
}
