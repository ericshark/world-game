import { useEffect, useRef, useState } from 'react'
import { play, vibrate } from '../../audio/sound'
import type { CityIndex } from '../../geo/cities'
import type { LonLat } from '../../geo/coords'
import type { SubPackId, SubdivisionPack } from '../../geo/subdivisions'
import type { ModeRules } from '../../game/core/mode'
import { roundsDeadline, type RoundsState } from '../../game/core/rounds'
import { LOCAL_PLAYER, type Challenge, type RoundResult } from '../../game/core/types'
import type { GuideMode, Units } from '../../game/profile/settings'
import type { StatsByCountry } from '../../game/profile/stats'
import { frameCountry, frameMany, framePair, randomOverview } from '../../globe/framing'
import { FactCard } from '../../ui/FactCard'
import { gradeOf } from '../../ui/grades'
import { HowToPlay, type HowToStep } from '../../ui/HowToPlay'
import { Hud } from '../../ui/Hud'
import { ResultCard } from '../../ui/ResultCard'
import { ResultsScreen } from '../../ui/ResultsScreen'
import { CoachMark, type CoachStep } from '../../ui/CoachMark'
import { TimerBar } from '../../ui/TimerBar'
import { useGameKeys } from '../../ui/useGameKeys'
import { useApp } from '../AppContext'
import { Crosshair } from '../Crosshair'
import { useChallenge } from '../challenge'
import type { Crowd } from '../../game/modes/daily'
import { useSaveDailyProgress, type DailyGame } from '../daily/dailyGame'
import { useStagePicking, useStageScene } from '../globeStage'
import { trailingHits } from '../streaks'
import { useTestHook } from '../testHook'
import { useGameStage } from '../useGameStage'
import { useIntro } from '../useIntro'
import { useRecordedGame } from '../useRecordedGame'
import { useGameSession } from '../useGameSession'
import { usePauseWhile } from '../useLocalSession'
import { Prompt } from './Prompt'
import { RoundInput } from './RoundInput'
import { roundScene } from './scene'
import { AnswerSpread } from './AnswerSpread'
import { detailOf, roundRow, verdictOf } from './text'

/** Auto-submits a timed round's pin this long before time runs out. */
const AUTO_SUBMIT_LEAD_MS = 150

/** Where the player is in a round, for guided-tour tips. */
export interface CoachMoment {
  round: number
  phase: RoundsState<Challenge>['phase']
  hasPin: boolean
  challenge: Challenge
}

/** Any mode that plays as a sequence of rounds. */
export interface RoundModeState {
  seed: string
  rounds: RoundsState<Challenge>
  /** How other players answered a Rare Earth round, in ranked dailies. */
  crowd?: Crowd | null
}

export interface RoundGameProps<Config, State extends RoundModeState> {
  rules: ModeRules<Config, State>
  config: Config
  /** Shown in the HUD and on the results screen. */
  mode: string
  subtitle: string
  /** Which Settings guide replay this game consumes. */
  introKey: GuideMode | 'tutorial'
  howTo: HowToStep[]
  night?: boolean
  roundTimeMs: number | null
  /** Offer country names while typing. */
  suggestions: boolean
  /** Hard mode asks for a capital or city without saying whose it is. */
  hideCapitalCountry?: boolean
  /** Lazy-loaded major cities, when this mode uses city challenges. */
  cities?: CityIndex
  /** Lazy-loaded state/province packs, when this mode uses subdivision challenges. */
  subdivisions?: Partial<Record<SubPackId, SubdivisionPack>>
  /** The player's stats, for practice modes. */
  stats?: StatsByCountry
  /** Offer "play again" and a challenge link; off for sessions built from the player's stats. */
  replayable?: boolean
  /** A fixed seed: daily puzzles and challenge links. */
  seed?: string
  /** Set when this game is one of today's daily puzzles: one attempt, then share. */
  daily?: DailyGame
  /** A one-line reminder of how to play this round, for games that mix kinds of round. */
  roundTip?: (challenge: Challenge, round: number) => string
  /** Guided-tour tips for each moment of the game, with a way to leave the tour. */
  coach?: { stepFor: (moment: CoachMoment) => CoachStep | null; onSkip: () => void }
  tiles: (results: RoundResult[], units: Units) => { label: string; value: string }[]
  onChangeSetup: () => void
  onHome: () => void
}

