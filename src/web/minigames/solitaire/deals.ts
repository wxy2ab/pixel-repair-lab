import { arcadeRandom } from '../arcadeRandom'
import { dealRow, layout, type Move, type Solitaire, type Suits } from './rules'

function shuffle<T>(list: T[], random: () => number) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

// Numbered Spider deals are built around eight independently shuffled runs.
// First assign the face-up cards, then assign each covered card as its column
// becomes available. Nothing in the deal changes once the player starts.
function spiderDeal(seed: number, suits: Suits) {
  const random = arcadeRandom(seed)
  const pick = (items: number[]) => items[Math.floor(random() * items.length)]
  const ids = Array.from({ length: 8 }, (_, i) => i)
  const deck: number[] = []
  const route: Move[] = []
  const put = (slot: number, id: number, depth: number) => { deck[slot] = 13 * id + 12 - depth }
  const finish = shuffle([2, 3, 3, 4, 4, 5, 5, 5], random)
  const lengths = ids.map(() => 13)
  const rows: number[][] = []
  for (let row = 5; row > 0; row--) {
    const batch = ids.map(id => Number(finish[id] === row || lengths[id] === 12))
    for (const id of ids) lengths[id] -= batch[id]
    for (let i = batch.filter(Boolean).length; i < 10; i++) {
      const id = pick(ids.filter(id => finish[id] >= row && lengths[id] > 2))
      batch[id]++
      lengths[id]--
    }
    rows.unshift(batch)
  }
  const columns = shuffle(Array.from({ length: 10 }, (_, i) => i), random)
  const host = columns.slice(0, 8), spare = columns.slice(8)
  const exposed = columns.map((_, i) => i < 4 ? 50 + i : 40 + i)
  const start = lengths.map(n => Math.floor(random() * n)), end = start.slice()
  for (const id of ids) put(exposed[host[id]], id, start[id])
  for (let step = 0; step < 46; step++) {
    if (!spare.some(i => exposed[i] >= 0)) {
      const id = pick(ids.filter(id => exposed[host[id]] >= 10)), from = host[id]
      host[id] = spare.pop()!
      route.push({ from, to: host[id], count: end[id] - start[id] + 1 })
      exposed[from] -= 10
      spare.push(from)
    }
    const i = pick(spare.filter(i => exposed[i] >= 0))
    const id = pick(ids.filter(id => start[id] > 0 || end[id] < lengths[id] - 1))
    if (start[id] > 0 && (end[id] === lengths[id] - 1 || random() < .5)) {
      const from = host[id]
      route.push({ from, to: i, count: end[id] - start[id] + 1 })
      put(exposed[i], id, --start[id])
      exposed[from] -= 10
      host[id] = i
      spare[spare.indexOf(i)] = from
    } else {
      route.push({ from: i, to: host[id], count: 1 })
      put(exposed[i], id, ++end[id])
      exposed[i] -= 10
    }
  }

  // Split live runs to fill every vacancy before each ten-card deal. At
  // least one dealt card extends its own run. Each subsequent transfer
  // exposes another destination, so the row never depends on a cyclic swap.
  rows.forEach((batch, row) => {
    const live = ids.filter(id => lengths[id] < 13)
    const pieces = ids.map(id => [{ col: host[id], size: lengths[id] }])
    for (const col of spare) {
      const id = pick(live.filter(id => pieces[id].some(p => p.size > 1)))
      const parts = pieces[id], i = pick(parts.map((_, j) => j).filter(j => parts[j].size > 1))
      const count = 1 + Math.floor(random() * (parts[i].size - 1))
      route.push({ from: parts[i].col, to: col, count })
      parts[i].size -= count
      parts.splice(i + 1, 0, { col, size: count })
    }
    const tail = pieces.map(parts => parts.at(-1)!.col)
    route.push(dealRow)
    const first = pick(ids.filter(id => batch[id] >= 2))
    const blocked = new Set(columns)
    const extend = (id: number, from: number) => {
      put(54 + row * 10 + from, id, lengths[id]++)
      pieces[id].at(-1)!.size++
      batch[id]--
      blocked.delete(from)
      if (tail[id] !== from) route.push({ from, to: tail[id], count: 1 })
    }
    // Never strand a dealt ace on a different twelve-card K–2 run: it
    // would be collected immediately, before it could be moved.
    for (const id of live) if (lengths[id] === 12 && pieces[id].length === 1 && batch[id]) extend(id, tail[id])
    extend(first, tail[first])
    while (blocked.size) {
      const id = pick(ids.filter(k => batch[k] && !blocked.has(tail[k])))
      const candidates = ids.filter(k => batch[k] && blocked.has(tail[k]))
      extend(id, candidates.length ? tail[pick(candidates)] : pick([...blocked]))
    }
    for (const id of live) {
      const parts = pieces[id]
      while (parts.length > 1) {
        const { col, size } = parts.pop()!, dest = parts.at(-1)!
        route.push({ from: col, to: dest.col, count: size })
        dest.size += size
      }
      if (lengths[id] === 13) spare.push(host[id])
    }
  })
  return { board: layout('spider', suits, deck), route }
}

export function deal(game: Solitaire, suits: Suits, seed: number, numbered = false) {
  if (numbered && game === 'spider') return spiderDeal(seed, suits)
  const deck = Array.from({ length: game === 'spider' ? 104 : 52 }, (_, i) => i)
  return { board: layout(game, suits, shuffle(deck, arcadeRandom(seed))), route: [] as Move[] }
}
