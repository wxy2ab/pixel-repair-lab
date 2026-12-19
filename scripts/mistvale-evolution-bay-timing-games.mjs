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
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {root} from './mistvale-evolution-jobs.mjs'
import {frames} from './mistvale-evolution-truce-frames.mjs'
import {timing,layoutFor,names} from './mistvale-evolution-bay-timing-policy.mjs'
import {inspect} from './mistvale-evolution-harbor-hard-games.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
export const prior='0ce7a0e566abe12a64b5105bc5eb7f7146fe67551bf205ab842f36b34f8729b7'
export const home=join(root,'training/mistvale/evolution/bay-timing')
const url=new URL(import.meta.url)
const revision=version([url.href,...['bay-timing-policy','harbor-revisit-policy','harbor-retain','harbor-hard-games','harbor-shield','harbor-clear','toll-position','detach-lanes','contact-field','relief-public','fork-source','harbor-hard-policy','toll-hard-quarry','truce-play','truce-frames','council-games',
 'rally-field-policy','concert-hard-wind','truce-hard-wing','outrider-wing','sequence-volley','rendezvous-play',
 'known-forts','beacon-orders','pivot-source','fork-play','relief-mask','sentry-atlas'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='bay-timing/'+revision
export const id=t=>t.i+'/'+t.seat
export function probe(M,src,intent,q){
 const log=[],repairs=[],decisions=[]
 const data=match(M,src.proof,ctx=>{
   const team=parent(ctx,src.env.config.policy)
   return checked(M,team,timing(M,team,intent,q,e=>log.push(e),x=>decisions.push(x)),e=>repairs.push(e))
 })
 return {data,log,repairs,decisions}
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
    if(!r.win)scan({proof:src.proof,base:{...game.data,win:false}},undefined,[])
    const start=game.decisions.find(e=>e.reason)
    const launch=start?.launched??null
    for(const e of game.decisions){
      assert.equal(e.launched,launch&&launch<=e.x.round?launch:null)
      if(e.reason)assert.equal(e.x.round,launch)
    }
    const uses=game.data.trace.filter(([k,h,a])=>k===seat&&a.kind==='use'&&a.item==='tailwind').map(([k,h])=>h)
    assert.ok(!uses.some(h=>h>=q.start&&h<q.start+q.span&&(launch===null||h<launch)))
    const wins=r.win?[evidence(t,src.proof,arm,file,link,game.data,r)]:[]
    return {i,index,players,terrain,seat,results:{base:t.source,[arm]:r},wins,
      trials:{[arm]:{link,repairs:game.repairs.length,first,choice,edits,launch,reason:start?.reason??null,uses,roles:Object.fromEntries([...Map.groupBy(game.log,e=>e.reason)].map(([k,v])=>[k,v.length]))}}}
  })
}

export function setup(){
 const base=join(home,'../harbor/archive',prior)
 const plan0=get(base,'plan'),rows=get(base,'rows'),pending=get(base,'pending'),receipt=get(base,'summary')
 assert.equal(digest(plan0),prior)
 assert.equal(receipt.key,prior)
 assert.equal(receipt.hash,digest(rows))
 assert.equal(receipt.pending,digest(pending))
 assert.deepEqual(pending,rows.filter(t=>!t.wins.length).map(id))
 assert.equal(pending.length,32)
 const f=frames(),positions=new Map(f.rows.map(t=>[id(t),t.frames[0]?.p]))
 const tasks=new Map(Array.from({length:10},(_,j)=>design(j+33)).flatMap(d=>d.tasks.map(t=>[id(t),t])))
 const pendingRows=rows.filter(t=>pending.includes(id(t)))
 assert.ok(pendingRows.every(t=>positions.has(id(t))))
 const selected=pendingRows.filter(t=>positions.get(id(t))?.town>0).map(t=>{
   const x=tasks.get(id(t)),p=positions.get(id(t))
   assert.deepEqual([t.index,t.terrain,t.players,t.baseline],[x.index,x.terrain,x.players,x.source])
   return {t:x,town:p.town}
 })
 assert.equal(selected.length,26)
 const plan={prior,revision,engine:environment(),frames:f.key,intent:frozen().seal.key,selected,
    names,clock:'Public situation recomputed before each turn, three alternatives on the same 26 training seats'}
 const key=digest(plan),dir=join(home,key)
 return {plan,key,dir,selected}
}

const label=k=>'timing-'+k
export function summarize(rows,key){
  const groups=names.map(label)
  const arms={}
  for(const k of groups){
    const win=rows.filter(r=>r.results[k].win)
    arms[k]={wins:win.map(id),timeouts:rows.filter(r=>r.results[k].timeout).length,
      changed:rows.filter(t=>t.trials[k].first).length,
      launches:Object.fromEntries([...Map.groupBy(rows,r=>r.trials[k].reason??'none')].map(([k,v])=>[k,v.length])),
      repairs:rows.reduce((s,t)=>s+t.trials[k].repairs,0)}
  }
  const repeats=[]
  for(const row of rows){
    const grouped=Map.groupBy(['base',...groups],k=>row.results[k].hash)
    for(const list of grouped.values())if(list.length>1)repeats.push({id:id(row),arms:list})
  }
  const n=rows.length*groups.length
  return {key,n,hash:digest(rows),arms,repeats,
    unique:rows.reduce((s,t)=>s+new Set(groups.map(k=>t.results[k].hash)).size,0),
    solved:rows.filter(t=>t.wins.length).map(id),pending:rows.filter(t=>!t.wins.length).map(id)}
}
export function book(){
  const g=setup(),summary=get(g.dir,'summary'),rows=get(g.dir,'rows')
  assert.deepEqual(get(g.dir,'plan'),g.plan)
  assert.deepEqual(summary,summarize(rows,g.key))
  assert.deepEqual(rows.map(id),g.selected.map(t=>id(t.t)))
  return {...g,rows,summary}
}
export async function run(verify=false,repeat=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {plan,key,dir,selected}=setup()
  const closed=verify||existsSync(join(dir,'summary.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=selected.flatMap(({t,town})=>names.map(mode=>({
      key,t,dir,arm:label(mode),choice:{q:layoutFor(town,t.players,mode)},verify:closed,repeat
    })))
    console.log(JSON.stringify({key,dir,n:jobs.length,pid:process.pid}))
    const output=await batch(url,tag,jobs,null,2)
    const rows=selected.map(({t},j)=>{
      const parts=output.slice(j*3,j*3+3)
      assert.deepEqual(parts.map(r=>Object.keys(r.trials)[0]),names.map(label))
      for(const r of parts)assert.deepEqual([id(r),r.results.base],[id(t),t.source])
      return {...parts[0],results:Object.assign({},...parts.map(q=>q.results)),
        trials:Object.assign({},...parts.map(q=>q.trials)),wins:parts.flatMap(q=>q.wins)}
    })
    const summary=summarize(rows,key)
    for(const [k,v] of Object.entries({rows,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify')||process.argv.includes('--repeat'),process.argv.includes('--repeat'))
