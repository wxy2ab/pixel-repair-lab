import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {packed,root} from '../scripts/mistvale-evolution-jobs.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {position} from '../scripts/mistvale-evolution-horizon-position.mjs'

const unit=(type,x,y,side=0,id=9)=>({id,type,x,y,side,hp:32,mp:5,branch:0})
const move=(x,y)=>({kind:'move',id:2,x,y,z:0})
const scene=(tiles,a,b,...units)=>({phase:'playing',side:0,map:{tiles,w:tiles[0].length,h:tiles.length},moves:[a,b],units})
const show=(s,t)=>!s.fog||s.fog[0][t.y*s.map.w+t.x]==='0'
const denied=()=>assert.fail('Private state or unknown terrain read')
const engine={...M,v4Visible:s=>({...s,units:s.units.filter(t=>!t.side||show(s,t))}),
  moves:(s,id,avoid)=>{assert.equal(id,2);assert.equal(avoid,false);return s.moves},
  defensePreview:()=>null,mapOf:s=>s.map,explored:show,act:denied,preview:denied,terrainInfo:denied}
const lane=()=>scene(['wwwwwww','...b...','ww.wwww'],move(2,2),move(3,1),
  unit('infantry',2,1,0,2),unit('archer',1,1),unit('infantry',5,1,1))
const arch=()=>scene(['.....','.....','.....','.....','..h..','.....'],move(1,2),move(2,4),
  unit('archer',1,4,0,2),unit('infantry',2,3),unit('archer',2,1,1))

test('hold favors a bridge on the shortest land routes, without assuming hidden obstacles',()=>{
  const s=lane(),a=s.moves[0]
  const {action,features:{before,after}}=position(engine,s,a,'hold')
  assert.deepEqual(action,s.moves[1])
  assert.equal(after.choke,true)
  assert.ok(after.intercept>before.intercept)
  s.fog=['111111100000000000000']
  s.map.tiles[0]=new Proxy([],{get:denied})
  assert.equal(position(engine,s,a,'hold'),null)
})

test('support keeps a shot while moving a bow onto high ground behind a physical screen',()=>{
  const s=arch(),a=s.moves[0],snapshot=structuredClone(s)
  const {action,features:{before,after,gain}}=position(engine,s,a,'support')
  assert.deepEqual(action,s.moves[1])
  assert.equal(after.screened,1)
  assert.equal(before.screened,0)
  assert.ok(after.attack>before.attack&&after.exposure<before.exposure)
  assert.equal(gain,after.score-before.score)
  assert.deepEqual(s,snapshot)
  assert.equal(position(engine,s,action,'support'),null)
  s.units.splice(1,1)
  assert.equal(position(engine,s,a,'support'),null)
})

test('skip private state, unseen units, unexplored route segments and hostile forts',()=>{
  const s=arch(),a=s.moves[0],expected=position(engine,s,a,'support')
  const hidden=unit('archer',0,0,1)
  Object.defineProperty(hidden,'hp',{get:denied})
  s.units.push(hidden)
  for(const k of ['seed','rng','seat','config'])Object.defineProperty(s,k,{get:denied})
  s.fog=['1'+'0'.repeat(29)]
  s.map.tiles[0]=['.','.','.','.','.']
  Object.defineProperty(s.map.tiles[0],0,{get:denied})
  assert.deepEqual(position(engine,s,a,'support'),expected)
  const protectedEngine={...engine,defensePreview:(_s,_u,p)=>p.y===4?{damage:4}:null}
  assert.equal(position(protectedEngine,s,a,'support'),null)
  s.moves[1].path=[{x:0,y:0}]
  assert.equal(position(engine,s,a,'support'),null)
})

test('only a legal friendly move by a ready nonleader can be replaced',()=>{
  for(const patch of [{type:'leader'},{side:1},{hp:0},{acted:true},{mp:0},{guard:true},{transport:'ship'}]){
    const s=arch()
    Object.assign(s.units[0],patch)
    assert.equal(position(engine,s,s.moves[0],'support'),null)
  }
  const s=arch()
  assert.equal(position(engine,s,null,'support'),null)
  assert.equal(position(engine,s,{kind:'end'},'hold'),null)
  assert.equal(position(engine,s,s.moves[0],'other'),null)
  assert.equal(position(engine,s,move(0,0),'support'),null)
  s.moves.pop()
  assert.equal(position(engine,s,s.moves[0],'support'),null)
})

test('portable source on training 7-4 agrees with Node and both proposed destinations execute',t=>{
  const file=join(root,'training/mistvale/evolution/river/stage-000007/search/4.json.gz')
  if(!existsSync(file))return t.skip('No training archive')
  const {row}=packed(file),g=open(row.config)
  t.after(installKnownForts(M))
  t.after(()=>g.dispose())
  const run=runInNewContext('('+position.toString()+')')
  for(const [,,a] of row.trace.slice(0,238))g.act(a)
  const [k,r,a]=row.trace[238],snapshot=g.snapshot()
  assert.equal(g.side,k)
  assert.equal(g.s.round,r)
  assert.equal(k,row.seat)
  for(const style of ['hold','support']){
    g.restore(snapshot)
    const live=g.view(),copy=structuredClone(live)
    const candidate=position(M,live,a,style)
    assert.ok(candidate)
    assert.deepEqual(structuredClone(run(M,live,a,style)),candidate)
    assert.deepEqual(live,copy)
    assert.deepEqual(g.snapshot(),snapshot)
    const {action}=candidate
    assert.equal(action.id,a.id)
    assert.ok(M.distance(a,action)>0)
    const move=M.moves(live,a.id,false).find(p=>M.distance(p,action)===0)
    assert.ok(move.path.every(p=>M.explored(live,p)))
    g.act(action)
    assert.equal(M.distance(g.view().units.find(t=>t.id===a.id),action),0)
  }
})
