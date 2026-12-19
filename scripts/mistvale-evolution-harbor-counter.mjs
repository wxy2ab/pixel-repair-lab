// Complete factorial on the seven remaining unlimited boards. Same idea
// (build cover then counterattack), with three ways to form the screen
// crossed with three deadlines. Never stop after a single win.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment,packed} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {get,design} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home,id,task,files} from './mistvale-evolution-harbor-games.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {protect} from './mistvale-evolution-harbor-shield.mjs'
import {convoy} from './mistvale-evolution-harbor-front.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {encounter} from './mistvale-evolution-harbor-contact.mjs'

export const source='616c0666a28f265f29793eb58fef3c097b0c7b6b2100c17a0171020f7f8feb70'
const url=new URL(import.meta.url)
const revision=version([url.href,...files,...['harbor-clear','harbor-contact','harbor-shield','toll-position',
  'pressure-hold','relief-public','detach-lanes'].map(x=>'mistvale-evolution-'+x+'.mjs')])
const tag='harbor-counter/'+revision
export const plans=Object.fromEntries([5,6,7].flatMap(fire=>[
  ['fort',{start:3,gear:true,grove:false}],
  ['wood',{start:3,gear:true,grove:true}],
  ['line',{start:3,gear:false,grove:false}]
].map(([name,q])=>['counter-'+name+fire,{...q,fire,span:3,gate:0,axis:0,size:3}])))

export function counter(M,ctx,intent,q,record){
  const P=visible(M)
  const cover=protect(P,ctx,intent,{...q,fire:q.fire-1,span:q.span+1},record)
  const strike=convoy(P,ctx,intent,{...q,start:q.fire},record)
  return v=>{
    if(v.round<q.fire||v.round>q.fire+q.span)return cover(v)
    const b=situation(P,v)
    // No expedition under a direct threat unless their leader is also
    // visible. Reconsider on the next round even after an earlier strike.
    if(b?.direct&&!b.foes.some(({u})=>u.type==='leader'))return cover(v)
    return strike(v)
  }
}
if(!isMainThread&&workerData===tag){
  const M=runtime()
  installKnownForts(M)
  const fetch=input(),play=task(M,fetch,frozen().model.x,counter)
  await batch(url,tag,null,j=>{
    const part=play(j),{arm,t,dir}=j
    const {game}=packed(join(dir,arm,t.i+'-'+t.seat+'.json.gz'))
    part.contact={[arm]:encounter(M,fetch(t),game.data)}
    return part
  })
}
export function setup(){
  const dir0=join(home,'archive',source),summary=get(dir0,'summary')
  const games=get(dir0,'games'),pending=get(dir0,'pending')
  assert.deepEqual([digest(get(dir0,'plan')),summary.key,digest(games),digest(pending)],
    [source,source,summary.games,summary.pending])
  const missing=new Map(games.filter(t=>!t.town&&pending.includes(id(t))).map(t=>[id(t),t]))
  const targets=Array.from({length:10},(_,i)=>design(i+33)).flatMap(b=>b.tasks).filter(t=>missing.has(id(t)))
  assert.equal(targets.length,7)
  for(const t of targets)assert.equal(t.source.hash,missing.get(id(t)).original.hash)
  const plan={source,revision,engine:environment(),intent:frozen().seal.key,targets,plans}
  const key=digest(plan),dir=join(home,'counter',key)
  return {plan,key,dir}
}
export function book(){
  const g=setup(),summary=get(g.dir,'summary'),rows=get(g.dir,'rows')
  assert.deepEqual(g.plan,get(g.dir,'plan'))
  assert.deepEqual([g.key,digest(rows),rows.map(id)],[summary.key,summary.hash,g.plan.targets.map(id)])
  return {...g,rows,summary}
}
export async function run(verify=false){
  const {dir,key,plan}=setup()
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.targets.flatMap(t=>Object.entries(plans).map(([arm,q])=>({t,arm,key,dir,choice:{q},verify:closed})))
    console.log(JSON.stringify({key,n:jobs.length}))
    const trials=await batch(url,tag,jobs,null,Number(process.env.HARBOR_WORKERS||2))
    const rows=[...Map.groupBy(trials,id).values()].map(parts=>{
      const combine=k=>Object.assign({},...parts.map(t=>t[k]))
      const trials=combine('trials')
      assert.deepEqual(Object.keys(trials),Object.keys(plans))
      for(const t of parts)assert.deepEqual(t.results.base,parts[0].results.base)
      return {...parts[0],trials,results:combine('results'),contact:combine('contact'),wins:parts.flatMap(t=>t.wins)}
    })
    const summary={key,hash:digest(rows),trials:jobs.length,
      distinct:rows.map(t=>new Set(Object.keys(plans).map(k=>t.results[k].hash)).size),
      repairs:rows.reduce((s,t)=>s+Object.values(t.trials).reduce((v,a)=>v+a.repairs,0),0),
      wins:rows.flatMap(t=>t.wins.map(w=>[id(t),w.arm,w.score.rounds]))}
    for(const [k,v] of Object.entries({rows,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'))
