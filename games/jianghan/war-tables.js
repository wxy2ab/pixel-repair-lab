import { D } from './core.js'

export const unitStats = Object.fromEntries(D.units.map(u => [u.id, u]))
export const kinds = D.units.map(u => u.id)
export const regularKinds = kinds.filter(key => key !== 'levy')
export const fields = Object.fromEntries(D.fields.map(f =>
  [f.field_id, f.row_A + f.row_B + f.row_C + f.row_D + f.row_E]))
export const counters = Object.fromEntries(D.matchups.map(row => [row.attacker_id, row]))
export const countTroops = units => regularKinds.reduce((n, k) => n + (units[k] || 0), 0)
export const batchSum = batches => batches.reduce((n, b) => n + b.n, 0)
export const estimate = (troops, assault = false) =>
  regularKinds.reduce((p, k) => p + (troops[k] || 0) * (unitStats[k].power + (assault && k === 'engine' ? 8 : 0)), 0)
