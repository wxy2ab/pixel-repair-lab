// Cuts the music of Kingdom Towers out of music-library/, so that every piece can go round and round without a seam.
//   node scripts/build-kingdom-towers-music.mjs [plan boss …]    cuts these pieces, all of them without a name
//   node scripts/build-kingdom-towers-music.mjs check            measures the files in games/kingdom-towers/music
// Needs ffmpeg with libopus. The same table always gives the same files.
//
// The recordings end with silence and a spoken note that they were made by an AI. That part is left out; the tags and
// games/kingdom-towers/music/CREDITS.md say it instead.
import { spawn } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const LIBRARY = new URL('../music-library/', import.meta.url), FOLDER = new URL('../games/kingdom-towers/music/', import.meta.url)
const RATE = 48000, LOUDNESS = -18
/** Seconds that a file goes on after its loop has ended, exactly as the loop begins, and seconds between a seam and the end of the
 * loop. The coder hears both ends of the loop in the same surroundings that way, and codes them alike. */
const LEAD = .25, SETTLE = .5

/** Where a piece leaves its recording and where it goes on, both in seconds and just before a stroke on the first beat of a bar.
 * They were found by comparing every beat of a piece with every other one: harmony, sound and loudness agree on both sides, and
 * the way back is a whole number of bars. `blend` seconds before it the two are faded into each other. With `ring` the piece is
 * played to its written end instead, which dies away under the new beginning.
 * `enter` lists the first bars of its parts, where it may come in again later. `louder`, in decibels, keeps a battle a little below
 * the title, because blows and shots have to be heard over it, and lets the bosses stand out. */
const CUTS = {
  title: { from: '01-menu', leave: 172, back: 0, ring: .5, enter: [0], louder: 0 },
  plan: { from: '05-atlas', leave: 117.052, back: 27.035, blend: .1, enter: [0, 38.284, 92.298], louder: -2 },
  early: { from: '02-frontier', leave: 123.642, back: 4.804, ring: 4, enter: [0, 32.763, 60.726, 86.36], louder: -3 },
  middle: { from: '03-battlements', leave: 128.768, back: 1.523, ring: 1.2, enter: [0, 21.695, 52.732, 83.769], louder: -2 },
  siege: { from: '06-siege', leave: 186.771, back: 18.169, blend: .1, enter: [0, 83.625, 133.216], louder: -2 },
  boss: { from: '07-champion', leave: 174.895, back: 59.567, blend: .1, enter: [0], louder: -1 },
  last: { from: '04-coronation', leave: 184.819, back: 88.438, blend: .1, enter: [0], louder: -1 },
}

function ffmpeg(args, input) {
  return new Promise((done, fail) => {
    const run = spawn('ffmpeg', ['-hide_banner', ...args]), out = [], said = []
    run.stdout.on('data', part => out.push(part)); run.stderr.on('data', part => said.push(part)); run.on('error', fail); run.stdin.on('error', () => {})
    run.on('close', code => { const words = Buffer.concat(said).toString(); if (code) fail(new Error(words.trim())); else done({ stdout: Buffer.concat(out), said: words }) })
    run.stdin.end(input)
  })
}
const samples = async file => { const { stdout } = await ffmpeg(['-v', 'error', '-i', fileURLToPath(file), '-ac', '2', '-ar', String(RATE), '-f', 'f32le', '-']); return new Float32Array(new Uint8Array(stdout).buffer) }
const raw = ['-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', '-'], bytes = x => Buffer.from(x.buffer, x.byteOffset, x.byteLength)
/** Loudness in LUFS and the highest peak in dBTP. */
async function loudness(x) {
  const { said } = await ffmpeg([...raw, '-af', 'ebur128=peak=true', '-f', 'null', '-'], bytes(x)), end = said.slice(said.lastIndexOf('Summary'))
  return { lufs: Number(end.match(/I:\s+(-?[\d.]+) LUFS/)[1]), peak: Number(end.match(/Peak:\s+(-?[\d.]+) dBFS/)[1]) }
}
/** Whole steps of the clock that 48,000 and 32,000 samples a second have in common, so that a loop fits both. */
const step = seconds => Math.round(seconds * RATE / 3) * 3

