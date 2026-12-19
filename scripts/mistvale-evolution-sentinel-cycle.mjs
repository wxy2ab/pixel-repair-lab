// Fit both selectors using only completed earlier training cohorts.
// Commit the next choices before reading any outcome on that cohort.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {options,dir as home} from './mistvale-evolution-sentinel-plays.mjs'
import {chooseRetry,chooseLive,factors} from './mistvale-evolution-sentinel-rank.mjs'

const revision=version([import.meta.url,...['sentinel-plays','sentinel-opening','sentinel-rank']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'cycle',revision)
const fields=(keys,f)=>Object.fromEntries(keys.map(k=>[k,f(k)]))
export function regression(rows,target){
  const n=factors(rows[0].x).length
  const gram=Array.from({length:n},(_,i)=>Float64Array.from({length:n+1},(_,j)=>i===j?i===0?6:40:0))
  for(const row of rows){
    const v=factors(row.x),y=target(row)
    for(let i=0;i<n;i++){
      gram[i][n]+=v[i]*y
      for(let j=0;j<n;j++)gram[i][j]+=v[i]*v[j]
    }
  }
  // Positive diagonal regularization makes each Schur complement SPD.
  for(let i=0;i<n;i++){
    const pivot=gram[i][i]
    assert.ok(pivot>0)
    for(let j=i;j<=n;j++)gram[i][j]/=pivot
    for(let k=0;k<n;k++)if(k!==i){
      const coef=gram[k][i]
      for(let j=i;j<=n;j++)gram[k][j]-=coef*gram[i][j]
    }
  }
  return gram.map(r=>r[n])
}
export function learn(games){
  const failed=games.filter(t=>!t.y.keep)
  const live=fields(options,k=>regression(games,t=>t.y[k]-t.y.keep))
  const retry=first=>{
    const sample=first?failed.filter(t=>!t.y[first]):failed
    return fields(options.filter(k=>k!==first),k=>regression(sample,t=>t.y[k]))
  }
  return {live,margin:.06,first:retry(null),retry:fields(options,retry)}
}
export function records(k){
  const folder=join(home,'search-'+k),f=s=>read(join(folder,s+'.json'))
  const plan=f('plan'),summary=f('summary'),rows=f('rows')
  assert.equal(plan.index,k)
  assert.equal(summary.key,digest(plan))
  assert.equal(summary.hash,digest(rows))
  assert.equal(rows.length,plan.targets.length*options.length)
  const games=plan.targets.map(t=>{
    const group=rows.filter(r=>r.j===t.j)
    assert.deepEqual(group.map(r=>r.mode),options)
    const x=group[0].x,y={keep:+t.original.result.win}
    for(const r of group){
      assert.deepEqual([r.id,r.terrain,r.seat,r.original,r.x],[t.id,t.terrain,t.seat,t.original,x])
      y[r.mode]=+r.actual.result.win
    }
    return {id:t.id,terrain:t.terrain,x,y}
  })
  return {games,source:digest(summary)}
}
export function decide(model,x){
  const live=chooseLive(model,x),first=chooseRetry(model,x)
  const second=chooseRetry(model,x,first)
  assert.notEqual(first,second)
  return {live,first,second}
}
export function result(games,choose){
  const choices=games.map(g=>choose(g.x))
  const scores=games.map(({id,y},j)=>{
    const {live,first,second}=choices[j]
    const won=y[live],base=y.keep
    const tries=base?[]:y[first]?[first]:[first,second]
    return {id,base,live,won,tries,one:+(!base&&y[first]),two:+(!base&&(y[first]||y[second])),
      possible:+(!base&&options.some(k=>y[k]))}
  })
  const n=f=>scores.filter(f).length
  return {n:scores.length,base:n(t=>t.base),won:n(t=>t.won),changed:n(t=>t.live!=='keep'),
    gained:n(t=>!t.base&&t.won),lost:n(t=>t.base&&!t.won),rollouts:scores.reduce((s,t)=>s+t.tries.length,0),
    one:n(t=>t.one),two:n(t=>t.two),possible:n(t=>t.possible),scores}
}
const compact=({scores,...t})=>t
export function cycle({until=8,prepare=false,verify=false}={}){
  assert.ok(Number.isInteger(until)&&until>=5)
  const seen=new Set(),history=[],sources=[],rows=[]
  function append(k){
    const {source,games}=records(k)
    const unique=new Set(games.map(t=>t.terrain))
    for(const m of unique){assert.ok(!seen.has(m));seen.add(m)}
    history.push(...games)
    sources.push(source)
    return games
  }
  for(let k=0;k<5;k++)append(k)
  let parent=revision,initial
  for(let k=5;k<=until;k++){
    const folder=join(dir,'stage-'+k)
    const model=learn(history)
    initial??=model
    const plan={revision,parent,stage:k,source:[...sources],maps:[...seen].sort(),n:history.length,model}
    const key=digest(plan),sealed=verify||existsSync(join(folder,'plan.json'))
    write(folder,'plan',plan,sealed)
    if(k===until&&prepare)return {plan,key,folder}
    const games=append(k),current=result(games,x=>decide(model,x)),frozen=result(games,x=>decide(initial,x))
    const fixed=result(games,()=>({live:'keep',first:'early',second:'late'}))
    const report={key,source:sources.at(-1),current,frozen,fixed}
    write(folder,'report',report,verify||existsSync(join(folder,'report.json')))
    const summary={k,current:compact(current),frozen:compact(frozen),fixed:compact(fixed)}
    rows.push(summary)
    parent=digest(report)
  }
  const totals=fields(['current','frozen','fixed'],name=>fields(Object.keys(rows[0][name]),
    k=>rows.reduce((s,t)=>s+t[name][k],0)))
  const summary={revision,parent,rows,totals}
  write(dir,'through-'+until,summary,verify||existsSync(join(dir,'through-'+until+'.json')))
  return {dir,...summary}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'},verify:{type:'boolean'},prepare:{type:'boolean'}}})
  const r=cycle({...v,until:Number(v.until??8)})
  console.log(JSON.stringify({dir,key:r.key,parent:r.parent,totals:r.totals}))
}
