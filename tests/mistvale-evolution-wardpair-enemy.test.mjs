import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {project,difference} from '../scripts/mistvale-evolution-wardpair-enemy.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {input} from '../scripts/mistvale-evolution-council-games.mjs'
import {setup} from '../scripts/mistvale-evolution-wardpair-games.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'

test('only enemy projections with the live alias detach, with no seed access and no persistent hook',()=>{
  const v={config:{fog:'off',get seed(){throw Error('seed read')}},side:0,ffaId:1,
    units:[{side:0,id:4},{side:2,id:8,mp:5}]}
  const view={...v,side:2}
  const seen=[],events=[]
  const M={moves(s,id,safe){seen.push({s,id,safe});return [1,2]}}
  const old=M.moves
  project(M,v,()=>{
    M.moves(v,4,true)
    M.moves(view,4,true)
    const detached={...view,config:{fog:'off'}}
    M.moves(detached,8,true)
    M.moves(view,8,false)
    assert.equal(seen[0].s,v)
    assert.equal(seen[1].s,view)
    assert.equal(seen[2].s,detached)
    assert.notEqual(seen[3].s.config,v.config)
    assert.equal(seen[3].s.units,view.units)
    assert.equal(seen[3].safe,false)
  },e=>events.push(e))
  assert.equal(events.length,1)
  assert.equal(events[0].reachable,2)
  assert.equal(M.moves,old)
  assert.throws(()=>project(M,v,()=>{throw Error('abort')}),/abort/)
  assert.equal(M.moves,old)
  assert.throws(()=>project(M,{...v,fog:{}},()=>{}),/clear/)
  assert.throws(()=>project(M,view,()=>{}),/clear/)
})
test('a difference must follow a forecast on our own seat with identical opening and combat stream',()=>{
  const original={terrain:1,combat:2,hash:'a',trace:[[1,1,{}],[0,1,{}],[1,2,{}],[0,2,{id:9}]]}
  const game={...original,hash:'b',trace:[...original.trace.slice(0,3),[0,2,{id:11}]]}
  assert.equal(difference(original,original,0,[]),null)
  assert.equal(difference(original,game,0,[{own:1}]).offset,3)
  assert.throws(()=>difference(original,game,1,[{own:0}]))
  assert.throws(()=>difference(original,game,0,[{own:2}]))
  assert.throws(()=>difference(original,{...game,combat:3},0,[{own:0}]))
})
test('1188/1, order 281 reproduces enemy movement alias and repairs the planning call only',()=>{
  const db=setup(33),t=db.tasks.find(t=>t.i===1188&&t.seat===1)
  const {proof,env}=input()(t)
  const {request,game,link}=packed(join(db.dir,'pair','1188-1.json.gz'))
  assert.equal(request,digest([db.key,t,proof,env.config.policy,'pair']))
  assert.equal(link,digest([request,game]))
  assert.deepEqual(game.data.trace[281],[1,7,{kind:'order',id:9,order:'ward'}])
  const M=runtime(),undo=installKnownForts(M),g=open(proof.row.config)
  try{
    for(const [seat,round,action] of game.data.trace.slice(0,281)){
      assert.equal(g.side,seat)
      assert.equal(g.s.round,round)
      assert.ok(g.act(action))
    }
    const v=g.view()
    v.config.seed=0
    const foe=v.units.find(u=>u.id===5)
    assert.equal(foe.mp,0)
    const actor={...foe,mp:M.stats(foe).mp,acted:false}
    const assumed={...v,side:actor.side,units:v.units.map(u=>u===foe?actor:u)}
    const paths=()=>M.moves(assumed,actor.id,true)
    assert.equal(paths().length,0)
    const projected=project(M,v,paths)
    assert.equal(projected.length,117)
    assert.deepEqual(projected,M.moves({...assumed,config:{...v.config}},actor.id,true))
    assert.equal(paths().length,0)
    assert.equal(foe.mp,0)
  }finally{g.dispose();undo()}
})
