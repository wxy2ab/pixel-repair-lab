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
import {root} from './mistvale-evolution-jobs.mjs'
import {frames} from './mistvale-evolution-truce-frames.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {harbor,schedule} from './mistvale-evolution-harbor-hard-policy.mjs'
export const prior='5013e23ec4393218690b6730d69ec7ba142e0dc09b0ab98d630b152a17a18d93'
export const home=join(root,'training/mistvale/evolution/harbor-hard')
const url=new URL(import.meta.url)
const revision=version([url.href,...['harbor-hard-policy','toll-hard-quarry','truce-play','truce-frames','council-games',
 'rally-field-policy','concert-hard-wind','truce-hard-wing','outrider-wing','sequence-volley','rendezvous-play',
 'known-forts','beacon-orders','pivot-source','fork-play','relief-mask','sentry-atlas'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='harbor-hard/'+revision
export const id=t=>t.i+'/'+t.seat
export function probe(M,src,intent,q){
 const log=[],repairs=[]
 const data=match(M,src.proof,ctx=>{
   const team=parent(ctx,src.env.config.policy)
   return checked(M,team,harbor(M,team,intent,q,e=>log.push(e)),e=>repairs.push(e))
 })
 return {data,log,repairs}
}
export function inspect(t,old,game,q){
 const {data,log}=game
 assert.equal(data.terrain,t.terrain)
 assert.equal(data.combat,old.combat)
 assert.equal(data.hash,traceHash(data.trace))
 for(const e of data.events)assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
 const extra=data.events.filter(e=>e.stage==='harbor-hard')
 assert.deepEqual(extra.map(({offset,...e})=>e),log)
 assert.ok(extra.every(t=>t.round>=q.start&&t.round<q.start+q.span))
 const pivot=old.trace.findIndex(([seat,r])=>t.seat===seat&&r===q.start)
 assert.ok(pivot>=0)
 assert.deepEqual(data.trace.slice(0,pivot),old.trace.slice(0,pivot))
 const offset=data.trace.findIndex((a,j)=>digest(a)!==digest(old.trace[j]??null))
 if(offset>=0){
   assert.ok(offset>=pivot)
   assert.deepEqual(data.trace.slice(0,offset),old.trace.slice(0,offset))
   assert.deepEqual(data.trace[offset].slice(0,2),old.trace[offset].slice(0,2))
   assert.equal(data.trace[offset][0],t.seat)
   assert.ok(data.trace[offset][1]<q.start+q.span)
 }else assert.deepEqual(data.trace,old.trace)
 const result=terminal(data,t.seat)
 if(result.win)assert.ok(offset>=0)
 return {result,edits:extra.length,
   first:offset===-1?null:{offset,round:data.trace[offset][1],before:old.trace[offset][2],after:data.trace[offset][2]}}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify,choice,arm,repeat})=>{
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
    if(r.win||game.repairs.length){
      const name='proof-'+i+'-'+seat,folder=join(dir,arm),done=existsSync(join(folder,name+'.json'))
      if(repeat||!done)assert.deepEqual(replay(),game)
      write(folder,name,{arm,link,request,hash:r.hash},verify||done)
    }
    const wins=r.win?[evidence(t,src.proof,arm,file,link,game.data,r)]:[]
    return {i,index,players,terrain,seat,results:{base:t.source,[arm]:r},wins,
      trials:{[arm]:{link,repairs:game.repairs.length,first,choice,edits}}}
  })
}

