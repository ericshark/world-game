// Refined minimalist HUD sound engine synthesised with the Web Audio API:
// zero external audio assets, 100% offline, and disabled by default.

export type Cue =
  | 'uiClick'
  | 'uiSelect'
  | 'uiToggle'
  | 'pin'
  | 'confirm'
  | 'hit'
  | 'near'
  | 'miss'
  | 'next'
  | 'tick'
  | 'streak'
  | 'finish'
  | 'best'

interface Voice {
  /** Fundamental frequency in Hz. */
  freq: number
  /** Offset from cue start in seconds. */
  at: number
  duration: number
  type?: OscillatorType
  gain?: number
  /** Exponential frequency glide target. */
  slideTo?: number
  /** Low-pass cutoff in Hz for gentle warmth. */
  cutoff?: number
  /** Attack time in seconds (soft onset prevents harsh clicks). */
  attack?: number
}

interface ClickTransient {
  at: number
  duration: number
  /** Band-pass center frequency in Hz. */
  centerHz: number
  q?: number
  gain: number
}

interface CueSpec {
  voices?: Voice[]
  clicks?: ClickTransient[]
}

// D major / pentatonic intervals — calm, luminous, cartographic HUD voice.
const D5 = 587.33
const E5 = 659.25
const Fs5 = 739.99
const A5 = 880.0
const B5 = 987.77
const D6 = 1174.66
const A6 = 1760.0

const CUES: Record<Cue, CueSpec> = {
  // Subtle mechanical HUD UI interactions
  uiClick: {
    clicks: [{ at: 0, duration: 0.009, centerHz: 3200, q: 2.2, gain: 0.22 }],
  },
  uiSelect: {
    clicks: [{ at: 0, duration: 0.008, centerHz: 2800, q: 2.0, gain: 0.16 }],
    voices: [
      { freq: 520, at: 0, duration: 0.055, type: 'sine', gain: 0.22, slideTo: 640, cutoff: 2200 },
    ],
  },
  uiToggle: {
    clicks: [{ at: 0, duration: 0.009, centerHz: 3600, q: 2.4, gain: 0.2 }],
    voices: [{ freq: 620, at: 0, duration: 0.045, type: 'sine', gain: 0.18, cutoff: 2000 }],
  },

  // Map & pin placement
  pin: {
    clicks: [{ at: 0, duration: 0.01, centerHz: 3800, q: 2.5, gain: 0.26 }],
    voices: [
      {
        freq: 980,
        at: 0,
        duration: 0.075,
        type: 'sine',
        gain: 0.34,
        slideTo: 740,
        cutoff: 2600,
        attack: 0.004,
      },
    ],
  },
  confirm: {
    clicks: [{ at: 0, duration: 0.008, centerHz: 2400, q: 1.8, gain: 0.2 }],
    voices: [
      { freq: 440, at: 0, duration: 0.09, type: 'sine', gain: 0.32, cutoff: 1800, attack: 0.005 },
      { freq: E5, at: 0.018, duration: 0.1, type: 'sine', gain: 0.24, cutoff: 2000, attack: 0.005 },
    ],
  },
  next: {
    voices: [
      {
        freq: 540,
        at: 0,
        duration: 0.07,
        type: 'sine',
        gain: 0.22,
        slideTo: 720,
        cutoff: 2000,
        attack: 0.006,
      },
    ],
  },

  // Gameplay feedback
  hit: {
    voices: [
      { freq: D5, at: 0, duration: 0.16, type: 'sine', gain: 0.42, cutoff: 2400 },
      { freq: Fs5, at: 0.055, duration: 0.18, type: 'sine', gain: 0.38, cutoff: 2600 },
      { freq: A5, at: 0.11, duration: 0.3, type: 'sine', gain: 0.4, cutoff: 3000 },
      { freq: D6, at: 0.11, duration: 0.24, type: 'triangle', gain: 0.12, cutoff: 2400 },
    ],
  },
  near: {
    voices: [
      { freq: D5, at: 0, duration: 0.14, type: 'sine', gain: 0.32, cutoff: 2000 },
      { freq: A5, at: 0.065, duration: 0.22, type: 'sine', gain: 0.28, cutoff: 2200 },
    ],
  },
  miss: {
    voices: [
      {
        freq: 195,
        at: 0,
        duration: 0.24,
        type: 'sine',
        gain: 0.45,
        slideTo: 128,
        cutoff: 600,
        attack: 0.008,
      },
      {
        freq: 290,
        at: 0,
        duration: 0.14,
        type: 'triangle',
        gain: 0.12,
        slideTo: 185,
        cutoff: 700,
        attack: 0.008,
      },
    ],
  },
  tick: {
    clicks: [{ at: 0, duration: 0.011, centerHz: 2900, q: 3.2, gain: 0.28 }],
    voices: [{ freq: 1120, at: 0, duration: 0.025, type: 'sine', gain: 0.14, attack: 0.002 }],
  },
  streak: {
    voices: [
      { freq: A5, at: 0, duration: 0.12, type: 'sine', gain: 0.32, cutoff: 3200 },
      { freq: B5, at: 0.05, duration: 0.12, type: 'sine', gain: 0.3, cutoff: 3400 },
      { freq: D6, at: 0.1, duration: 0.26, type: 'sine', gain: 0.36, cutoff: 3600 },
    ],
  },
  finish: {
    voices: [
      { freq: D5, at: 0, duration: 0.24, type: 'sine', gain: 0.36, cutoff: 2200 },
      { freq: A5, at: 0.09, duration: 0.28, type: 'sine', gain: 0.34, cutoff: 2600 },
      { freq: D6, at: 0.18, duration: 0.44, type: 'sine', gain: 0.36, cutoff: 3000 },
    ],
  },
  best: {
    voices: [
      { freq: D5, at: 0, duration: 0.16, type: 'sine', gain: 0.34, cutoff: 2400 },
      { freq: Fs5, at: 0.075, duration: 0.18, type: 'sine', gain: 0.34, cutoff: 2600 },
      { freq: A5, at: 0.15, duration: 0.22, type: 'sine', gain: 0.36, cutoff: 3000 },
      { freq: D6, at: 0.23, duration: 0.48, type: 'sine', gain: 0.4, cutoff: 3600 },
      { freq: A6, at: 0.32, duration: 0.42, type: 'sine', gain: 0.16, cutoff: 4200 },
    ],
  },
}

