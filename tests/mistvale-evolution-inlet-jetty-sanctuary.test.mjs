import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {get,digest,home} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {shelter} from '../scripts/mistvale-evolution-inlet-jetty-sanctuary.mjs'
import {vanguard} from '../scripts/mistvale-evolution-inlet-jetty-sanctuary-vanguard.mjs'
import {response} from '../scripts/mistvale-evolution-inlet-jetty-sanctuary-response.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual
const seatCases=[[7608,1],[7779,1],[7818,0],[7875,1],[8301,1]]
const root='jetty-sanctuary'
const panels={
  '':['52156db633c94b37b3d7322d7d002ce69afd43b7fc89b2637ac29bdd095c71d5',[[8301,'refuge',9]]],
  '-vanguard':['d89bc847d0c29d1d53bf6afc97088162aae57ba4e92da4f4942fc0be4d761068',[[8301,'refuge',9]]],
  '-response':['56ec2f7e3fe6f92dfb9ddae1127eb29f3758a7de1838c2ee803cb7ab2593719a',
    [[7608,'refuge',8],[7779,'ring',8],[7779,'refuge',9],[8301,'refuge',9]]]
}
const wind=join(home,'jetty-wind-audit','d6489cb634b39f110b4beb959ab791ff9b8b1e787ba83a0ebd4f812681c5166c')
test('the five diagnosed early defeats used multiple refills interleaved with movement',
  {skip:!existsSync(join(wind,'rows.json'))},()=>{
    const rows=get(wind,'rows')
    eq(digest(rows),get(wind,'summary').hash)
    const fast=rows.filter(t=>t.death?.round<=10).sort((a,b)=>a.i-b.i)
    eq(fast.map(t=>[t.i,t.seat]),seatCases)
    for(const t of fast){
      eq(t.adjacent,0)
      eq(t.firstAny.round,t.death.round)
      const last=t.turns.at(-1)
      assert.ok(last.winds.length>=2)
      assert.ok(last.attacks.some(h=>h.refills>=2))
      eq(last.view.walls,0)
      eq(last.view.gear,null)
    }
  })
test('unknown tactics are rejected, and unrelated scenarios retain the original controller',()=>{
  for(const make of [shelter,vanguard,response]){
    assert.throws(()=>make('typo'))
    for(const style of ['ring','refuge']){
      const v={config:{sides:2,victory:'eliminate'},units:[],round:7}
      const base=()=>({next(){return {kind:'end'}}})
      eq(make(style)({},null,base,()=>{})(v).next(v),{kind:'end'})
    }
  }
})
for(const [suffix,[key,wins]] of Object.entries(panels)){
  const dir=join(home,root+suffix,key)
  test(root+suffix+' retains all ten physical traces, including failures',
    {skip:!existsSync(join(dir,'summary.json'))},()=>{
      const plan=get(dir,'plan'),rows=get(dir,'rows'),summary=get(dir,'summary')
      eq([plan.split,digest(plan),summary.key,digest(rows),rows.length],['search',key,key,summary.rows,10])
      eq(plan.cases.map(t=>[t.map.i,t.seat]),seatCases)
      eq(rows.filter(r=>r.y.win).map(t=>[t.i,t.arm,t.y.rounds]),wins)
      for(const q of plan.cases){
        const d=join(home,'variety','07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc',String(q.map.i))
        const origin=verified(d,q.key,q.map,null,'base')
        eq(origin.link,q.link)
        const alternatives=rows.filter(r=>r.i===q.map.i)
        eq(alternatives.map(r=>r.arm),['ring','refuge'])
        for(const r of alternatives){
          const {one,link,receipt}=verified(dir,key,q.map,q.seat,r.arm)
          eq(link,r.link)
          eq([one.data.repairs,receipt.hash,one.data.combat],[[],one.data.hash,origin.one.data.combat])
          eq(terminal(one.data,q.seat),r.y)
          eq(terminal(origin.one.data,q.seat),r.base)
          eq(one.data.trace.slice(0,r.k),origin.one.data.trace.slice(0,r.k))
          eq(r.orders,one.orders[q.seat])
          for(const t of r.orders)eq(one.data.trace[t.offset],[q.seat,t.round,t.action])
          if(suffix==='-response'&&r.y.win&&[7608,7779].includes(r.i)){
            const refill=one.data.trace.filter(([s,round,a])=>s===q.seat&&a.item==='tailwind'&&a.kind==='use')
            assert.ok(refill.filter(t=>t[1]===8).length>=2)
            eq(r.winds,[])
          }
        }
      }
    })
}
