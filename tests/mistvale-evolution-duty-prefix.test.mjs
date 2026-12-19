import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {dir as source} from '../scripts/mistvale-evolution-duel-pursuit.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {cuts,dir,limited,inspect,run} from '../scripts/mistvale-evolution-duty-prefix.mjs'

const move=(id,x)=>({kind:'move',id,x,y:4,z:0})
const rear=move(4,3),guard=move(7,4),end={kind:'end'}
const shot={kind:'attack',id:4,target:9,attack:0}
const events=[
  {offset:0,round:2,stage:'rear',action:rear},
  {offset:1,round:2,stage:'guard',action:guard},
  {offset:5,round:3,stage:'fire',action:shot}
]

test('every k is evaluated once even if full, first turn and first shot coincide',()=>{
  assert.deepEqual(cuts(events),[
    {k:0,labels:['control']},{k:1,labels:['one']},
    {k:2,labels:['two','firstTurn']},{k:3,labels:['firstAttack','fire','full']}
  ])
  assert.deepEqual(cuts(events.slice(0,1))[1],{k:1,labels:['one','firstTurn','full']})
  const stages=cuts([events[0],{...events[1],stage:'counterpress'},events[2]])
  assert.ok(stages[2].labels.includes('firstAttack'))
  assert.deepEqual(stages[3].labels,['fire','full'])
  assert.throws(()=>cuts([events[1],events[0]]))
  assert.throws(()=>cuts([]))
})

test('mid-pair cutoff starts a fresh original cursor on the changed board and stays original',()=>{
  const emitted=[],opened=[],calls=[]
  const ctx={
    notify:e=>emitted.push(e),
    fallback(v,choose){
      assert.equal(choose('edit-axis',[]),0)
      opened.push(v)
      let i=0
      return {next:()=>i++?end:move(5,v.x+1)}
    }
  }
  const start=(M,c,model,mode)=>{
    assert.equal(mode,'first')
    return v=>{
      calls.push(v.round)
      if(v.round===1)return c.fallback(v)
      let i=0
      return {next(){
        const e=events[i++]
        c.notify(e)
        return e.action
      }}
    }
  }
  const play=limited(null,ctx,null,1,start)
  const initial={round:1,x:1},before={round:2,x:2},after={round:2,x:3},later={round:3,x:5}
  assert.deepEqual(play(initial).next(),move(5,2))
  const driver=play(before)
  assert.equal(driver.next(),rear)
  assert.deepEqual(driver.next(after),move(5,4))
  assert.equal(driver.next({...after,x:4}),end)
  assert.deepEqual(play(later).next(),move(5,6))
  assert.deepEqual(calls,[1,2])
  assert.deepEqual(opened,[initial,after,later])
  assert.deepEqual(emitted,events.slice(0,1))
  const zero=limited(null,ctx,null,0,()=>assert.fail('zero budget consulted the duty player'))
  assert.deepEqual(zero(before).next(),move(5,3))
  assert.throws(()=>limited(null,ctx,null,-1,start))
  assert.throws(()=>limited(null,ctx,null,.5,start))
})

function game(trace,notes,winner){
  const commands=[0,0]
  for(const [seat] of trace)commands[seat]++
  return {combat:17,terrain:'training',trace,events:notes,hash:traceHash(trace),
    result:{winner,commands,reason:'eliminate',rounds:3,losses:[1,2]}}
}
const path=[[0,2,rear],[0,2,guard],[0,2,end],[1,2,move(9,6)],[1,2,end],[0,3,shot]]
const full=game(path,events,0)
const record={base:game([[0,2,end],[1,2,end]],[],1),proof:{row:{seat:0}}}

test('an unchanged first omitted order does not imply the prefix was extended',()=>{
  const data=game([...path.slice(0,3),[1,2,move(9,8)],[1,2,end]],events.slice(0,1),1)
  const r=inspect(record,full,data,1)
  assert.equal(r.required,1)
  assert.equal(r.same,3)
  assert.equal(r.branch.offset,3)
  assert.equal(r.result.win,false)
  assert.equal(inspect(record,full,record.base,0).result.win,false)
  const complete=inspect(record,full,structuredClone(full),3)
  assert.equal(complete.branch,null)
  assert.equal(complete.result.win,true)
})

test('validate all intervening opponents and orders, not just the two recorded moves',()=>{
  const changed=game([...path.slice(0,3),[1,2,move(9,8)],[1,2,end]],events.slice(0,2),1)
  assert.throws(()=>inspect(record,full,changed,2),/Prefix diverged/)
  const shorter=game(path.slice(0,3),events.slice(0,2),1)
  assert.throws(()=>inspect(record,full,shorter,2),/Prefix diverged/)
  const valid=game([...path.slice(0,5),[0,3,end]],events.slice(0,2),1)
  assert.equal(inspect(record,full,valid,2).required,5)
  assert.throws(()=>inspect(record,full,valid,1),/Duty events changed/)
  assert.throws(()=>inspect(record,full,{...valid,combat:99},2))
  const forged=structuredClone(full)
  forged.result.winner=1
  assert.throws(()=>inspect(record,full,forged,3),/Full player drift/)
})

test('invalid thread budgets fail before opening a training book',async()=>{
  for(const threads of [0,3,1.5])await assert.rejects(run({threads}))
})

// Offline diagnostic only. Reapply the archived commands, never exposing
// randomness to either player. One action may consume more than one draw.
test('winning one-order extensions change which exchange consumes the random stream',t=>{
  const roots=join(source,'roots.json.gz'),receipt=join(dir,'summary.json')
  if(!existsSync(roots)||!existsSync(receipt))return t.skip('Missing optional prefix archive')
  const db=packed(roots),summary=read(receipt),rows=read(join(dir,'rows.json'))
  assert.equal(digest(rows),summary.rows)
  function draws({id,k,link}){
    const {data}=packed(join(dir,'games',id+'-'+k+'.json.gz'))
    assert.equal(digest([digest([summary.plan,id,k]),data]),link)
    const g=open(db.rows.find(t=>t.id===id).proof.row.config)
    const events=[]
    try{
      const s=g.s
      assert.equal(s.rng=s.rng>>>0,data.combat)
      let remnant=false
      for(const [seat,round,a] of data.trace){
        assert.equal(g.side,seat)
        assert.equal(s.round,round)
        if(!remnant&&!s.units.some(u=>!u.side&&u.type==='leader')){
          remnant=true
          g.remnantTurns[seat]++
        }
        const before=s.rng>>>0
        g.act(a)
        if(a.kind==='end'||g.side!==seat)remnant=false
        if(before!==(s.rng>>>0))events.push({seat,round,a,after:s.rng>>>0})
      }
      assert.deepEqual(g.result(),data.result)
      return events
    }finally{g.dispose()}
  }
  const contrasts=[]
  for(const right of rows.filter(r=>r.result.win)){
    const {id,k}=right,left=rows.find(r=>r.id===id&&r.k===k-1)
    if(left.result.win)continue
    const a=draws(left),b=draws(right)
    let j=0
    while(j<a.length&&j<b.length&&digest(a[j])===digest(b[j]))j++
    assert.equal(a[j]?.a.kind,'attack')
    assert.equal(b[j]?.a.kind,'attack')
    assert.notDeepEqual([a[j].a.id,a[j].a.target],[b[j].a.id,b[j].a.target])
    contrasts.push({id,k,sameEarlierEvents:j,shifted:a[j].after!==b[j].after})
  }
  assert.equal(contrasts.length,6)
  assert.equal(contrasts.filter(t=>t.shifted).length,4)
  t.diagnostic(JSON.stringify(contrasts))
})
