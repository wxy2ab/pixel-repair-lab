import test from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {core} from '../scripts/mistvale-evolution-campaign-trials.mjs'
import {frozen} from '../scripts/mistvale-evolution-maneuver-intent-fit.mjs'
import {trainingBoards} from '../scripts/mistvale-evolution-routing-boards.mjs'
import {acceptance,integrity,game,paired,replay} from '../scripts/mistvale-evolution-relief-eval-engine.mjs'
import {selection,evaluate} from '../scripts/mistvale-evolution-relief-eval.mjs'

test('armed can keep the same first command and still requires a complete trial',()=>{
  const attack={kind:'attack',id:3,target:4,attack:0},guard={kind:'move',id:1,x:3,y:4,z:0}
  const d={offset:1,round:5,pick:{prior:attack,fire:attack,attack,guard},price:{armed:true},mode:'joint'}
  const base={calls:[d,null],orders:[[{offset:1,stage:'exchange'}],[]],
    data:{combat:42,terrain:'land',repairs:[],trace:[[1,4,{kind:'end'}],[0,5,attack],[0,5,{kind:'end'}]]}}
  const branch=structuredClone(base)
  branch.data.trace[2]=[0,5,guard]
  branch.orders[0]=[{offset:1,stage:'fire'},{offset:2,stage:'cover'}]
  paired(base,branch,0)
  assert.throws(()=>paired(base,null,0))
  for(const mutate of [
    x=>x.calls[0].price.armed=false,
    x=>x.data.trace[0][2]={kind:'move'},
    x=>x.data.trace[2][2]={...guard,y:9},
    x=>x.data.combat=0,
    x=>x.orders[0][1].offset=3
  ]){
    const bad=structuredClone(branch)
    mutate(bad)
    assert.throws(()=>paired(base,bad,0))
  }
  assert.equal(acceptance(null),false)
  assert.equal(acceptance({mode:false,price:null}),false)
  assert.equal(acceptance({mode:false,price:{armed:false,net:true}}),false)
  assert.throws(()=>acceptance({mode:'joint',price:{armed:false}}))
})

test('winner changes, timeout transitions, repairs and predetermined first maps require both reruns',()=>{
  const rows=[0,1,2,3].map(seat=>({seat,repairs:[0,0],results:{
    staged:{winner:2,timeout:false},armed:{winner:2,timeout:false}}}))
  assert.deepEqual(selection(rows,false),{parent:false,seats:[]})
  rows[0].results.armed.winner=0
  rows[1].repairs[1]=1
  rows[2].results.armed.timeout=true
  assert.deepEqual(selection(rows,false),{parent:true,seats:[0,1,2]})
  assert.deepEqual(selection(rows,true),{parent:true,seats:[0,1,2,3]})
})

test('report counts whole rotations, including no-op seats and timeouts',()=>{
  const rows=[]
  for(const index of [47,48])for(let j=0;j<36;j++){
    const players=j%3+2,i=index*36+j
    for(let seat=0;seat<players;seat++){
      const staged={win:!seat,timeout:false,hash:'base-'+i},change=j===0&&seat===1
      const armed=change?{win:false,timeout:true,hash:'other-'+i}:staged
      rows.push({index,i,seat,players,terrain:digest(String(i)),decision:change,trial:change,cover:false,results:{staged,armed}})
    }
  }
  const result=evaluate(rows,'test')
  assert.equal(result.all.all.maps,72)
  assert.equal(result.all.all.games,216)
  assert.equal(result.all.all.arms.armed.timeouts,2)
  assert.equal(result.reused,214)
  assert.equal(result.physical,74)
  assert.throws(()=>evaluate(rows.slice(1),'test'))
  assert.throws(()=>evaluate(rows.with(1,rows[0]),'test'))
})

test('real training board, short native game, every no-op seat matched from scratch',()=>{
  const M=runtime(),undo=installKnownForts(M)
  try{
    const raw=trainingBoards(12,{worker:true}),{row}=raw.load(raw.tasks[0])
    const map={config:{...row.config,limit:2},terrain:row.terrain}
    const db={policy:core().shared,model:{intent:frozen().model.x,rule:'armed'}}
    const base=game(M,db,map)
    integrity(map,base)
    assert.ok(base.data.trace.length)
    const evidence=replay(M,db.model,map,base)
    assert.ok(evidence.windows.every(t=>t.turns&&t.calls&&!t.custom))
    for(const [k,d] of base.calls.entries()){
      assert.equal(d,null)
      paired(base,null,k)
      assert.equal(digest(game(M,db,map,k)),digest(base))
    }
    const corrupt=structuredClone(base)
    corrupt.data.trace[0][1]++
    assert.throws(()=>replay(M,db.model,map,corrupt))
    const stale=structuredClone(base)
    stale.data.result.losses[0]++
    assert.throws(()=>replay(M,db.model,map,stale))
  }finally{undo()}
})
