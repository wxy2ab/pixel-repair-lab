import type { Locale, Localized } from '../types'
import type { Settings, WorkshopRun } from './types'

export const harmonyControls = ['chord1', 'chord2', 'chord3', 'chord4']

// Scale degrees 1–8 span middle C to the C above it. Matching ignores octave.
const scale = 'CDEFGABC'
const melodyMidi = [60, 62, 64, 65, 67, 69, 71, 72]
const triads = [
  { degree: 1, name: 'C', role: { zh: '主', en: 'Tonic' }, notes: 'CEG', midi: [48, 52, 55] },
  { degree: 4, name: 'F', role: { zh: '下属', en: 'Subdominant' }, notes: 'FAC', midi: [41, 45, 48] },
  { degree: 5, name: 'G', role: { zh: '属', en: 'Dominant' }, notes: 'GBD', midi: [43, 47, 50] },
]

type Bar = {
  chord: typeof triads[number]
  melody: { name: string; midi: number }[]
  matches: boolean
}

export type HarmonyFrame = { bars: Bar[]; ending: string[]; checked: number; finished: boolean }

export function runHarmony(settings: Settings): WorkshopRun<HarmonyFrame> {
  const { length, cadence } = settings
  if (!Number.isInteger(length) || length < 1 || length > 4 || ![0, 2, 3].includes(cadence)
    || cadence > length || Object.keys(settings).length !== 2 + 3 * length) {
    throw new Error('Invalid number of bars or cadence length.')
  }
  const ending = ['F', 'G', 'C'].slice(3 - cadence)
  const bars = Array.from({ length }, (_, index): Bar => {
    const n = index + 1
    const chord = triads.find(item => item.degree === settings['chord' + n])
    if (!chord) throw new Error('Choose C, F or G for bar ' + n + '.')
    const melody = [settings['lead' + n], settings['echo' + n]].map(degree => {
      if (!Number.isInteger(degree) || degree < 1 || degree > 8) throw new Error('Invalid scale degree in bar ' + n + '.')
      return { name: scale[degree - 1], midi: melodyMidi[degree - 1] }
    })
    return { chord, melody, matches: chord.notes.includes(melody[0].name) }
  })
  const frames = Array.from({ length: length + 2 }, (_, i) => ({
    bars, ending, checked: Math.min(i, length), finished: i > length,
  }))
  const missed = bars.findIndex(bar => !bar.matches)
  const tail = bars.slice(length - cadence).map(bar => bar.chord.name)
  const resolved = ending.every((name, i) => name === tail[i])
  let feedback: Localized
  if (missed >= 0) {
    const { chord, melody } = bars[missed]
    const tones = chord.notes.split('').join(' · ')
    feedback = {
      zh: '第 ' + (missed + 1) + ' 小节的重拍是 ' + melody[0].name + '。' + chord.name + ' 和弦只有 ' + tones + '。换一个包含重拍音的和弦。',
      en: 'Bar ' + (missed + 1) + ' starts on ' + melody[0].name + '. The ' + chord.name + ' chord contains ' + tones + '. Try one that includes the first note.',
    }
  } else if (!resolved) {
    feedback = {
      zh: '重拍都配上了。现在的结尾是 ' + tail.join(' → ') + '，本曲约定用 ' + ending.join(' → ') + ' 收尾。',
      en: 'All downbeats fit. The ending is ' + tail.join(' → ') + '. This piece calls for ' + ending.join(' → ') + '.',
    }
  } else {
    feedback = cadence ? {
      zh: '每个重拍都在对应的和弦里。听听 ' + ending.join(' → ') + ' 怎样把乐句带回主和弦。',
      en: 'Every downbeat fits its chord. Listen to ' + ending.join(' → ') + ' lead the phrase back to the tonic.',
    } : {
      zh: '每个重拍都找到了对应的和弦。第二拍的旋律可以经过和弦以外的音。',
      en: 'Every downbeat fits its chord. A note outside the chord can pass by on beat two.',
    }
  }
  return { frames, passed: missed === -1 && resolved, feedback }
}

export function harmonyExample(frame: HarmonyFrame, locale: Locale) {
  const { bars, ending } = frame
  const chords = Object.fromEntries(triads.map(chord => [chord.name, chord.notes]))
  const chosen = bars.map(bar => bar.chord.name).join('')
  const downbeats = bars.map(bar => bar.melody[0].name).join('')
  return {
    note: locale === 'zh'
      ? '取每小节的第一个旋律音，检查它是否在和弦里。' + (ending.length ? '最后检查和弦的顺序是否符合收尾约定。' : '')
      : 'Check the first melody note of each bar against its chord tones.' + (ending.length ? ' Then check the ending.' : ''),
    code: [
      'tones = ' + JSON.stringify(chords),
      'notes = "' + downbeats + '"',
      'chords = "' + chosen + '"',
      'for note, chord in zip(notes, chords):',
      '    print(note, chord, note in tones[chord])',
      ...(ending.length ? ['print(chords.endswith("' + ending.join('') + '"))'] : []),
    ].join('\n'),
  }
}