function cut(x, { leave, back, blend = 0, ring = 0 }) {
  const out = step(leave), way = step(leave - back), over = step(blend), dead = out + step(ring), end = dead + step(SETTLE), fade = Math.min(dead - out, step(.8)), y = new Float32Array((end + step(LEAD)) * 2)
  for (let i = 0; i < y.length / 2; i++) {
    // Two parts that are alike but not the same add up like two players do: by their power.
    const turn = i >= out ? 1 : i < out - over ? 0 : (i - out + over) / over
    const old = blend ? Math.cos(turn * Math.PI / 2) : i < dead - fade ? 1 : i < dead ? .5 + .5 * Math.cos((i - dead + fade) / fade * Math.PI) : 0
    const fresh = blend ? Math.sin(turn * Math.PI / 2) : Math.max(0, Math.min(1, (i - out) / (RATE * .005)))
    for (let c = 0; c < 2; c++) y[i * 2 + c] = (old && old * x[i * 2 + c]) + (fresh && fresh * x[(i - way) * 2 + c])
  }
  return { y, start: end - way, end }
}

const catalog = JSON.parse(await readFile(new URL('catalog.json', LIBRARY), 'utf8')), table = new URL('tracks.json', FOLDER)
const names = process.argv.slice(2)
if (names[0] === 'check') {
  const tracks = JSON.parse(await readFile(table, 'utf8'))
  await Promise.all(Object.entries(tracks).map(async ([name, { start, end, enter }]) => {
    const x = await samples(new URL(name + '.ogg', FOLDER)), { lufs, peak } = await loudness(x), at = Math.round(start * RATE), to = Math.round(end * RATE), n = Math.round(.2 * RATE)
    // What is heard around the end of the loop has to be what is heard around its start.
    let same = 0, one = 0, two = 0, jump = 0
    for (let i = -n; i < n; i++) for (let c = 0; c < 2; c++) { const a = x[(at + i) * 2 + c], b = x[(to + i) * 2 + c]; same += a * b; one += a * a; two += b * b; jump += (a - b) ** 2 }
    console.log(`${name.padEnd(7)} ${(x.length / 2 / RATE).toFixed(1).padStart(6)} s, loop ${start.toFixed(2)} to ${end.toFixed(2)} (${(end - start).toFixed(1)} s), ${lufs.toFixed(1)} LUFS, peak ${peak.toFixed(1)} dB, both ends agree ${(same / Math.sqrt(one * two)).toFixed(4)}, rest ${(10 * Math.log10(jump / one)).toFixed(0)} dB, comes in at ${enter.join(', ')}`)
  }))
} else {
  for (const name of names) if (!CUTS[name]) throw new Error('No piece is called ' + name + '. There are ' + Object.keys(CUTS).join(', '))
  await mkdir(FOLDER, { recursive: true })
  const tracks = JSON.parse(await readFile(table, 'utf8').catch(() => '{}'))
  await Promise.all((names.length ? names : Object.keys(CUTS)).map(async name => {
    const piece = CUTS[name], file = 'kingdom-towers/' + piece.from + '.mp3', entry = catalog.find(t => t.file === file), { y, start, end } = cut(await samples(new URL(file, LIBRARY)), piece)
    const { lufs } = await loudness(y), gain = 10 ** ((LOUDNESS + piece.louder - lufs) / 20)
    for (let i = 0; i < y.length; i++) y[i] *= gain
    const tags = { title: entry.title, artist: 'Mureka', album: entry.gameName + ' · 游戏配乐', TITLE_EN: entry.english, MUREKA_ID: entry.sourceId, comment: 'AI-generated music (' + entry.model + '), shortened for a loop',
      AIGC: (await ffmpeg(['-v', 'error', '-i', fileURLToPath(new URL(file, LIBRARY)), '-f', 'ffmetadata', '-'])).stdout.toString().match(/^AIGC=(.*)$/m)[1].replace(/\\(.)/g, '$1') }
    // The game plays 32,000 samples a second, so there is no sense in coding what lies above 16 kHz.
    await ffmpeg(['-v', 'error', '-y', ...raw, '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', ...Object.entries(tags).flatMap(([key, value]) => ['-metadata', key + '=' + value]),
      '-af', 'aresample=32000,aresample=48000', '-c:a', 'libopus', '-b:a', '64k', '-vbr', 'on', '-compression_level', '10', fileURLToPath(new URL(name + '.ogg', FOLDER))], bytes(y))
    tracks[name] = { start: start / RATE, end: end / RATE, enter: piece.enter }
    console.log(`${name.padEnd(7)} ${entry.title} (${entry.english}): ${(y.length / 2 / RATE).toFixed(1)} s, gain ${(20 * Math.log10(gain)).toFixed(1)} dB`)
  }))
  await writeFile(table, '{\n' + Object.keys(CUTS).filter(name => tracks[name]).map(name => '  ' + JSON.stringify(name) + ': ' + JSON.stringify(tracks[name])).join(',\n') + '\n}\n')
}
