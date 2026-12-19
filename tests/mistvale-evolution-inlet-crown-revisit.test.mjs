import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {strict} from '../scripts/mistvale-evolution-inlet-contact-model.mjs'
import {root,setup,compose,prioritize,strongest,summarize} from '../scripts/mistvale-evolution-inlet-crown-revisit.mjs'

test('selection covers ten existing policies on every capped duel seat, even when all lost',()=>{
  const {plan}=setup()
  assert.deepEqual(get(root,'plan'),plan)
  assert.equal(plan.plans.length,32)
  assert.equal(plan.plans.filter(t=>t.start.y.win).length,28)
  for(const {items,start} of plan.plans){
    assert.equal(items.length,10)
    assert.deepEqual(start,strongest(items))
    assert.ok(!items.some(t=>strict(start.y,t.y)))
    if(!start.y.win)assert.equal(start.name,'base')
  }
  const t=plan.plans.find(t=>t.i===7335&&t.seat===0)
  assert.deepEqual([t.start.name,t.start.y.rounds,t.start.y.losses],['direct',10,1])
})
test('each round has at most one override and a failed round does not discard other executions',()=>{
  const direct={name:'direct',round:8},later={name:'direct',round:10}
  const b={name:'brace',round:7,mark:{choice:{score:9}}}
  assert.throws(()=>compose('leaders/limited/2','base',[direct,direct]))
  assert.deepEqual(prioritize([direct,later,b]),[direct,b,later])
})
test('all completed attempts keep a verified parent and only strict improvements can become parents',()=>{
  const {jobs,key}=setup(),rows=[]
  for(const [k,{spec,map}] of jobs.entries()){
    const {i,seat,start}=spec,dir=join(root,String(i))
    if(!existsSync(join(root,'done-'+(k+1)+'.json')))break
    const r=get(dir,'seat-'+seat)
    assert.deepEqual(get(root,'done-'+(k+1)),{i,seat,key,hash:digest(r)})
    let {link,y}=start
    const steps=start.steps.slice()
    for(const t of r.attempts){
      const item=verified(dir,key,map,seat,t.arm)
      assert.deepEqual([t.parent,t.before,t.link,t.y,t.accepted],[link,y,item.link,terminal(item.one.data,seat),strict(y,t.y)])
      assert.ok((steps.at(-1)?.round??0)<t.next.round)
      assert.deepEqual([t.diff.offset,t.diff.now[0],item.one.data.repairs],[t.offset,seat,[]])
      if(t.accepted){
        link=t.link;y=t.y
        steps.push(t.next)
      }
    }
    assert.deepEqual([r.link,r.best,r.steps],[link,y,steps])
    rows.push(r)
  }
  assert.ok(rows.length>=2)
  const old=rows.find(t=>t.i===7335&&t.seat===1)
  assert.equal(old.attempts.length,5)
  assert.ok(old.attempts.every(t=>!t.y.win))
  assert.equal(old.best.win,true)
  assert.equal(summarize(rows).harmed,0)
  if(rows.length===32&&existsSync(join(root,'summary.json')))
    assert.deepEqual(get(root,'summary'),{key,rows:digest(rows),stats:summarize(rows)})
})

import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {runOne} from '../scripts/mistvale-evolution-tideline-base.mjs'
import {root as delay} from '../scripts/mistvale-evolution-inlet-crown-delay.mjs'

test('7320/1 repeats an archived improvement and preserves the first intervention under full redecision',()=>{
  const {jobs,key}=setup(),{map,spec}=jobs.find(t=>t.map.i===7320&&t.spec.seat===1)
  const dir=join(root,'7320'),r=get(dir,'seat-1'),prior=get(join(delay,'7320'),'seat-1')
  const stats=y=>[y.win,y.rounds,y.losses]
  assert.deepEqual([prior.base,r.start.y,r.best].map(stats),[[true,14,11],[true,13,7],[true,12,7]])
  assert.deepEqual(r.steps,[{name:'direct',round:9},{name:'rush',round:12}])
  const parent=verified(join(delay,'7320'),digest(get(delay,'plan')),map,1,'direct')
  assert.equal(parent.link,r.start.link)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const play=compose('leaders/limited/2',spec.start.opening,r.steps)
    const item=runOne(M,mask,map,1,'pass3',dir,key,play,true,true)
    assert.equal(item.link,r.link)
    const offset=r.attempts[2].offset
    assert.equal(offset,374)
    assert.deepEqual(item.one.data.trace.slice(0,offset),parent.one.data.trace.slice(0,offset))
    assert.deepEqual(item.one.observations.map(t=>t.value.round),[9,12])
    assert.deepEqual(item.one.data.repairs,[])
  }finally{mask.close();undo()}
})

test('7320/0 after improving the opening, a losing continuation keeps the accepted parent',()=>{
  const r=get(join(root,'7320'),'seat-0'),best=r.attempts[3],follow=r.attempts[4]
  assert.deepEqual([r.start.name,r.start.y.rounds,r.start.y.losses],['caravan',25,36])
  assert.deepEqual([best.accepted,best.y.rounds,best.y.losses],[true,21,26])
  assert.deepEqual([follow.parent,follow.accepted,follow.y.win,r.link],[best.link,false,false,best.link])
})
