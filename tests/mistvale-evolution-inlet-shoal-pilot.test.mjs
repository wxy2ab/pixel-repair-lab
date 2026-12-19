import {test} from 'node:test'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {root,schedule,summarize} from '../scripts/mistvale-evolution-inlet-shoal-pilot.mjs'
import {root as mobility,summarize as analyze} from '../scripts/mistvale-evolution-inlet-shoal-mobility.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {native,check} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {artifact} from '../scripts/mistvale-evolution-inlet-grid-snap.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
const eq=assert.deepEqual
test('Stationary options remain available, and each observed attack is counted once per predictor',()=>{
  const summary=get(mobility,'summary'),rows=[]
  for(let j=205;j<=210;j++){
    const p=packed(join(mobility,j+'.json.gz'))
    eq(digest(p),summary.pages[j-205].hash)
    for(const t of p.samples){
      for(const action of t.x.fixed){
        const u=t.x.mobile.find(k=>k.id===action.id&&k.target===action.target)
        assert.ok(!action.move&&u.score>=action.score)
      }
      assert.ok(t.actual.length>=t.after)
      rows.push(t)
    }
  }
  eq(analyze(rows),summary.all)
  const s=summary.all
  eq([s.n,s.attacks,s.fixed.covered,s.mobile.covered],[11092,19478,3677,14848])
  assert.ok(s.mobile.covered<=s.attacks)
})
test('Both precommitted pilots replay in every seat, including abstentions and defeats',()=>{
  const {plan,jobs}=schedule(),key=digest(plan)
  eq(plan,get(root,'plan'))
  eq(jobs.length,12)
  const M=native(),undo=installKnownForts(M)
  const rows=[]
  try{
    for(const {map,j,group} of jobs){
      const d=join(root,String(map.i)),page=get(d,'page')
      eq(page.map(t=>[t.i,t.seat]),map.seats.map(seat=>[map.i,seat]))
      const base=artifact(group,j,'base')
      for(const t of page){
        eq([base.link,terminal(base.one.data,t.seat)],[t.source,t.base])
        for(const a of plan.arms){
          const {one,receipt,link}=verified(d,key,map,t.seat,a)
          eq(check(M,map,one,t.seat),receipt)
          const r=t[a]
          eq([receipt.repairs,one.data.combat,link,terminal(one.data,t.seat)],[0,base.one.data.combat,r.link,r.y])
          const orders=one.orders[t.seat]
          eq(orders.length,r.orders)
          assert.ok(orders.length<=2)
          if(!orders.length){eq(one.data.trace,base.one.data.trace);continue}
          const {round,choice}=r.launch
          const first=orders[0].offset
          eq(one.data.trace.slice(0,first),base.one.data.trace.slice(0,first))
          eq(one.data.trace[first],[t.seat,round,{kind:'move',id:choice.id,x:choice.x,y:choice.y,z:0}])
          if(orders.length===2)eq(one.data.trace[first+1],[t.seat,round,
            {kind:'attack',id:choice.id,target:choice.target,attack:choice.attack}])
          if(a==='screen')assert.ok(choice.cover>0&&choice.loss<=.03)
        }
        rows.push(t)
      }
    }
    eq(get(root,'summary'),{key,hash:digest(rows),stats:summarize(rows)})
  }finally{undo()}
})
