// Pre-atlas layouts. Only used to resume an in-progress classic save.
// Flat-top hexes, odd columns half a cell lower. Coordinates are zero-based.
// . meadow, f woods, h hills, m peaks, w ford, r road, b bridge,
// v village, k keep, c recruitment cell.
;(() => {
  'use strict'
  const MV = globalThis.MV ||= {}
  const ally = (type, x, y) => ({ side: 0, type, x, y })
  const foe = (type, x, y) => ({ side: 1, type, x, y })
  const grove = ['groveblade', 'thornbow', 'dryad', 'stag']
  const forge = ['ironwall', 'runist', 'miner', 'smith']
  const tide = ['tidelance', 'coral', 'siren', 'turtle']
  const cloud = ['falcon', 'tempest', 'sunwing', 'gryphon']
  const point = ([x, y], z = 0) => ({ x, y, z })

  // Each off-world route links hand-placed rooms in order. Hollow out a
  // chamber at every waypoint, with a stone path between adjacent rooms.
  function adjacent([x, y]) {
    const row = y + x % 2
    return [[x, y - 1], [x + 1, row - 1], [x + 1, row], [x, y + 1], [x - 1, row], [x - 1, row - 1]]
  }
  function track(a, b) {
    if (a[1] === b[1]) {
      const dx = b[0] - a[0]
      return Array.from({ length: Math.abs(dx) + 1 }, (_, i) => [a[0] + Math.sign(dx) * i, a[1]])
    }
    const line = [a]
    const distance = ([x, y]) => 3 * (x - b[0]) ** 2 + (2 * (y - b[1]) + x % 2 - b[0] % 2) ** 2
    while (distance(line.at(-1)) > 0) {
      const next = adjacent(line.at(-1)).sort((a, b) => distance(a) - distance(b))[0]
      line.push(next)
    }
    return line
  }
  function realm(map, z, design) {
    const { w, h } = map
    const { entry, shard, cache, rift, guard, route, village, keep } = design
    const field = Array.from({ length: h }, () => Array(w).fill('m'))
    const places = [entry, shard, cache, rift, ...route]
    if (village) places.push(village)
    if (keep) places.push(keep)
    const vein = z === 1 ? '...hhf..w' : '..ff..h.w'
    const path = []
    for (const [i, p] of places.entries()) {
      const [x, y] = p
      const wide = i < 4 || i % 2 === z - 1
      const ring = adjacent(p)
      const area = wide ? ring.concat(ring.flatMap(adjacent)) : ring
      for (const [a, b] of area) {
        if (a < 0 || b < 0 || a >= w || b >= h) continue
        field[b][a] = vein[(a * 71 + b * 23 + (a + x) * (b + y)) % vein.length]
      }
      if (i) path.push(...track(places[i - 1], p))
    }
    path.push(...track(places.at(-1), entry), ...track(cache, guard))
    for (const [x, y] of path) field[y][x] = 'r'
    const spawns = [{ ...foe(guard[2], ...guard), z, guard: true }]
    if (village) {
      field[village[1]][village[0]] = 'v'
      map.beacons.push(point(village, z))
    }
    if (keep) {
      field[keep[1]][keep[0]] = 'k'
      for (const [x, y] of adjacent(keep)) field[y][x] = 'c'
      spawns.push({ ...foe('leader', ...keep), z })
    }
    map.loot.push({ ...point(shard, z), item: 'fragment' }, { ...point(cache, z), item: cache[2] })
    return { w, h, z, tiles: field.map(row => row.join('')), spawns }
  }

  function explore(map, surface, below, sky) {
    const { cave, wind, shard, items, vault } = surface
    map.portals = [
      { kind: 'cave', a: point(cave), b: point(below.entry, 1) },
      { kind: 'wind', a: point(wind), b: point(sky.entry, 2) },
      { kind: 'rift', a: point(below.rift, 1), b: point(sky.rift, 2) },
    ]
    map.loot = [{ ...point(shard), item: 'fragment' }, ...items.map(p => ({ ...point(p), item: p[2] }))]
    map.treasure = { ...point(vault, vault[3]), item: vault[2] }
    const ground = { w: map.w, h: map.h, z: 0, tiles: map.tiles, spawns: map.spawns }
    map.layers = [ground, realm(map, 1, below), realm(map, 2, sky)]
    map.spawns = map.layers.flatMap(layer => layer.spawns)
    return map
  }

  MV.legacyChapters = [MV.chapters[0],
    {
      title: { zh: '月影森林', en: 'Moonshade Forest' },
      goal: {
        zh: '守住林中主堡 8 回合。敌军踏入主堡即失败。',
        en: 'Hold the forest keep for 8 rounds. Lose if an enemy enters it.',
      },
      speaker: 'priest',
      story: {
        zh: '村民正沿小溪撤离。等第八声钟响，大家就都安全了。可斥候说，第六声钟一响，敌军就会从北林和南岸包抄过来！',
        en: 'The villagers will reach safety when the eighth bell rings. But our scouts report that at the sixth bell, the enemy will close in from the northern woods and the south bank!',
      },
      tip: {
        zh: '领主留在主堡可招募，占村增加收入。第 6 回合有援敌，提前派兵占住来路可阻挡他们。',
        en: 'Keep the lord in the keep to recruit and claim villages for gold. Block enemy reinforcements by occupying their entry hexes before round 6.',
      },
      outro: {
        zh: '钟声停了。林道尽头，一名少年牵着最后一匹驮马走出树影。马鞍下藏着通往黑曜王城的旧路图。',
        en: 'The bells fall silent. A boy leads the last packhorse out of the trees. Under its saddle lies an old map of the roads to the Obsidian Citadel.',
      },
      w: 20, h: 14, limit: 8, gold: [26, 16],
      mission: 'hold',
      recruits: ['infantry', 'archer', 'priest', 'rider', ...grove, 'ironwall', 'runist'],
      enemies: ['infantry', 'archer', 'priest', 'rider'],
      tiles: [
        'hmmmhhffffhhfffffmhh',
        'hhmhff...fhff..fhmmh',
        'ffhf..ff.rrvrr.ffmhh',
        '.fff..vrr.ff..rr..hf',
        'ff.ff.r..ffhh.ffrrff',
        'h.ff.rr..fmhh..f.r..',
        'hf.cr..ffhmh..f..c..',
        'f.ckcr.ffhhff.frckcf',
        'hf.ccfrrrrvr.rr.fchf',
        'hh.f..ffff..r..ffhhf',
        'mhww...f..fff..fhmmh',
        'hwwwww..fffff..ffhmh',
        'wwffhwwwhff..fffhhhh',
        'whhhmmhwwhhhhhhhmhmh',
      ],
      spawns: [
        ally('leader', 3, 7), ally('infantry', 6, 8), ally('archer', 5, 7),
        ally('priest', 4, 6), ally('rider', 6, 4),
        foe('leader', 17, 7), foe('infantry', 10, 8), foe('archer', 11, 8),
        foe('rider', 11, 2), foe('infantry', 13, 2), foe('priest', 13, 8),
      ],
      veterans: [{ x: 5, y: 6 }, { x: 2, y: 8 }],
      waves: [
        { round: 6, spawns: [foe('archer', 8, 1), foe('infantry', 8, 11), foe('infantry', 9, 10)] },
      ],
    },
    {
      title: { zh: '黑曜王城', en: 'The Obsidian Citadel' },
      goal: {
        zh: '24 回合内击败暗影统领，保护银辉领主。',
        en: 'Defeat the Shade Lord by round 24. Keep your lord alive.',
      },
      speaker: 'leader',
      story: {
        zh: '雾河的源头就在这座城下。北道直通王城，南岸的村庄可以补给。等日光越过山脊，我们就出发。',
        en: 'The Mist runs from beneath these walls. The north road leads straight to the citadel. The southern villages can resupply us. We march when the sun clears the ridge.',
      },
      tip: {
        zh: '让骑兵探路，步兵护住法师。先在村庄集结，再趁白昼进攻。统领倒下即可获胜。',
        en: 'Scout with riders and screen your mages with infantry. Regroup in villages and attack in daylight. Only the commander must fall.',
      },
      outro: {
        zh: '黑曜王城的吊桥缓缓落下。入夜，沿河的窗户一扇接一扇亮起。渡口的船夫收起引航灯，第一次安心睡去。',
        en: 'The drawbridge lowers. At dusk, windows light up one by one along the river. The ferrymen put away their lanterns and sleep soundly at last.',
      },
      w: 26, h: 18, limit: 24, gold: [40, 26],
      mission: 'commander',
      recruits: ['infantry', 'archer', 'priest', 'rider', 'mage', ...forge, 'tidelance', 'falcon'],
      enemies: ['infantry', 'archer', 'priest', 'rider', 'mage'],
      tiles: [
        'mmmhhff...wwffhhmmmmmmmmhh',
        'mmhff...ff.wwfhhmmmhhmmmhm',
        'hhff...ff..ww..hhmh..hhmhm',
        'hf..f..fhf.ww...h...ff.hhf',
        'f..ff.hfhf..w..fff...ccchf',
        'ff...vrrrrrrbrrrvrrrrckcfh',
        'hff..r..ff.hww..h..rffc..f',
        'mhf..rff.hhmhww..f.rr...ff',
        'hh..r.f.hhmmhhwfff..rf.fhh',
        'hf.frff..hhmhww.ff..rffhhh',
        'f..rr....ff.ww...f.vr.fhmh',
        'f..c..f.ff..w....rrf...fhf',
        'h.ckcrrrrvrrbrrrr..ff..fff',
        'h.ccc.f....ww.hf...fhfffhf',
        'hff...f..fhww.hhhfff.ffhhm',
        'mmhfff.hhhww.fmmhhh...fhhm',
        'mhhh..hhmww..hhhhmmhffhhmm',
        'mhhffhmmww.ff.hhmmmmhhhhhm',
      ],
      spawns: [
        ally('leader', 3, 12), ally('infantry', 5, 12), ally('archer', 4, 10),
        ally('rider', 4, 9), ally('priest', 4, 12), ally('mage', 3, 11),
        foe('leader', 22, 5), foe('infantry', 14, 5), foe('archer', 16, 5),
        foe('rider', 19, 10), foe('infantry', 13, 12), foe('mage', 15, 12),
        foe('priest', 20, 5), foe('archer', 20, 8),
      ],
      veterans: [{ x: 6, y: 12 }, { x: 5, y: 10 }],
    },
  ]
  explore(MV.legacyChapters[1], {
    cave: [5, 5], wind: [5, 9], shard: [4, 5], vault: [7, 8, 'phoenix'],
    items: [[7, 3, 'elixir'], [8, 9, 'medal'], [2, 5, 'boots']],
  }, {
    entry: [4, 5], shard: [8, 3], cache: [13, 4, 'bell'], rift: [15, 8],
    guard: [14, 5, 'runist'], route: [[16, 11], [10, 9], [5, 10], [2, 7]],
  }, {
    entry: [6, 9], shard: [7, 5], cache: [9, 2, 'prism'], rift: [13, 4],
    guard: [10, 3, 'sunwing'], route: [[17, 7], [15, 11], [11, 8]],
  })
  explore(MV.legacyChapters[2], {
    cave: [7, 11], wind: [5, 8], shard: [7, 12], vault: [11, 10, 'hourglass'],
    items: [[7, 5, 'purse'], [10, 11, 'potion'], [17, 7, 'prism']],
  }, {
    entry: [6, 10], shard: [10, 8], cache: [15, 5, 'boots'], rift: [20, 8],
    guard: [16, 6, 'ironwall'], route: [[22, 11], [17, 14], [13, 11], [8, 15]],
  }, {
    entry: [6, 6], shard: [10, 5], cache: [13, 9, 'cloak'], rift: [17, 9],
    guard: [14, 8, 'tempest'], route: [[19, 4], [14, 2], [10, 1], [3, 3]],
  })

  // Plot continuous forests, ridges and river courses before laying roads
  // across them. The hand-placed junctions are also the village locations.
  const text = (zh, en) => ({ zh, en })
  function expedition(chapter, land, surface, below, sky) {
    const { w, h } = chapter
    const tiles = Array.from({ length: h }, () => Array(w).fill('.'))
    const put = ([x, y], tile) => {
      if (x >= 0 && y >= 0 && x < w && y < h) tiles[y][x] = tile
    }
    for (const [clusters, type] of [[land.woods, 'f'], [land.hills, 'h']]) {
      for (const p of clusters) {
        const ring = adjacent(p)
        for (const cell of ring) put(cell, type)
        if (p[2]) for (const cell of ring.flatMap(adjacent)) put(cell, type)
        put(p, p[2] && type === 'h' ? 'm' : type)
      }
    }
    for (const [routes, tile] of [[land.water, 'w'], [land.roads, 'r']]) {
      for (const route of routes) {
        for (let i = 1; i < route.length; i++) {
          for (const [x, y] of track(route[i - 1], route[i])) {
            if (tile === 'r' && 'wb'.includes(tiles[y][x])) put([x, y], 'b')
            else put([x, y], tile)
          }
        }
      }
    }
    for (const village of land.villages) put(village, 'v')
    for (const origin of [land.home, land.keep].filter(Boolean)) {
      put(origin, 'k')
      for (const p of adjacent(origin)) put(p, 'c')
    }
    if (chapter.mission === 'beacons') chapter.beacons = [point(land.villages[0])]
    chapter.spawns = [ally('leader', ...land.home), ...land.allies.map(args => ally(...args))]
    if (land.keep) chapter.spawns.push(foe('leader', ...land.keep))
    chapter.spawns.push(...land.attackers.map(args => foe(...args)))
    chapter.veterans = land.veterans.map(p => point(p))
    chapter.tiles = tiles.map(row => row.join(''))
    MV.legacyChapters.push(explore(chapter, surface, below, sky))
  }

  expedition({
    title: text('藤桥驿路', 'The Vinebridge Road'), speaker: 'thornbow',
    mission: 'villages', required: 3, limit: 16, w: 18, h: 12, gold: [32, 14], enemyLimit: 7,
    goal: text('16 回合内占领任意三村，守到敌方回合结束。', 'Hold any three villages through an enemy turn by round 16.'),
    story: text('渡船又通航了，可山上的驿路还挂着暮影的封条。三座驿站挂起晨辉旗，林间的邮鹿才敢上路。', 'The ferries run again, but the legion still seals the woodland road. Raise our flags at three waystations so the courier stags can return.'),
    tip: text('先接管西岸两村。让栗弓哨兵留在树间掩护，再挑一座桥过河。', 'Claim both western villages. Keep archers in the trees and choose one crossing to secure.'),
    outro: text('第一只邮鹿送来一枝发光的鹿角。三处根须各指向一片不同的天空。', 'The first courier stag brings a luminous antler. Its three tines point to three different skies.'),
    recruits: [...grove, 'archer', 'rider', 'priest'], enemies: ['infantry', 'archer', 'stag', 'thornbow'],
  }, {
    home: [2, 5], keep: [15, 6], villages: [[5, 2], [5, 9], [12, 3], [13, 9]],
    woods: [[1, 1, 2], [4, 6, 2], [6, 0], [7, 4], [11, 6, 2], [14, 1], [17, 9, 2], [2, 10]],
    hills: [[0, 8], [6, 11], [16, 1, 2], [12, 11]],
    water: [[[7, 0], [8, 3], [9, 6], [8, 9], [9, 11]]],
    roads: [[[2, 5], [5, 2], [12, 2], [12, 3], [15, 6]], [[2, 5], [5, 9], [13, 9], [15, 6]]],
    allies: [['groveblade', 4, 4], ['thornbow', 3, 6], ['dryad', 3, 4], ['stag', 4, 8], ['archer', 3, 8]],
    attackers: [['infantry', 11, 2], ['thornbow', 12, 5], ['stag', 12, 9], ['archer', 14, 8]],
    veterans: [[1, 5], [3, 5]],
  }, {
    cave: [4, 2], wind: [6, 8], shard: [3, 7], vault: [12, 6, 'aurora', 1],
    items: [[6, 3, 'purse'], [10, 9, 'boots'], [1, 3, 'medal']],
  }, {
    entry: [3, 2], shard: [5, 6], cache: [9, 8, 'cloak'], rift: [14, 9],
    guard: [11, 7, 'groveblade'], route: [[12, 6], [13, 2], [8, 3]],
  }, {
    entry: [3, 8], shard: [7, 7], cache: [11, 5, 'potion'], rift: [14, 3],
    guard: [12, 4, 'thornbow'], route: [[10, 2], [5, 3]],
  })

  expedition({
    title: text('鹿角回廊', 'Antler Hall'), speaker: 'dryad',
    mission: 'beacons', limit: 18, w: 19, h: 13, gold: [36, 12], enemyLimit: 6,
    goal: text('18 回合内守住地表、地下和天空各一座灯村，直到敌方回合结束。', 'Hold all three beacon villages, one per realm, through an enemy turn by round 18.'),
    story: text('三盏树灯同根而生。地下一盏照着根，云端一盏照着叶，最后一盏就在林心。让它们一起亮起来。', 'Three lanterns share one root. One shines below, one above and one at the heart of the forest. We must light them together.'),
    tip: text('分兵去洞口和风梯。每层只有一座村庄，升旗后留人守住入口。', 'Split up at the cave and the lift. Each realm has one village. Guard the approaches after raising a flag.'),
    outro: text('灯光顺着年轮向下游走。地下传来有节奏的敲击声，像在回答我们。', 'The light runs down the growth rings. A measured hammering answers from below.'),
    recruits: [...grove, 'priest', 'falcon', 'miner'], enemies: ['thornbow', 'groveblade', 'archer'],
  }, {
    home: [3, 9], keep: [15, 3], villages: [[9, 6]],
    woods: [[1, 4, 2], [6, 4, 2], [8, 9], [8, 11, 2], [12, 7, 2], [10, 2], [15, 10, 2], [18, 3]],
    hills: [[1, 1, 2], [5, 0], [18, 7], [17, 12, 2]],
    water: [[[0, 6], [3, 5], [6, 1], [8, 0]], [[12, 12], [13, 10], [16, 7], [18, 7]]],
    roads: [[[3, 9], [5, 6], [9, 6], [13, 3], [15, 3]], [[3, 9], [10, 9], [9, 6]]],
    allies: [['groveblade', 6, 7], ['thornbow', 5, 8], ['dryad', 4, 9], ['stag', 4, 7], ['rider', 6, 10]],
    attackers: [['groveblade', 12, 4], ['dryad', 14, 5], ['thornbow', 12, 7], ['archer', 10, 4]],
    veterans: [[2, 9], [4, 10]],
  }, {
    cave: [5, 6], wind: [7, 9], shard: [5, 10], vault: [8, 5, 'crown'],
    items: [[8, 7, 'medal'], [11, 8, 'potion']],
  }, {
    entry: [3, 3], shard: [5, 6], cache: [9, 9, 'prism'], rift: [13, 8], village: [10, 4],
    guard: [11, 5, 'miner'], route: [[16, 5], [13, 2]],
  }, {
    entry: [6, 10], shard: [8, 7], cache: [12, 4, 'elixir'], rift: [15, 6], village: [12, 9],
    guard: [13, 8, 'falcon'], route: [[17, 9]],
  })

  expedition({
    title: text('熔炉关', 'The Furnace Pass'), speaker: 'smith',
    mission: 'hold', limit: 9, w: 19, h: 14, gold: [38, 19], enemyLimit: 8,
    goal: text('守住熔炉主堡 9 回合。敌军踏入主堡即失败。', 'Hold the furnace keep for 9 rounds. No enemy may enter it.'),
    story: text('听见锤声了吗？九遍锤炼，才能铸成重启升降井的锁链。请守住炉门，别让铁水凉了。', 'Hear that hammer? Nine passes on the anvil will forge a new chain for the mine lift. Hold the gates and keep the furnace hot.'),
    tip: text('铸铁盾卫守路口，铭文师拦截。第 4 和第 7 回合有援敌，别把所有人派到北门。', 'Hold the roads with Iron Guards and support them with runes. Reinforcements arrive in rounds 4 and 7. Watch the rear.'),
    recruits: [...forge, 'thornbow', 'stag', 'priest'], enemies: ['miner', 'ironwall', 'archer', 'runist'],
    waves: [
      { round: 4, spawns: [foe('miner', 3, 4), foe('archer', 3, 6)] },
      { round: 7, spawns: [foe('ironwall', 12, 11), foe('runist', 13, 10), foe('miner', 5, 12)] },
    ],
    outro: text('最后一环扣上了。两架吊笼在红光中交错而过，空笼里还留着一枚暗影统领的徽章。', 'The last link snaps into place. Two cages pass in the red glow. One comes up empty except for a Shade Lord’s seal.'),
  }, {
    home: [8, 8], keep: [16, 3], villages: [[5, 5], [12, 5], [15, 10]],
    woods: [[1, 7], [10, 4], [14, 8], [8, 11]],
    hills: [[2, 2, 2], [6, 1, 2], [8, 4, 2], [11, 1], [13, 1, 2], [15, 6, 2], [17, 8], [11, 8, 2], [5, 9, 2], [10, 13, 2], [16, 12, 2]],
    water: [[[0, 11], [3, 10], [4, 13]], [[18, 5], [17, 2], [18, 0]]],
    roads: [[[8, 8], [5, 5], [12, 5], [16, 3]], [[8, 8], [11, 10], [15, 10], [16, 3]], [[0, 5], [5, 5]]],
    allies: [['ironwall', 7, 6], ['runist', 9, 6], ['smith', 8, 7], ['miner', 10, 9], ['groveblade', 6, 7]],
    attackers: [['ironwall', 13, 4], ['miner', 14, 5], ['runist', 12, 3], ['infantry', 15, 9], ['archer', 16, 8]],
    veterans: [[7, 7], [9, 8]],
  }, {
    cave: [6, 8], wind: [10, 7], shard: [8, 10], vault: [7, 5, 'phoenix'],
    items: [[11, 6, 'purse'], [4, 7, 'potion'], [13, 9, 'bell']],
  }, {
    entry: [4, 9], shard: [6, 5], cache: [10, 3, 'prism'], rift: [15, 4],
    guard: [9, 4, 'runist'], route: [[14, 9], [10, 8], [9, 11]],
  }, {
    entry: [9, 9], shard: [6, 8], cache: [3, 4, 'elixir'], rift: [7, 2],
    guard: [4, 5, 'gryphon'], route: [[14, 4], [15, 10]],
  })

  expedition({
    title: text('赤铜深井', 'The Copper Deeps'), speaker: 'miner',
    mission: 'commander', limit: 22, w: 20, h: 13, gold: [44, 17], enemyLimit: 6,
    goal: text('22 回合内击败地下主堡中的暗影统领。', 'Defeat the Shade Lord in the underground keep by round 22.'),
    story: text('井底的铜轨还在震动。统领把铸模搬进了地堡。沿铜轨下去能到正门，走云端的裂隙则能绕到他身后。', 'The rails still hum. The commander has moved our casting moulds into his underground keep. Follow the rails to the gate or take the sky rift behind him.'),
    tip: text('进入洞窟前留出移动力。前锋传送后让开出口，后续队员就能在同一回合下井。', 'Save movement for the cave. Move the first arrivals off the landing hex so more troops can descend this turn.'),
    recruits: [...forge, 'mage', 'dryad', 'rider'], enemies: ['miner', 'infantry', 'archer'],
    outro: text('铜模里铸的竟是一整片海岸。铭文师将清水倒入沟槽，三座沉没的灯塔浮出水面。', 'The mould is a cast of an entire coast. The Runecaster pours water into its grooves and three sunken lighthouses rise.'),
  }, {
    home: [3, 6], villages: [[9, 3], [14, 9]],
    woods: [[2, 10], [11, 2], [15, 7], [17, 1]],
    hills: [[2, 1, 2], [5, 3, 2], [6, 10, 2], [8, 5], [13, 3, 2], [15, 5, 2], [18, 9, 2], [12, 11]],
    water: [[[9, 0], [11, 3], [11, 9], [9, 12]]],
    roads: [[[3, 6], [8, 3], [9, 3], [16, 3], [14, 9]], [[3, 6], [8, 9], [14, 9]]],
    allies: [['miner', 5, 6], ['ironwall', 5, 7], ['runist', 4, 6], ['smith', 4, 7], ['rider', 4, 5], ['mage', 3, 5]],
    attackers: [['archer', 9, 4], ['infantry', 10, 9], ['miner', 10, 3]],
    veterans: [[2, 6], [3, 7]],
  }, {
    cave: [6, 6], wind: [7, 8], shard: [7, 4], vault: [11, 9, 'hourglass', 1],
    items: [[5, 8, 'boots'], [8, 3, 'potion'], [13, 9, 'purse']],
  }, {
    entry: [3, 6], shard: [6, 4], cache: [10, 5, 'medal'], rift: [16, 8], keep: [15, 3],
    guard: [9, 4, 'ironwall'], route: [[11, 9], [8, 10], [14, 7]],
  }, {
    entry: [6, 9], shard: [9, 7], cache: [11, 5, 'cloak'], rift: [14, 4],
    guard: [12, 6, 'falcon'], route: [[10, 2], [4, 3]],
  })

  expedition({
    title: text('月湾灯塔', 'The Moonbay Lights'), speaker: 'coral',
    mission: 'beacons', limit: 18, w: 20, h: 14, gold: [41, 18], enemyLimit: 7,
    goal: text('18 回合内占领三层的灯塔村，全部守到敌方回合结束。', 'Hold the lighthouse villages in all three realms through an enemy turn by round 18.'),
    story: text('海面上的第一盏灯只管归港的船。海底还有鲸群迷路，天上还有雁群盘旋。请把三盏灯都点亮。', 'The harbour light guides the ships, but whales have lost their way below and the geese still circle overhead. We need all three lights.'),
    tip: text('派潮汐卫士走浅滩，把桥留给走得慢的同伴。上层和下层的灯塔之间有裂隙相通。', 'Send Tide Guards through the shallows to leave the bridge free. The rift connects the two outer realms.'),
    recruits: [...tide, 'miner', 'rider', 'sunwing'], enemies: ['tidelance', 'siren', 'infantry', 'archer'],
    outro: text('鲸群浮出水面。领头的白鲸背上缠着一根断了的缆绳，另一头原本拴着长堤的闸门。', 'The whales surface. A broken cable trails from the white whale at their head. It once held the causeway gates shut.'),
  }, {
    home: [3, 3], keep: [16, 10], villages: [[10, 7]],
    woods: [[1, 7], [6, 1], [9, 4], [14, 7], [18, 3], [8, 11]],
    hills: [[0, 0, 2], [12, 2], [12, 12], [17, 6], [19, 11]],
    water: [
      [[5, 0], [7, 3], [7, 7], [1, 10], [0, 13]], [[3, 13], [4, 10], [8, 7], [8, 3], [6, 0]],
      [[15, 0], [11, 4], [12, 8], [10, 13]], [[17, 0], [12, 4], [13, 9], [11, 13]],
      [[19, 4], [16, 5], [14, 4], [12, 4]],
    ],
    roads: [[[3, 3], [4, 7], [10, 7], [16, 7], [16, 10]], [[3, 3], [10, 3], [10, 7]]],
    allies: [['tidelance', 5, 4], ['coral', 4, 4], ['siren', 5, 5], ['turtle', 4, 6], ['rider', 3, 5]],
    attackers: [['tidelance', 14, 7], ['siren', 14, 9], ['infantry', 10, 5], ['coral', 15, 9]],
    veterans: [[2, 3], [3, 4]],
  }, {
    cave: [4, 5], wind: [5, 3], shard: [5, 6], vault: [13, 5, 'aurora', 2],
    items: [[9, 3, 'elixir'], [2, 5, 'bell'], [9, 8, 'potion']],
  }, {
    entry: [4, 10], shard: [7, 7], cache: [12, 9, 'medal'], rift: [15, 6], village: [6, 4],
    guard: [7, 3, 'turtle'], route: [[13, 2], [9, 3]],
  }, {
    entry: [4, 3], shard: [7, 5], cache: [9, 8, 'cloak'], rift: [14, 10], village: [11, 4],
    guard: [12, 5, 'siren'], route: [[16, 6], [13, 5]],
  })

  expedition({
    title: text('潮汐长堤', 'The Tidal Causeway'), speaker: 'tidelance',
    mission: 'hold', limit: 10, w: 22, h: 13, gold: [40, 23], enemyLimit: 8,
    goal: text('守住堤心主堡 10 回合，阻止敌军入堡。', 'Keep all enemies out of the causeway keep for 10 rounds.'),
    story: text('我们要等一次完整的潮汐才能换好闸门。退潮时，东侧浅滩会变成敌军的近路。', 'It will take a full tide to replace the gates. At low water the eastern flats give our enemies a shortcut.'),
    tip: text('让巨甲龟把守堤道，珊瑚祭司站在旁边。第 4、7、9 回合都有援敌，留几名快脚队员巡岸。', 'Keep a Reef Tender beside your Shellback on the causeway. Patrol the shore for arrivals in rounds 4, 7 and 9.'),
    recruits: [...tide, 'ironwall', 'runist', 'falcon'], enemies: ['tidelance', 'siren', 'miner', 'turtle'],
    waves: [
      { round: 4, spawns: [foe('siren', 7, 3), foe('tidelance', 6, 4)] },
      { round: 7, spawns: [foe('turtle', 8, 10), foe('coral', 9, 10), foe('tidelance', 10, 11)] },
      { round: 9, spawns: [foe('falcon', 2, 3), foe('siren', 2, 8)] },
    ],
    outro: text('闸门合拢，远处传来风笛声。一只银羽隼落在塔顶，脚上绑着云翼族的求援信。', 'As the gates close, a distant pipe sounds. A Silver Falcon lands on the tower with a plea from the sky folk.'),
  }, {
    home: [5, 6], keep: [18, 6], villages: [[9, 6], [15, 6], [11, 2]],
    woods: [[1, 5], [4, 2], [8, 1], [14, 10], [16, 3], [20, 9]],
    hills: [[1, 10, 2], [13, 1], [20, 2, 2], [18, 11]],
    water: [
      [[0, 0], [5, 1], [9, 3], [13, 4], [17, 2], [21, 2]],
      [[8, 12], [7, 10], [3, 9], [0, 9]], [[12, 12], [11, 9], [12, 5], [12, 0]],
      [[2, 12], [6, 9], [10, 8], [14, 9], [19, 8], [21, 9]],
      [[4, 12], [6, 10], [10, 9], [14, 10], [18, 9], [21, 10]],
    ],
    roads: [[[0, 6], [5, 6], [9, 6], [15, 6], [18, 6], [21, 6]], [[9, 6], [11, 2]]],
    allies: [['turtle', 8, 6], ['coral', 7, 6], ['siren', 7, 5], ['tidelance', 7, 7], ['runist', 6, 6], ['falcon', 4, 5]],
    attackers: [['tidelance', 14, 6], ['siren', 15, 5], ['turtle', 16, 6], ['coral', 16, 7], ['miner', 10, 2]],
    veterans: [[4, 6], [5, 7]],
  }, {
    cave: [5, 4], wind: [5, 8], shard: [3, 6], vault: [8, 4, 'crown'],
    items: [[9, 5, 'purse'], [8, 7, 'prism'], [14, 5, 'potion']],
  }, {
    entry: [6, 4], shard: [9, 3], cache: [13, 4, 'elixir'], rift: [18, 7],
    guard: [13, 6, 'siren'], route: [[15, 10], [10, 8], [5, 9], [2, 6]],
  }, {
    entry: [5, 8], shard: [8, 9], cache: [13, 8, 'boots'], rift: [16, 5],
    guard: [14, 6, 'tidelance'], route: [[12, 3], [8, 4], [4, 2]],
  })

  expedition({
    title: text('天风牧场', 'Highwind Pastures'), speaker: 'falcon',
    mission: 'villages', required: 3, limit: 16, w: 21, h: 15, gold: [43, 24], enemyLimit: 9,
    goal: text('16 回合内守住四座牧村中的三座，直到敌方回合结束。', 'Hold three of the four pasture villages through an enemy turn by round 16.'),
    story: text('每到迁徙季，云翼族都在山顶扎起风筝。如今牧村的系绳都被割断了。帮我们重新架起风标吧。', 'Every season the sky folk raise kites to guide the migration. The village lines have been cut. Help us hoist the wind markers again.'),
    tip: text('先用银羽隼抵达远处的牧村。留意夜间的反击，等日翼使者赶到再守下一村。', 'Send Silver Falcons to a distant pasture first. Watch for night raids and let the Sunwings catch up before taking another village.'),
    recruits: [...cloud, 'rider', 'dryad', 'thornbow'], enemies: ['rider', 'falcon', 'archer', 'tempest'],
    outro: text('风筝一一升空，唯独山口那一只直直指向脚下。那里藏着一扇通向星台的门。', 'The kites rise. One at the pass points straight down, marking a hidden door to the observatory.'),
  }, {
    home: [3, 11], keep: [17, 4], villages: [[5, 5], [10, 11], [12, 3], [16, 10]],
    woods: [[2, 4], [7, 5], [10, 9], [4, 13], [18, 7], [13, 1]],
    hills: [[1, 1, 2], [5, 2, 2], [8, 4, 2], [10, 7, 2], [6, 8, 2], [8, 13, 2], [14, 7, 2], [16, 1], [16, 12, 2], [20, 9, 2]],
    water: [[[0, 8], [3, 6], [2, 2], [3, 0]], [[12, 14], [14, 12], [14, 9], [12, 7], [13, 5]]],
    roads: [[[3, 11], [5, 5], [9, 2], [12, 3], [17, 4]], [[3, 11], [10, 11], [16, 11], [16, 10], [17, 4]]],
    allies: [['falcon', 5, 9], ['tempest', 5, 11], ['sunwing', 4, 10], ['gryphon', 6, 11], ['thornbow', 4, 9]],
    attackers: [['gryphon', 13, 4], ['tempest', 13, 6], ['falcon', 16, 9], ['archer', 15, 6], ['sunwing', 16, 5], ['rider', 9, 4]],
    veterans: [[2, 11], [3, 10]],
  }, {
    cave: [5, 12], wind: [5, 7], shard: [7, 11], vault: [8, 5, 'phoenix', 2],
    items: [[7, 6, 'prism'], [12, 10, 'elixir'], [4, 7, 'boots']],
  }, {
    entry: [5, 10], shard: [8, 8], cache: [8, 4, 'medal'], rift: [15, 4],
    guard: [9, 5, 'runist'], route: [[17, 9], [12, 12], [10, 9]],
  }, {
    entry: [4, 6], shard: [7, 3], cache: [11, 4, 'purse'], rift: [16, 7],
    guard: [10, 5, 'tempest'], route: [[13, 11], [9, 10], [8, 5]],
  })

  expedition({
    title: text('天环星台', 'The Orbital Watch'), speaker: 'tempest',
    mission: 'beacons', limit: 20, w: 22, h: 15, gold: [46, 26], enemyLimit: 9,
    goal: text('20 回合内占领三层的观星村，全部守到敌方回合结束。', 'Hold the three observatory villages through an enemy turn by round 20.'),
    story: text('我们用三面星镜测量雾河的源头。只要镜面同时朝东，第一缕晨光就会标出裂隙的位置。', 'We chart the source of the Mist with three mirrors. Turn them east together and the first rays of dawn will reveal the great rift.'),
    tip: text('第 5 回合地下和天空各会来一支援兵。留人守村，走裂隙支援时记得抵达后要等一回合。', 'Expect reinforcements above and below in round 5. Leave a garrison. Crossing a rift ends that unit’s turn.'),
    recruits: [...cloud, 'runist', 'siren', 'stag', 'miner'], enemies: ['falcon', 'tempest', 'thornbow', 'infantry'],
    waves: [{
      round: 5,
      spawns: [{ ...foe('runist', 13, 5), z: 1 }, { ...foe('falcon', 16, 10), z: 2 }],
    }],
    outro: text('三道晨光在云上相交。裂隙后面，最后一位暗影统领正在收紧锁住雾河的铁链。', 'Three beams cross above the clouds. Beyond the rift, the last Shade Lord tightens the chains binding the river.'),
  }, {
    home: [3, 7], keep: [18, 7], villages: [[11, 7]],
    woods: [[3, 2], [2, 11], [7, 8], [10, 3], [14, 6], [16, 12], [20, 4]],
    hills: [[6, 2, 2], [7, 5], [9, 10], [10, 12, 2], [12, 4], [14, 1, 2], [16, 9, 2], [19, 11, 2]],
    water: [[[0, 4], [4, 4], [8, 7], [6, 10], [3, 14]], [[18, 0], [16, 3], [14, 7], [12, 12], [14, 14]]],
    roads: [[[3, 7], [11, 7], [18, 7]], [[3, 7], [5, 10], [11, 10], [11, 7]], [[11, 7], [10, 3], [18, 3], [18, 7]]],
    allies: [['falcon', 5, 5], ['gryphon', 6, 7], ['sunwing', 5, 7], ['tempest', 5, 8], ['miner', 4, 9], ['runist', 3, 6], ['ironwall', 7, 7]],
    attackers: [['sunwing', 15, 7], ['tempest', 13, 6], ['gryphon', 13, 8], ['thornbow', 12, 7], ['stag', 17, 5]],
    veterans: [[3, 8], [4, 7]],
  }, {
    cave: [5, 9], wind: [6, 6], shard: [7, 6], vault: [10, 9, 'hourglass'],
    items: [[8, 10, 'medal'], [4, 5, 'potion'], [9, 6, 'cloak']],
  }, {
    entry: [4, 10], shard: [7, 7], cache: [10, 4, 'bell'], rift: [16, 7], village: [11, 9],
    guard: [10, 8, 'smith'], route: [[13, 5], [15, 10]],
  }, {
    entry: [4, 4], shard: [8, 5], cache: [12, 9, 'prism'], rift: [17, 7], village: [12, 4],
    guard: [13, 5, 'tempest'], route: [[16, 10], [19, 6]],
  })

  expedition({
    title: text('雾河之源', 'The Wellspring'), speaker: 'leader',
    mission: 'commander', limit: 26, w: 24, h: 16, gold: [52, 27], enemyLimit: 9,
    goal: text('26 回合内攻入天空王庭，击败最后的暗影统领。', 'Reach the sky court and defeat the last Shade Lord by round 26.'),
    story: text('林间的鹿、矿井的铁、海湾的潮水和山顶的风终于在这里会合。告诉渡口的船夫，等我们解开最后一环，雾河就会再度奔流。', 'Stags, iron, tide and wind have come together here. Tell the ferrymen that when we break the last link, the Mist will run free again.'),
    tip: text('兵分两路。风梯通往西庭，地下裂隙通往东庭。先让前锋过门，再派治疗者和术士跟上。', 'Use the lift to reach the western court and the underground rift to reach the east. Send a vanguard first, with healers and casters behind.'),
    recruits: ['infantry', 'archer', 'priest', 'rider', 'mage', ...grove, ...forge, ...tide, ...cloud],
    enemies: ['ironwall', 'thornbow', 'siren', 'falcon', 'gryphon', 'mage'],
    outro: text('第一声水响传到晨雾渡口时，船夫正收起最后一盏灯。他回头一看，满河都是从云端漂来的白花。雾河的十二段旅程，在这一刻汇成了一条归路。', 'When the first rush of water reaches Mistwake, the ferryman is taking down the last lantern. He turns to see white blossoms from the clouds drifting on the current. After twelve journeys, the river carries us home.'),
  }, {
    home: [3, 8], villages: [[9, 4], [10, 12], [19, 8]],
    woods: [[1, 3], [5, 5], [7, 12], [10, 8, 2], [16, 5], [18, 10], [22, 6]],
    hills: [[4, 1, 2], [8, 2], [7, 9], [5, 14, 2], [12, 1, 2], [15, 8, 2], [14, 14], [19, 3, 2], [22, 12, 2]],
    water: [[[10, 0], [12, 4], [13, 8], [12, 12], [11, 15]], [[23, 2], [17, 2], [16, 6], [13, 8]], [[23, 14], [20, 13], [16, 10], [13, 8]]],
    roads: [[[3, 8], [9, 4], [19, 4], [19, 8]], [[3, 8], [10, 12], [19, 12], [19, 8]]],
    allies: [['groveblade', 6, 6], ['ironwall', 5, 9], ['coral', 5, 8], ['gryphon', 7, 6], ['mage', 4, 7], ['runist', 5, 10], ['stag', 5, 7]],
    attackers: [['ironwall', 11, 4], ['thornbow', 13, 4], ['rider', 10, 11], ['siren', 14, 12], ['falcon', 16, 7]],
    veterans: [[4, 8], [3, 9]],
  }, {
    cave: [7, 10], wind: [7, 5], shard: [5, 11], vault: [13, 8, 'aurora', 2],
    items: [[6, 4, 'purse'], [8, 11, 'medal'], [9, 6, 'bell'], [11, 12, 'prism']],
  }, {
    entry: [6, 11], shard: [9, 9], cache: [14, 7, 'elixir'], rift: [16, 4],
    guard: [14, 6, 'smith'], route: [[12, 2], [7, 5], [2, 9]],
  }, {
    entry: [4, 8], shard: [9, 7], cache: [13, 4, 'potion'], rift: [20, 5], keep: [17, 8],
    guard: [14, 8, 'gryphon'], route: [[21, 10], [16, 12], [13, 8], [9, 11], [15, 7]],
  })
})()
