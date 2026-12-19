// One training population, keeping the previous incumbents and every
// distinct legal improvement. Development and blind maps never enter.
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {home,book} from './mistvale-evolution-ledger-games.mjs'
import {burst} from './mistvale-evolution-ledger-burst.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
export const id=t=>t.i+'/'+t.seat
export const index=rows=>new Map(rows.map(t=>[id(t),t]))
export function union(end=42){
  assert.ok(Number.isSafeInteger(end)&&end>=33&&end<=42)
  const dir=join(home,'../truce/reserve/d7c17392fc2d85eb4aab534cc0b8dfd41ed64edb379fbbb1c61fb3147283f4a7/through-8')
  const s=get(dir,'summary'),before=get(dir,'rows')
  assert.equal(digest(get(join(dir,'..'),'plan')),s.key)
  assert.equal(digest(before),s.hash)
  assert.deepEqual(s.all,totals(before))
  const panels=Array.from({length:end-32},(_,j)=>book(33+j))
  const charges=[burst(6),burst(7)]
  const history=[],links=[]
  let rows=before
  for(const g of [...panels,...charges]){
    const {merged,added}=add(rows,g.rows)
    rows=merged
    links.push([g.key,digest(g.summary)])
    history.push({batch:g.plan.n,round:g.plan.start,added,won:totals(rows).won})
  }
  return {rows,history,before,source:{prior:s.key,before:s.hash,end,links},
    panels,charges,economic:index(panels.flatMap(t=>t.rows)),tasks:index(panels.flatMap(t=>t.db.tasks))}
}