export function setup(){
 const base=join(home,'../toll/archive',prior)
 const plan0=get(base,'plan'),rows=get(base,'rows'),pending=get(base,'pending'),receipt=get(base,'summary')
 assert.equal(digest(plan0),prior)
 assert.equal(receipt.key,prior)
 assert.equal(receipt.hash,digest(rows))
 assert.equal(receipt.pending,digest(pending))
 assert.deepEqual(pending,rows.filter(t=>!t.wins.length).map(id))
 assert.equal(pending.length,49)
 const f=frames(),positions=new Map(f.rows.map(t=>[id(t),t.frames[0]?.p]))
 const tasks=new Map(Array.from({length:10},(_,j)=>design(j+33)).flatMap(d=>d.tasks.map(t=>[id(t),t])))
 const pendingRows=rows.filter(t=>pending.includes(id(t)))
 assert.ok(pendingRows.every(t=>positions.has(id(t))))
 const selected=pendingRows.filter(t=>positions.get(id(t))?.town>0).map(t=>{
   const x=tasks.get(id(t)),p=positions.get(id(t))
   assert.deepEqual([t.index,t.terrain,t.players,t.baseline],[x.index,x.terrain,x.players,x.source])
   return {t:x,town:p.town}
 })
 assert.equal(selected.length,35)
 const plan={prior,revision,engine:environment(),frames:f.key,intent:frozen().seal.key,selected,
    clock:'scheduled from public town capacity and number of seats, search losses only'}
 const key=digest(plan),dir=join(home,key)
 return {plan,key,dir,selected}
}
export function combine(rows,trials,arm){
 const waiting=rows.filter(t=>!t.wins.length)
 assert.deepEqual(trials.map(id),waiting.map(id))
 const byId=new Map(trials.map(q=>[id(q),q]))
 return rows.map(t=>{
   if(t.wins.length)return t
   const q=byId.get(id(t))
   assert.deepEqual([t.index,t.terrain,t.players,t.results.base],[q.index,q.terrain,q.players,q.results.base])
   assert.deepEqual(Object.keys(q.trials),[arm])
   assert.ok(!Object.hasOwn(t.trials,arm))
   const score=q.results[arm]
   assert.equal(q.wins.length,Number(score.win))
   if(score.win){
     assert.equal(q.wins[0].arm,arm)
     assert.deepEqual(q.wins[0].score,score)
     assert.equal(q.wins[0].witnessed.link,q.trials[arm].link)
   }
   return {...t,results:{...t.results,[arm]:score},trials:{...t.trials,...q.trials},wins:q.wins}
 })
}
export function book(n=5){
 const {dir,key,plan}=setup(),done=join(dir,'through-'+n)
 const rows=get(done,'rows'),summary=get(done,'summary')
 assert.deepEqual(get(dir,'plan'),plan)
 assert.equal(summary.key,key)
 assert.equal(summary.hash,digest(rows))
 assert.deepEqual(rows.map(id),plan.selected.map(q=>id(q.t)))
 return {dir,key,rows,summary}
}
export async function run(n=5,verify=false,repeat=false,threads=3){
 assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
 assert.ok(Number.isSafeInteger(n)&&n>=1&&n<=5)
 assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=3)
 const {dir,key,plan,selected}=setup(),release=verify?()=>{}:lock(dir)
 try{
   write(dir,'plan',plan,verify)
   let rows=selected.map(({t:{i,index,players,terrain,seat,source}})=>({i,index,players,terrain,seat,results:{base:source},wins:[],trials:{}}))
   const passes=[]
   for(let j=1;j<=n;j++){
     const arm='harbor-hard-'+j,path=join(dir,arm)
     const jobs=selected.filter((_,k)=>!rows[k].wins.length).map(({t,town})=>({t,choice:{q:schedule({town},t.players,j)}}))
     if(!jobs.length)break
     const stage={key,j,previous:digest(rows),choices:jobs.map(({t,choice})=>[id(t),choice])}
     write(path,'plan',stage,verify)
     console.log(JSON.stringify({key,j,count:jobs.length}))
     const trial=await batch(url,tag,jobs.map(t=>({...t,key:digest(stage),dir,arm,verify,repeat})),null,threads)
     rows=combine(rows,trial,arm)
     const added=trial.filter(t=>t.wins.length).map(id)
     const pass={key:digest(stage),hash:digest(trial),arm,n:jobs.length,added,
       changed:trial.filter(t=>t.trials[arm].first).length,
       repairs:trial.reduce((s,t)=>s+t.trials[arm].repairs,0)}
     passes.push(pass)
     for(const [k,v] of Object.entries({trial,summary:pass}))write(path,k,v,verify)
     const summary={key,passes,n:rows.length,hash:digest(rows),added:rows.filter(t=>t.wins.length).map(id),
       pending:rows.filter(t=>!t.wins.length).map(id)}
     for(const [k,v] of Object.entries({rows,summary}))write(join(dir,'through-'+j),k,v,verify)
     console.log(JSON.stringify(pass))
   }
   return {dir,key,rows,summary:get(join(dir,'through-'+passes.length),'summary')}
 }finally{release()}
}
if(isMainThread&&import.meta.main)await run(Number(process.argv[2]??5),process.argv.includes('--verify')||process.argv.includes('--repeat'),process.argv.includes('--repeat'),Number(process.env.HARBOR_WORKERS??3))
