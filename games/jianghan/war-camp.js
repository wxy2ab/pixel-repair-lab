import {
  army, regular, pop, civ, level, edge, around, tr, cityName, hostile, log, takeCiv,
} from './core.js'
import { unitStats, regularKinds, countTroops, estimate } from './war-tables.js'
import { declareWar } from './politics.js'
import { locality, specialty } from './locality.js'

export function init(s) {
  s.intel = {}
  s.campaigns = []
  s.marches = []
  s.clashes = []
}

export function open(s) {
  s.marches = []
  s.clashes = []
  s.front = null
  s.battle = null
  for (const c of Object.values(s.cities)) {
    c.march = null
    c.scout = ''
    c.proposal = ''
    c.veterans = false
    c.wounded = c.wounded.filter(batch => {
      if (batch.due > s.month) return true
      c.reserve += batch.n
      return false
    })
    c.reserve += c.recruits
    c.recruits = 0
    c.training = c.training.filter(batch => {
      if (batch.remaining > 0) return true
      c.troops[batch.kind] += batch.n
      return false
    })
    c.openingArmy = regular(c) + c.reserve
    c.scoutGeneral = c.general
  }
}

export const slots = c => level(c, 'barracks') ? 1 + level(c, 'recruit') : 0
export const batchLimit = c => [0, 40, 60, 80][level(c, 'barracks')]
export const reserveLimit = c => [0, 100, 160, 240][level(c, 'barracks')]
export const homePower = c => estimate(c.troops) - estimate(c.march?.units ?? {}) + 6 * c.reserve + 8 * c.wall
export const available = (c, kind) => kind === 'reserve' ? c.reserve : c.troops[kind] - (c.march?.units[kind] || 0)
export const canTrain = (c, kind) => {
  const u = unitStats[kind]
  const facility = u.facility === 'navy' ? (c.port === 'navy' ? level(c, 'dock') : 0) : level(c, u.facility)
  return slots(c)>0 && (facility>=u.level || (specialty(c,kind)&&level(c,'barracks')>=2))
}
export function fee(c, kind, n, proposal = '') {
  const u = unitStats[kind]
  const stable = kind === 'horse' ? level(c, 'stable') : 0
  const quick = stable === 3 || (['crossbow', 'engine'].includes(kind) && level(c, 'armory') === 3)
  const fast = c.proposal === 'rush' || proposal === 'rush'
  return {
    cash: Math.ceil(n * (u.cash_per_head - Number(stable >= 2)) * (specialty(c,kind)?100-locality(c).tuition:100)/100) + (proposal === 'extra' ? 60 : proposal === 'rush' ? 100 : 0),
    wood: n / 10 * (u.wood_per_10 - (kind === 'navy' && level(c, 'dock') === 3 ? 3 : 0)),
    iron: n / 10 * u.iron_per_10,
    horse: n / 10 * u.horse_per_10,
    months: Math.max(1, u.months - Number(quick) - Number(fast)),
  }
}
export function nextSlot(c) {
  for (let i = 1; i <= slots(c); i++) if (!c.training.some(b => b.slot === i)) return i
  return 0
}

export function draftLimit(c) {
  const housing = [900, 1200, 1600, 2000][level(c, 'housing')]
  if (pop(c) > housing || c.penalty > 0) return 0
  const locked = c.project && !c.project.paused ? c.project.labor : 0
  const current = civ(c)
  return Math.max(0, Math.min(
    batchLimit(c) - c.recruits, reserveLimit(c) - c.reserve - c.recruits,
    current - 200, current - Math.max(locked, c.ledger.demobilized ?? 0),
  ))
}

export function intelligence(s, target, owner = s.player) {
  const scan = s.intel[owner]?.[target.id]
  if (scan && scan.month >= s.month - 1 && scan.owner === target.owner) return scan
  if (target.owner !== owner && !around(s,target.id).some(c=>c.owner===owner)) {
    return scan || { label: '—', estimate: 0 }
  }
  const n = target.openingArmy ?? regular(target) + target.reserve
  const [label, mid] = n === 0 ? ['0', 0] : n < 100 ? ['1–99', 50] :
    n < 200 ? ['100–199', 149] : n < 300 ? ['200–299', 249] : ['300+', 350]
  return { label, estimate: mid ? mid * 10 + target.wall * 8 : 0 }
}

