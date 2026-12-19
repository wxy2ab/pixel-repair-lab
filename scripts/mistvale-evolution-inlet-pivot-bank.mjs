// Offline training pairs. Keep even faction order fixed, vary only the
// generator seed. Full-map measurements are never a player feature.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {M} from './mistvale-v136-forks.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {validate} from './mistvale-evolution-tideline-base.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {training as initial} from './mistvale-evolution-inlet-training.mjs'
import {training,history} from './mistvale-evolution-inlet-continuation-bank.mjs'
import {queue as gaps} from './mistvale-evolution-inlet-gap-bank.mjs'
import {queue as extra,cell} from './mistvale-evolution-inlet-prospect-bank.mjs'
import {read} from './mistvale-evolution-inlet-pivot-fit.mjs'

const revision=digest(readFileSync(new URL(import.meta.url),'utf8'))
export const root=join(home,'..','inlet-pivot-bank',revision)
const key=c=>[c.sides,c.victory,c.townLimits.actions].join('/')
const fixed=c=>digest({...c,seed:0})
// Middle half of the shortest geometric route plus a detour of up to
// two hex steps. Count floor cover and barriers separately. No claim
// about the actual enemy itinerary, unit path cost or arrival time.
export function corridor(tiles,start,end){
  const gap=M.distance(start,end)
  let cover=0,blocked=0,total=0
  for(const [y,row] of tiles.entries())for(let x=0;x<row.length;x++){
    const p={x,y},a=M.distance(start,p),b=M.distance(end,p)
    if(a+b>gap+2||Math.abs(a-b)>gap/2)continue
    const t=row[x]
    total++
    if(t==='m'||t==='w')blocked++
    if(t==='f'||t==='h')cover++
  }
  assert.ok(Number.isFinite(gap)&&gap>0&&total>blocked)
  return {gap,cover,blocked,total,density:cover/(total-blocked)}
}
function field(c,seat){
  const game=open(c)
  try{
    const leaders=game.s.units.filter(t=>t.type==='leader'&&t.hp>0)
    assert.deepEqual(leaders.map(t=>t.side).sort(),c.races.map((_,j)=>j))
    assert.equal(new Set(leaders.map(t=>t.x+'/'+t.y)).size,c.sides)
    const start=leaders.find(t=>t.side===seat)
    const near=leaders.filter(t=>t!==start).sort((a,b)=>M.distance(start,a)-M.distance(start,b)||a.side-b.side)[0]
    const tiles=M.mapOf(game.view()).tiles
    return {terrain:digest(tiles),near:near.side,...corridor(tiles,start,near)}
  }finally{game.dispose()}
}
function prepare(){
  const banks=[initial(),training(),gaps(),extra()],all=banks.flatMap(b=>b.maps)
  const byId=new Map(all.map(m=>[m.i,m])),frequency=Map.groupBy(all,m=>cell(m.config))
  const exact=Map.groupBy(all,m=>fixed(m.config))
  const {rows,seal}=read()
  const candidates=rows.filter(t=>t.results.guild.win!==t.results.line.win)
  const mixed=new Set(candidates.map(t=>t.i))
  assert.deepEqual([byId.size,mixed.size],[2335,410])
  function rarity(t){
    const {config:c}=byId.get(t.i)
    return 100*exact.get(fixed(c)).length+frequency.get(cell(c)).length
  }
  candidates.sort((a,b)=>rarity(a)-rarity(b)||a.i-b.i||a.seat-b.seat)
  const sets=Map.groupBy(candidates,t=>key(byId.get(t.i).config)),pairs=[]
  for(const actions of [1,2,3,4])for(const rule of ['leaders','eliminate'])for(const n of [2,3,4]){
    const [t]=sets.get([n,rule,actions].join('/')),map=byId.get(t.i)
    assert.equal(map.terrain,t.terrain)
    pairs.push({map,seat:t.seat,existing:exact.get(fixed(map.config)).length})
  }
  const prior=history()
  return {parents:[...banks.map(b=>b.key),digest(seal),prior.key],pairs,
    used:new Set([...prior.seeds,...all.map(t=>t.config.seed)]),
    seen:new Set([...prior.excluded,...all.map(t=>t.terrain)]),ids:new Set(byId.keys())}
}
export function check(spec,state){
  const {parents,pairs,seen,used,ids}=state
  assert.deepEqual([spec.revision,spec.split,spec.parents,spec.maps.length],[revision,'search',parents,48])
  validate(spec.maps,'search')
  const shifts=[]
  for(const [j,{map,seat,existing}] of pairs.entries()){
    const [lo,hi]=spec.maps.slice(j*2,j*2+2)
    assert.deepEqual([lo.side,hi.side,lo.near],['sparse','dense',hi.near])
    const change=hi.density-lo.density
    assert.ok(change>=.12)
    shifts.push(change)
    for(const t of [lo,hi]){
      const {seed}=t.config
      assert.deepEqual([t.from,t.focus,t.seats,t.config,t.existing],
        [map.i,seat,map.seats,{...map.config,seed},existing])
      assert.ok(!ids.has(t.i)&&!seen.has(t.terrain)&&!used.has(seed))
      assert.ok(t.index>=12008&&t.index<16384&&t.index===Math.floor(t.i/36)&&spec.inputs.some(([k])=>k===t.index))
      assert.equal(t.density,t.cover/(t.total-t.blocked))
    }
  }
  return {key:digest(spec),pairs:pairs.length,single:pairs.filter(t=>t.existing===1).length,
    maps:spec.maps.length,seats:spec.maps.reduce((s,t)=>s+t.players,0),min:Math.min(...shifts),
    mean:shifts.reduce((s,n)=>s+n,0)/shifts.length,first:spec.inputs[0][0],last:spec.inputs.at(-1)[0]}
}
export function reserve(verify){
  const state=prepare(),maps=[],inputs=[],pool=[[],[],[],[],[]]
  const used=new Set(state.used),seen=new Set(state.seen)
  for(const {map,seat,existing} of state.pairs){
    const n=map.players,original=field(map.config,seat)
    assert.equal(original.terrain,map.terrain)
    const options=[]
    for(let attempt=1;attempt<=200;attempt++){
      if(!pool[n].length){
        const index=12008+inputs.length
        assert.ok(index<16384&&!existsSync(join(home,'..','routing','search','batch-'+index)))
        const b=trainingBoards(index,{worker:true})
        inputs.push([index,b.hash])
        for(const task of b.tasks)if(!task.seat)pool[task.players].push({b,index,task})
      }
      const {b,index,task}=pool[n].shift(),row=b.load(task).row
      assert.equal(row.split,'search')
      const seed=row.config.seed
      if(used.has(seed))continue
      const config={...map.config,seed},entry=field(config,seat)
      if(seen.has(entry.terrain)||entry.near!==original.near)continue
      options.push({i:task.i,index,config,players:n,seats:map.seats,from:map.i,focus:seat,existing,...entry})
      used.add(seed)
      seen.add(entry.terrain)
      options.sort((a,b)=>a.density-b.density)
      const lo=options[0],hi=options.at(-1)
      if(options.length>=5&&hi.density-lo.density>=.12){
        maps.push({...lo,side:'sparse'},{...hi,side:'dense'})
        break
      }
    }
    assert.equal(maps.at(-1)?.from,map.i,'No matched contrast for '+map.i)
    console.log(JSON.stringify({i:map.i,seat,options:options.length,pairs:maps.length/2}))
  }
  const spec={revision,parents:state.parents,split:'search',inputs,maps}
  const proof=check(spec,state)
  save(root,'manifest',spec,verify)
  save(root,'verified',proof,verify)
  return proof
}
export function queue(){
  const spec=get(root,'manifest'),proof=check(spec,prepare())
  assert.deepEqual(proof,get(root,'verified'))
  return {maps:spec.maps,key:proof.key}
}
if(import.meta.main)console.log(JSON.stringify(reserve(process.argv.includes('--verify'))))
