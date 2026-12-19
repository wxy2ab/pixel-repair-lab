import assert from 'node:assert/strict'
import test from 'node:test'
import {constants,setPriority} from 'node:os'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {checked,target,win,stats} from '../scripts/mistvale-evolution-inlet-watchtower-ledger-core.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const m={i:2,terrain:digest('board'),config:{seed:123},seats:[0,1],players:2}
const link=digest('receipt'),trace=[[0,1,{kind:'end'}]],hash=traceHash(trace)
const data={trace,hash,terrain:m.terrain,combat:123,repairs:[],
  result:{commands:[1,0],winner:0,rounds:1,reason:'leaders',losses:[0,1]}}
const item={one:{data},receipt:{repairs:0,n:1,hash},link}
const y={win:true,timeout:false,winner:0,rounds:1,losses:0,actions:1,hash}
const base={win:false}

test('map and seat credit survive repeated discoveries, aliases and different routes',()=>{
  const a=target(m,0,'fixed',base),b=target(m,1,'fixed',base)
  const extra={...m,i:3,terrain:digest('earlier')},c=target(extra,0,'extra',base)
  for(const source of ['coverage','jetty','project','project'])win(a,m,0,y,{source,link})
  win(a,m,0,{...y,hash:digest('new')},{source:'trial',link:digest('trial')})
  win(c,extra,0,{...y,hash:digest('other')},{source:'project',link:digest('extra')})
  const s=stats([a,b,c])
  assert.deepEqual([s.previous,s.watchtower,s.alsoPrevious,s.added,s.solved,s.pending],[1,2,['2/0'],['3/0'],2,1])
  assert.deepEqual([s.maps,s.mapsWithWin,s.mapsWithPending,s.mapsFullySolved,s.proofs,s.traces],[2,2,1,1,5,3])
  assert.equal(stats([a,b]).added.length,0)
})
test('duplicate targets, changed map, wrong seat, timeout and mislabeled winner are rejected',()=>{
  const a=target(m,0,'fixed',base),proof={source:'project',link}
  assert.throws(()=>stats([a,a]))
  assert.throws(()=>stats([a,{...a,i:3}]))
  assert.throws(()=>win(a,{...m,terrain:digest('other')},0,y,proof))
  assert.throws(()=>win(a,m,1,y,proof))
  for(const patch of [{timeout:true},{win:false},{winner:1}])assert.throws(()=>win(a,m,0,{...y,...patch},proof))
  assert.throws(()=>target(m,0,'fixed',y))
})
test('trace and receipt must match a zero-repair SEARCH game',()=>{
  assert.equal(checked(m,0,item,link,y),data)
  assert.throws(()=>checked({...m,config:{seed:0x80000000}},0,item,link,y))
  assert.throws(()=>checked(m,0,item,digest('other'),y))
  assert.throws(()=>checked(m,1,item,link,y))
  for(const mutate of [r=>r.receipt.repairs++,r=>r.one.data.repairs.push(0),r=>r.receipt.n++,
    r=>r.one.data.combat++,r=>r.one.data.trace[0][1]++,r=>r.one.data.result.winner++]){
    const r=structuredClone(item)
    mutate(r)
    assert.throws(()=>checked(m,0,r,link,y))
  }
})
