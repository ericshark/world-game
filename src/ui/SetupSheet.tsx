import { useState, type ReactNode } from 'react'
import { play } from '../audio/sound'
import { modeInfo } from '../app/modes'
import type { ModeKey } from '../app/router'
import { REGIONS } from '../geo/countries'
import type { ScoringRegion } from '../geo/scoring'
import { formatNumber } from '../screens/format'
import { Choice } from './controls'
import { Icon } from './Icon'
import { SidePanel } from './SidePanel'

interface SetupSheetProps {
  mode: string
  /** Optional mode key to show description, difficulty metadata, and collapsible rules. */
  modeKey?: ModeKey
  /** Shown above Start Game, e.g. pool size. */
  note?: string
  best?: number
  canPlay?: boolean
  onClose: () => void
  onPlay: () => void
  children: ReactNode
}

/**
 * Contextual left-panel configuration view for every game mode:
 * mode summary & collapsible rules above, options in the middle, sticky Start Game CTA below.
 */
export function SetupSheet({
  mode,
  modeKey,
  note,
  best,
  canPlay = true,
  onClose,
  onPlay,
  children,
}: SetupSheetProps) {
  const [rulesOpen, setRulesOpen] = useState(false)
  const info = modeKey ? modeInfo(modeKey) : null
  const footerNote = [note, best !== undefined && `Personal best ${formatNumber(best)}`]
    .filter(Boolean)
    .join(' · ')

  return (
    <SidePanel
      title={mode}
      subtitle={info?.description}
      badge={info ? `${info.difficultyLabel} · ${info.duration}` : undefined}
      backLabel="All games"
      onBack={onClose}
      testId="mode-setup"
      footer={
        <>
          {footerNote && <p className="setup-panel__note">{footerNote}</p>}
          <button
            type="button"
            className="button button--primary button--large"
            disabled={!canPlay}
            onClick={() => {
              play('uiSelect')
              onPlay()
            }}
          >
            Start Game
          </button>
        </>
      }
    >
      {children}

      {info && info.howTo.length > 0 && (
        <div className="setup-rules">
          <button
            type="button"
            className="setup-rules__toggle"
            aria-expanded={rulesOpen}
            onClick={() => {
              play('uiClick')
              setRulesOpen((open) => !open)
            }}
          >
            <Icon name="help" size={14} />
            <span>How to play</span>
            <Icon name={rulesOpen ? 'chevronDown' : 'chevronRight'} size={14} />
          </button>
          {rulesOpen && (
            <ol className="setup-rules__list">
              {info.howTo.map((step) => (
                <li key={step.title}>
                  <strong>{step.title}</strong>
                  <span>{step.text}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </SidePanel>
  )
}

const REGION_OPTIONS: ScoringRegion[] = ['World', ...REGIONS]

export function RegionChoice({
  value,
  onChange,
}: {
  value: ScoringRegion
  onChange: (region: ScoringRegion) => void
}) {
  return (
    <Choice
      label="Region"
      layout="chips"
      value={value}
      onChange={onChange}
      options={REGION_OPTIONS.map((region) => ({ value: region, label: region }))}
    />
  )
}
