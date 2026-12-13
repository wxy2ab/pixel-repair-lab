// Realm development. A chapter owns the fixed layout. Only ownership, stock,
// construction choices and the independent supply RNG belong in a save.
;(() => {
  'use strict'
  const M = globalThis.MV ??= {}
  const name = (zh, en) => ({ zh, en })
  const resources = {
    wood: name('木材', 'Wood'), gem: name('宝石', 'Gems'), stone: name('石料', 'Stone'),
    metal: name('金属', 'Metal'), crystal: name('水晶', 'Crystal'),
  }
  const nodes = {
    wood: name('林场', 'Timber camp'), gem: name('宝石矿', 'Gem mine'), stone: name('石场', 'Stone pit'),
    metal: name('铁矿', 'Iron mine'), crystal: name('晶脉', 'Crystal vein'),
  }
  const materials = Object.keys(resources)
  const nodeYield = { wood: 3, stone: 3, gem: 1, metal: 2, crystal: 1 }
  const tariffs = { wood: 2, stone: 2, gem: 5, metal: 4, crystal: 5 }
  const rank = (zh, en, cost, output) => ({ name: name(zh, en), cost, output })
  // The second tier locks the branch. Later ranks replace its yield, but
  // workshops keep all recipes and courses unlocked by that specialization.
  const path = (second, third, fourth) => ({ ...second, upgrades: [third, fourth] })
  const buildings = {
    mill: {
      ...rank('伐木工坊', 'Sawmill', { wood: 3, stone: 2 }, { wood: 3 }),
      choices: [
        path(rank('水力锯坊', 'Watermill', { stone: 4, metal: 1 }, { wood: 6 }),
          rank('连轮锯坊', 'Twin wheels', { stone: 6, metal: 2 }, { wood: 9 }),
          rank('百轮林场', 'Wheelwood mills', { stone: 8, metal: 4, crystal: 2 }, { wood: 13 })),
        path(rank('木材商行', 'Timber guild', { wood: 4, gem: 1 }, { wood: 2, gold: 3 }),
          rank('木排船坞', 'Raft yard', { wood: 6, gem: 2 }, { wood: 3, gold: 5 }),
          rank('千帆木港', 'Timber harbor', { wood: 9, gem: 3, metal: 2 }, { wood: 5, gold: 8 })),
      ],
    },
    quarry: {
      ...rank('采石场', 'Quarry', { wood: 2, stone: 3 }, { stone: 3 }),
      choices: [
        path(rank('石雕作坊', 'Stoneworks', { wood: 4, gem: 1 }, { stone: 6 }),
          rank('山岩切场', 'Crag cutters', { wood: 6, gem: 2 }, { stone: 9 }),
          rank('白岩工场', 'Marble works', { wood: 8, gem: 3, metal: 2 }, { stone: 13 })),
        path(rank('深层矿井', 'Deep mine', { stone: 4, metal: 1 }, { stone: 2, metal: 2 }),
          rank('矿车井道', 'Rail shaft', { stone: 6, metal: 2 }, { stone: 3, metal: 3 }),
          rank('赤铁矿城', 'Ironstone mines', { stone: 9, metal: 4, wood: 4 }, { stone: 5, metal: 5 })),
      ],
    },
    market: {
      ...rank('集市', 'Market', { wood: 3, stone: 2, gem: 1 }, { gold: 2 }),
      choices: [
        path(rank('商队驿站', 'Caravanserai', { wood: 4, gem: 2 }, { gold: 6 }),
          rank('长街商栈', 'Merchant row', { wood: 6, gem: 3 }, { gold: 9 }),
          rank('万国集市', 'Grand bazaar', { wood: 9, gem: 4, stone: 5 }, { gold: 14 })),
        path(rank('交易所', 'Exchange', { stone: 4, gem: 2 }, { gold: 2, gem: 1 }),
          rank('鉴宝行', 'Gem exchange', { stone: 6, gem: 3 }, { gold: 4, gem: 2 }),
          rank('珠玉商会', 'Jewelers’ guild', { stone: 9, gem: 4, crystal: 2 }, { gold: 7, gem: 3 })),
      ],
    },
    forge: {
      ...rank('锻坊', 'Forge', { wood: 3, stone: 3, metal: 2 }, { metal: 1 }),
      choices: [
        path(rank('熔火铸台', 'Ember forge', { stone: 3, metal: 3 }, { metal: 2 }),
          rank('地火熔炉', 'Magma furnace', { stone: 5, metal: 4 }, { metal: 4 }),
          rank('龙息铸坊', 'Dragon foundry', { stone: 8, metal: 6, crystal: 2 }, { metal: 6 })),
        path(rank('铭文工坊', 'Rune workshop', { wood: 3, crystal: 1 }, { metal: 1, gem: 1 }),
          rank('镶嵌工坊', 'Inlay workshop', { wood: 5, crystal: 2 }, { metal: 2, gem: 2 }),
          rank('星纹铸院', 'Star foundry', { wood: 8, crystal: 3, metal: 3 }, { metal: 3, gem: 3 })),
      ],
    },
    academy: {
      ...rank('学院', 'Academy', { wood: 4, stone: 2, gem: 2 }, { gem: 1 }),
      choices: [
        path(rank('迅击学派', 'School of haste', { metal: 2, gem: 3 }, { gem: 2 }),
          rank('迅击讲堂', 'Hall of haste', { metal: 3, gem: 4 }, { gem: 3 }),
          rank('疾雷学院', 'Thunder college', { metal: 5, gem: 6, wood: 5 }, { gem: 5 })),
        path(rank('凝神学派', 'School of focus', { gem: 2, crystal: 2 }, { gem: 1, crystal: 1 }),
          rank('凝神书阁', 'Focus library', { gem: 3, crystal: 3 }, { gem: 2, crystal: 2 }),
          rank('明镜学院', 'Mirror college', { gem: 5, crystal: 4, stone: 5 }, { gem: 3, crystal: 3 })),
      ],
    },
    sanctum: {
      ...rank('圣堂', 'Sanctum', { wood: 2, stone: 4, crystal: 2 }, { crystal: 1 }),
      choices: [
        path(rank('风之庭院', 'Wind cloister', { wood: 4, crystal: 2 }, { crystal: 2 }),
          rank('风铃回廊', 'Chime gallery', { wood: 6, crystal: 3 }, { crystal: 3 }),
          rank('云海圣殿', 'Cloud temple', { wood: 8, crystal: 5, gem: 2 }, { crystal: 5 })),
        path(rank('英灵殿', 'Hall of valor', { metal: 2, gem: 1 }, { crystal: 1, gold: 3 }),
          rank('先贤祠', 'Founders’ shrine', { metal: 3, gem: 2 }, { crystal: 2, gold: 5 }),
          rank('长明圣殿', 'Dawn temple', { metal: 5, gem: 3, stone: 5 }, { crystal: 3, gold: 8 })),
      ],
    },
  }
  const plans = Object.keys(buildings)
  const town = (zh, en, need, cost, output, effects) => ({
    ...rank(zh, en, cost, output), need, bonus: { damage: 0, guard: 0, healing: 0, ...effects },
  })
  const foundation = town('初建城镇', 'Township', 0, {}, { wood: 1, stone: 1 })
  const capitalPaths = {
    citadel: {
      name: name('要塞', 'Citadel'),
      stages: [
        town('石墙堡', 'Stone ramparts', 1, { gold: 4, stone: 4, wood: 2 }, { stone: 2, metal: 1 }, { guard: 5 }),
        town('铁卫城', 'Iron keep', 3, { gold: 7, stone: 6, metal: 3 }, { stone: 3, metal: 2 }, { guard: 5, damage: 1 }),
        town('群山雄关', 'High bastion', 5, { gold: 12, stone: 9, metal: 5, gem: 2 }, { stone: 4, metal: 3 }, { guard: 10, damage: 1 }),
      ],
    },
    haven: {
      name: name('圣泉', 'Haven'),
      stages: [
        town('药草园', 'Herb gardens', 1, { gold: 3, wood: 4, crystal: 1 }, { wood: 2, crystal: 1 }, { healing: 2 }),
        town('清泉疗院', 'Spring hospice', 3, { gold: 6, wood: 6, crystal: 3 }, { wood: 3, crystal: 2 }, { healing: 4 }),
        town('永春圣城', 'Evergreen haven', 5, { gold: 10, wood: 9, crystal: 5, stone: 4 }, { wood: 4, crystal: 3 }, { healing: 6, guard: 5 }),
      ],
    },
    guild: {
      name: name('商都', 'Guild'),
      stages: [
        town('河市', 'River fair', 1, { gold: 5, wood: 3, stone: 2 }, { gold: 4 }, {}),
        town('商会大街', 'Guild quarter', 3, { gold: 8, wood: 5, gem: 2 }, { gold: 7, gem: 1 }, {}),
        town('黄金海港', 'Golden harbor', 5, { gold: 14, wood: 8, gem: 4, metal: 2 }, { gold: 11, gem: 2, metal: 1 }, {}),
      ],
    },
  }
  const capitalLevel = (s, side = 0) => s.eco ? s.eco.capitals?.[side]?.level ?? 1 : 0
  const capitalRank = (s, side = 0) => {
    const city = s.eco?.capitals?.[side]
    return city ? capitalPaths[city.type].stages[city.level - 2] : foundation
  }
  const cityBonus = (s, side = s.side) => capitalRank(s, side).bonus
  // All completed stages keep paying. A large settlement can substitute for
  // the specialist building, even after a raid or an alternative upgrade.
  const stage = (zh, en, need, cost, output, heal = 0) =>
    ({ ...rank(zh, en, cost, output), need, heal })
  const projects = {
    trade: {
      name: name('万里商路', 'Grand Trade Route'),
      stages: [
        stage('驿道', 'Post road', 'mill', { wood: 4, stone: 2 }, { gold: 3 }),
        stage('河港', 'River port', 'market', { wood: 5, stone: 3, gem: 2 }, { gold: 2, metal: 1 }),
        stage('自由商埠', 'Free port', 'market', { wood: 7, stone: 6, metal: 2, gem: 3 }, { gold: 6, gem: 2 }),
      ],
    },
    beacon: {
      name: name('星辉灯塔', 'Starlight Beacon'),
      stages: [
        stage('星石基座', 'Starstone base', 'quarry', { wood: 2, stone: 4 }, { crystal: 1 }),
        stage('观星台', 'Observatory', 'sanctum', { wood: 3, stone: 5, crystal: 2 }, { gold: 2, gem: 1 }),
        stage('长明星火', 'Eternal light', 'sanctum', { stone: 7, metal: 2, gem: 2, crystal: 3 }, { metal: 2 }, 5),
      ],
    },
  }
  const projectMode = map => map.rules?.city && ['either', 'trade', 'beacon'].includes(map.rules.project)
    ? map.rules.project : 'off'
  const projectLevel = (s, side = 0) => s.eco?.projects?.[side]?.level ?? 0
  function projectReady(s, side, type, index) {
    const { need } = projects[type].stages[index]
    return owned(s, side).some(b => b.type === need && (index < 2 || b.branch)) ||
      ecoCount(s, side) >= index + 2
  }
  const recipes = {
    boots: { need: 'forge', cost: { wood: 3, metal: 1 } },
    cloak: { need: 'forge', cost: { wood: 2, gem: 2 } },
    prism: { need: 'forge', branch: 1, cost: { metal: 3, crystal: 1 } },
    bell: { need: 'forge', branch: 2, cost: { metal: 2, gem: 2 } },
    potion: { need: 'sanctum', cost: { wood: 2, crystal: 1 } },
    elixir: { need: 'sanctum', branch: 1, cost: { gem: 1, crystal: 2 } },
    medal: { need: 'sanctum', branch: 2, cost: { metal: 1, gem: 2 } },
  }
  const courses = {
    vigor: { name: name('强健', 'Vigor'), slot: 'attribute', need: 'academy',
      cost: { stone: 3, gem: 1 }, effect: name('生命上限和当前生命 +8', '+8 max and current HP') },
    march: { name: name('疾行', 'Stride'), slot: 'attribute', need: 'academy',
      cost: { wood: 3, gem: 1 }, effect: name('移动上限 +1，下回合回满', '+1 max movement, refills next turn') },
    flurry: { name: name('连击', 'Flurry'), slot: 'skill', need: 'academy', branch: 1,
      cost: { metal: 2, gem: 2 }, effect: name('第一项攻击多击一次', 'One more strike on the first attack') },
    focus: { name: name('凝神', 'Focus'), slot: 'skill', need: 'academy', branch: 2,
      cost: { gem: 2, crystal: 2 }, effect: name('全部攻击每击伤害 +2', '+2 damage on every strike') },
    temper: { name: name('精炼', 'Tempering'), slot: 'temper', need: 'forge',
      cost: { metal: 2, crystal: 1 }, effect: name('强化穿戴中的道具，换装后仍生效', 'Enhances worn gear, even after swaps') },
  }
  const gearEffects = {
    boots: name('移动上限再 +1', 'Another +1 max movement'),
    cloak: name('闪避再 +5%', 'Another +5% evasion'),
    prism: name('每击伤害再 +1', 'Another +1 damage per strike'),
    bell: name('邻格治疗再 +4', 'Another +4 adjacent healing'),
    crown: name('佩戴者每击伤害再 +1', 'Bearer deals another +1 per strike'),
    phoenix: name('羽毛仍在时闪避 +5%', '+5% evasion while the plume lasts'),
  }
  const mapOf = s => M.mapOf ? M.mapOf(s) : M.chapters[s.chapter]
  const key = p => (p.z ?? 0) + ':' + p.x + ',' + p.y
  const point = p => ({ x: p.x, y: p.y, z: p.z ?? 0 })
  const allowed = map => !map.rules?.puzzle || map.rules.war || map.rules.city
  const integer = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi
  const entries = Object.entries
  const active = (s, side) => !M.defeated?.(s, side)
  const baseStock = n => ({ wood: n, gem: n, stone: n, metal: n, crystal: n })
  const distance = (a, b) => {
    const dx = a.x - b.x
    const dy = a.y - (a.x >> 1) - b.y + (b.x >> 1)
    return Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dx + dy))
  }

  function setupEconomy(map) {
    if (!allowed(map) || map.economy) return
    const layers = map.layers ?? [map]
    const homes = map.spawns.filter(u => u.type === 'leader').sort((a, b) => a.side - b.side)
    const portals = (map.portals ?? []).flatMap(edge => [edge.a, edge.b])
    const reserved = new Set([...(map.sites ?? []), ...(map.loot ?? []), ...map.spawns, ...(map.puzzles ?? []), ...(map.beacons ?? []), ...(map.landmarks ?? []), map.treasure,
      ...(map.veterans ?? []), ...portals, ...(map.waves ?? []).flatMap(w => w.spawns)].filter(Boolean).map(key))
    const candidates = []
    for (const { tiles, z = 0 } of layers) {
      const queue = [...homes, ...portals].filter(p => (p.z ?? 0) === z).map(point)
      const visited = new Set()
      for (const p of queue) {
        const k = key(p), tile = tiles[p.y]?.[p.x]
        if (!tile || tile === 'm' || (map.theme&&map.theme!=='dawn'&&tile==='w') || visited.has(k)) continue
        visited.add(k)
        if ('.rfh'.includes(tile) && !reserved.has(k)) candidates.push(p)
        const row = p.y + (p.x & 1)
        for (const x of [p.x - 1, p.x + 1]) queue.push({ x, y: row, z }, { x, y: row - 1, z })
        queue.push({ x: p.x, y: p.y + 1, z }, { x: p.x, y: p.y - 1, z })
      }
    }
    const plots = [], sources = []
    function take(list, origin, meta, radius) {
      let best, score = Infinity
      for (const p of candidates) {
        if (p.z !== (origin.z ?? 0) || reserved.has(key(p))) continue
        const d = Math.abs(distance(p, origin) - radius)
        if (d < score) { score = d; best = p }
      }
      if (best) {
        reserved.add(key(best))
        list.push({ ...best, ...meta })
      }
    }
    // Interleave factions so every keep gets first choice of nearby sites.
    for (const type of plans) for (const home of homes) {
      take(plots, home, { home: home.side, type }, 2)
    }
    for (const type of ['wood', 'stone']) for (const home of homes) take(sources, home, { type }, type === 'wood' ? 3 : 4)
    for (const [z, type] of ['metal', 'gem', 'crystal'].entries()) {
      const layer = layers[z] ?? layers[0]
      const count = map.rules?.city ? homes.length : 1
      for (let i = 0; i < count; i++) {
        take(sources, { x: Math.floor(layer.w * (i + 1) / (count + 1)), y: Math.floor(layer.h / 2), z: layer.z ?? 0 }, { type }, 2)
      }
    }
    map.economy = { plots, sources, clearings: candidates.filter(p => !reserved.has(key(p))) }
  }

  const cacheLimit = (s, map) => (map.rules?.richness ?? 1) + (map.rules?.city ? s.gold.length : 1)
  function replenish(s) {
    const map = mapOf(s), eco = s.eco
    const occupied = new Set([...s.units, ...eco.caches].map(key))
    const count = cacheLimit(s, map)
    const draw = n => {
      eco.rng = (Math.imul(eco.rng, 1664525) + 1013904223) >>> 0
      return Math.floor(eco.rng / 4294967296 * n)
    }
    for (const layer of map.layers ?? [map]) {
      const z = layer.z ?? 0
      const free = map.economy.clearings.filter(p => p.z === z && !occupied.has(key(p)))
      const needed = count - eco.caches.filter(p => p.z === z).length
      for (let i = 0; i < needed && free.length; i++) {
        const [p] = free.splice(draw(free.length), 1)
        const type = materials[draw(materials.length)]
        eco.caches.push({ ...p, type, amount: nodeYield[type] + 1 + draw(2) })
      }
    }
  }
  // Starting supplies are reproducible after a cache has been harvested.
  // The clearing pool already excludes every spawn and veteran slot.
  function openingCaches(s) {
    const eco = { rng: (s.seed ^ 0x67ad4213) >>> 0, caches: [] }
    replenish({ ...s, units: [], eco })
    return eco
  }
  function initEconomy(s) {
    const map = mapOf(s)
    if (!allowed(map)) return
    setupEconomy(map)
    const rich = map.rules?.richness ?? 1
    s.eco = {
      ...openingCaches(s), used: 0, built: false, refreshed: 1,
      stocks: s.gold.map(() => ({ ...baseStock(1 + rich), wood: 6 + rich, stone: 6 + rich })),
      capitals: s.gold.map(() => null),
      owners: map.economy.sources.map(() => -1), sites: map.economy.plots.map(() => null),
    }
    if (projectMode(map) !== 'off') s.eco.projects = s.gold.map(() => null)
  }
  const stock = (s, side = s.side) => s.eco?.stocks[side] ?? baseStock(0)
  const owned = (s, side) => s.eco?.sites.filter(b => b && b.side === side) ?? []
  const has = (s, side, type, branch) => owned(s, side).some(b => b.type === type && (!branch || b.branch === branch))
  // Legacy saves have only a branch, and no capital record.
  const siteLevel = b => b ? b.level ?? (b.branch ? 2 : 1) : 0
  const rankOf = b => {
    const plan = buildings[b.type], level = siteLevel(b)
    if (level === 1) return plan
    const route = plan.choices[b.branch - 1]
    return level === 2 ? route : route.upgrades[level - 3]
  }
  const ecoCount = (s, side = s.side) => owned(s, side).length
  function production(s, side = s.side) {
    const result = { ...baseStock(0), gold: 0 }
    if (!s.eco) return result
    Object.assign(result, foundation.output)
    if (capitalLevel(s, side) > 1) {
      for (const [type, n] of entries(capitalRank(s, side).output)) result[type] += n
    }
    for (const [index, node] of mapOf(s).economy.sources.entries()) {
      if (s.eco.owners[index] === side) result[node.type] += nodeYield[node.type]
    }
    for (const b of owned(s, side)) {
      for (const [type, n] of entries(rankOf(b).output)) result[type] += n
    }
    const project = s.eco.projects?.[side]
    if (project) {
      for (const stage of projects[project.type].stages.slice(0, project.level)) {
        for (const [type, n] of entries(stage.output)) result[type] += n
      }
    }
    return result
  }
  const ecoIncome = (s, side = s.side) => production(s, side).gold
  function ecoTurn(s, events = []) {
    const eco = s.eco
    if (!eco) return
    eco.used = 0
    eco.built = false
    const delta = production(s)
    // Gold is collected by the host engine through ecoIncome.
    for (const type of materials) stock(s)[type] += delta[type]
    const project = eco.projects?.[s.side]
    const healing = project && projects[project.type].stages[project.level - 1].heal
    if (healing) {
      for (const unit of s.units) {
        if (unit.side !== s.side) continue
        const amount = Math.min(healing, M.stats(unit).hp - unit.hp)
        if (amount <= 0) continue
        unit.hp += amount
        events.push({ kind: 'heal', id: unit.id, amount, hp: unit.hp })
      }
    }
    if (s.round >= eco.refreshed + 3) {
      replenish(s)
      eco.refreshed = s.round
    }
  }
  function ecoArrive(s, u, events) {
    if (!s.eco || u.guard || M.wildAt?.(s, u)) return
    const layout = mapOf(s).economy
    const { side, id } = u
    const index = list => list.findIndex(p => key(p) === key(u))
    const cache = index(s.eco.caches)
    if (cache >= 0) {
      const [{ type, amount }] = s.eco.caches.splice(cache, 1)
      stock(s, side)[type] += amount
      events.push({ kind: 'economy', op: 'collect', id, side, type, amount, ...point(u) })
    }
    const node = index(layout.sources)
    const building = s.eco.sites[index(layout.plots)]
    if (node >= 0 && s.eco.owners[node] !== side) {
      s.eco.owners[node] = side
      events.push({ kind: 'economy', op: 'occupy', id, side, type: layout.sources[node].type, ...point(u) })
    }
    if (building && building.side !== side) {
      building.side = side
      events.push({ kind: 'economy', op: 'occupy', id, side, type: building.type, ...point(u) })
    }
  }

  function ecoMarkers(s) {
    if (!s.eco) return []
    const layout = mapOf(s).economy
    const markers = layout.sources.map((p, index) => {
      const side = s.eco.owners[index]
      return { ...p, kind: 'node', title: nodes[p.type], amount: nodeYield[p.type], ...(side < 0 ? {} : { side }) }
    })
    for (const p of s.eco.caches) markers.push({ ...p, kind: 'cache', title: resources[p.type] })
    for (const [index, b] of s.eco.sites.entries()) {
      if (!b) continue
      const p = layout.plots[index]
      markers.push({ ...p, kind: 'building', type: b.type, side: b.side, index, level: siteLevel(b), title: rankOf(b).name })
    }
    return markers
  }
  const ecoInspect = (s, p) => p && ecoMarkers(s).find(x => key(x) === key(p))
  function ecoGoals(s, side = s.side) {
    const guarded = new Set(M.wildUnits?.(s).map(key))
    return ecoMarkers(s).filter(p => p.side !== side && !guarded.has(key(p)))
      .map(p => ({ ...point(p), weight: p.kind === 'building' ? 20 : p.kind === 'node' ? 10 : 5 }))
  }
  function ecoStats(unit, rank) {
    const t = unit.training
    if (!t) return rank
    const gear = t.temper ? unit.gear : null
    const damage = (t.skill === 'focus' ? 2 : 0) + (gear === 'prism' || gear === 'crown' ? 1 : 0)
    return {
      ...rank, hp: rank.hp + (t.attribute === 'vigor' ? 8 : 0),
      mp: rank.mp + (t.attribute === 'march' ? 1 : 0) + (gear === 'boots' ? 1 : 0),
      evade: (rank.evade ?? 0) + (gear === 'cloak' || gear === 'phoenix' ? 5 : 0),
      heal: rank.heal + (gear === 'bell' ? 4 : 0),
      attacks: rank.attacks.map((a, i) => ({
        ...a, damage: a.damage + damage, strikes: a.strikes + (t.skill === 'flurry' && !i ? 1 : 0),
      })),
    }
  }
  const prices = (s, type, side = s.side) => ({
    buy: tariffs[type] + (has(s, side, 'market') ? 0 : 1),
    sell: tariffs[type] - (has(s, side, 'market', 2) ? 0 : 1),
  })
  const canPay = (s, cost) => entries(cost).every(([type, n]) => (type === 'gold' ? s.gold[s.side] : stock(s)[type]) >= n)
  const plotIndex = (s, type) => mapOf(s).economy.plots.findIndex(p => p.home === s.side && p.type === type)
  const invaded = (s, p) => s.units.some(u => u.side !== s.side && key(u) === key(p))
  const keep = (s, side) => mapOf(s).spawns.find(p => p.type === 'leader' && p.side === side)
  // Resolve costs and prerequisites in one place for the UI, controllers and AI.
  function quote(s, action) {
    const { type, op, id, index, branch, amount = 1 } = action
    const { side, eco } = s
    if (!eco || s.phase !== 'playing' || eco.used >= 2 || !active(s, side) || typeof type !== 'string') return null
    if (op === 'capital') {
      const current = eco.capitals?.[side], level = capitalLevel(s, side) + 1
      if (eco.built || !Object.hasOwn(capitalPaths, type) || level > 4 || (current && current.type !== type) ||
          (action.level !== undefined && action.level !== level)) return null
      const { need, cost } = capitalPaths[type].stages[level - 2]
      const home = keep(s, side)
      if (!home || invaded(s, home) || ecoCount(s, side) < need || !canPay(s, cost)) return null
      return { cost, capital: { type, level, round: s.round } }
    }
    if (op === 'project') {
      const mode = projectMode(mapOf(s)), current = eco.projects?.[side]
      if (!eco.projects || !Object.hasOwn(projects, type) || (mode !== 'either' && mode !== type) ||
          (current && (current.type !== type || current.round === s.round || current.level === 3))) return null
      const index = projectLevel(s, side)
      const { cost } = projects[type].stages[index]
      if (!projectReady(s, side, type, index) || !canPay(s, cost)) return null
      return { cost, project: { type, level: index + 1, round: s.round } }
    }
    if (op === 'buy' || op === 'sell') {
      if (!materials.includes(type) || ![1, 3, 5].includes(amount)) return null
      const price = prices(s, type)[op] * amount
      if (op === 'buy' ? s.gold[side] < price : stock(s)[type] < amount) return null
      return { gold: op === 'buy' ? -price : price, cost: { [type]: op === 'buy' ? -amount : amount } }
    }
    if (op === 'upgrade' || op === 'build') {
      if (eco.built || !plans.includes(type)) return null
      const i = op === 'build' ? plotIndex(s, type) : index
      if (!integer(i, 0, eco.sites.length - 1)) return null
      const current = eco.sites[i]
      const level = siteLevel(current) + 1
      if (level > 4 || (action.level !== undefined && action.level !== level)) return null
      const chosen = branch === undefined ? current?.branch : branch
      if (op === 'upgrade' && (!current || current.side !== side || current.type !== type || ![1, 2].includes(chosen) ||
          (current.branch && chosen !== current.branch) || capitalLevel(s, side) < level - 1)) return null
      const p = mapOf(s).economy.plots[i]
      if ((op === 'build' && (current || (branch !== undefined && branch !== 0))) || invaded(s, p)) return null
      const site = { side, type, branch: op === 'upgrade' ? chosen : 0, level }
      const { cost } = rankOf(site)
      return canPay(s, cost) ? { cost, index: i, site, p } : null
    }
    if (op !== 'train' && op !== 'craft') return null
    const catalog = op === 'train' ? courses : recipes
    if (!Object.hasOwn(catalog, type)) return null
    const { need, cost, slot, branch: specialization } = catalog[type]
    if (!has(s, side, need, specialization) || !canPay(s, cost)) return null
    if (op === 'craft') return !side && s.bag && (s.bag[type] ?? 0) < 200 ? { cost } : null
    const unit = s.units.find(u => u.side === side && u.id === id)
    if (!unit || unit.training?.[slot] || (slot === 'temper' && !unit.gear)) return null
    return { cost, unit, slot }
  }
  function ecoAct(s, action, events) {
    const request = quote(s, action)
    if (!request) return false
    const { side, eco } = s
    const { type, op } = action
    const { cost, site, index, unit, slot, gold } = request
    for (const [material, n] of entries(cost)) {
      if (material === 'gold') s.gold[side] -= n
      else stock(s)[material] -= n
    }
    const event = { kind: 'economy', op, type, side }
    if (request.capital) {
      eco.capitals ??= s.gold.map(() => null)
      eco.capitals[side] = request.capital
      eco.built = true
      event.level = request.capital.level
    } else if (request.project) {
      eco.projects[side] = request.project
      event.level = request.project.level
    } else if (site) {
      eco.sites[index] = site
      eco.built = true
      Object.assign(event, point(request.p), { level: site.level })
    } else if (unit) {
      unit.training ??= {}
      unit.training[slot] = slot === 'temper' ? true : type
      if (type === 'vigor') unit.hp += 8
      event.id = unit.id
    } else if (op === 'craft') s.bag[type] = (s.bag[type] ?? 0) + 1
    else {
      s.gold[side] += gold
      event.amount = action.amount ?? 1
    }
    eco.used++
    events.push(event)
    return true
  }
  // Found the production base and fund mission requirements before competing
  // with recruitment for gold. Independent armies specialize differently.
  function invest(s, tryAction, firstOnly = false) {
    const { eco, side } = s
    if (eco.built || s.round < 4) return null
    const level = capitalLevel(s, side)
    if (firstOnly && level > 1) return null
    const options = Object.keys(capitalPaths)
    const type = eco.capitals?.[side]?.type ?? options[(s.seed + side) % options.length]
    const stage = capitalPaths[type].stages[level - 1]
    const reserve = level === 1 ? 10 : 14
    if (stage && ecoCount(s, side) >= stage.need && s.gold[side] >= stage.cost.gold + reserve) {
      const advance = tryAction('capital', type)
      if (advance) return advance
      // Buy at most one scarce ingredient per turn. Leave another order to
      // develop a workshop, sell excess resources or instruct a unit.
      if (!firstOnly && !eco.used && !invaded(s, keep(s, side))) {
        const yieldNext = production(s)
        for (const [resource, n] of entries(stage.cost)) {
          if (resource === 'gold' || stock(s)[resource] + yieldNext[resource] >= n) continue
          if (s.gold[side] >= stage.cost.gold + reserve + prices(s, resource).buy) return tryAction('buy', resource)
        }
      }
    }
    if (firstOnly) return null
    for (const [index, b] of eco.sites.entries()) {
      if (!b || b.side !== side || (!b.branch && s.config) || siteLevel(b) >= 4) continue
      const expand = tryAction('upgrade', b.type, { index, branch: b.branch || 1 })
      if (expand) return expand
    }
    return null
  }
  function ecoAI(s) {
    if (!s.eco || s.eco.used >= 2 || s.phase !== 'playing' || !active(s, s.side)) return null
    const { side, eco } = s
    // Story mode leaves early deployments, recruitment and combat untouched.
    const foundry=!side&&!s.config&&mapOf(s).mission==='foundry'
    if (!s.config && !foundry && (s.round <= 2 || eco.used)) return null
    const tryAction = (op, type, detail) => {
      const action = { kind: 'economy', op, type, ...detail }
      return quote(s, action) ? action : null
    }
    const map = mapOf(s), rules = map.rules
    if(foundry && (ecoCount(s,0)<3||capitalLevel(s,0)<3)){
      if(eco.built)return null
      const path=eco.capitals?.[0]?.type??'citadel'
      const stage=capitalPaths[path].stages[capitalLevel(s,0)-1]
      const advance=stage&&tryAction('capital',path)
      if(advance)return advance
      if(ecoCount(s,0)<3){
        for(const type of ['mill','quarry','market','forge','academy','sanctum']){
          const build=tryAction('build',type)
          if(build)return build
        }
      }
      if(stage)for(const [type,n] of entries(stage.cost)){
        if(type!=='gold'&&stock(s)[type]<n&&production(s)[type]===0){
          const buy=tryAction('buy',type)
          if(buy)return buy
        }
      }
      return null
    }
    const current = eco.projects?.[side]
    const mode = projectMode(map)
    const route = current?.type ?? (mode === 'either' ? (side % 2 ? 'beacon' : 'trade') : mode)
    const index = projectLevel(s, side)
    const pending = mode !== 'off' && index < 3 && projects[route].stages[index]
    if (pending) {
      const advance = tryAction('project', route)
      if (advance) return advance
    }
    if (s.round >= 4 && !pending && ecoCount(s, side) >= (rules?.city ? rules.buildings : 2)) {
      const found = invest(s, tryAction, true)
      if (found) return found
    }
    const order = s.config ? ['mill', 'quarry', 'academy', 'market', 'forge', 'sanctum'] : ['mill', 'quarry']
    if (!eco.built) {
      for (const type of order) {
        const build = tryAction('build', type)
        if (build) return build
      }
    }
    if (!s.config) return invest(s, tryAction)
    // Reserve scarce materials for the city objective. A controller taking over
    // after manual spending can buy missing inputs even if all mines are lost.
    if (rules.city && (pending || ecoCount(s, side) < rules.buildings)) {
      const missing = order.find(type => {
        const i = plotIndex(s, type)
        return i >= 0 && !eco.sites[i] && !invaded(s, map.economy.plots[i])
      })
      let cost
      if (pending && projectReady(s, side, route, index)) cost = pending.cost
      else if (missing) cost = buildings[missing].cost
      else if (pending && index === 2) {
        // When some plots are occupied, either specialization is sufficient.
        const plot = eco.sites.findIndex(b => b?.side === side && b.type === pending.need && !b.branch)
        if (plot < 0) return null
        for (const branch of [1, 2]) {
          const upgrade = tryAction('upgrade', pending.need, { index: plot, branch })
          if (upgrade) return upgrade
        }
        cost = buildings[pending.need].choices[0].cost
      } else return null
      const output = production(s, side)
      for (const [type, n] of entries(cost)) {
        if (stock(s)[type] + output[type] >= n) continue
        if (s.gold[side] >= prices(s, type).buy) return tryAction('buy', type)
        const spare = materials.find(m => (pending || !cost[m]) && stock(s)[m] >= (cost[m] ?? 0) + 4)
        if (spare) return tryAction('sell', spare, { amount: 3 })
      }
      return null
    }
    const expansion = invest(s, tryAction)
    if (expansion) return expansion
    if (has(s, side, 'academy')) {
      const troops = s.units.filter(u => u.side === side && !u.guard)
        .sort((a, b) => Number(b.type === 'leader') - Number(a.type === 'leader') || b.branch - a.branch)
      for (const u of troops) {
        const stat = u.type === 'leader' || u.hp < 20 ? 'vigor' : 'march'
        const train = tryAction('train', stat, { id: u.id }) ||
          tryAction('train', 'flurry', { id: u.id }) || tryAction('train', 'focus', { id: u.id })
        if (train) return train
      }
    }
    if (!eco.built) {
      for (const type of ['academy', 'quarry', 'market', 'mill', 'forge', 'sanctum']) {
        const index = eco.sites.findIndex(b => b?.side === side && b.type === type && !b.branch)
        const preferred = type === 'quarry' || (type === 'academy' && side % 2) ? 2 : 1
        const upgrade = tryAction('upgrade', type, { index, branch: preferred }) ||
          tryAction('upgrade', type, { index, branch: 3 - preferred })
        if (upgrade) return upgrade
      }
    }
    if (s.gold[side] < 18) {
      const spare = materials.find(type => stock(s)[type] >= 8)
      if (spare) return tryAction('sell', spare, { amount: 3 })
    }
    return null
  }

  function validEconomy(s) {
    const map = mapOf(s), eco = s.eco
    if (!allowed(map)) return eco === undefined && (s.config?.book ? validTraining(s) : s.units.every(u => !u.training))
    if (!eco || !map.economy || !integer(eco.used, 0, 2) || typeof eco.built !== 'boolean' ||
        (eco.built && !eco.used) || !integer(eco.rng, 0, 0xffffffff) || !integer(eco.refreshed, 1, s.round)) return false
    const { plots, sources, clearings } = map.economy
    const shape = (array, size) => Array.isArray(array) && array.length === size
    if (eco.capitals !== undefined && (!shape(eco.capitals, s.gold.length) || !eco.capitals.every((city, side) =>
      city === null || (city && typeof city.type === 'string' && Object.hasOwn(capitalPaths, city.type) &&
        integer(city.level, 2, 4) && integer(city.round, city.level - 1, s.round) &&
        (city.round < s.round || side < s.side || (side === s.side && eco.built)))))) return false
    const mode = projectMode(map)
    if (mode === 'off') {
      if (eco.projects !== undefined) return false
    } else if (!shape(eco.projects, s.gold.length) || !eco.projects.every((p, side) =>
      p === null || (p && typeof p.type === 'string' && Object.hasOwn(projects, p.type) &&
        (mode === 'either' || mode === p.type) && integer(p.level, 1, 3) && integer(p.round, p.level, s.round) &&
        (p.round < s.round || side < s.side || (side === s.side && eco.used > Number(eco.built)))))) return false
    if (!shape(eco.stocks, s.gold.length) || !shape(eco.sites, plots.length) || !shape(eco.owners, sources.length)) return false
    if (!eco.stocks.every((b, side) => b && Object.keys(b).length === materials.length &&
          materials.every(type => integer(b[type], 0, side ? 100000 : Number.MAX_SAFE_INTEGER)))) return false
    if (!eco.owners.every(side => integer(side, -1, s.gold.length - 1))) return false
    if (!eco.sites.every((b, i) => b === null || (b && b.type === plots[i].type &&
          integer(b.side, 0, s.gold.length - 1) && integer(b.branch, 0, 2) &&
          (b.level === undefined || (b.branch ? integer(b.level, 2, 4) : b.level === 1))))) return false
    const perLayer = [0, 0, 0], limit = cacheLimit(s, map)
    const validCells = new Set(clearings.map(key))
    if (!Array.isArray(eco.caches) || eco.caches.length > limit * perLayer.length ||
        !eco.caches.every(p => p && Number.isInteger(p.x) && Number.isInteger(p.y) && integer(p.z, 0, 2) &&
          ++perLayer[p.z] <= limit && validCells.delete(key(p)) && materials.includes(p.type) &&
          integer(p.amount, nodeYield[p.type] + 1, nodeYield[p.type] + 2))) return false
    return validTraining(s)
  }
  function validTraining(s) {
    return s.units.every(({ training }) => training === undefined || (training && typeof training === 'object' &&
      !Array.isArray(training) && entries(training).every(([slot, value]) => slot === 'temper' ? value === true :
        typeof value === 'string' && Object.hasOwn(courses, value) && courses[value].slot === slot)))
  }
  Object.assign(M, {
    setupEconomy, initEconomy, openingCaches, ecoTurn, ecoArrive, ecoAct, ecoAI, validEconomy, ecoStats, ecoIncome, ecoCount,
    ecoMarkers, ecoInspect, ecoGoals, ecoStock: stock, ecoResourceNames: resources, ecoBuildings: buildings,
    projects, projectLevel, capitalPaths, capitalLevel, cityBonus,
    economy: { recipes, courses, gearEffects, production, prices, quote, has, rankOf, siteLevel, plotIndex, invaded,
      projectReady, capitalRank, keep },
  })
})()