function spend(c, item, n) {
  c[item] -= n
  if (c.imported) c.imported[item] = Math.max(0, (c.imported[item] || 0) - n)
}

function debit(s, c, cost) {
  s.factions[c.owner].cash -= cost
  c.ledger.mobilize = (c.ledger.mobilize || 0) + cost
}

export function applyMilitary(s, o, fid) {
  const c = s.cities[o.city]
  const f = s.factions[fid]
  const t = (zh, en) => tr(s, zh, en)
  const { kind, n, proposal } = o
  const short = t('国库不足', 'Not enough cash')
  if (!c || c.owner !== fid) return t('请选择直辖城', 'Select one of your cities')
  if (o.type === 'war.recruit') {
    if (c.penalty) return t('上月欠饷或断粮，本月停征', 'No drafts after a supply shortage')
    const max = draftLimit(c)
    if (!Number.isInteger(n) || n <= 0 || n > max) return t('本月最多征 ' + max + ' 户，请检查兵营、住房与役额', 'Draft limit ' + max + '. Check barracks, housing and labor.')
    if (f.cash < n * 2) return short
    const lock = Math.max(c.ledger.demobilized || 0, c.project && !c.project.paused ? c.project.labor : 0)
    const protectedLabor = Math.min(lock, c.labor)
    c.labor -= protectedLabor
    takeCiv(c, n)
    c.labor += protectedLabor
    c.recruits += n
    debit(s, c, n * 2)
  } else if (o.type === 'war.retire') {
    if (!(regularKinds.includes(kind) || kind === 'reserve') || !Number.isInteger(n) || n <= 0 || n > available(c, kind)) {
      return t('可复员人数不足', 'Not enough free troops')
    }
    if (kind === 'reserve') c.reserve -= n
    else c.troops[kind] -= n
    c.labor += n
    c.ledger.demobilized = (c.ledger.demobilized || 0) + n
  } else if (o.type === 'war.train') {
    if (!regularKinds.includes(kind) || !canTrain(c, kind)) return t('编训设施不满足', 'Missing training facility')
    if (!Number.isInteger(n) || n < 10 || n % 10 || n > batchLimit(c) || n > c.reserve) {
      return t('请按十人一队编训，检查预备与兵营批量上限', 'Train in tens within reserve and batch limits')
    }
    if (proposal && (c.proposal || (s.month - 1) % 3 || !level(c, 'recruit') || !['extra', 'rush'].includes(proposal))) {
      return t('本季无可用提案', 'Proposal unavailable')
    }
    let slot = nextSlot(c)
    if (proposal === 'extra') {
      if (slot) return t('请先用常设槽位', 'Fill regular slots first')
      slot = 100 + s.month
    }
    if (!slot) return t('编训槽已满', 'Training queue full')
    if (proposal === 'rush' && fee(c, kind, n).months <= 1) return t('工期已最短', 'Already at minimum time')
    const cost = fee(c, kind, n, proposal)
    if (f.cash < cost.cash) return short
    if (['wood', 'iron', 'horse'].some(id => c[id] < cost[id])) return t('木、铁或战马不足', 'Not enough timber, iron or horses')
    debit(s, c, cost.cash)
    for (const id of ['wood', 'iron', 'horse']) spend(c, id, cost[id])
    if (proposal === 'rush') {
      for (const old of c.training) if (old.start === s.month) old.remaining = Math.max(1, old.remaining - 1)
    }
    if (proposal) c.proposal = proposal
    c.reserve -= n
    c.training.push({ kind, n, slot, start: s.month, remaining: cost.months })
  } else if (o.type === 'war.march' || o.type === 'war.scout') {
    const to = s.cities[o.to]
    const route = to && edge(c.id, to.id)
    if (!route || s.blocked.includes(route.edge)) return t('道路不通', 'No open road')
    if (o.type === 'war.scout') {
      if (c.scout || to.owner === fid) return t('本城本月只能侦察一座外城', 'One foreign scout mission per city per month')
      if (f.cash < 20) return short
      debit(s, c, 20)
      c.scout = to.id
      return
    }
    if (c.march) return t('本城已下达军令', 'This city has already dispatched troops')
    if (o.lead && c.general && s.people[c.general]?.busy) return t('主将已有任命，改派伍长', 'General unavailable. Send a captain.')
    const type = o.mission
    const same = to.owner === fid
    if (!['assault', 'blockade', 'transfer'].includes(type) || same !== (type === 'transfer')) return t('军令与归属不符', 'Invalid target for this order')
    const units = Object.fromEntries(regularKinds.map(k => [k, o.units?.[k] ?? 0]))
    if (regularKinds.some(k => !Number.isInteger(units[k]) || units[k] < 0 || units[k] > c.troops[k])) return t('可调兵力不足', 'Invalid troop count')
    const size = countTroops(units)
    if (size > 300 || size < (same ? 1 : 20)) return t('调防 1–300 人，攻城和截运 20–300 人', 'Transfer 1–300. Attack or blockade with 20–300.')
    if (c.grain < size) return t('还缺 ' + (size - c.grain) + ' 行粮', 'Need ' + (size - c.grain) + ' more grain')
    if (!same && !hostile(s, fid, to.owner)) {
      if (!o.declare) return t('须先宣战', 'Declare war first')
      const error = declareWar(s, fid, to.owner)
      if (error) return error
    }
    const general = o.lead && c.general ? c.general : ''
    if (general) s.people[general].busy = true
    const importedGrain = Math.min(c.imported?.grain || 0, size)
    spend(c, 'grain', size)
    c.march = { type, units, n: size, owner: fid, enemy: to.owner, edge: route.edge,
      from: c.id, to: to.id, first: o.first || '', general, importedGrain }
  } else return t('未知军令', 'Unknown order')
}

