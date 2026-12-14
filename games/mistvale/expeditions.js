// Reconstruct a chapter from its campaign seed. Generation never consumes
// combat rolls and does not read or modify the authored campaign.
;(() => {
  'use strict'
  const M = globalThis.MV ??= {}
  const text = (zh, en) => ({ zh, en })
  const pos = ({ x, y, z }) => ({ x, y, z })
  const races = [
    ['infantry', 'archer', 'priest', 'rider', 'mage'],
    ['infantry', 'archer', 'priest', 'rider', 'mage'],
    ['groveblade', 'thornbow', 'dryad', 'stag'],
    ['ironwall', 'runist', 'smith', 'miner'],
    ['tidelance', 'siren', 'coral', 'turtle'],
    ['gryphon', 'tempest', 'sunwing', 'falcon'],
  ]
  const styles = {
    raider: ['rider', 'stag', 'falcon'],
    warden: ['ironwall', 'infantry', 'turtle'],
    settler: ['miner', 'tidelance', 'groveblade'],
    mystic: ['runist', 'siren', 'mage'],
  }
  function random(seed) {
    let x = seed >>> 0
    function int(n) {
      x = (x + 0x9e3779b9) >>> 0
      let z = Math.imul(x ^ x >>> 16, 0x21f0aaad)
      z = Math.imul(z ^ z >>> 15, 0x735a2d97)
      return ((z ^ z >>> 15) >>> 0) % n
    }
    const pick = list => list[int(list.length)]
    function shuffle(list) {
      const result = [...list]
      for (let i = result.length - 1; i; i--) {
        const j = int(i + 1)
        ;[result[i], result[j]] = [result[j], result[i]]
      }
      return result
    }
    return { int, pick, shuffle }
  }

  // The name, landscape and route through the region come from the same
  // itinerary. The shuffled place list cannot repeat within eight chapters.
  const lands = [
    ['银松林', 'Silverpine', 'wood'], ['月桂谷', 'Laurel Vale', 'wood'],
    ['赤杉坡', 'Redwood Rise', 'wood'], ['星落岭', 'Starfall Ridge', 'ridge'],
    ['铜钟山', 'Bellpeak', 'ridge'], ['白岩隘口', 'Chalk Pass', 'ridge'],
    ['青盐滩', 'Saltshore', 'tide'], ['镜潮湾', 'Mirror Bay', 'tide'],
    ['水鸟洲', 'Heron Island', 'tide'], ['铃兰原', 'Bellflower Downs', 'moor'],
    ['野马川', 'Mustang Run', 'moor'], ['白露台', 'Dewfields', 'moor'],
  ]
  const stories = [
    ['追着一只送信的白隼', 'following a white courier falcon', '白隼将失散的家书全送到了。', 'The falcon delivers the last of the missing letters.'],
    ['循着古井里传来的歌声', 'tracing the singing heard in an old well', '井底的歌声有了回音，失散的合唱团终于团聚。', 'The voices answer one another. The lost choir is reunited.'],
    ['沿着夜里发光的车辙', 'following wagon tracks that glow at night', '山口亮起车灯，失踪的商队终于踏上归途。', 'Lanterns crest the pass as the missing caravan returns home.'],
    ['顺着河面漂来的蓝花', 'following blue flowers on the river', '我们找到了蓝花的源头，那是雾河最古老的花园。', 'At the headwater we find the blue flowers in the oldest garden of the Mist.'],
  ]
  const trail = [
    text('几根雪白的飞羽挂在路标上。', 'White flight feathers cling to a signpost.'),
    text('井里那段旋律又响起来了，这次多了一个声音。', 'We hear the tune from the well again. Another voice has joined in.'),
    text('岔路口留着一串发光的蹄印。', 'Glowing hoofprints mark a fork in the road.'),
    text('新开的蓝花沿着岸边一路延伸。', 'Fresh blue blossoms line the riverbank.'),
  ]
  function describe(map, config, index, places, arc) {
    const { war, city, puzzle, puzzles, buildings, victory } = map.rules
    const [zh, en] = places[index]
    const biome = config.book?.chapters[index].biome ?? places[index][2]
    const next = places[index + 1]
    const alone = !city && !war
    const objectives = []
    if (config.book) objectives.push({
      visit: text('依次探访两处地标', 'visit both sites in order'),
      escort: text('由同一支部队完成护送', 'complete the escort with one unit'),
      hold: text('同时驻守两处地标', 'garrison both sites at once'),
    }[config.book.chapters[index].quest.kind])
    if (!alone) objectives.push(victory === 'leaders'
      ? text('击败所有敌方领主', 'defeat every rival lord')
      : text('消灭所有敌军', 'eliminate every rival force'))
    if (puzzle) objectives.push(
      text('破解 ' + puzzles + ' 处谜题', 'solve ' + puzzles + (puzzles === 1 ? ' puzzle' : ' puzzles')),
      text('解开三界星盘', 'open the astral lock'),
    )
    if (city) objectives.push(text('控制 ' + buildings + ' 座建筑', 'hold ' + buildings + ' structures'))
    if (map.rules.project !== 'off') objectives.push(map.rules.project==='either'
      ? text('建成商路或灯塔','finish the trade route or the beacon')
      : map.rules.project==='trade' ? text('建成万里商路','finish the trade route') : text('建成星辉灯塔','finish the beacon'))
    const english = objectives.map(o => o.en)
    if (english.length > 1) english[english.length - 1] = 'and ' + english.at(-1)
    map.goal = text(map.limit + ' 回合内' + objectives.map(o => o.zh).join('，') + '。',
      'Within ' + map.limit + ' rounds, ' + english.join(english.length > 2 ? ', ' : ' ') + '.')
    map.title = text(zh, en)
    const situation = alone
      ? map.realms
        ? text('沿着石印留下的读数，就能推算星盘的刻度。', 'The seals hold the readings you need to set the astral dials.')
        : text('这里的居民把线索分藏在三界。', 'The villagers hid their clues across the realms.')
      : city
        ? text('商路已经断了，得先把城镇建起来。', 'Trade has stopped. The settlement needs us.')
        : text('几支军队在河边扎下营地。', 'Rival armies have camped on the river.')
    const previous = places[index - 1]
    const clue = trail[stories.indexOf(arc)]
    map.story = index === 0
      ? text('我们' + arc[0] + '，来到' + zh + '。' + situation.zh,
        'We reach ' + en + ', ' + arc[1] + '. ' + situation.en)
      : text('离开' + previous[0] + '后，我们在' + zh + '扎了营。' + clue.zh + situation.zh,
        'We leave ' + previous[1] + ' and make camp at ' + en + '. ' + clue.en + ' ' + situation.en)
    map.outro = index + 1 === config.length
      ? text(arc[2], arc[3])
      : {
        wood: text('林间邮鹿带来一封路引。下一站是' + next[0] + '。', 'A courier stag brings directions to ' + next[1] + '.'),
        ridge: text('站在山脊上，我们已能看见' + next[0] + '的灯火。', 'From the ridge we can see the lights of ' + next[1] + '.'),
        tide: text('船夫答应明天一早送我们去' + next[0] + '。', 'The ferryman offers us passage to ' + next[1] + ' at dawn.'),
        moor: text('向导展开地图，用炭笔圈出了' + next[0] + '。', 'Our guide unrolls the map and circles ' + next[1] + ' in charcoal.'),
      }[biome]
    map.tip = {
      wood: text('林中适合掩护伤员。让苔林精灵或游侠先探路。', 'Use woods for cover. Elves and rangers scout quickly there.'),
      ridge: text('山丘能掩护队伍，但险峰无法翻越。沿路穿过山隘。', 'Hills offer cover. Peaks block movement, so follow the passes.'),
      tide: text('优先走桥。让海族或飞行单位从浅水迂回。', 'Take the bridges. Tidekin and fliers can cross the shallows.'),
      moor: text('开阔地上缺少掩护。村庄可以为队员提供治疗。', 'Open ground gives little cover. Regroup in villages to heal.'),
    }[biome]
  }

  // All object placement uses the same cells and reservations. Their neighbour
  // graph is private to the generator. Only ordinary coordinates are exported.
  function field(w, h, z, rng) {
    const cells = Array.from({ length: w * h }, (_, i) => ({
      x: i % w, y: Math.floor(i / w), z, i, tile: z ? 'm' : '.', cost: 2 + rng.int(4),
    }))
    const at = (x, y) => x >= 0 && x < w && y >= 0 && y < h ? cells[y * w + x] : null
    for (const p of cells) {
      p.near = M.neighbors(p.x, p.y, z).map(n => at(n.x, n.y)).filter(Boolean)
    }
    const inside = cells.filter(p => p.near.length === 6)
    const reserve = p => { p.used = true; return p }
    function choose(score, list = inside) {
      let best = -Infinity, chosen
      for (const p of list) {
        if (p.used) continue
        const value = score(p)
        if (value > best) { best = value; chosen = p }
      }
      if (!chosen) throw Error('No open location for expedition ' + z)
      return reserve(chosen)
    }
    return { w, h, z, cells, at, inside, choose, reserve, stops: [] }
  }
  const dist = (a, b) => M.distance(a, b)
  const nearest = (p, list) => list.reduce((d, q) => Math.min(d, dist(p, q)), Infinity)
  function reserveSites(f, count, rng, start, generator) {
    const { w, h, at } = f
    // On compact three- or four-army maps, two keeps shared a flank only
    // eight hexes apart. Leave ten hexes and keep all six ramparts playable.
    const high = generator >= 2 && h === 13 && count >= 3 ? 1 : 2
    const left = 2, right = w - 3, low = h - 1 - high
    const south = start ? start[0] === 's' : rng.int(2)
    const mid = Math.floor(low / 2) + 1
    let seats
    if (start) {
      // Put the first rival across the river. Further rivals occupy the
      // remaining corners, leaving at least eight hexes between any keeps.
      seats = [[left, high], [right, low], [right, high], [left, low]].slice(0, count)
    } else if (count === 4) {
      seats = [[left, high], [right, high], [right, low], [left, low]]
    } else if (count === 3) {
      seats = [[left, mid], [right, high], [right, low]]
    } else {
      const y = 2 + rng.int(h - 4)
      seats = [[left, y], [right, h - 1 - y]].slice(0, count)
    }
    const mirror = start ? start[1] === 'e' : rng.int(2)
    return seats.map(([x, y]) => {
      const col = start ? x : (x === left ? x + rng.int(2) : x - rng.int(2))
      const p = at(mirror ? w - 1 - col : col, south ? h - 1 - y : y)
      f.reserve(p).tile = 'k'
      for (const c of p.near) f.reserve(c).tile = 'c'
      f.stops.push(p)
      return p
    })
  }

  // An authored crossing must survive subsequent road building. Reserve the
  // entire channel and join both bridgeheads to the ordinary road network.
  function river(f, biome, crossing, rng) {
    const mid = Math.floor(f.w / 2), span = Math.floor(f.w / 8)
    const north = Math.floor((f.h - 1) / 4), south = f.h - 1 - north
    const rows = { north: [north], south: [south], center: [Math.floor(f.h / 2)], twins: [north, south] }[crossing]
    const radius = biome === 'tide' ? 1 : 0
    let x = mid
    for (let y = 0; y < f.h; y++) {
      const bridge = rows.includes(y)
      const before = x
      if (rows.every(row => Math.abs(row - y) > 1)) {
        x = Math.max(mid - span, Math.min(mid + span, x + rng.int(3) - 1))
      }
      // Overlap successive rows at bends, including on even columns where a
      // simple diagonal would leave a dry shortcut between the two banks.
      for (let col = Math.min(before, x) - radius; col <= Math.max(before, x) + radius; col++) {
        const p = f.reserve(f.at(col, y))
        p.tile = bridge ? 'b' : 'w'
        p.channel = !bridge
      }
      if (bridge) for (const bank of [x - radius - 1, x + radius + 1]) {
        const p = f.reserve(f.at(bank, y))
        p.tile = 'r'
        f.stops.push(p)
      }
    }
  }

  function countryside(f, biome, rng, crossing) {
    const area = f.cells.length
    // Grow overlapping patches. A highland region has rock outcrops where
    // the woods would dominate in a forest region.
    for (let i = 0; i < area / (crossing && biome === 'moor' ? 38 : 20); i++) {
      const center = rng.pick(f.inside)
      const forest = rng.int(10) < (biome === 'wood' ? 8 : biome === 'ridge' ? 2 : 5)
      const radius = 1 + rng.int(biome === 'moor' ? 2 : 3)
      for (const p of f.cells) {
        if (p.used || dist(p, center) > radius || rng.int(6) === 0) continue
        p.tile = forest ? 'f' : (p === center || !rng.int(crossing && biome === 'ridge' ? 7 : 15)) ? 'm' : 'h'
      }
    }
    if (crossing) return river(f, biome, crossing, rng)
    // A north/south watercourse snakes between the keeps. Offset columns
    // sometimes require a horizontal step before descending to the next row.
    const span = Math.max(2, Math.floor(f.w / 6))
    const mid = Math.floor(f.w / 2)
    let x = mid + rng.int(span * 2 + 1) - span
    let drift = rng.pick([-1, 1])
    const water = p => { if (p && !p.used) p.tile = 'w' }
    for (let y = 0; y < f.h; y++) {
      water(f.at(x, y))
      if (biome === 'tide' || !rng.int(6)) water(f.at(x + 1, y))
      if (biome === 'tide' && !rng.int(3)) water(f.at(x - 1, y))
      if (Math.abs(x - mid) === span) drift = x < mid ? 1 : -1
      else if (!rng.int(4)) drift *= -1
      if (rng.int(3)) {
        if (x % 2 === 0) water(f.at(x + drift, y))
        x += drift
      }
    }
  }

  // Use integer-cost buckets so roads can bend to find a narrower crossing
  // or share part of an older road.
  function road(f, a, b) {
    const dist = new Float64Array(f.cells.length).fill(Infinity)
    const prev = []
    const buckets = [[a]]
    dist[a.i] = 0
    for (let cost = 0; cost < buckets.length; cost++) {
      for (const p of buckets[cost] ?? []) {
        if (cost !== dist[p.i]) continue
        if (p === b) {
          for (let q = p; q; q = prev[q.i]) {
            if ('kcv'.includes(q.tile)) continue
            q.tile = 'bw'.includes(q.tile) ? 'b' : 'r'
          }
          return
        }
        for (const q of p.near) {
          if (q.channel) continue
          const penalty = q.tile === 'w' ? 7 : q.tile === 'm' ? (f.z ? 4 : 12) : 0
          const next = cost + ('rb'.includes(q.tile) ? 2 : q.cost + penalty)
          if (next >= dist[q.i]) continue
          dist[q.i] = next
          prev[q.i] = p
          ;(buckets[next] ??= []).push(q)
        }
      }
    }
  }

  function settlement(f, near, rng) {
    const target = near ? 3 + rng.int(2) : 0
    const p = f.choose(q => {
      const space = nearest(q, f.stops)
      return rng.int(16) + space * 10 - (near ? 20 * Math.abs(target - dist(q, near)) : 0)
    })
    p.tile = 'v'
    f.stops.push(p)
  }
  function gate(f, near, rng) {
    const p = f.choose(q => {
      const space = nearest(q, f.stops)
      const radius = near ? Math.abs(dist(q, near) - 3) : 0
      return rng.int(24) + space * 10 - radius * 20
    })
    p.tile = 'r'
    f.stops.push(p)
    return pos(p)
  }

  // Place the story sites before carving caverns and sky islands. Each site
  // gets its own road or island and reserves the hex for the entire chapter.
  function landmarks(map, fields, chapter) {
    map.quest = chapter.quest
    map.sites = []
    for (const { z, zone, name } of chapter.quest.sites) {
      const f = fields.find(layer => layer.z === z)
      const code = zone === 'center' ? '' : zone
      const column = code.includes('w') ? 0 : code.includes('e') ? 2 : 1
      const row = code.includes('n') ? 0 : code.includes('s') ? 2 : 1
      const anchor = f.at(Math.floor((column + .5) * f.w / 3), Math.floor((row + .5) * f.h / 3))
      const p = f.choose(q => {
        const inZone = Math.floor(3 * q.x / f.w) === column && Math.floor(3 * q.y / f.h) === row
        const space = Math.min(3, nearest(q, f.stops))
        return (inZone ? 1000 : 0) + 8 * space - 12 * dist(q, anchor) - q.cost
          - (nearest(q, map.sites) < 3 ? 80 : 0)
      })
      p.tile = 'r'
      f.stops.push(p)
      map.sites.push({ ...pos(p), name })
    }
  }
  function buildNetwork(f, rng) {
    // Corridors join roomy underground halls. Smaller floating islands
    // leave long exposed crossings in the sky.
    if (f.z) {
      const count = Math.ceil(f.cells.length / 52)
      for (let i = 0; i < count; i++) {
        const center = f.choose(p => nearest(p, f.stops) * 10 + rng.int(19))
        center.used = false
        f.stops.push(center)
      }
      for (const center of f.stops) {
        const radius = f.z === 1 ? 2 + rng.int(2) : 1 + rng.int(2)
        for (const p of f.cells) {
          if (p.used || dist(p, center) > radius) continue
          p.tile = rng.pick(f.z === 1 ? '..hh.f..w' : '...ff.h..w')
        }
      }
    }
    // A spanning tree guarantees connectivity. Alternate branches make
    // chokepoints useful without forcing all armies down one single lane.
    const open = rng.shuffle(f.stops)
    const connected = [open.pop()]
    while (open.length) {
      let best = Infinity, origin, index
      for (const p of connected) {
        for (let i = 0; i < open.length; i++) {
          const d = dist(p, open[i]) * 10 + rng.int(18)
          if (d < best) { best = d; origin = p; index = i }
        }
      }
      const dest = open.splice(index, 1)[0]
      road(f, origin, dest)
      connected.push(dest)
    }
    const extra = rng.shuffle(f.stops)
    for (let i = 0; i < Math.floor(extra.length / 3); i++) {
      road(f, extra[i], extra[extra.length - 1 - i])
    }
    // Fill in inaccessible pockets, and widen cramped corridors where troops
    // arriving at a gate need space to step aside.
    for (const p of f.stops) {
      for (const q of p.near) if (q.tile === 'm') q.tile = f.z === 2 ? '.' : 'h'
    }
    const reached = new Set([f.stops[0]])
    for (const p of reached) {
      for (const q of p.near) if (q.tile !== 'm') reached.add(q)
    }
    for (const p of f.cells) if (!reached.has(p)) p.tile = 'm'
  }
  // The road network connects the main stops. Small patches behind water or
  // lava can still hold a shrine, supplies or loot. Join every dry patch to the
  // main network without using a flight ability, a ford or a guardian pact.
  // Run after placement and never draw from the layout or combat RNG.
  function connectGround(f) {
    const dry = p => p.tile !== 'm' && p.tile !== 'w'
    const reached = new Set()
    function flood(start) {
      const queue = [start]
      reached.add(start)
      for (const p of queue) for (const q of p.near) {
        if (!dry(q) || reached.has(q)) continue
        reached.add(q)
        queue.push(q)
      }
    }
    flood(f.stops[0])
    for (const island of f.cells) {
      if (!dry(island) || reached.has(island)) continue
      // Prefer extending an existing shore. Leave authored river channels
      // untouched, even when this means opening a pass through the bank.
      const cost = new Map([[island, 0]]), prev = new Map()
      const buckets = [[island]]
      let bank
      search: for (let i = 0; i < buckets.length; i++) {
        for (const p of buckets[i] ?? []) {
          if (cost.get(p) !== i) continue
          if (reached.has(p)) { bank = p; break search }
          for (const q of p.near) {
            if (q.channel) continue
            const next = i + (dry(q) ? 0 : q.tile === 'w' ? 1 : 5)
            if (next >= (cost.get(q) ?? Infinity)) continue
            prev.set(q, p)
            cost.set(q, next)
            ;(buckets[next] ??= []).push(q)
          }
        }
      }
      if (!bank) throw Error('No dry route to realm ' + f.z)
      for (let q = prev.get(bank); q; q = prev.get(q)) {
        if (!dry(q)) q.tile = q.tile === 'w' ? 'b' : 'h'
      }
      flood(island)
    }
  }
  const openGround = p => '.rfh'.includes(p.tile)
  function allocate(f, rng, origin, radius, away = []) {
    return f.choose(p => {
      if (!openGround(p)) return -Infinity
      const d = Math.abs(dist(origin, p) - radius)
      return rng.int(30) - d * 32 + Math.min(3, nearest(p, away)) * 8
    })
  }
  function passages(map, fields, bases, rng) {
    const [surface, ...destinations] = fields
    const links = map.portals = []
    if (!destinations.length) return
    const kind = f => f.z === 1 ? 'cave' : 'wind'
    for (const f of destinations) {
      const a = gate(surface, bases[0], rng)
      const b = f.reserve(f.at(a.x, a.y))
      b.tile = 'r'
      f.stops.push(b)
      links.push({ kind: kind(f), a, b: pos(b) })
    }
    // Mirror the first pair with shortcuts on the far side, so taking a
    // detour through another layer can bypass the main front.
    for (const base of bases.slice(1)) {
      const f = rng.pick(destinations)
      const a = gate(surface, base, rng)
      links.push({ kind: kind(f), a, b: gate(f, null, rng) })
    }
    if (destinations.length === 2) {
      links.push({ kind: 'rift', a: gate(destinations[0], null, rng), b: gate(destinations[1], null, rng) })
    }
    if (bases.length === 1 || map.w > 21) {
      const f = rng.pick(destinations)
      links.push({ kind: kind(f), a: gate(surface, null, rng), b: gate(f, null, rng) })
    }
  }

  function deploy(map, surface, bases, config, index, rng, generator) {
    const { difficulty, race } = config
    const peaceful = bases.length === 1
    const climax = index > 0 && index === config.length - 1
    const strategies = rng.shuffle(Object.keys(styles))
    const clans = rng.shuffle([2, 3, 4, 5].filter(c => c !== race))
    const center = surface.at(Math.floor(map.w / 2), Math.floor(map.h / 2))
    // With an extra opponent the player must cover another approach to the
    // keep. In a duel the sole rival also needs enough to field a first recruit.
    const extraFronts = Math.max(0, bases.length - 2)
    const allowance = generator >= 2 && !peaceful ? 2 * extraFronts + (difficulty === 0 ? 9 : 0) : 0
    const duel = generator >= 2 && bases.length === 2 && difficulty === 1 ? 5 : 0
    map.gold = [45 - 7 * difficulty + 4 * extraFronts + allowance]
    map.armies = []
    map.tactics = ['player']
    map.enemyLimit = 4 + difficulty + Number(climax)
    map.spawns = []
    const troop = (side, type, p) => ({ ...pos(p), side, type })
    for (const [side, base] of bases.entries()) {
      const types = races[side ? clans.pop() : race]
      const unique = side ? rng.pick(styles[strategies[side - 1]]) : rng.pick(['archer', 'rider', 'priest'])
      const options = [...new Set([...types, unique, 'infantry', 'archer'])]
      map.armies.push(options)
      if (side) {
        map.tactics.push(strategies[side - 1])
        map.gold.push(5 + difficulty * 6 + duel + (climax ? 5 : 0) + rng.int(5))
      }
      map.spawns.push(troop(side, 'leader', base))
      const count = side ? 2 + Number(bases.length === 2) + Number(difficulty === 2) : peaceful ? 4 : 5
      const line = side ? [types[0], unique, types[1], types[2]] : [...types, unique]
      const wall = rng.shuffle(base.near).sort((a, b) => dist(a, center) - dist(b, center))
      for (let i = 0; i < count; i++) {
        // Two forward pickets leave ramparts open for turn-one recruitment.
        const p = i < 2 ? surface.choose(q => {
          if (!openGround(q)) return -Infinity
          return -80 * Math.abs(dist(base, q) - 2) - 10 * dist(q, center) + rng.int(20)
        }) : wall[i - 2]
        map.spawns.push(troop(side, line[i], p))
      }
      if (!side) {
        map.speaker = line[0]
        map.veterans = [pos(allocate(surface, rng, base, 2)), pos(allocate(surface, rng, base, 2))]
      }
    }
    if (peaceful) map.gold.push(0)
    map.recruits = map.armies[0]
    map.enemies = map.armies[1] ?? []
    if (!peaceful && (climax || rng.int(3) === 0)) {
      const side = 1 + rng.int(bases.length - 1)
      const round = 4 + rng.int(4)
      const spawns = []
      for (let i = 0; i < 1 + Number(climax); i++) {
        spawns.push(troop(side, rng.pick(map.armies[side]), allocate(surface, rng, bases[side], 3)))
      }
      map.waves = [{ round, spawns }]
      map.tip.zh += '第 ' + round + ' 回合有援敌，提前占住感叹号格可拦截。'
      map.tip.en += ' Block the marked hexes before round ' + round + ' to stop reinforcements.'
    }
    if (!peaceful && config.size > 2) {
      // Opposing patrols start outside the walls. Reinforcements arrive
      // on a different flank and can be intercepted at the marked hexes.
      const depth = config.size - 2, round = 6 + depth + rng.int(3)
      map.enemyLimit += depth + Number(bases.length === 2)
      const spawns = []
      for (let side = 1; side < bases.length; side++) {
        const base = bases[side], army = map.armies[side]
        const flank = south => surface.at(map.w >> 1, Math.floor((map.h - 1) * (south ? .75 : .25)))
        const near = base.y >= map.h / 2
        for (let i = 0; i < (bases.length === 2 ? depth : 1); i++) {
          const target = flank(i ? !near : near)
          const post = surface.choose(q => openGround(q)
            ? -40 * Math.abs(dist(base,q) - (5 + depth)) - 10 * dist(q,target) + rng.int(19) : -Infinity)
          map.spawns.push(troop(side, rng.pick(army), post))
        }
        const target = flank(!near)
        const p = surface.choose(q => openGround(q)
          ? -16 * Math.abs(dist(base,q) - 8) - 10 * dist(q,target) + rng.int(25) : -Infinity)
        spawns.push(troop(side, rng.pick(army), p))
      }
      ;(map.waves ??= []).push({ round, spawns })
      map.tip.zh += '第 ' + round + ' 回合，敌军会沿侧翼增援，提前占位可拦截。'
      map.tip.en += ' Occupy the marked flank positions to block reinforcements on round ' + round + '.'
    }
  }
  function supplies(map, fields, bases, config, rng) {
    const stack = rng.shuffle(['potion', 'boots', 'elixir', 'purse', 'medal', 'cloak', 'bell', 'prism'])
    map.loot = []
    // A chart always has three pieces. Shift missing realms' supplies onto
    // progressively more distant fronts instead of clustering at the keep.
    for (let i = 0; i < 3; i++) {
      const f = fields[i % fields.length]
      const entry = f.stops[0]
      const farther = i >= fields.length
      const radius = farther ? Math.round(map.w * (i === 1 ? .42 : .68)) : f.z ? 5 + rng.int(3) : 3
      const shard = allocate(f, rng, entry, radius, farther ? map.loot.filter(p => p.z === f.z) : [])
      map.loot.push({ ...pos(shard), item: 'fragment' })
      const cache = allocate(f, rng, entry, farther ? radius + 1 : 6 + rng.int(3), [shard])
      map.loot.push({ ...pos(cache), item: stack.pop() })
      if (i < config.richness) {
        const bonus = allocate(f, rng, entry, 3 + rng.int(3), [shard, cache])
        map.loot.push({ ...pos(bonus), item: stack.pop() })
      }
      if (f.z && bases.length > 1 && config.victory === 'leaders') {
        const side = 1 + rng.int(bases.length - 1)
        const p = allocate(f, rng, cache, 1)
        map.spawns.push({ ...pos(p), side, type: rng.pick(map.armies[side]), guard: true })
      }
    }
    const f = rng.pick(fields)
    const p = allocate(f, rng, f.stops[0], 7 + rng.int(4))
    map.treasure = { ...pos(p), item: rng.pick(['aurora', 'crown', 'phoenix', 'hourglass']) }
  }

  // A quest's two sites are mandatory. Reuse those realms for seals first.
  // With two required seals the final lock forces the second realm to matter.
  function itinerary(config, index, rules, chapter) {
    if (rules.puzzle && rules.puzzles === 3) return [0, 1, 2]
    const realms = new Set([0])
    for (const p of chapter?.quest.sites ?? []) realms.add(p.z)
    if (rules.puzzle && rules.puzzles > realms.size) realms.add(1 + ((config.seed + index) & 1))
    return [...realms].sort()
  }

  function generate(config, index = 0, generator = 3) {
    const { seed, mode, sides, size, difficulty, richness, victory, puzzles, buildings } = config
    const chapter = config.book?.chapters[index]
    const journey = random(seed)
    const places = journey.shuffle(lands), arc = journey.pick(stories)
    const rng = random((seed ^ Math.imul(index + 1, 0x85ebca6b)) >>> 0)
    const rules = {
      war: mode === 'war' || mode === 'mixed',
      city: mode === 'city' || (mode === 'mixed' && config.mixedCity !== false),
      puzzle: mode === 'puzzle' || mode === 'mixed',
      difficulty, richness, victory, buildings, puzzles,
    }
    rules.project=rules.city ? config.project??'off' : 'off'
    if(config.townLimits)rules.townLimits={...config.townLimits}
    const depth = Math.max(0, size - 2), scale = size + depth
    const w = 17 + 4 * scale, h = 13 + 3 * scale
    const grace = sides === 4 && difficulty === 0 ? 3 : 0
    const limit = mode === 'puzzle' ? 15 + 3 * puzzles + 3 * size
      : 20 + 4 * size + 3 * (sides - 2) + (rules.city ? buildings : 0) + (rules.puzzle ? puzzles * 2 : 0) + grace + (rules.project==='off'?0:5)
    // Allow time to cross additional fronts and finish stragglers. A puzzle
    // board costs actions, not turns, so its travel budget is independent.
    const travel = generator >= 2 && mode !== 'puzzle'
      ? 2 * (sides - 2) + (victory === 'eliminate' ? 3 + size : 0) : 0
    const map = { w, h, rules, limit: limit + travel + depth * (rules.puzzle ? 4 : 2) + (chapter ? 8 + size * 3 : 0), mission: 'expedition' }
    if (generator >= 3) map.realms = itinerary(config, index, rules, chapter)
    describe(map, config, index, places, arc)
    const fields = (map.realms ?? [0, 1, 2]).map(z => field(w, h, z, rng))
    const surface = fields[0]
    const bases = reserveSites(surface, mode === 'puzzle' ? 1 : sides, rng, chapter?.start, generator)
    countryside(surface, chapter?.biome ?? places[index][2], rng, chapter?.crossing ?? (depth ? 'twins' : undefined))
    passages(map, fields, bases, rng)
    if (chapter) landmarks(map, fields, chapter)
    for (const base of bases) settlement(surface, base, rng)
    for (const f of fields) {
      const extra = 1 + Number(rules.city) + Number(size >= 2 || (!f.z && bases.length === 1)) + depth * (f.z ? 1 : 2)
      for (let i = 0; i < extra; i++) settlement(f, null, rng)
      buildNetwork(f, rng)
    }
    deploy(map, surface, bases, config, index, rng, generator)
    supplies(map, fields, bases, config, rng)
    if (generator >= 2) fields.forEach(connectGround)
    // Sky coordinates always have z=2, even without a playable underground.
    map.layers = Array.from({ length: fields.at(-1).z + 1 }, (_, z) => {
      const cells = fields.find(f => f.z === z)?.cells
      return { w, h, z, spawns: map.spawns.filter(u => u.z === z),
        tiles: Array.from({ length: h }, (_, y) => cells
          ? cells.slice(y * w, (y + 1) * w).map(p => p.tile).join('') : 'm'.repeat(w)) }
    })
    map.tiles = map.layers[0].tiles
    // Keep seeded auxiliaries in the opening army and reinforcement waves.
    // Only recruitment uses the home roster, after all random draws. Update
    // in place because map.recruits and map.enemies refer to these arrays.
    if(generator>=3 && mode!=='puzzle' && M.rosterFor){
      for(const [side,types] of map.armies.entries()){
        const race=side?M.clanOf({side,type:types[0]}):config.race
        types.splice(0,types.length,...M.rosterFor(race))
      }
    }
    if(config.race===1){
      for(const u of [...map.spawns,...(map.waves??[]).flatMap(w=>w.spawns)]){
        if(M.twilightType(u.type))u.twilight=true
      }
    }
    return map
  }
  M.generate = generate
})()
