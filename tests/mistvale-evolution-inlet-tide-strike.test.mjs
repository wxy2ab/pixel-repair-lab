import {test} from 'node:test'
import assert from 'node:assert/strict'
import {constants,setPriority} from 'node:os'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {root,audit,inputs} from '../scripts/mistvale-evolution-inlet-tide-strike.mjs'
import {early} from '../scripts/mistvale-evolution-inlet-tide-strike-early-policy.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {difference} from '../scripts/mistvale-evolution-inlet-pending-wave.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual
const {plan,ref}=inputs(),{map,seat}=plan,key=digest(plan)
const getGame=arm=>verified(root,key,map,seat,arm)
test('Pinned failed parent and both branches reproduce all native command events',()=>{
  const seal=get(root,'summary'),control=get(root,'control')
  eq(digest(seal),'237d9f944bee8dc6b3a7225c57929efb58ca5037ae69233382b844817ebdbd26')
  eq([key,digest(control),get(root,'plan')],[seal.key,seal.control,plan])
  const M=native(),undo=installKnownForts(M)
  try{
    eq(audit(M,map,ref.one),control)
    eq(control.charges[0].ids,[9])
    eq(control.hits.map(t=>t.after),[30,18,10])
    eq(control.changes.slice(3),[[7,97,'end',10,15],[8,103,'levelHero',15,16],[8,128,'end',16,21]])
    for(const [index,arm] of seal.arms.entries()){
      const row=get(root,arm),{one,link,receipt}=getGame(arm)
      eq([digest(row),row.link,row.y,row.audit,row.diff],[seal.rows[index],link,terminal(one.data,seat),
        audit(M,map,one),difference(one.data.trace,ref.one.data.trace)])
      eq([receipt.n,receipt.repairs,receipt.hash],[row.y.actions,0,row.y.hash])
      eq(row.edits,one.orders[seat].filter(t=>t.stage==='command/concert'))
      eq(row.confirmed,arm==='depart')
    }
    eq(get(root,'pair').audit.charges[0].ids,[9,14])
    eq(get(root,'pair').audit.hits.map(t=>t.after),[30,12,4])
    eq(get(root,'depart').audit.charges[0].ids,[9,14,17])
    eq(get(root,'depart').audit.hits.map(t=>t.after),[30,12,0])
  }finally{undo()}
})
test('Only the position of Surge changes before the decisive shot',()=>{
  const before=ref.one.data.trace,after=getGame('depart').one.data.trace
  eq(after.length,94)
  const expected=before.slice(0,94)
  expected.splice(81,0,...expected.splice(87,1))
  eq(after,expected)
  eq(after[81],[1,7,{kind:'order',order:'charge',id:9}])
  const control=get(root,'control'),win=get(root,'depart')
  eq([win.y.winner,win.y.rounds,win.y.losses,win.audit.result.lordHP],[1,7,2,[0,46]])
  for(const [j,t] of win.audit.hits.entries()){
    const p=control.hits[j]
    eq([t.id,t.cell,t.chance,t.damage.map(Boolean)],
      [p.id,p.cell,p.chance.slice(0,t.chance.length),p.damage.slice(0,t.damage.length).map(Boolean)])
  }
})
test('Public policy rediscovers the opportunity without modifying the view',()=>{
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),g=open(map.config)
  try{
    for(const [k,r,a] of ref.one.data.trace.slice(0,81)){
      eq([g.side,g.s.round],[k,r]);assert.ok(g.act(a))
    }
    const v=g.view()
    v.config.seed=0
    const before=digest(v)
    const inspect=mask.wrap(w=>({next:()=>early(M,w)}))
    const e=inspect(v).next(v)
    eq(digest(v),before)
    eq([e.target,e.hp,e.ids,e.action],['lord',48,[9,14,17],getGame('depart').one.data.trace[81][2]])
    assert.ok(g.act(e.action))
    const after=g.view()
    after.config.seed=0
    eq(inspect(after).next(after),undefined)
  }finally{g.dispose();mask.close();undo()}
})
