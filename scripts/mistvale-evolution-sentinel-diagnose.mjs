// Compare retry budgets by physical terrain. A resource intervention
// is an available option and need not make a purchase in every game.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {records,dir as home} from './mistvale-evolution-sentinel-cycle.mjs'
import {dir as team} from './mistvale-evolution-sentinel-team.mjs'
import {dir as live,options} from './mistvale-evolution-sentinel-plays.mjs'
import {dir as trials,setup as controls} from './mistvale-evolution-sentinel-trials.mjs'

const revision=version([import.meta.url,...['sentinel-cycle','sentinel-team','sentinel-trials','sentinel-plays']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'checks',revision)
const sum=(a,f)=>a.reduce((s,t)=>s+f(t),0)
export function paired(games,delta){
  const maps=[...Map.groupBy(games,g=>g.terrain).values()]
  const groups=maps.map(a=>({n:a.length,d:sum(a,delta)}))
  let seed=927216
  const draws=[]
  for(let j=0;j<5000;j++){
    let n=0,value=0
    for(let k=0;k<maps.length;k++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const item=groups[Math.floor(seed/4294967296*groups.length)]
      n+=item.n
      value+=item.d
    }
    draws.push(value/n)
  }
  draws.sort((a,b)=>a-b)
  return {maps:maps.length,n:games.length,delta:sum(games,delta)/games.length,lo:draws[124],hi:draws[4874]}
}
export function bestFixed(train){
  const ranking=options.flatMap(first=>options.filter(second=>first!==second).map(second=>{
    const n=train.filter(g=>!g.y.keep),one=sum(n,t=>t.y[first])
    return {first,second,one,two:sum(n,t=>t.y[first]||t.y[second])}
  }))
  return ranking.sort((a,b)=>b.two-a.two||b.one-a.one)[0]
}
export function contrast(groups){
  const n=f=>groups.filter(f).length
  return {n:groups.length,both:n(t=>t.a&&t.b),positionOnly:n(t=>t.a&&!t.b),reinforceOnly:n(t=>t.b&&!t.a),
    none:n(t=>!t.a&&!t.b),purchased:n(t=>t.bought),paired:paired(groups,t=>t.b-t.a)}
}
function load(dir,index,filter){
  const f=k=>read(join(dir,'search-'+index,k+'.json'))
  const rows=f('rows'),summary=f('summary')
  assert.equal(digest(rows),summary.hash)
  assert.equal(digest(f('plan')),summary.key)
  assert.deepEqual(f('verified'),{key:summary.key,links:rows.filter(filter).map(t=>t.link)})
  return rows
}
export function report(verify=false){
  const train=[],test=[],groups=[],alerts=[]
  let previous
  for(let index=0;index<=8;index++){
    const {games,source}=records(index)
    if(index<5)train.push(...games)
    else{
      const f=k=>read(join(home,'stage-'+index,k+'.json'))
      const plan=f('plan'),r=f('report')
      assert.equal(r.key,digest(plan))
      if(previous)assert.equal(plan.parent,previous)
      previous=digest(r)
      assert.equal(source,r.source)
      assert.ok(games.every(t=>!plan.maps.includes(t.terrain)))
      load(live,index,t=>t.actual.result.win!==t.original.result.win)
      for(const t of games){
        const at=k=>r[k].scores.find(s=>s.id===t.id)
        test.push({...t,current:at('current'),frozen:at('frozen'),fixed:at('fixed')})
      }
    }
    if(index===8)continue
    const rows=load(team,index,t=>t.actual.result.win)
    for(const pair of Map.groupBy(rows,t=>t.j).values()){
      assert.deepEqual(pair.map(t=>t.mode),['position','reinforce'])
      const [a,b]=pair
      assert.deepEqual(a.original,b.original)
      groups.push({index,terrain:a.id,seat:a.seat,a:+a.actual.result.win,b:+b.actual.result.win,
        bought:b.recruits.length>0})
    }
    const details=read(join(trials,'search-'+index,'summary.json'))
    const flipped=new Map(['live','timing'].map(mode=>[mode,details[mode]]))
    const {records:originals,key}=controls(index)
    assert.equal(key,details.key)
    const flip=t=>t.event&&originals[t.j].base.win!==t.result.win
    const results=load(trials,index,flip)
    for(const [mode,s] of flipped){
      const rows=results.filter(t=>t.mode===mode&&flip(t))
      assert.deepEqual(rows.filter(t=>t.result.win).map(t=>t.id),s.gained)
      assert.deepEqual(rows.filter(t=>!t.result.win).map(t=>t.id),s.lost)
    }
    alerts.push(...results.map(t=>({index,...t})))
  }
  const control=bestFixed(train)
  const failed=test.filter(t=>!t.y.keep)
  const candidate=t=>t.y[control.first]||t.y[control.second]
  const cycle=read(join(home,'through-8.json'))
  assert.equal(cycle.parent,previous)
  const race={training:train.length,fixedPair:control,failed:failed.length,
    recovered:sum(failed,candidate),rollingVsFixedPair:paired(failed,t=>t.current.two-candidate(t)),
    rollingVsFrozen:paired(failed,t=>t.current.two-t.frozen.two),
    liveVsKeep:paired(test,t=>t.current.won-t.y.keep),totals:cycle.totals}
  const summary={revision,cycle:digest(cycle),race,alerts:alerts.length,
    team:contrast(groups),later:contrast(groups.filter(t=>t.index>=5))}
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({dir,...summary}))
  return summary
}
if(import.meta.main)report(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
