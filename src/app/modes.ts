import type { IconName } from '../ui/Icon'
import type { HowToStep } from '../ui/HowToPlay'
import type { ModeKey } from './router'

export interface ModeInfo {
  key: ModeKey
  group: 'play' | 'compete'
  /** Discovery grouping for Home & TopNav: accessible beginner modes vs faster/strategic challenges. */
  category: 'accessible' | 'challenge' | 'compete'
  title: string
  tagline: string
  /** Longer summary shown inside the mode's left-panel configuration view. */
  description: string
  badge: string
  difficultyLabel: string
  duration: string
  icon: IconName
  /** Subtle accent colour for the mode's indicator. */
  accent: string
  howTo: HowToStep[]
}

export const MODES: ModeInfo[] = [
  {
    key: 'pinpoint',
    group: 'play',
    category: 'accessible',
    title: 'Pinpoint',
    tagline: 'Countries, capitals, flags, cities & states.',
    description:
      'Locate places on the 3D globe or identify highlighted regions. Choose Easy, Normal, or Hard, plus Night Earth and weak-spot practice.',
    badge: 'Popular',
    difficultyLabel: 'All levels',
    duration: '10 rounds',
    icon: 'pin',
    accent: '#e8c55a',
    howTo: [
      {
        icon: 'globe',
        title: 'Spin and zoom',
        text: 'Drag to turn the globe; scroll or pinch to zoom. Arrow keys and +/− work too.',
      },
      {
        icon: 'pin',
        title: 'Drop your pin',
        text: 'Tap where you think the place is. Toggle country borders anytime from the top bar or Settings.',
      },
      {
        icon: 'check',
        title: 'Confirm',
        text: 'Press Confirm (or Enter). Inside the target scores 1,000; the closer you are, the more you keep.',
      },
      {
        icon: 'search',
        title: 'Targets & difficulties',
        text: 'Pick countries, capitals, flags, major cities, or states & provinces, and tune difficulty or Night Earth.',
      },
    ],
  },
  {
    key: 'mystery',
    group: 'play',
    category: 'accessible',
    title: 'Mystery Country',
    tagline: 'Hot or cold? Close in by distance & bearing.',
    description:
      'Deduce one hidden country using thermal distance colors and directional compass arrows after each guess.',
    badge: 'Puzzle',
    difficultyLabel: 'Beginner-friendly',
    duration: '1–3 min',
    icon: 'search',
    accent: '#fb923c',
    howTo: [
      {
        icon: 'search',
        title: 'Guess any country',
        text: 'Type a name or tap a country on the globe. There is one hidden country to find.',
      },
      {
        icon: 'flame',
        title: 'Follow the heat',
        text: 'Each guess shows its border-to-border distance and an arrow pointing the way, lighting up from cold blue to hot red.',
      },
      {
        icon: 'trophy',
        title: 'Fewer guesses, more points',
        text: 'Find it first try for 1,000; each extra guess costs 100. After 6 guesses you can reveal the continent for 2 guesses.',
      },
    ],
  },
  {
    key: 'rush',
    group: 'play',
    category: 'challenge',
    title: 'GeoRush',
    tagline: 'One-tap country hunt against a 60-second clock.',
    description:
      'Tap countries straight away with no confirm step. Hits bank extra seconds and build streak multipliers up to ×5.',
    badge: 'Fast',
    difficultyLabel: 'Fast-paced',
    duration: '60 sec',
    icon: 'bolt',
    accent: '#f59e0b',
    howTo: [
      {
        icon: 'bolt',
        title: 'One tap answers',
        text: 'No confirming: tap the country and the next one appears straight away.',
      },
      {
        icon: 'calendar',
        title: 'Beat the clock',
        text: 'You start with 60 seconds. Hits add 2 s, misses cost 3 s, skips cost 2 s.',
      },
      {
        icon: 'flame',
        title: 'Build a streak',
        text: 'Consecutive hits multiply your points: ×2 at 3, ×3 at 6, up to ×5 at 15. Near misses keep the streak.',
      },
      {
        icon: 'globe',
        title: 'It gets harder',
        text: 'Famous countries first; every 5 hits the targets get more obscure.',
      },
    ],
  },
  {
    key: 'journey',
    group: 'play',
    category: 'challenge',
    title: 'World Journey',
    tagline: 'Cross the world border by border under par.',
    description:
      'Plot an overland and short-sea route from start to destination. Play quick routes or 11 themed expeditions.',
    badge: 'Strategy',
    difficultyLabel: 'Medium',
    duration: '2–4 min',
    icon: 'compass',
    accent: '#64b5f6',
    howTo: [
      {
        icon: 'compass',
        title: 'Plan your route',
        text: 'Travel from the start country to the gold destination through the countries in between.',
      },
      {
        icon: 'pin',
        title: 'Every move is a find',
        text: 'Tap the next country on the globe and press Go. Crossing a land border costs 1 step; a short sea crossing costs 2.',
      },
      {
        icon: 'close',
        title: 'Mind the borders',
        text: 'Tapping a country you are not connected to is a misstep (+1). “Show connections” outlines options for +1.',
      },
      {
        icon: 'trophy',
        title: 'Beat par',
        text: 'Match the shortest route for 3 stars and 1,000 points. Expeditions add rules like avoiding countries or visiting waypoints.',
      },
    ],
  },
  {
    key: 'rare-earth',
    group: 'play',
    category: 'challenge',
    title: 'Rare Earth',
    tagline: 'Name an obscure answer, then pinpoint it.',
    description:
      'Five geography prompts where rarer valid countries earn bigger scores—then lock in your points by placing your pick on the globe.',
    badge: 'Advanced',
    difficultyLabel: 'Hard',
    duration: '5 rounds',
    icon: 'gem',
    accent: '#a78bfa',
    howTo: [
      {
        icon: 'gem',
        title: 'Think of a rare answer',
        text: 'Each round asks for a country that fits a category, like “a landlocked country in Africa”. Obscure answers score up to 1,000.',
      },
      {
        icon: 'pin',
        title: 'Then find it',
        text: 'Place your country on the globe. Accurate placement keeps your full rarity score; a miss still keeps a quarter.',
      },
      {
        icon: 'check',
        title: 'Every answer once',
        text: 'A wrong or repeated answer scores nothing. At the reveal, every valid answer lights up by rarity.',
      },
    ],
  },
  {
    key: 'battle',
    group: 'compete',
    category: 'compete',
    title: 'World Battle',
    tagline: 'Same challenges, secret answers, one winner.',
    description:
      'Face computer opponents across Duel, Party, Survival, or Teams formats—or jump into live online rooms with friends.',
    badge: 'Versus',
    difficultyLabel: 'Scalable',
    duration: '3–5 min',
    icon: 'swords',
    accent: '#f87171',
    howTo: [
      {
        icon: 'swords',
        title: 'Same challenge for everyone',
        text: 'Every player gets the same question at the same time. Answers stay secret until everyone locks in.',
      },
      {
        icon: 'calendar',
        title: 'Beat the clock',
        text: 'You have 25 seconds; once someone answers, everyone else has at most 10 more.',
      },
      {
        icon: 'trophy',
        title: 'Formats',
        text: 'Duel: the lower score loses HP equal to the gap (growing each round). Party: most points. Survival: lowest score loses a life. Teams: team averages duel.',
      },
      {
        icon: 'gem',
        title: 'Rare answers win',
        text: 'In mixed games, Rare Earth points are split between everyone who gave the same answer.',
      },
    ],
  },
]

export function modeInfo(key: ModeKey): ModeInfo {
  return MODES.find((mode) => mode.key === key)!
}
