import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {get,design,baseline} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home,id} from './mistvale-evolution-toll-games.mjs'
import {probe,inspect} from './mistvale-evolution-toll-repeat.mjs'
import {frames} from './mistvale-evolution-truce-frames.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const url=new URL(import.meta.url),revision=version([url.href,'mistvale-v138-ffa.mjs',...['toll-games','toll-route',
  'toll-repeat','toll-position','contact-field','crossfire-policy','truce-frames','truce-play','pressure-hold',
  'beacon-orders','campaign-stats','known-forts','pivot-source','sentry-atlas'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='toll-flank/'+revision
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify,choice,arm})=>{
    const src=fetch(t),old=baseline(t,src).data
    const {i,index,players,terrain,seat}=t,{q}=choice
    const file=join(dir,arm,i+'-'+seat+'.json.gz')
    const request=digest([key,t,src.proof,src.env.config.policy,choice,arm])
    const replay=()=>probe(M,src,intent,q)
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=replay()
      inspect(t,old,game,q)
      compress(file,{game,request,link:digest([request,game])})
    }
    const {game,link,request:w}=packed(file)
    assert.equal(request,w)
    assert.equal(link,digest([request,game]))
    const {result:r,edits,first}=inspect(t,old,game,q)
    if(verify&&(r.win||game.repairs.length))assert.deepEqual(replay(),game)
    const wins=r.win?[evidence(t,src.proof,arm,file,link,game.data,r)]:[]
    return {i,index,players,terrain,seat,results:{base:t.source,[arm]:r},wins,
      trials:{[arm]:{link,repairs:game.repairs.length,first,choice,edits}}}
  })
}

const names=['left','right']
export function setup(){
  const f=frames(),lookup=new Map(f.rows.map(t=>[id(t),t.frames[0].p]))
  const tasks=Array.from({length:10},(_,j)=>design(j+33)).flatMap(g=>g.tasks)
    .filter(t=>!lookup.get(id(t)).town)
  assert.equal(tasks.length,180)
  const jobs=tasks.flatMap(t=>names.map((arm,j)=>({t,arm,
    choice:{q:{kind:'route',axis:j===0?-1:1,start:3,span:5}}})))
  const plan={revision,engine:environment(),frames:f.key,locked:digest(jobs),intent:frozen().seal.key,
    split:'reused training, all seats in unlimited towns, turn 3 to 7 inclusive'}
  const key=digest(plan),dir=join(home,'flank',key)
  return {key,plan,dir,jobs,lookup}
}
export function flank(){
  const g=setup(),summary=get(g.dir,'summary'),rows=get(g.dir,'rows')
  assert.deepEqual(get(g.dir,'plan'),g.plan)
  assert.equal(summary.key,g.key)
  assert.equal(digest(rows),summary.hash)
  assert.deepEqual(rows.map(id),g.jobs.filter(t=>t.arm==='left').map(t=>id(t.t)))
  return {...g,summary,rows}
}
export async function run(verify=false,threads=3){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,plan,key,jobs,lookup}=setup(),release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const games=await batch(url,tag,jobs.map(t=>({...t,key,dir,verify})),null,threads)
    const rows=[...Map.groupBy(games,id).values()].map(([a,b])=>{
      assert.deepEqual(a.results.base,b.results.base)
      return {...a,results:{...a.results,...b.results},wins:[...a.wins,...b.wins],
        trials:{...a.trials,...b.trials},fog:lookup.get(id(a)).fog}
    })
    const rate=xs=>report(xs,['base',...names])
    const summary={key,hash:digest(rows),repairs:games.reduce((s,t)=>s+Object.values(t.trials)[0].repairs,0),
      play:rate(rows),fog:rate(rows.filter(t=>t.fog)),clear:rate(rows.filter(t=>!t.fog))}
    for(const [k,v] of Object.entries({rows,summary}))write(dir,k,v,verify)
    console.log(JSON.stringify({key,repairs:summary.repairs,all:summary.play.all}))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'),Number(process.env.TOLL_WORKERS||3))
