import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {packed,root} from '../scripts/mistvale-evolution-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {clashes,nextClash} from '../scripts/mistvale-evolution-rendezvous-labels.mjs'

function event(offset,round,actor,defender,kind='attack'){
  return {offset,round,actor,defender,kind,
    from:{id:actor+11,x:7,y:6,z:1},to:{id:defender+11,x:6,y:5,z:1}}
}
test('the offset is inclusive, other pairs are ignored and coordinates follow the queried seat',()=>{
  const a=event(12,8,2,0,'skill'),b=event(25,9,1,2)
  const events=[event(4,8,1,2),a,event(17,8,3,1),b]
  assert.deepEqual(nextClash(events,2,12,8),{offset:12,round:8,step:1,
    other:0,own:a.from,foe:a.to,initiated:true,kind:'skill'})
  assert.deepEqual(nextClash(events,2,13,8),{offset:25,round:9,step:1,
    other:1,own:b.to,foe:b.from,initiated:false,kind:'attack'})
  assert.equal(nextClash(events,2,26,9),null)
  assert.equal(nextClash([],2,0,1),null)
})

test('a fifth opportunity includes an earlier seat replying across the natural round boundary',()=>{
  const before=event(101,15,0,2),after=event(102,15,2,3)
  const events=[event(90,14,1,3),before,after]
  assert.equal(nextClash(events,2,50,10).step,5)
  assert.equal(nextClash(events,2,50,10,4),null)
  assert.equal(nextClash(events,2,102,10),null)
  assert.equal(nextClash(events,2,102,10,6).step,6)
  assert.equal(nextClash([event(101,15,1,0)],0,50,10),null)
  assert.equal(nextClash([event(101,14,3,0)],0,50,10).step,5)
})

// A tiny engine fixture with no AI. The only spell is a friendly status.
function sample(){
  const config={seed:135,size:3,races:[0,1,2],fog:'off',limit:2}
  const g=open(config)
  try{
    const combat=g.s.rng=g.s.rng>>>0,terrain=digest(M.mapOf(g.s).tiles),trace=[]
    function issue(a){
      trace.push([g.side,g.s.round,a])
      g.act(a)
    }
    issue({kind:'skill',id:1,target:2,skill:'rally'})
    for(let i=0;i<6;i++)issue({kind:'end'})
    const result=g.result(),seat=1
    assert.equal(result.reason,'timeout')
    return {proof:{row:{config,terrain,seat}},
      base:{combat,terrain,trace,hash:traceHash(trace),result,win:result.winner===seat}}
  }finally{g.dispose()}
}

test('replay rejects altered controls even with a freshly calculated command hash',()=>{
  const source=sample()
  assert.deepEqual(clashes(M,source),[])
  function reject(change,message,rehash=true){
    const record=structuredClone(source)
    change(record.base)
    if(rehash)record.base.hash=traceHash(record.base.trace)
    assert.throws(()=>clashes(M,record),message)
  }
  reject(b=>b.trace.pop(),/Changed control commands/,false)
  reject(b=>b.trace.pop(),/Incomplete control trace/)
  reject(b=>b.trace.push([0,3,{kind:'end'}]),/after terminal/)
  reject(b=>b.trace[0][0]++,/physical seat/)
  reject(b=>b.trace[0][1]++,/round/)
  reject(b=>b.combat++,/combat stream/)
  reject(b=>b.terrain='other',/terrain/)
  reject(b=>b.win=!b.win,/winner/)
  reject(b=>b.result.remnantTurns[0]++,/terminal position/)
})

test('River 7-9 labels physical seats before rotation, including single-target and area attacks',t=>{
  const home=join(root,'training/mistvale/evolution')
  const path=join(home,'river/stage-000007/search/9.json.gz')
  const control=join(home,'reactive/control/games/7-9.json.gz')
  if(!existsSync(path)||!existsSync(control))return t.skip('Missing River training archive')
  const {row,hash}=packed(path),{game:base}=packed(control)
  assert.equal(digest(row),hash)
  assert.equal(base.hash,row.root.hash)
  assert.deepEqual(base.result.remnantTurns,[8,0,1,0])
  const events=clashes(M,{base,proof:{row}})
  assert.equal(events.length,504)
  assert.deepEqual(events[0],{offset:277,round:12,actor:3,defender:0,kind:'attack',
    from:{x:26,y:18,z:0,id:48},to:{x:29,y:17,z:0,id:6}})
  assert.deepEqual(events.filter(e=>e.kind==='skill'),[
    {offset:2298,round:30,actor:1,defender:0,kind:'skill',
      from:{x:17,y:15,z:0,id:204},to:{x:20,y:18,z:0,id:155}},
    {offset:3926,round:51,actor:3,defender:1,kind:'skill',
      from:{x:21,y:6,z:0,id:335},to:{x:21,y:3,z:0,id:314}}
  ])
  assert.equal(base.trace[3926][2].skill,'art_kolan')
  let past=-1
  for(const e of events){
    assert.ok(e.offset>past)
    const [actor,round,a]=base.trace[e.offset]
    assert.notEqual(e.actor,e.defender)
    assert.deepEqual([e.actor,e.round,e.from.id,e.to.id,e.kind],[actor,round,a.id,a.target,a.kind])
    past=e.offset
  }
})