let context: AudioContext | null = null
let noiseBuffer: AudioBuffer | null = null
let enabled = false
let volume = 0.6

export function configureSound(options: { enabled: boolean; volume: number }) {
  enabled = options.enabled
  volume = options.volume
}

/** Plays a cue. Browsers only allow audio after a user gesture, which every cue follows. */
export function play(cue: Cue) {
  if (!enabled || volume <= 0) return
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume()
    const start = context.currentTime + 0.008
    const spec = CUES[cue]
    if (spec.clicks) {
      for (const click of spec.clicks) playClick(context, click, start)
    }
    if (spec.voices) {
      for (const voice of spec.voices) playVoice(context, voice, start)
    }
  } catch {
    // No audio support: the game is fully playable without sound.
  }
}

function playVoice(audio: AudioContext, voice: Voice, cueStart: number) {
  const start = cueStart + voice.at
  const end = start + voice.duration
  const attack = Math.min(voice.attack ?? 0.006, voice.duration * 0.3)
  const peak = 0.18 * volume * (voice.gain ?? 1)

  const oscillator = audio.createOscillator()
  oscillator.type = voice.type ?? 'sine'
  oscillator.frequency.setValueAtTime(voice.freq, start)
  if (voice.slideTo) oscillator.frequency.exponentialRampToValueAtTime(voice.slideTo, end)

  const filter = audio.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(voice.cutoff ?? 2800, start)
  filter.Q.setValueAtTime(0.7, start)

  const gain = audio.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(peak, start + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, end)

  oscillator.connect(filter).connect(gain).connect(audio.destination)
  oscillator.start(start)
  oscillator.stop(end + 0.02)
}

function getNoiseBuffer(audio: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === audio.sampleRate) return noiseBuffer
  const length = Math.floor(audio.sampleRate * 0.05)
  const buffer = audio.createBuffer(1, length, audio.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp((-i / length) * 6)
  }
  noiseBuffer = buffer
  return buffer
}

function playClick(audio: AudioContext, click: ClickTransient, cueStart: number) {
  const start = cueStart + click.at
  const end = start + click.duration
  const source = audio.createBufferSource()
  source.buffer = getNoiseBuffer(audio)

  const filter = audio.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(click.centerHz, start)
  filter.Q.setValueAtTime(click.q ?? 2.0, start)

  const gain = audio.createGain()
  const peak = 0.2 * volume * click.gain
  gain.gain.setValueAtTime(peak, start)
  gain.gain.exponentialRampToValueAtTime(0.0001, end)

  source.connect(filter).connect(gain).connect(audio.destination)
  source.start(start)
  source.stop(end + 0.01)
}

/** A short buzz on phones that support it. */
export function vibrate(pattern: number | number[]) {
  if (!enabled) return
  try {
    navigator.vibrate?.(pattern)
  } catch {
    // Not supported.
  }
}