export const order = (s, o) => applyMilitary(s, o, s.player)

export function produce(s) {
  for (const c of Object.values(s.cities)) if (!c.changed) {
    for (const batch of c.training) if (canTrain(c, batch.kind)) batch.remaining--
  }
}

export function pay(s) {
  for (const c of Object.values(s.cities).sort((a, b) => a.id.localeCompare(b.id))) {
    const f = s.factions[c.owner]
    const n = army(c)
    const grain = Math.min(c.grain, n), salary = Math.min(f.cash, n)
    f.cash -= salary
    spend(c, 'grain', grain)
    const g = n - grain, gap = n - salary
    let deaths = Math.ceil(g / 10)
    Object.assign(c.ledger, { armyGrain: grain, salary, salaryGap: gap, armyShortage: g, armyStarved: deaths })
    c.penalty = n ? Math.ceil(20 * g / n) + Math.ceil(10 * gap / n) : 0
    if (gap || g) {
      log(s, cityName(s,c.id) + ' · 军粮缺 ' + g + '，欠饷 ' + gap + '，下月士气 −' + c.penalty,
        cityName(s,c.id) + ' · Supplies short ' + g + ', pay short ' + gap + ', morale −' + c.penalty, c.owner, c.id)
    }
    const remove = (obj, key) => {
      const count = Math.min(obj[key], deaths)
      obj[key] -= count
      deaths -= count
    }
    if (deaths) {
      for (const b of c.wounded.sort((a, b) => b.due - a.due)) remove(b, 'n')
      remove(c, 'recruits')
      remove(c, 'reserve')
      for (const b of c.training.sort((a, b) => b.slot - a.slot)) remove(b, 'n')
      for (const k of [...regularKinds].reverse()) remove(c.troops, k)
      c.wounded = c.wounded.filter(b => b.n)
      c.training = c.training.filter(b => b.n)
    }
  }
}