/**
 * Plays any round-based mode: find a country or capital, name a highlighted country, or name a
 * country that fits a category and then find it. Pinpoint, Rare Earth and the Daily Five are
 * all this component with different rules.
 */
export function RoundGame<Config, State extends RoundModeState>(
  props: RoundGameProps<Config, State>,
) {
  const {
    rules,
    config,
    mode,
    roundTimeMs,
    suggestions,
    stats,
    cities,
    subdivisions,
    seed,
    daily,
  } = props
  const app = useApp()
  const { geo, preferences } = app
  const stage = useGameStage({ night: props.night })
  const intro = useIntro(props.introKey, props.howTo.length > 0)
  const [draftPin, setDraftPin] = useState<LonLat | null>(null)
  const draftRef = useRef<LonLat | null>(null)
  const [answerId, setAnswerId] = useState<string | null>(null)
  const [hintUsed, setHintUsed] = useState(false)
  const { recorded, record, clear: clearRecorded } = useRecordedGame({ daily })
  const [firstGame] = useState(() => app.profile.history.length === 0)

  const session = useGameSession(
    rules,
    geo,
    {
      onOutcomes: app.recordOutcomes,
      onFinish: record,
    },
    { config, stats, cities, subdivisions, seed, resume: daily?.saved as State | undefined },
    daily?.remote,
  )
  usePauseWhile(session, intro.open)
  const state = session.state
  useSaveDailyProgress(daily, state)
  const rounds = state?.rounds
  const open = rounds?.phase === 'open'
  const challenge = rounds && rounds.phase !== 'finished' ? rounds.challenges[rounds.round] : null
  const result = rounds?.phase === 'revealed' ? rounds.results[rounds.round][LOCAL_PLAYER] : null
  const results = rounds?.results.map((round) => round[LOCAL_PLAYER]) ?? []
  // Rounds answered with a pin: finding a place, or placing a category answer once named.
  const placing =
    challenge?.kind === 'locate' ||
    challenge?.kind === 'capital' ||
    challenge?.kind === 'city' ||
    (challenge?.kind === 'category' && answerId !== null)

  const setPin = (pin: LonLat | null) => {
    draftRef.current = pin
    setDraftPin(pin)
  }

  const resetRound = () => {
    setPin(null)
    setAnswerId(null)
    setHintUsed(false)
  }

  const playAgain = () => {
    clearRecorded()
    resetRound()
    session.start(config, { stats, cities, subdivisions })
  }

  // The camera follows the game: a fresh view for each round, then framing the reveal.
  const cameraShot = useRef<string | null>(null)
  useEffect(() => {
    if (!state || state.rounds.phase === 'finished') return
    const { round, phase, challenges, results: revealed } = state.rounds
    const shot = `${state.seed}:${round}:${phase}`
    if (cameraShot.current === shot) return
    cameraShot.current = shot
    const current = challenges[round]
    const packId =
      (current.kind === 'locate' || current.kind === 'identify') && current.packId
        ? (current.packId as SubPackId)
        : undefined
    const pack = packId ? subdivisions?.[packId] : undefined
    if (phase === 'open') {
      if (current.kind === 'identify') {
        const placePack = pack ?? geo
        stage.flyTo(
          frameCountry(
            placePack.feature(current.countryId),
            placePack.factsOf(current.countryId).label,
          ),
        )
      } else if (packId) {
        stage.flyTo(frameCountry(geo.feature(packId), geo.factsOf(packId).label))
      } else {
        stage.flyTo(randomOverview())
      }
      return
    }
    const shown = revealed[round][LOCAL_PLAYER]
    if (current.kind === 'category') {
      const answers = [...current.category.valid, ...current.category.lenient]
      stage.flyTo(frameMany(answers.map((id) => geo.factsOf(id).label)))
    } else if (shown.kind === 'locate' || shown.kind === 'capital' || shown.kind === 'city') {
      stage.flyTo(framePair(shown.guess, shown.nearest))
    }
  })

  const submit = async (fields: { pin?: LonLat; answerId?: string }, at = Date.now()) => {
    const next = await session.send({
      type: 'submit',
      playerId: LOCAL_PLAYER,
      submission: { ...fields, hintUsed, at },
    })
    const revealed = next?.rounds.results[next.rounds.round]?.[LOCAL_PLAYER]
    if (revealed) {
      announce(revealed, trailingHits(next.rounds.results.map((round) => round[LOCAL_PLAYER])))
    }
  }

  const pinFields = (pin: LonLat) =>
    challenge?.kind === 'category' && answerId ? { pin, answerId } : { pin }

  const confirmPin = () => {
    if (open && placing && draftRef.current) {
      play('confirm')
      submit(pinFields(draftRef.current))
    }
  }

  const dropAtCenter = () => {
    const center = stage.center()
    if (center && open && placing) {
      setPin(center)
      play('pin')
    }
  }

  const next = async () => {
    if (rounds?.phase !== 'revealed') return
    const after = await session.send({ type: 'next', at: Date.now() })
    resetRound()
    if (after?.rounds.phase === 'open') play('next')
  }

  useStagePicking(
    open && placing && !intro.open
      ? (point) => {
          setPin(point)
          play('pin')
          vibrate(8)
        }
      : null,
  )
  useStageScene(roundScene(rounds ?? null, draftPin, geo, subdivisions))

  // A timed round keeps whatever pin is down when time runs out. It is stamped no later than
  // the deadline: a busy main thread can fire this timer late, and the pin was down in time.
  const deadline = open ? roundsDeadline(rounds) : null
  useEffect(() => {
    if (deadline === null || !placing) return
    const timeout = window.setTimeout(
      () => {
        if (draftRef.current) submit(pinFields(draftRef.current), Math.min(Date.now(), deadline))
      },
      Math.max(0, deadline - Date.now() - AUTO_SUBMIT_LEAD_MS),
    )
    return () => window.clearTimeout(timeout)
  })

  // Enter confirms or moves on; Space drops the pin at the centre (keyboard play).
  useGameKeys((event) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      if (rounds?.phase === 'revealed') next()
      else confirmPin()
    } else if (event.key === ' ' && open && placing) {
      event.preventDefault()
      dropAtCenter()
    }
  })

  const score = results.reduce((sum, r) => sum + r.points, 0)
  const rematch = useChallenge(daily || props.replayable === false ? undefined : state?.seed, score)

  useTestHook({
    snapshot: () => ({
      view: 'game',
      round: rounds?.round ?? null,
      phase: rounds?.phase ?? null,
      targetId:
        challenge?.kind === 'category'
          ? answerId
          : challenge?.kind === 'city'
            ? challenge.cityId
            : (challenge?.countryId ?? null),
      draftPin,
    }),
    placePin: (point) => {
      if (open && placing) setPin(point)
    },
    targetPoint: () => {
      if (!challenge) return null
      if (challenge.kind === 'category') return answerId ? geo.factsOf(answerId).label : null
      if (challenge.kind === 'city') return challenge.at
      if ((challenge.kind === 'locate' || challenge.kind === 'identify') && challenge.packId) {
        const pack = subdivisions?.[challenge.packId as SubPackId]
        return pack ? pack.factsOf(challenge.countryId).label : null
      }
      const facts = geo.factsOf(challenge.countryId)
      return challenge.kind === 'capital' ? facts.capitals[0].at : facts.label
    },
  })

  if (!state || !rounds) return null
  const units = preferences.units
  const activePack =
    challenge && (challenge.kind === 'locate' || challenge.kind === 'identify') && challenge.packId
      ? subdivisions?.[challenge.packId as SubPackId]
      : undefined
  const resolveName = (id: string) =>
    activePack && activePack.countries.get(id) ? activePack.nameOf(id) : geo.nameOf(id)

  if (rounds.phase === 'finished' && recorded) {
    return (
      <ResultsScreen
        title={mode}
        subtitle={props.subtitle}
        score={score}
        maxScore={rounds.challenges.length * 1000}
        recorded={recorded}
        nameOf={(id) => geo.nameOf(id)}
        challenge={rematch}
        tiles={props.tiles(results, units)}
        rows={rounds.challenges.map((c, index) => ({
          key: `${index}`,
          ...roundRow(c, results[index], geo, units, subdivisions),
          points: results[index].points,
          tone: gradeOf(results[index]).tone,
        }))}
        onPlayAgain={daily || props.replayable === false ? undefined : playAgain}
        onChangeSetup={props.onChangeSetup}
        onHome={props.onHome}
      >
        {daily?.share(recorded)}
      </ResultsScreen>
    )
  }
  if (!challenge) return null

  const used = new Set(results.flatMap((r) => (r.kind === 'category' ? [r.answerId] : [])))
  const coachStep =
    props.coach?.stepFor({
      round: rounds.round,
      phase: rounds.phase,
      hasPin: draftPin !== null,
      challenge,
    }) ?? null
  const timer = roundTimeMs !== null && open && rounds.deadline !== null && (
    <TimerBar deadline={rounds.deadline} totalMs={roundTimeMs} pausedAt={rounds.pausedAt} tick />
  )

  return (
    <div className="screen screen--game">
      <Hud
        mode={mode}
        progress={`Round ${rounds.round + 1} / ${rounds.challenges.length}`}
        score={score}
        streak={trailingHits(results)}
        onHelp={props.howTo.length > 0 ? intro.show : undefined}
        onQuit={props.onHome}
      />

      <div
        className={`prompt${challenge.kind === 'category' ? ' prompt--category' : ''}`}
        aria-live="polite"
      >
        {props.roundTip && open && (
          <p className="prompt__tip">{props.roundTip(challenge, rounds.round)}</p>
        )}
        <Prompt
          challenge={challenge}
          answerName={answerId ? resolveName(answerId) : null}
          hintLetter={
            hintUsed && open && challenge.kind === 'identify'
              ? resolveName(challenge.countryId)[0]
              : null
          }
          showCapitalCountry={!props.hideCapitalCountry}
          geo={geo}
          nameOf={resolveName}
          capitalOf={(id) => geo.factsOf(id).capitals[0].name}
          open={open}
        />
        {timer}
      </div>

      <Crosshair active={placing && open} />

      <div className="action-bar">
        {coachStep && <CoachMark step={coachStep} onSkip={props.coach!.onSkip} />}
        {result ? (
          <ResultCard
            grade={gradeOf(result)}
            verdict={verdictOf(result, challenge, geo, subdivisions)}
            detail={detailOf(result, geo, units, challenge, subdivisions)}
            points={result.points}
            nextLabel={rounds.round + 1 >= rounds.challenges.length ? 'See results' : 'Next'}
            onNext={next}
          >
            {challenge.kind === 'category' ? (
              <AnswerSpread
                category={challenge.category}
                geo={geo}
                crowd={state.crowd}
                named={result.kind === 'category' ? result.answerId : null}
                estimated={Boolean(daily?.remote)}
              />
            ) : (
              <FactCard
                geo={geo}
                id={
                  (challenge.kind === 'locate' || challenge.kind === 'identify') && challenge.packId
                    ? challenge.packId
                    : challenge.countryId
                }
                units={units}
                cities={cities}
              />
            )}
          </ResultCard>
        ) : (
          <RoundInput
            challenge={challenge}
            round={rounds.round}
            answerId={answerId}
            hasPin={draftPin !== null}
            hintUsed={hintUsed}
            suggestions={suggestions}
            usedAnswers={used}
            coach={!props.coach && firstGame && rounds.round === 0}
            subdivisions={subdivisions}
            onAnswer={(id) => {
              if (challenge.kind === 'identify') submit({ answerId: id })
              else {
                setAnswerId(id)
                play('pin')
              }
            }}
            onHint={() => setHintUsed(true)}
            onChangeAnswer={resetRound}
            onDropAtCenter={dropAtCenter}
            onConfirm={confirmPin}
          />
        )}
      </div>

      {intro.open && <HowToPlay mode={mode} steps={props.howTo} onClose={intro.close} />}
    </div>
  )
}

function announce(result: RoundResult, streak: number) {
  const tone = gradeOf(result).tone
  if (tone === 'perfect') {
    play(streak >= 3 && streak % 3 === 0 ? 'streak' : 'hit')
    vibrate([12, 40, 12])
  } else if (tone === 'great' || tone === 'good') {
    play('near')
  } else {
    play('miss')
    vibrate(30)
  }
}
