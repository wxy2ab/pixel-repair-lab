// Train on the 72 search-0/1 boards only. The remaining rotations are
// strictly for retrospective evaluation and never change the model.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {readRows} from './mistvale-evolution-race-data.mjs'
import {value} from './mistvale-evolution-horizon-value-model.mjs'

const revision=version([import.meta.url,'mistvale-evolution-horizon-value-model.mjs',
  'mistvale-evolution-race-view.mjs','mistvale-evolution-race-data.mjs'])
export const dir=join(root,'training/mistvale/evolution/horizon-value/fit',revision)
const horizons=[3,5,7]
const settings={horizons,absoluteL2:1.2,pairL2:1.2,share:.5,passes:30}
const decorate=x=>[1,x.city,x.fog,x.eliminate,x.players-3,x.round/25]
const wrap=weights=>({version:1,weights})

// Coordinate Newton updates with an L2 penalty and cached fitted logits.
// No intercept for matched pairs. For absolute labels nuisance variables
// account for common board conditions and drop out when comparing siblings.
export function regress(samples,l2){
  assert.ok(samples.length&&l2>0)
  const w=Array(samples[0].x.length).fill(0),z=new Float64Array(samples.length)
  const columns=w.map((_,k)=>Float64Array.from(samples,t=>t.x[k]))
  assert.ok(columns.every(t=>t.every(Number.isFinite)))
  for(let pass=0;pass<settings.passes;pass++){
    for(let k=0;k<w.length;k++){
      const a=columns[k]
      let g=-w[k]*l2,h=l2
      for(let j=0;j<a.length;j++){
        if(!a[j])continue
        const {target,mass}=samples[j]
        const p=1/(1+Math.exp(-z[j]))
        g+=mass*a[j]*(target-p)
        h+=mass*a[j]*a[j]*p*(1-p)
      }
      const step=Math.max(-1,Math.min(1,g/h))
      w[k]+=step
      for(let j=0;j<a.length;j++)z[j]+=a[j]*step
    }
  }
  assert.ok(w.every(Number.isFinite))
  return w
}
export function training(rows){
  const absolute=[],paired=[]
  let games=0,pairSeats=0
  const maps=new Map()
  for(const row of rows){
    const {q,trials,terrain,seat}=row
    if(!maps.has(terrain))maps.set(terrain,new Set())
    const seen=maps.get(terrain)
    assert.ok(!seen.has(seat)&&seat>=0&&seat<q.players)
    seen.add(seat)
    const root={result:q.original,turns:q.control}
    const available=[root],hashes=new Set([root.result.hash])
    for(const [arm,t] of Object.entries(trials)){
      if(hashes.has(t.result.hash))continue
      hashes.add(t.result.hash)
      available.push({...t,origin:q.options[arm]})
    }
    games+=available.length
    const positions=available.map(t=>t.turns.map(p=>{
      assert.equal(p.x.round,p.round)
      assert.equal(p.x.players,q.players)
      return {x:value(null,p.x),context:decorate(p.x),round:p.round}
    }))
    // Each map carries mass 3. Each seat and each distinct trajectory
    // share its allocation equally even when some have far more turns.
    for(const [j,seq] of positions.entries()){
      const mass=3/(q.players*positions.length*seq.length)
      for(const p of seq)absolute.push({x:p.x.concat(p.context),mass,target:+available[j].result.win})
    }
    const pairs=[]
    for(const [j,u] of available.entries())for(let k=j+1;k<available.length;k++){
      const v=available[k]
      if(u.result.win===v.result.win)continue
      if(j&&u.origin.offset!==v.origin.offset)continue
      const samples=[]
      for(const h of horizons){
        const r=v.origin.round+h
        const a=positions[j].find(t=>t.round===r)
        const b=positions[k].find(t=>t.round===r)
        if(!a||!b)continue
        const x=b.x.map((x,i)=>x-a.x[i])
        if(x.some(t=>t!==0))samples.push({x,target:+v.result.win})
      }
      if(samples.length)pairs.push(samples)
    }
    if(pairs.length)pairSeats++
    for(const samples of pairs)for(const t of samples)
      paired.push({...t,mass:3/(q.players*pairs.length*samples.length)})
  }
  for(const t of rows)assert.equal(maps.get(t.terrain).size,t.q.players)
  return {absolute,paired,stats:{maps:maps.size,seats:rows.length,games,observations:absolute.length,
    matched:paired.length,pairSeats}}
}
export function fit(verify=false){
  const {info,rows}=readRows(),{absolute,paired,stats}=training(rows)
  assert.equal(stats.maps,72)
  assert.equal(stats.seats,216)
  const length=paired[0].x.length
  const point=regress(absolute,settings.absoluteL2).slice(0,length)
  const pair=regress(paired,settings.pairL2)
  const model=wrap(pair.map((w,j)=>settings.share*w+(1-settings.share)*point[j]))
  const plan={revision,settings,source:digest(info),terrains:[...new Set(rows.map(t=>t.terrain))],stats}
  const payload={plan,model,point:wrap(point),pair:wrap(pair)}
  const result={key:digest(payload),...payload}
  write(dir,'frozen',result,verify)
  return result
}
export function frozen(){
  const {key,...payload}=read(join(dir,'frozen.json'))
  assert.equal(payload.plan.revision,revision)
  assert.equal(digest(payload),key)
  assert.equal(new Set(payload.plan.terrains).size,72)
  return {key,...payload}
}
if(import.meta.main){
  const {key,plan}=fit(process.argv.includes('--verify'))
  console.log(JSON.stringify({dir,key,stats:plan.stats}))
}
