// Development diagnostic only. Compare the same observer before one
// opposing seat first changes an order. Keep forecasts separate from
// labels. No refit, smoothing or live access to the future change point.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs,isDeepStrictEqual} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {clashes} from './mistvale-evolution-rendezvous-labels.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {local} from './mistvale-evolution-maneuver-stage.mjs'
import {home,load} from './mistvale-evolution-compass-control.mjs'
import {design,stored} from './mistvale-evolution-compass-reference.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['compass-control','compass-reference',
 'maneuver-intent','maneuver-intent-fit','maneuver-stage','rendezvous-sight','rendezvous-labels',
 'known-forts','runtime','rescue'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function firstChange(a,b,seat){
  if(a.hash===b.hash)return null
  assert.equal(a.combat,b.combat)
  assert.equal(a.terrain,b.terrain)
  const j=a.trace.findIndex((t,i)=>!isDeepStrictEqual(t,b.trace[i]))
  assert.ok(j>=0)
  assert.equal(a.trace[j][0],seat)
  assert.deepEqual(a.trace[j].slice(0,2),b.trace[j].slice(0,2))
  assert.equal(traceHash(a.trace.slice(0,j)),traceHash(b.trace.slice(0,j)))
  return j
}
export function observe(M,config,model,trace,seat,cut){
  const g=open(config),n=config.races.length
  const history=Array.from({length:n},()=>[]),views=history.map(()=>[])
  let first=true
  try{
    for(let j=0;j<cut;j++){
      const [s,r,a]=trace[j]
      assert.equal(g.side,s)
      assert.equal(g.s.round,r)
      if(first&&s!==seat){
        const v=g.view()
        v.config.seed=0
        const f=sighting(M,v)
        if(f.units.some(t=>!t.side&&t.type==='leader')){
          const old=history[s]
          old.push(f)
          if(old.length>3)old.shift()
          views[s].push({s,r,j,fog:f.fog,near:!!local(M,v),teams:intentions(model,old)
            .map(t=>({...t,actor:(s+t.side)%n}))})
        }
      }
      g.act(a)
      first=a.kind==='end'||g.side!==s
    }
    return views.flatMap(items=>[0,2].flatMap(lag=>{
      const t=items.at(-1-lag)
      if(!t||t.r<4||trace[cut][1]-t.r-Number(seat<t.s)!==lag)return []
      return [{...t,lag}]
    }))
  }finally{g.dispose()}
}
export function measure(M,x,events,cut,seat){
  const {s,r,teams}=x
  const incoming=events.map(a=>a.find(t=>t.offset>=cut&&t.defender===s&&
    t.round-r-Number(t.actor<s)<4)??null)
  const [a,b]=incoming
  const both=!!a&&!!b,same=both&&a.actor===b.actor
  const gap=(u,v)=>u.z===v.z?M.distance(u,v):null
  const distance=both?gap(a.to,b.to):null
  const close=distance!==null&&distance<=4
  const pair=same&&a.from.id===b.from.id&&a.to.id===b.to.id
  const exact=pair&&distance===0&&gap(a.from,b.from)===0&&a.round===b.round&&a.kind===b.kind
  return {incoming,any:!!a||!!b,both,same,changedEither:a?.actor===seat||b?.actor===seat,
    changedBoth:same&&a.actor===seat,distance,close,pair,exact,
    topOnA:!!a&&teams[0].actor===a.actor,topOnB:!!b&&teams[0].actor===b.actor,
    stableTop:same&&teams[0].actor===a.actor}
}
export function totals(rows){
  const n=k=>rows.filter(t=>t[k]).length
  return {n:rows.length,maps:new Set(rows.map(t=>t.i)).size,any:n('any'),both:n('both'),
    same:n('same'),close:n('close'),pair:n('pair'),exact:n('exact'),stableTop:n('stableTop'),
    threats:rows.filter(t=>t.incoming[1]).length,top:n('topOnB')}
}
function group(rows){
  const switched=rows.filter(t=>t.changedBoth)
  return {all:totals(rows),involved:totals(rows.filter(t=>t.changedEither)),direct:totals(switched)}
}
if(workerData===revision){
  const M=runtime(),db=design(true),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,revision,null,t=>{
    const source=db.get(t),{env,job,proof}=source,{config}=proof.row
    const a=load(env,job).data,b=stored(t,source).data
    const cut=firstChange(a,b,t.seat)
    const id={i:t.i,seat:t.seat,players:config.races.length,cut,a:a.hash,b:b.hash}
    if(cut===null)return {...id,rows:[]}
    const views=observe(M,config,intent,a.trace,t.seat,cut)
    const events=[a,b].map(data=>clashes(M,{proof,base:{...data,win:data.result.winner===t.seat}}))
    return {...id,rows:views.map(x=>({...x,...measure(M,x,events,cut,t.seat)}))}
  })
}
export async function run({threads=4,verify=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=5)
  const db=design(true),seal=read(join(db.dir,'seal.json'))
  assert.equal(seal.key,db.key)
  const plan={revision,source:seal,intent:frozen().seal.key,lags:[0,2],radius:4,horizon:4}
  const key=digest(plan),dir=join(home,'shift',key)
  const locked=verify||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,locked)
  console.log(JSON.stringify({dir,n:db.tasks.length}))
  const games=await batch(url,revision,db.tasks,null,threads)
  const rows=games.flatMap(({i,seat,players,rows})=>rows.map(t=>({i,seat,players,...t})))
  const report=lag=>{
    const r=rows.filter(t=>t.lag===lag&&t.players>=3)
    return {far:group(r.filter(t=>!t.near)),near:group(r.filter(t=>t.near)),
      duel:group(rows.filter(t=>t.lag===lag&&t.players===2))}
  }
  const summary={key,n:games.length,changed:games.filter(t=>t.cut!==null).length,
    hash:digest(games),last:report(0),earlier:report(2)}
  write(dir,'games',games,locked)
  write(dir,'summary',summary,locked)
  console.log(JSON.stringify(summary))
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??4)})
}
