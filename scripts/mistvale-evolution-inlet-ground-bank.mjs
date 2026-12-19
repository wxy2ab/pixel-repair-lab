// Matched SEARCH scenarios. The only configuration key we change is
// the seed. Factions, their order, the controlled seat and budgets stay put.
// Full terrain metrics are for sampling only, never supplied to the AI.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {M} from './mistvale-v136-forks.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {validate} from './mistvale-evolution-tideline-base.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {history} from './mistvale-evolution-inlet-continuation-bank.mjs'
import {queue as gap} from './mistvale-evolution-inlet-gap-bank.mjs'
import {queue as replica,cell} from './mistvale-evolution-inlet-prospect-bank.mjs'
import {terrain} from './mistvale-evolution-inlet-variety-plan.mjs'
import {root as previous} from './mistvale-evolution-inlet-pivot-bank.mjs'

const revision=digest(readFileSync(new URL(import.meta.url),'utf8'))
export const root=join(home,'..','inlet-ground-bank',revision)
const source='0041cb4ab9422852864b5182af6068d831b709a56262e7a3e39f3f8e4ed1ce18'
function stats(config,side){
  const game=open(config)
  try{
    const units=game.s.units.filter(t=>t.type==='leader'&&t.hp>0)
    const u=units.find(t=>t.side===side)
    assert.deepEqual(units.map(t=>t.side).sort(),config.races.map((_,j)=>j))
    assert.equal(new Set(units.map(t=>t.x+'/'+t.y)).size,config.sides)
    const tiles=M.mapOf(game.view()).tiles
    const near=units.filter(t=>t!==u).sort((a,b)=>M.distance(a,u)-M.distance(b,u))[0]
    const gap=M.distance(near,u),band=[]
    for(const [y,line] of tiles.entries())for(let x=0;x<line.length;x++){
      const p={x,y,z:0}
      if(M.distance(u,p)+M.distance(near,p)<=gap+3)band.push(line[x])
    }
    assert.ok(gap>0&&band.length)
    const count=s=>band.filter(c=>s.includes(c)).length
    const cover=count('hf'),walls=count('wm')
    return {terrain:digest(tiles),shape:terrain(tiles),near:near.side,gap,area:band.length,cover,walls,
      density:cover/band.length}
  }finally{game.dispose()}
}
export function pair(old,choices){
  let best=-Infinity,selected
  for(const a of choices)for(const b of choices){
    if(a.terrain===b.terrain||a.shape===b.shape||b.density-a.density<.1)continue
    const score=b.density-a.density+.06*Number(a.shape!==old.shape)+.06*Number(b.shape!==old.shape)
    if(score>best){best=score;selected=[a,b]}
  }
  assert.ok(selected,'Missing contrasting layouts')
  return selected
}
function templates(){
  const plan=get(join(home,'pending-wave',source),'plan')
  assert.deepEqual([plan.revision,plan.split,digest(plan)],
    [source,'search','0be1205368e161099c1eb2bc24a58e0621358df0b5265d839f715a42aeaa5773'])
  const tasks=plan.jobs.slice(0,12)
  assert.equal(new Set(tasks.map(t=>t.group)).size,12)
  validate(tasks.map(t=>t.map),'search')
  return tasks.sort((a,b)=>a.map.players-b.map.players||a.rank-b.rank)
}
function baseline(){
  const old=history(),a=gap(),b=replica(),p=get(previous,'manifest'),proof=get(previous,'verified')
  assert.deepEqual([proof.key,digest(p),p.split,proof.last,p.maps.length],
    ['ad5dcba570aba7566eefc7b4f877809f3412f1378d4bf430a4f153d8c47e81b1',proof.key,'search',12013,48])
  const prior=[...a.maps,...b.maps,...p.maps]
  return {inputs:[old.key,a.key,b.key,proof.key],seeds:new Set([...old.seeds,...prior.map(t=>t.config.seed)]),
    seen:new Set([...old.excluded,...prior.map(t=>t.terrain)])}
}
export function inspect(spec,state=baseline()){
  const tasks=templates(),{maps}=spec
  assert.deepEqual([spec.revision,spec.split,spec.source,spec.inputs,maps.length],
    [revision,'search',source,state.inputs,24])
  validate(maps,'search')
  const differences=[]
  for(const [j,m] of maps.entries()){
    const t=tasks[j>>1],old=t.map
    assert.deepEqual([m.config,m.seat,m.from,m.group,m.cell,m.players,m.seats,m.index],
      [{...old.config,seed:m.config.seed},t.seat,old.i,t.group,cell(old.config),old.players,old.seats,Math.floor(m.i/36)])
    assert.ok(m.index>=12014&&m.index<16384&&spec.batches.some(a=>a[0]===m.index))
    assert.equal(m.near,stats(old.config,m.seat).near)
    assert.ok(state.seen.has(old.terrain)&&!state.seen.has(m.terrain)&&!state.seeds.has(m.config.seed))
    const metrics=stats(m.config,m.seat)
    for(const [k,x] of Object.entries(metrics))assert.equal(x,m[k])
    if(j%2){
      assert.ok(m.shape!==maps[j-1].shape&&m.density-maps[j-1].density>=.1)
      differences.push(m.density-maps[j-1].density)
    }
  }
  return {key:digest(spec),maps:maps.length,groups:differences.length,
    minContrast:Math.min(...differences),meanContrast:differences.reduce((s,t)=>s+t,0)/differences.length,
    first:spec.batches[0][0],last:spec.batches.at(-1)[0]}
}
export function queue(){
  const p=get(root,'manifest'),proof=inspect(p)
  assert.deepEqual(proof,get(root,'verified'))
  return {maps:p.maps,key:proof.key}
}
export function reserve(verify){
  const tasks=templates(),state=baseline()
  const seen=new Set(state.seen),used=new Set(state.seeds)
  const batches=[],maps=[],pool=[[],[],[],[],[]]
  for(const {map:old,seat,group} of tasks){
    const before=stats(old.config,seat),players=old.players,candidates=[]
    assert.equal(before.terrain,old.terrain)
    while(candidates.length<8||!candidates.some(a=>candidates.some(b=>a.shape!==b.shape&&b.density-a.density>=.1))){
      if(!pool[players].length){
        const index=12014+batches.length
        assert.ok(index<12072&&!existsSync(join(home,'..','routing','search','batch-'+index)))
        const b=trainingBoards(index,{worker:true})
        batches.push([index,b.hash])
        for(const t of b.tasks)if(!t.seat)pool[t.players].push({b,index,t})
      }
      const {b,index,t}=pool[players].shift(),row=b.load(t).row
      assert.equal(row.split,'search')
      const seed=row.config.seed
      if(used.has(seed))continue
      const config={...old.config,seed},facts=stats(config,seat)
      if(seen.has(facts.terrain)||facts.near!==before.near)continue
      seen.add(facts.terrain);used.add(seed)
      candidates.push({index,i:t.i,config,players,seats:old.seats,seat,group,from:old.i,cell:cell(config),...facts})
    }
    maps.push(...pair(before,candidates))
  }
  const spec={revision,split:'search',source,inputs:state.inputs,batches,maps}
  const proof=inspect(spec,state)
  save(root,'manifest',spec,verify)
  save(root,'verified',proof,verify)
  console.log(root,proof)
}
if(import.meta.main)reserve(process.argv.includes('--verify'))
