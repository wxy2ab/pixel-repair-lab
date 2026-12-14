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
  const fortRanks = [
    { name: name('无防御', 'Unfortified'), damage: 0, cost: {} },
    { name: name('木栅哨楼', 'Palisade'), damage: 8, cost: { wood: 3, stone: 2 } },
    { name: name('石墙箭塔', 'Stone tower'), damage: 16, cost: { wood: 4, stone: 5, metal: 2 } },
    { name: name('晶辉堡垒', 'Crystal bastion'), damage: 26, cost: { stone: 7, metal: 4, gem: 2, crystal: 3 } },
  ]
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
    hall: {
      ...rank('英雄会馆', 'Heroes’ hall', { wood: 2, stone: 2 }, { gold: 1 }),
      choices: [
        path(rank('佣兵会所', 'Mercenary lodge', { wood: 4, metal: 2 }, { gold: 2 }),
          rank('远征营地', 'Expedition camp', { wood: 6, metal: 3, gem: 1 }, { gold: 3, metal: 1 }),
          rank('冠军议会', 'Champions’ council', { wood: 8, metal: 5, gem: 3 }, { gold: 5, metal: 2 })),
        path(rank('贤者客舍', 'Sages’ inn', { stone: 4, gem: 2 }, { gold: 1, gem: 1 }),
          rank('贤者长廊', 'Sages’ gallery', { stone: 6, gem: 3, crystal: 1 }, { gold: 1, gem: 1, crystal: 1 }),
          rank('群星议会', 'Stellar council', { stone: 8, gem: 5, crystal: 3 }, { gold: 2, gem: 2, crystal: 2 })),
      ],
    },
    armory: {
      ...rank('英雄铸坊', 'Hero armory', { wood: 3, stone: 2, metal: 1 }, { metal: 1 }),
      choices: [
        path(rank('烈日砧台', 'Sun anvil', { stone: 3, metal: 2 }, { metal: 2 }),
          rank('辉日重炉', 'Solar furnace', { stone: 5, metal: 4, gem: 1 }, { metal: 3, gem: 1 }),
          rank('狮心铸殿', 'Lionheart smithy', { stone: 8, metal: 6, gem: 3 }, { metal: 4, gem: 2 })),
        path(rank('皓月织台', 'Moon loom', { wood: 3, crystal: 2 }, { crystal: 1 }),
          rank('月华织院', 'Moonweave atelier', { wood: 5, gem: 2, crystal: 2 }, { crystal: 2, gem: 1 }),
          rank('星幕织殿', 'Starveil atelier', { wood: 8, gem: 3, crystal: 4 }, { crystal: 3, gem: 2 })),
      ],
    },
  }
  const plans = Object.keys(buildings)
  const hallDiscount = b => b?.branch ? (siteLevel(b) - 1) * (b.branch === 1 ? 2 : 1) : 0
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
    emberseal: { need: 'forge', branch: 1, level: 3, cost: { metal: 5, gem: 2, crystal: 2 } },
    drakeplate: { need: 'forge', branch: 1, level: 4, cost: { metal: 8, stone: 6, gem: 3, crystal: 4 } },
    cloudstep: { need: 'forge', branch: 2, level: 3, cost: { wood: 5, metal: 3, gem: 4 } },
    starlamp: { need: 'forge', branch: 2, level: 4, cost: { metal: 5, gem: 6, crystal: 5 } },
    tailwind: { need: 'sanctum', branch: 1, level: 3, cost: { wood: 4, gem: 2, crystal: 3 } },
    skyhorn: { need: 'sanctum', branch: 1, level: 4, cost: { gold: 15, metal: 4, crystal: 6 } },
    laurel: { need: 'sanctum', branch: 2, level: 3, cost: { wood: 4, metal: 2, gem: 4 } },
    daybreak: { need: 'sanctum', branch: 2, level: 4, cost: { gold: 12, gem: 5, crystal: 4 } },
    oathblade: { need: 'armory', cost: { metal: 2, wood: 1 } },
    mistorb: { need: 'armory', cost: { gem: 1, crystal: 1 } },
    sunlance: { need: 'armory', branch: 1, level: 2, cost: { metal: 4, wood: 3, gem: 2 } },
    moonaegis: { need: 'armory', branch: 2, level: 2, cost: { metal: 2, gem: 2, crystal: 3 } },
    lionheart: { need: 'armory', branch: 1, level: 4, cost: { gold: 10, metal: 9, gem: 4, crystal: 3 } },
    starveil: { need: 'armory', branch: 2, level: 4, cost: { gold: 10, wood: 6, gem: 6, crystal: 6 } },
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
    emberseal: name('每击伤害再 +1', 'Another +1 damage per strike'),
    drakeplate: name('闪避提高 10 个百分点', '+10 points of evasion'),
    cloudstep: name('移动上限再 +2', 'Another +2 max movement'),
    starlamp: name('邻格和主动治疗量再 +5', 'Another +5 adjacent and active healing'),
    oathblade: name('每击伤害再 +1', 'Another +1 damage per strike'),
    mistorb: name('邻格和主动治疗量再 +4', 'Another +4 adjacent and active healing'),
    sunlance: name('移动上限再 +1', 'Another +1 max movement'),
    moonaegis: name('闪避再提高 5 个百分点', 'Another +5 points of evasion'),
    lionheart: name('每击伤害再 +1', 'Another +1 damage per strike'),
    starveil: name('邻格和主动治疗量再 +5', 'Another +5 adjacent and active healing'),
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
    if(map.rules)for(const site of [...(map.docks??[]),...(map.sanctums??[]),...(map.terrainEvents??[]).flatMap(e=>[e.enter,...e.changes])]){
      if(site)reserved.add(key(site))
    }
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
    // Authored mines are contested terrain. Keep their cells clear of town
    // plots, replenishing caches and all other deposits, on every difficulty.
    for(const [type,x,y,z=0] of map.deposits??[]){
      const p={x,y,z,type}
      if(reserved.has(key(p))||!materials.includes(type)||!'.rfh'.includes(layers[z]?.tiles[y]?.[x]))
        throw Error('Invalid deposit in '+map.theme+' '+key(p))
      reserved.add(key(p))
      sources.push(p)
    }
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
    const annexes = ['hall', 'armory']
    for (const type of plans.filter(type => !annexes.includes(type))) for (const home of homes) {
      take(plots, home, { home: home.side, type }, 2)
    }
    if(!map.deposits)for (const type of ['wood', 'stone']) for (const home of homes) take(sources, home, { type }, type === 'wood' ? 3 : 4)
    for (const [z, type] of ['metal', 'gem', 'crystal'].entries()) {
      if(map.deposits)break
      const layer = layers[map.realms&&!map.realms.includes(z)?0:z] ?? layers[0]
      const count = map.rules?.city ? homes.length : 1
      for (let i = 0; i < count; i++) {
        take(sources, { x: Math.floor(layer.w * (i + 1) / (count + 1)), y: Math.floor(layer.h / 2), z: layer.z ?? 0 }, { type }, 2)
      }
    }
    // Append hero plots after all existing sites to keep their indices,
    // fixed resources and authored guardian coordinates stable.
    const originalPlots = plots.length
    const originalClearings = candidates.filter(p => !reserved.has(key(p)))
    for (const type of annexes) for (const home of homes) {
      take(plots, home, { home: home.side, type }, 2)
    }
    const villages = []
    for (const { tiles, z = 0 } of layers) {
      for (let y = 0; y < tiles.length; ++y) {
        for (let x = 0; x < tiles[y].length; ++x) if (tiles[y][x] === 'v') villages.push({ x, y, z })
      }
    }
    map.economy = { plots, sources, villages, originalPlots, originalClearings,
      clearings: originalClearings.filter(p => !reserved.has(key(p))) }
  }

  const cacheLimit = (s, map) => (map.rules?.richness ?? 1) + (map.rules?.city ? s.gold.length : 1)
  function replenish(s, original = false) {
    const map = mapOf(s), eco = s.eco
    const pool = original ? map.economy.originalClearings : map.economy.clearings
    const occupied = new Set([...s.units, ...eco.caches].map(key))
    // Authored campaigns keep their historic plot and resource indices. Move
    // only drops that hit a new site, keeping pre-site saves reproducible.
    const blocked=new Set()
    if(!map.rules&&(s.shifts||s.domains)){
      for(const p of [...(map.docks??[]),...(map.sanctums??[]),...(map.terrainEvents??[]).map(e=>e.enter)]){
        if(p)blocked.add(key(p))
      }
    }
    const count = cacheLimit(s, map)
    const draw = n => {
      eco.rng = (Math.imul(eco.rng, 1664525) + 1013904223) >>> 0
      return Math.floor(eco.rng / 4294967296 * n)
    }
    for (const layer of map.layers ?? [map]) {
      const z = layer.z ?? 0
      const free = pool.filter(p => p.z === z && !occupied.has(key(p)))
      const needed = count - eco.caches.filter(p => p.z === z).length
      for (let i = 0; i < needed && free.length; i++) {
        let slot=draw(free.length)
        if(blocked.size&&blocked.has(key(free[slot]))){
          slot=free.findIndex(p=>!blocked.has(key(p)))
          if(slot<0)break
        }
        const [p] = free.splice(slot, 1)
        const type = materials[draw(materials.length)]
        eco.caches.push({ ...p, type, amount: nodeYield[type] + 1 + draw(2) })
      }
    }
  }
  // Starting supplies are reproducible after a cache has been harvested.
  // The clearing pool already excludes every spawn and veteran slot.
  function openingCaches(s) {
    const eco = { rng: (s.seed ^ 0x67ad4213) >>> 0, caches: [] }
    replenish({ ...s, units: [], eco }, s.eco?.originalDrops === true)
    return eco
  }
  // Old saves can have a guarded cache on a new plot. Keep the original
  // opening pool for their ward records. Future drops avoid all eight plots.
  function upgradeTown(s) {
    if (!Array.isArray(s.eco?.sites)) return
    const layout = mapOf(s)?.economy
    if (!layout || s.eco.sites.length !== layout.originalPlots) return
    s.eco.sites.push(...layout.plots.slice(layout.originalPlots).map(() => null))
    s.eco.originalDrops = true
  }
  const uncollected = (s, p) => !!s.eco?.originalDrops && s.eco.caches.some(c => key(c) === key(p))
  function initEconomy(s) {
    const map = mapOf(s)
    if (!allowed(map)) return
    setupEconomy(map)
    const rich = map.rules?.richness ?? 1
    s.eco = {
      ...openingCaches(s), used: 0, built: false, counts: emptyCounts(), refreshed: 1,
      stocks: s.gold.map(() => ({ ...baseStock(1 + rich), wood: 6 + rich, stone: 6 + rich })),
      capitals: s.gold.map(() => null), forts: {},
      owners: map.economy.sources.map(() => -1), sites: map.economy.plots.map(() => null),
    }
    if (projectMode(map) !== 'off') s.eco.projects = s.gold.map(() => null)
    if(map.siege){
      const [x,y,type]=map.siege
      const index=map.economy.plots.findIndex(p=>p.type===type&&p.home===1)
      const p={x,y,z:0}
      if(index<0||s.villages[M.villageKey(p)]!==1)throw Error('Invalid opening garrison in '+map.theme)
      s.eco.sites[index]={type,side:1,level:1,branch:0}
      s.eco.forts[key(p)]={side:1,level:1}
    }
  }
  const stock = (s, side = s.side) => s.eco?.stocks[side] ?? baseStock(0)
  const owned = (s, side) => s.eco?.sites.filter(b => b && b.side === side) ?? []
  const has = (s, side, type, branch, level = 1) => owned(s, side).some(b =>
    b.type === type && (!branch || b.branch === branch) && siteLevel(b) >= level)
  // Legacy saves have only a branch, and no capital record.
  const siteLevel = b => b ? b.level ?? (b.branch ? 2 : 1) : 0
  const rankOf = b => {
    const plan = buildings[b.type], level = siteLevel(b)
    if (level === 1) return plan
    const route = plan.choices[b.branch - 1]
    return level === 2 ? route : route.upgrades[level - 3]
  }
  const ecoCount = (s, side = s.side) => owned(s, side).length
  // Legacy campaigns finish as soon as they reach tier III. The current
  // Emberworks also requires an uninterrupted casting run after construction.
  const foundryGoal = s => mapOf(s).foundryGoal ?? { capital: 3, buildings: 3 }
  function foundryBuilt(s) {
    const goal = foundryGoal(s)
    return capitalLevel(s, 0) >= goal.capital && ecoCount(s, 0) >= goal.buildings
  }
  const depositYield = (s,node,owner) => nodeYield[node.type] + (owner===0 && M.heroNear?.(s,'vora',node) ? 1 : 0)
  function production(s, side = s.side) {
    const result = { ...baseStock(0), gold: 0 }
    if (!s.eco) return result
    Object.assign(result, foundation.output)
    if(mapOf(s).front==='foundry'){
      const mines=mapOf(s).landmarks.filter(p=>s.villages[M.villageKey(p)]===side).length
      result.metal+=mines
      result.gold+=mines
    }
    if (capitalLevel(s, side) > 1) {
      for (const [type, n] of entries(capitalRank(s, side).output)) result[type] += n
    }
    for (const [index, node] of mapOf(s).economy.sources.entries()) {
      if (s.eco.owners[index] === side) result[node.type] += depositYield(s,node,side)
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
    if(s.domains)M.domainProduction(s,side,result)
    return result
  }
  const ecoIncome = (s, side = s.side) => production(s, side).gold
  function ecoTurn(s, events = []) {
    const eco = s.eco
    if (!eco) return
    eco.used = 0
    eco.built = false
    eco.counts = emptyCounts()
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
    if ((node >= 0 || building) && !M.defendSite(s, u, events)) return
    if (node >= 0 && s.eco.owners[node] !== side) {
      s.eco.owners[node] = side
      events.push({ kind: 'economy', op: 'occupy', id, side, type: layout.sources[node].type, ...point(u) })
    }
    if (building && building.side !== side) {
      const reset = siteLevel(building) > 1
      Object.assign(building, { side, branch: 0, level: 1 })
      events.push({ kind: 'economy', op: 'occupy', id, side, type: building.type, ...point(u), ...(reset ? { reset } : {}) })
    }
  }

  function ecoMarkers(s) {
    if (!s.eco) return []
    const layout = mapOf(s).economy
    const markers = layout.sources.map((p, index) => {
      const side = s.eco.owners[index]
      return { ...p, kind: 'node', title: nodes[p.type], amount: depositYield(s,p,side), ...(side < 0 ? {} : { side }) }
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
  function townSites(s) {
    if (!s.eco) return []
    const villages = mapOf(s).economy.villages.map(p => ({
      ...p, kind: 'village', type: 'gold', amount: M.villageIncome(s,p), title: name('村庄', 'Village'), side: s.villages[M.villageKey(p)],
    }))
    return [...ecoMarkers(s), ...villages]
  }
  // Forts belong to a location and its current owner, independently of a
  // workshop's production branch. The surface uses the same key as all layers.
  const fortAt = (s, p) => s.eco?.forts?.[key(p)]
  const fortLevel = (s, p) => fortAt(s, p)?.level ?? 0
  function clearFort(s, p) {
    if (s.eco?.forts) delete s.eco.forts[key(p)]
  }
  function defensePreview(s, u, p) {
    const fort = fortAt(s, p)
    if (!fort || fort.side === u.side) return null
    const covered = !u.side && (u.hero?.id==='garr' || M.heroNear?.(s,'garr',p,2))
    const base = fortRanks[fort.level].damage
    const damage = Math.min(covered ? Math.ceil(base/2) : base, u.hp)
    const hp = u.hp - damage
    return { ...fort, damage, hp, failed: hp === 0 && u.gear !== 'phoenix', ...(covered?{covered:true}:{}) }
  }
  function ecoGoals(s, side = s.side) {
    const guarded = new Set(M.wildUnits?.(s).map(key))
    return ecoMarkers(s).filter(p => p.side !== side && !guarded.has(key(p)))
      .map(p => ({ ...point(p), weight: p.kind === 'building' ? 20 : p.kind === 'node' ? 10 : 5 }))
  }
  const tempered = {
    oathblade: { damage: 1 }, mistorb: { heal: 4 }, sunlance: { mp: 1 },
    moonaegis: { evade: 5 }, lionheart: { damage: 1 }, starveil: { heal: 5 },
    prism: { damage: 1 }, crown: { damage: 1 }, emberseal: { damage: 1 },
    boots: { mp: 1 }, cloudstep: { mp: 2 },
    cloak: { evade: 5 }, phoenix: { evade: 5 }, drakeplate: { evade: 10 },
    bell: { heal: 4 }, starlamp: { heal: 5 },
  }
  function ecoStats(unit, rank) {
    const t = unit.training
    if (!t) return rank
    const bonus = t.temper ? tempered[unit.gear] : null
    const damage = (t.skill === 'focus' ? 2 : 0) + (bonus?.damage ?? 0)
    return {
      ...rank, hp: rank.hp + (t.attribute === 'vigor' ? 8 : 0),
      mp: rank.mp + (t.attribute === 'march' ? 1 : 0) + (bonus?.mp ?? 0),
      evade: (rank.evade ?? 0) + (bonus?.evade ?? 0),
      heal: rank.heal + (bonus?.heal ?? 0),
      attacks: rank.attacks.map((a, i) => ({
        ...a, damage: a.damage + damage, strikes: a.strikes + (t.skill === 'flurry' && !i ? 1 : 0),
      })),
    }
  }
  const prices = (s, type, side = s.side) => ({
    buy: tariffs[type] + (has(s, side, 'market') ? 0 : 1),
    sell: tariffs[type] - (has(s, side, 'market', 2) ? 0 : 1),
  })
  const canPay = (s, cost, reserved) => entries(cost).every(([type, n]) =>
    (type === 'gold' ? s.gold[s.side] : stock(s)[type]) >= n + (reserved?.[type] ?? 0))
  const plotIndex = (s, type) => mapOf(s).economy.plots.findIndex(p => p.home === s.side && p.type === type)
  const invaded = (s, p) => s.units.some(u => u.side !== s.side && key(u) === key(p))
  const keep = (s, side) => mapOf(s).spawns.find(p => p.type === 'leader' && p.side === side)
  const emptyCounts = () => ({ build: 0, train: 0, craft: 0, trade: 0, project: 0 })
  const townGroup = op => op === 'upgrade' || op === 'capital' || op === 'fortify' ? 'build'
    : op === 'buy' || op === 'sell' ? 'trade' : op
  function townLimits(s) {
    const map = mapOf(s)
    return { actions: 0, ...emptyCounts(), ...(map.rules?.townLimits ?? map.townLimits) }
  }
  // Old saves recorded only the total, a construction flag and project dates.
  // Preserve unclassified actions until this army's turn ends.
  function priorCounts(s) {
    const counts = emptyCounts()
    counts.build = Number(s.eco.built)
    counts.project = Number(s.eco.projects?.[s.side]?.round === s.round)
    const unknown = s.eco.used - counts.build - counts.project
    if (unknown) counts.legacy = unknown
    return counts
  }
  function townCounts(s) {
    if (!s.eco) return { actions: 0, ...emptyCounts() }
    const { legacy, ...counts } = s.eco.counts ?? priorCounts(s)
    return { actions: s.eco.used, ...counts }
  }
  function townBlocked(s, op) {
    const limits = townLimits(s), group = townGroup(op)
    if (limits.actions && s.eco.used >= limits.actions) return 'actions'
    return limits[group] && (s.eco.counts ?? priorCounts(s))[group] >= limits[group] ? group : null
  }
  // Record only validated actions, before changing a project's date. Older
  // saves need its previous value to reconstruct this turn's prior counts.
  function recordTown(s, op) {
    const { eco } = s
    eco.counts ??= priorCounts(s)
    eco.used++
    eco.counts[townGroup(op)]++
    eco.built = eco.counts.build > 0
  }
  // Resolve costs and prerequisites in one place for the UI, controllers and AI.
  function quote(s, action) {
    const { type, op, id, index, branch, amount = 1 } = action
    const { side, eco } = s
    if (!eco || s.phase !== 'playing' || !active(s, side) || typeof type !== 'string' ||
        typeof op !== 'string' || townBlocked(s, op)) return null
    if (op === 'fortify') {
      const { x, y, z = 0 } = action
      if (![x, y, z].every(Number.isInteger)) return null
      const p = townSites(s).find(p => p.x === x && p.y === y && p.z === z)
      if (!p || p.kind !== type || p.side !== side || invaded(s, p)) return null
      const level = fortLevel(s, p) + 1
      if (!fortRanks[level] || (action.level !== undefined && action.level !== level)) return null
      const { cost } = fortRanks[level]
      return canPay(s, cost) ? { cost, p, fort: { side, level } } : null
    }
    if (op === 'capital') {
      const current = eco.capitals?.[side], level = capitalLevel(s, side) + 1
      if (!Object.hasOwn(capitalPaths, type) || level > 4 || (current && current.type !== type) ||
          (action.level !== undefined && action.level !== level)) return null
      const { need, cost } = capitalPaths[type].stages[level - 2]
      const home = keep(s, side)
      if (!home || invaded(s, home) || ecoCount(s, side) < need || !canPay(s, cost)) return null
      return { cost, capital: { type, level, round: s.round } }
    }
    if (op === 'project') {
      const mode = projectMode(mapOf(s)), current = eco.projects?.[side]
      if (!eco.projects || !Object.hasOwn(projects, type) || (mode !== 'either' && mode !== type) ||
          (current && (current.type !== type || current.level === 3))) return null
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
      if (!plans.includes(type)) return null
      const i = op === 'build' ? plotIndex(s, type) : index
      if (!integer(i, 0, eco.sites.length - 1)) return null
      const current = eco.sites[i]
      const level = siteLevel(current) + 1
      if (level > 4 || (action.level !== undefined && action.level !== level)) return null
      const chosen = branch === undefined ? current?.branch : branch
      if (op === 'upgrade' && (!current || current.side !== side || current.type !== type || ![1, 2].includes(chosen) ||
          (current.branch && chosen !== current.branch) || capitalLevel(s, side) < level - 1)) return null
      const p = mapOf(s).economy.plots[i]
      if ((op === 'build' && (current || (branch !== undefined && branch !== 0))) || invaded(s, p) || uncollected(s, p)) return null
      const site = { side, type, branch: op === 'upgrade' ? chosen : 0, level }
      const { cost } = rankOf(site)
      return canPay(s, cost) ? { cost, index: i, site, p } : null
    }
    if (op !== 'train' && op !== 'craft') return null
    const catalog = op === 'train' ? courses : recipes
    if (!Object.hasOwn(catalog, type)) return null
    const { need, cost, slot, branch: specialization, level } = catalog[type]
    if (!has(s, side, need, specialization, level) || !canPay(s, cost)) return null
    if (op === 'craft') return !side && s.bag && (s.bag[type] ?? 0) < Number.MAX_SAFE_INTEGER ? { cost } : null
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
    recordTown(s, op)
    for (const [material, n] of entries(cost)) {
      if (material === 'gold') s.gold[side] -= n
      else stock(s)[material] -= n
    }
    const event = { kind: 'economy', op, type, side }
    if (request.fort) {
      eco.forts ??= {}
      eco.forts[key(request.p)] = request.fort
      Object.assign(event, point(request.p), { level: request.fort.level })
    } else if (request.capital) {
      eco.capitals ??= s.gold.map(() => null)
      eco.capitals[side] = request.capital
      event.level = request.capital.level
    } else if (request.project) {
      eco.projects[side] = request.project
      event.level = request.project.level
    } else if (site) {
      eco.sites[index] = site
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
    events.push(event)
    return true
  }
  // Found the production base and fund mission requirements before competing
  // with recruitment for gold. Independent armies specialize differently.
  function invest(s, tryAction, firstOnly = false) {
    const { eco, side } = s
    if (townBlocked(s, 'capital') || s.round < 4) return null
    const level = capitalLevel(s, side)
    if (firstOnly && level > 1) return null
    const options = Object.keys(capitalPaths)
    const type = eco.capitals?.[side]?.type ?? options[(s.seed + side) % options.length]
    const stage = capitalPaths[type].stages[level - 1]
    const reserve = level === 1 ? 10 : 14
    if (stage && ecoCount(s, side) >= stage.need && s.gold[side] >= stage.cost.gold + reserve) {
      const advance = tryAction('capital', type)
      if (advance) return advance
      // Plan a discretionary purchase only as an opening move, so we never
      // buy back materials sold later in the same turn to fund recruitment.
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
  // Invest spare supplies on the threatened frontier. A fortified site still
  // needs an army nearby against enemies strong enough to survive entry.
  function reinforce(s, tryAction) {
    if (s.round < 3 || townBlocked(s, 'fortify')) return null
    const foes = s.units.filter(u => u.side !== s.side && !u.guard)
    if (!foes.length) return null
    const fronts = []
    for (const p of townSites(s)) {
      if (p.side !== s.side) continue
      const level = fortLevel(s, p) + 1, next = fortRanks[level]
      if (!next || !canPay(s, next.cost, { wood: 3, stone: 3 })) continue
      const near = foes.filter(u => M.distance(u, p) <= 2)
      if (!near.length) continue
      const urgency = Math.max(...near.map(u => 5 - M.distance(u, p) + (u.hp <= next.damage ? 3 : 0)))
      fronts.push({ p, level, score: urgency + (p.kind === 'building' ? p.level : 1) })
    }
    for (const { p, level } of fronts.sort((a,b) => b.score - a.score)) {
      const action = tryAction('fortify', p.kind, { ...point(p), level })
      if (action) return action
    }
    return null
  }
  function ecoAI(s) {
    if (!s.eco || s.phase !== 'playing' || !active(s, s.side) || townBlocked(s, 'actions')) return null
    const { side, eco } = s
    // Story mode leaves early deployments, recruitment and combat untouched.
    const foundry=!side&&!s.config&&mapOf(s).mission==='foundry'
    const tideWorks=!side&&s.campaign==='tide'&&[5,8,10,11].includes(s.chapter)
    const bookWorks=!side&&s.quest&&M.mapOf(s).works
    if (!s.config && !foundry && !tideWorks && !bookWorks && s.round <= 2) return null
    const tryAction = (op, type, detail) => {
      const action = { kind: 'economy', op, type, ...detail }
      return quote(s, action) ? action : null
    }
    const map = mapOf(s), rules = map.rules
    if(tideWorks)return M.tideEconomy(s,tryAction)
    if(bookWorks&&M.bookOf(s).economy)return M.bookOf(s).economy(s,tryAction)
    if(map.front==='trade'&&!has(s,side,'market')){
      const trade=tryAction('build','market')
      if(trade)return trade
    }
    if(foundry&&map.front&&foundryBuilt(s)){
      for(const [type,n] of [['stone',3],['metal',2]]){
        if(stock(s)[type]<n&&M.foundryReady(s)){
          const buy=tryAction('buy',type)
          if(buy)return buy
        }
      }
      // Keep one load ready for the furnace before buying discretionary upgrades.
      if(stock(s).stone<10||stock(s).metal<7)return null
    }
    if(foundry && !foundryBuilt(s)){
      if(townBlocked(s,'build'))return null
      const path=eco.capitals?.[0]?.type??'citadel'
      const stage=capitalPaths[path].stages[capitalLevel(s,0)-1]
      const advance=stage&&tryAction('capital',path)
      if(advance)return advance
      if(ecoCount(s,0)<foundryGoal(s).buildings){
        for(const type of ['mill','quarry','market','forge','academy','sanctum','hall','armory']){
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
    if (!townBlocked(s, 'build')) {
      for (const type of order) {
        const build = tryAction('build', type)
        if (build) return build
      }
    }
    if (!s.config) return invest(s, tryAction) || reinforce(s, tryAction)
    // Reserve scarce materials for the city objective. A controller taking over
    // after manual spending can buy missing inputs even if all mines are lost.
    let reserved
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
      if (!canPay(s, cost)) return null
      // A map may cap building or project work while allowing training.
      // Keep the next milestone funded and train only from the surplus.
      reserved = cost
    }
    const expansion = !reserved && (reinforce(s, tryAction) || invest(s, tryAction))
    if (expansion) return expansion
    if (has(s, side, 'academy') && !townBlocked(s, 'train')) {
      const lesson = (type, id) => {
        if (reserved && !canPay(s, courses[type].cost, reserved)) return null
        return tryAction('train', type, { id })
      }
      const troops = s.units.filter(u => u.side === side && !u.guard)
        .sort((a, b) => Number(b.type === 'leader') - Number(a.type === 'leader') || b.branch - a.branch)
      for (const u of troops) {
        const stat = u.type === 'leader' || u.hp < 20 ? 'vigor' : 'march'
        const train = lesson(stat, u.id) || lesson('flurry', u.id) || lesson('focus', u.id)
        if (train) return train
      }
    }
    if (reserved) return null
    if (!townBlocked(s, 'build')) {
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

  function validCounts(s, limits) {
    const { eco } = s
    if (!Number.isSafeInteger(eco.used) || eco.used < 0 || typeof eco.built !== 'boolean') return false
    const limited = Object.values(limits).some(Boolean)
    if (eco.counts === undefined && (limited || eco.used > 2)) return false
    const counts = eco.counts === undefined ? priorCounts(s) : eco.counts
    if (!counts || typeof counts !== 'object' || Array.isArray(counts)) return false
    const keys = Object.keys(emptyCounts())
    if (Object.hasOwn(counts, 'legacy')) {
      if (limited || !integer(counts.legacy, 1, 2)) return false
      keys.push('legacy')
    }
    return Object.keys(counts).length === keys.length && keys.every(k => integer(counts[k], 0, limits[k] || eco.used)) &&
      (!limits.actions || eco.used <= limits.actions) && keys.reduce((n, k) => n + counts[k], 0) === eco.used &&
      eco.built === (counts.build > 0)
  }
  function validEconomy(s) {
    const map = mapOf(s), eco = s.eco
    if (!allowed(map)) return eco === undefined && (s.config?.book ? validTraining(s) : s.units.every(u => !u.training))
    const limits = townLimits(s)
    if (!eco || !map.economy || !validCounts(s, limits) ||
        !integer(eco.rng, 0, 0xffffffff) || !integer(eco.refreshed, 1, s.round)) return false
    const counts = townCounts(s)
    // A rank may have advanced several times this turn. Check its date against
    // the map's actual budget and the current army's recorded actions.
    function validProgress(side, round, levels, group) {
      if (!integer(round, 1, s.round) || (round === s.round && side > s.side)) return false
      const perTurn = Math.min(limits.actions || levels, limits[group] || levels)
      const last = side === s.side && round === s.round ? counts[group] : perTurn
      return last > 0 && levels <= (round - 1) * perTurn + last
    }
    const { plots, sources, clearings } = map.economy
    const shape = (array, size) => Array.isArray(array) && array.length === size
    if (eco.capitals !== undefined && (!shape(eco.capitals, s.gold.length) || !eco.capitals.every((city, side) =>
      city === null || (city && typeof city.type === 'string' && Object.hasOwn(capitalPaths, city.type) &&
        integer(city.level, 2, 4) && validProgress(side, city.round, city.level - 1, 'build'))))) return false
    const mode = projectMode(map)
    if (mode === 'off') {
      if (eco.projects !== undefined) return false
    } else if (!shape(eco.projects, s.gold.length) || !eco.projects.every((p, side) =>
      p === null || (p && typeof p.type === 'string' && Object.hasOwn(projects, p.type) &&
        (mode === 'either' || mode === p.type) && integer(p.level, 1, 3) && validProgress(side, p.round, p.level, 'project')))) return false
    const currentProject = eco.projects?.[s.side]
    if (counts.project && (currentProject?.round !== s.round || counts.project > currentProject.level)) return false
    if (!shape(eco.stocks, s.gold.length) || !shape(eco.sites, plots.length) || !shape(eco.owners, sources.length)) return false
    if (!eco.stocks.every((b, side) => b && Object.keys(b).length === materials.length &&
          materials.every(type => integer(b[type], 0, side ? 100000 : Number.MAX_SAFE_INTEGER)))) return false
    if (!eco.owners.every(side => integer(side, -1, s.gold.length - 1))) return false
    if (!eco.sites.every((b, i) => b === null || (b && b.type === plots[i].type &&
          integer(b.side, 0, s.gold.length - 1) && integer(b.branch, 0, 2) &&
          (b.level === undefined || (b.branch ? integer(b.level, 2, 4) : b.level === 1))))) return false
    if (eco.forts !== undefined) {
      if (!eco.forts || typeof eco.forts !== 'object' || Array.isArray(eco.forts)) return false
      if (Object.keys(eco.forts).length) {
        const ownedSites = new Map(townSites(s).filter(p => p.side != null).map(p => [key(p), p.side]))
        if (!entries(eco.forts).every(([k, f]) => f && Object.keys(f).length === 2 && integer(f.level, 1, fortRanks.length - 1) &&
          integer(f.side, 0, s.gold.length - 1) && ownedSites.get(k) === f.side)) return false
      }
    }
    const perLayer = [0, 0, 0], limit = cacheLimit(s, map)
    if (eco.originalDrops !== undefined && eco.originalDrops !== true) return false
    const validCells = new Set(clearings.map(key))
    if (eco.originalDrops) {
      for (let i = map.economy.originalPlots; i < plots.length; i++) {
        if (!eco.sites[i]) validCells.add(key(plots[i]))
      }
    }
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
    townLimits, townCounts, townBlocked, recordTown,
    townSites, fortAt, fortLevel, fortRanks, clearFort, defensePreview,
    setupEconomy, initEconomy, upgradeTown, openingCaches, ecoTurn, ecoArrive, ecoAct, ecoAI, validEconomy, ecoStats, ecoIncome, ecoCount,
    ecoMarkers, ecoInspect, ecoGoals, ecoStock: stock, ecoResourceNames: resources, ecoBuildings: buildings,
    projects, projectLevel, capitalPaths, capitalLevel, cityBonus, foundryGoal, foundryBuilt,
    economy: { recipes, courses, gearEffects, production, prices, quote, has, rankOf, siteLevel, plotIndex, invaded,
      projectReady, capitalRank, keep, hallDiscount, uncollected },
  })
})()
