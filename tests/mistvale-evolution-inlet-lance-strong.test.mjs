import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {root} from '../scripts/mistvale-evolution-inlet-lance-pair-direct.mjs'
import {root as changes} from '../scripts/mistvale-evolution-inlet-lance-fork.mjs'
import {source} from '../scripts/mistvale-evolution-inlet-lance-control.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {pool,complete} from '../scripts/mistvale-evolution-inlet-lance-pool.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {divergence} from '../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs'
const eq=assert.deepEqual
test('A hire that cannot finish under the seat cap is fully paid before receiving shared credit',()=>{
  const j=38,{m}=source(j),dir=join(root,'map-'+j)
  const t=get(dir,'ticket'),s=get(root,'closed-'+j),q=get(dir,'rows')
  eq([digest(t),digest(q)],[s.data.key,s.data.rows])
  const {one,receipt}=verified(dir,s.data.key,m,0,'guild')
  eq(receipt.repairs,0)
  const b=terminal(one.data,0)
  eq(b,q.seen[0].guild)
  eq([b.win,b.actions,b.rounds],[true,4320,51])
  const seat=q.original[0],pooled=pool(q.inputs,t.locked.mode,(k,a,left)=>complete(q.seen[k][a],left))
  eq(pooled,q.runs[t.locked.mode])
  eq([seat.win,seat.route.at(-1).complete,seat.route.at(-1).paid],[false,false,3051])
  eq([pooled.rows[0].best.win,pooled.rows[0].bestArm],[true,'guild'])
  eq(pooled.spent,q.original.reduce((n,r)=>n+r.spent,0))
  eq([pooled.hit,pooled.rescue,pooled.polish],[2,1,1])
  eq(q.choices[0].auto.win,false)
  assert.ok(s.data.summary.fullCost>pooled.cap)
})
test('The combined tactical game preserves the entire opening and the attack prefix',()=>{
  const j=37,{m}=source(j),dir=join(root,'map-'+j),fd=join(changes,'map-'+j)
  const q=get(changes,'closed-'+j),key=digest(get(dir,'ticket'))
  eq(q.up,digest(get(root,'closed-'+j)))
  eq(q.rows.length,2)
  for(const r of q.rows){
    const p=get(fd,'seat-'+r.seat)
    const parent=verified(dir,key,m,r.seat,p.arm)
    eq(parent.link,p.link)
    for(const t of r.trials){
      const child=verified(fd,digest(p),m,r.seat,t.label)
      eq(child.one.market,parent.one.market)
      eq(child.receipt.repairs,0)
      eq(divergence(parent.one.data,child.one.data,r.seat),t.offset)
      eq(child.one.data.trace[t.offset],[r.seat,t.round,t.action])
    }
  }
})
