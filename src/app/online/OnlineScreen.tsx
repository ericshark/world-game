import { useState } from 'react'
import { play } from '../../audio/sound'
import { ROOM_CODE_LENGTH } from '../../net/protocol'
import { SidePanel } from '../../ui/SidePanel'
import { useApp } from '../AppContext'

/** Start a private room, or join a friend's with their code. */
export function OnlineScreen({ onClose }: { onClose: () => void }) {
  const { navigate, preferences, setPreferences, account } = useApp()
  const [code, setCode] = useState('')
  const validCode = code.length === ROOM_CODE_LENGTH

  return (
    <SidePanel
      title="Play online"
      subtitle="Private rooms with friends or live Quick Duel matchmaking."
      backLabel="Home"
      onBack={onClose}
    >
      <p className="sheet__text">
        Everyone plays the same rounds at the same time; answers stay secret until all are in.
      </p>
      <label className="text-field">
        <span>Your name</span>
        <input
          type="text"
          value={preferences.playerName}
          maxLength={20}
          placeholder="Your name"
          onChange={(event) => setPreferences({ playerName: event.target.value })}
        />
      </label>
      <div className="online-actions">
        <button
          type="button"
          className="button button--primary button--large"
          disabled={!preferences.playerName.trim()}
          onClick={() => {
            play('uiSelect')
            navigate({ name: 'room', code: 'NEW' })
          }}
        >
          Create a room
        </button>
        {account.status === 'ready' && (
          <button
            type="button"
            className="button button--ghost button--large"
            disabled={!preferences.playerName.trim()}
            onClick={() => {
              play('uiSelect')
              navigate({ name: 'room', code: 'QUICK' })
            }}
          >
            Quick Duel · find an opponent
          </button>
        )}
      </div>
      <form
        className="join-form"
        onSubmit={(event) => {
          event.preventDefault()
          if (validCode && preferences.playerName.trim()) {
            play('uiSelect')
            navigate({ name: 'room', code })
          }
        }}
      >
        <label className="text-field">
          <span>Or join with a code</span>
          <input
            type="text"
            value={code}
            maxLength={ROOM_CODE_LENGTH}
            placeholder="ABCDE"
            autoCapitalize="characters"
            onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
          />
        </label>
        <button
          type="submit"
          className="button button--ghost"
          disabled={!validCode || !preferences.playerName.trim()}
        >
          Join
        </button>
      </form>
      {import.meta.env.DEV && (
        <p className="field__hint">
          Online play needs the battle server running (<code>npm run server</code>). Friends on the
          same network can join through your computer&apos;s address.
        </p>
      )}
    </SidePanel>
  )
}
