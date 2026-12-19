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
import {rush,deploy} from './mistvale-evolution-harbor-hard-pounce.mjs'
import {book as previous,id,combine,inspect} from './mistvale-evolution-harbor-hard-games.mjs'
export const prior='0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7'
export const home=join(root,'training/mistvale/evolution/harbor-hard')
const url=new URL(import.meta.url)
const revision=version([url.href,...['harbor-hard-policy','harbor-hard-games','harbor-hard-pounce','detach-lanes','contact-field','toll-hard-quarry','truce-play','truce-frames','council-games',
 'rally-field-policy','concert-hard-wind','truce-hard-wing','outrider-wing','sequence-volley','rendezvous-play',
 'known-forts','beacon-orders','pivot-source','fork-play','relief-mask','sentry-atlas'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='harbor-hard-next/'+revision
export function probe(M,src,intent,q){
 const log=[],repairs=[]
 const data=match(M,src.proof,ctx=>{
   const team=parent(ctx,src.env.config.policy)
   return checked(M,team,rush(M,team,intent,q,e=>log.push(e)),e=>repairs.push(e))
 })
 return {data,log,repairs}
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
 const frozenBook=previous()
 assert.equal(frozenBook.key,prior)
 const f=frames(),positions=new Map(f.rows.map(t=>[id(t),t.frames]))
 const waiting=frozenBook.rows.filter(t=>!t.wins.length)
 assert.deepEqual(waiting.map(id),frozenBook.summary.pending)
 const selected=get(frozenBook.dir,'plan').selected.filter(({t})=>frozenBook.summary.pending.includes(id(t))).map(({t,town})=>{
   const history=positions.get(id(t))
   assert.equal(history[0].p.town,town)
   return {t,town,last:history.at(-1).p.round}
 })
 assert.deepEqual(waiting.map(id),selected.map(q=>id(q.t)))
 const plan={prior,revision,engine:environment(),frames:f.key,intent:frozen().seal.key,selected,
    priorHash:frozenBook.summary.hash,clock:'schedule based on last own opportunity in the original loss, never use a later live outcome'}
 const key=digest(plan),dir=join(home,key)
 return {plan,key,dir,selected}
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
     const arm='harbor-hard-next-'+j,path=join(dir,arm)
     const jobs=selected.filter((_,k)=>!rows[k].wins.length).map(({t,town,last})=>({t,choice:{q:deploy(town,t.players,last,j)}}))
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
