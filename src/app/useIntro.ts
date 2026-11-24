import { useState } from 'react'

/** A mode's "How to play" card: opened on demand from the "?" button in the gameplay HUD. */
export function useIntro(_mode: string, _available = true) {
  const [open, setOpen] = useState(false)
  return {
    open,
    show: () => setOpen(true),
    close: () => setOpen(false),
  }
}
