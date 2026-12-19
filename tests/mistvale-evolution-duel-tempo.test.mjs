import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {packed,root} from '../scripts/mistvale-evolution-jobs.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {tempo} from '../scripts/mistvale-evolution-duel-tempo.mjs'

const M=runtime(),portable=runInNewContext('('+tempo.toString()+')')
const strict={seed:135,size:3,races:[0,1],fog:'all',victory:'leaders',mode:'war',
  townLimits:{actions:1,trade:1,craft:1}}
function game(t,config=strict){
  t.after(installKnownForts(M))
  const g=open(config)
  t.after(()=>g.dispose())
  return g
}
function turn(g,policy=tempo,style='early'){
  const side=g.side,start=g.view(),before=structuredClone(start)
  const driver=policy(M,start,style),out=[]
  assert.ok(driver)
  assert.deepEqual(start,before)
  while(g.s.phase==='playing'&&g.side===side){
    const v=g.view(),a=driver.next(v)
    if(!a){
      assert.equal(driver.next(v),null)
      break
    }
    assert.notEqual(a.kind,'end')
    assert.ok(out.length<112)
    if(a.kind==='attack'){
      const s=M.v4Visible(v),target=s.units.find(u=>u.id===a.target)
      assert.equal(target.type,'leader')
      assert.ok(!s.fog||M.explored(s,target))
      assert.ok(M.preview(s,a.id,a.target,a.attack))
    }
    g.act(a)
    out.push(structuredClone(a))
  }
  assert.equal(g.s.round,start.round)
  return out
}

test('the two styles require different public stocks and stop at a changed turn',t=>{
  const g=game(t)
  assert.equal(tempo(M,g.view()),null)
  g.s.bag.tailwind=3
  const v=g.view()
  assert.equal(tempo(M,v),null)
  assert.throws(()=>tempo(M,v,'other'),/style/)
  const fast=tempo(M,v,'rush')
  assert.ok(fast)
  assert.equal(fast.next({...v,round:v.round+1}),null)
  assert.equal(fast.next(v),null)
  assert.equal(tempo(M,{...v,side:1},'rush'),null)
  assert.ok(turn(g,tempo,'rush').some(a=>a.item==='tailwind'))
})

test('no intervention in elimination games even with supplies',t=>{
  const g=game(t,{...strict,victory:'eliminate'})
  g.s.bag.tailwind=5
  assert.equal(tempo(M,g.view(),'rush'),null)
})

test('a complete fog turn spends group refills, uses one order and matches the offline function',t=>{
  function play(policy){
    const g=game(t)
    g.s.bag.tailwind=4
    g.s.commands[0].points=5
    const actions=turn(g,policy)
    const refills=actions.filter(a=>a.item==='tailwind')
    assert.ok(refills.length>=2)
    assert.equal(refills.length+(g.s.bag.tailwind??0),4)
    assert.deepEqual(actions.filter(a=>a.kind==='order').map(a=>a.order),['charge'])
    assert.ok(actions.some(a=>a.kind==='attack'))
    return actions
  }
  assert.deepEqual(play(tempo),play(portable))
})

test('a single ranged unit can use multiple movement refills and fire again after a horn',t=>{
  const g=game(t,{...strict,races:[0,1,2],townLimits:{}})
  Object.assign(g.s.bag,{elixir:7,skyhorn:2})
  g.s.commands[0].points=5
  const actions=turn(g),dew=actions.filter(a=>a.item==='elixir')
  assert.ok(dew.length>=2)
  assert.equal(new Set(dew.map(a=>a.id)).size,1)
  const i=actions.findIndex(a=>a.item==='skyhorn')
  assert.ok(i>0)
  for(const j of [i-1,i+1]){
    assert.equal(actions[j].kind,'attack')
    assert.equal(actions[j].id,actions[i].id)
  }
})

for(const [stage,i,offset,supply] of [[1,64,88,'tailwind'],[2,13,241,'elixir']]){
  test('River '+stage+'-'+i+' starts one turn before defeat and legally reaches an enemy leader',t=>{
    const path=join(root,'training/mistvale/evolution/river/stage-00000'+stage+'/search/'+i+'.json.gz')
    if(!existsSync(path))return t.skip('Missing River training archive')
    const {row,hash}=packed(path)
    assert.equal(digest(row),hash)
    assert.equal(traceHash(row.trace),row.root.hash)
    const g=game(t,row.config)
    for(const [seat,round,action] of row.trace.slice(0,offset)){
      assert.equal(g.side,seat)
      assert.equal(g.s.round,round)
      g.act(action)
    }
    assert.equal(g.side,row.seat)
    assert.ok(!row.trace.some(([seat,,a])=>seat===row.seat&&a.kind==='attack'))
    const actions=turn(g)
    assert.ok(actions.some(a=>a.op==='craft'&&a.type===supply))
    assert.ok(actions.some(a=>a.item===supply))
    assert.ok(actions.some(a=>a.kind==='attack'))
  })
}
