import { useGlobeRotation } from '../app/globeStage'
import { play } from '../audio/sound'
import { Icon } from './Icon'

/**
 * Minimalist HUD toggle near the globe to pause or resume idle automatic rotation.
 * Manual dragging, zooming, and keyboard orbiting stay active either way.
 */
export function RotationControl() {
  const { canAutoRotate, rotationPaused, toggleRotation } = useGlobeRotation()
  if (!canAutoRotate) return null

  return (
    <button
      type="button"
      className={`rotation-control${rotationPaused ? ' is-paused' : ''}`}
      aria-pressed={!rotationPaused}
      title={rotationPaused ? 'Resume automatic globe rotation' : 'Pause automatic globe rotation'}
      onClick={() => {
        toggleRotation()
        play('uiToggle')
      }}
    >
      <Icon name={rotationPaused ? 'play' : 'pause'} size={13} />
      <span>{rotationPaused ? 'Rotation paused' : 'Auto-rotate'}</span>
    </button>
  )
}
