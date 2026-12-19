import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {workerData,isMainThread} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {get,baseline} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {inspect} from './mistvale-evolution-harbor-hard-games.mjs'
import {diff} from './mistvale-evolution-toll-compare.mjs'
import {home,id,book as panel} from './mistvale-evolution-bay-timing-games.mjs'
import {book as defence} from './mistvale-evolution-bay-timing-defend.mjs'
import {modes,follow} from './mistvale-evolution-bay-timing-after-policy.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['bay-timing-after-policy','bay-timing-policy','bay-timing-refuge',
 'bay-timing-games','bay-timing-defend','harbor-revisit-policy','harbor-hard-games',
 'harbor-retain','harbor-clear','toll-position','toll-compare','detach-lanes','fork-source'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='bay-after/'+revision
const failure='33d283cc527d6f4d73cc32c562a272dc331d78b3a7b3ec14c60b73294e56a470'
export function branch(source,game,pin,seat){
  const {offset,round,target}=pin
  const [k,r,a]=source.trace[offset]
  assert.deepEqual([k,r,a.kind,a.target],[seat,round,'attack',target])
  assert.deepEqual(game.data.trace.slice(0,offset+1),source.trace.slice(0,offset+1))
  assert.equal(game.notes[0].round,round)
  const change=diff(source.trace,game.data.trace,seat)
  if(change)assert.ok(change.offset>offset)
  return change
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,dir,key,choice,arm,verify,repeat,anchor})=>{
    const src=fetch(t),old=baseline(t,src).data
    const {i,index,players,terrain,seat}=t
    const file=join(dir,arm,i+'-'+seat+'.json.gz')
    const {q,pin,mode,link:sourceLink}=choice
    const a=packed(anchor)
    assert.deepEqual([a.link,digest([a.request,a.game])],[sourceLink,sourceLink])
    const request=digest([key,t,src.proof,src.env.config.policy,choice,arm])
    const replay=()=>{
      const log=[],repairs=[],notes=[]
      const data=match(M,src.proof,ctx=>{
        const team=parent(ctx,src.env.config.policy)
        const driver=follow(M,team,intent,q,mode,e=>log.push(e),notes)
        return checked(M,team,driver,e=>repairs.push(e))
      })
      return {log,repairs,notes,data}
    }
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=replay()
      branch(a.game.data,game,pin,seat)
      inspect(t,old,game,{start:q.start,span:200})
      compress(file,{game,request,link:digest([request,game])})
    }
    const {game,request:w,link}=packed(file)
    assert.equal(w,request)
    assert.equal(link,digest([request,game]))
    const change=branch(a.game.data,game,pin,seat)
    const {result:r,first,edits}=inspect(t,old,game,{start:q.start,span:200})
    if(r.win||game.repairs.length){
      const folder=join(dir,arm),name='proof-'+i+'-'+seat,done=existsSync(join(folder,name+'.json'))
      if(repeat||!done)assert.deepEqual(replay(),game)
      write(folder,name,{arm,link,request,hash:r.hash},verify||done)
    }
    const wins=r.win?[evidence(t,src.proof,arm,file,link,game.data,r)]:[]
    if(!r.win)scan({proof:src.proof,base:{...game.data,win:false}},undefined,[])
    const launch=game.notes.find(e=>e.why)?.round??null
    const trial={link,first,choice,edits,change,launch,repairs:game.repairs.length}
    return {i,index,seat,players,terrain,results:{base:t.source,[arm]:r},trials:{[arm]:trial},wins}
  })
}
export function setup(){
  const a=panel(),b=defence(),fp=join(home,'failure',failure)
  const stats=get(fp,'summary'),rows=get(fp,'rows'),p=get(fp,'plan')
  assert.deepEqual([digest(p),stats.key,digest(rows)],[failure,failure,stats.hash])
  assert.deepEqual(p.links.slice(1),[a,b].map(t=>[t.key,digest(t.summary)]))
  const selected=rows.filter(t=>t.arm!=='hold-pair'&&t.own.some(e=>e.removed)).map(r=>{
    const parent=r.arm==='timing-refuge'?b:a
    const {t}=a.selected.find(z=>id(z.t)===id(r))
    const entry=parent.rows.find(t=>id(t)===id(r))
    const {link,choice}=entry.trials[r.arm]
    assert.deepEqual([r.hash,r.link],[entry.results[r.arm].hash,link])
    return {t,source:r.arm,link,q:choice.q,pin:r.own.find(e=>e.removed)}
  })
  assert.equal(selected.length,8)
  assert.equal(new Set(selected.map(x=>id(x.t))).size,6)
  const plan={revision,failure,records:digest(stats),selected,modes}
  const key=digest(plan),dir=join(home,'after',key)
  const jobs=selected.flatMap(({t,source,...spec})=>modes.map(mode=>({
    key,dir,t,arm:source+'-'+mode,choice:{...spec,source,mode},
    anchor:join(source==='timing-refuge'?b.dir:a.dir,source,t.i+'-'+t.seat+'.json.gz')
  })))
  return {key,dir,plan,selected,jobs}
}
function summarize(key,rows){
  const all=rows.flatMap(t=>Object.entries(t.trials).map(([arm,u])=>({...u,arm,id:id(t),score:t.results[arm]})))
  assert.equal(all.length,24)
  return {key,n:all.length,hash:digest(rows),changed:all.filter(t=>t.change).length,
    unique:new Set(all.map(t=>t.id+'/'+t.score.hash)).size,
    repairs:all.reduce((n,t)=>n+t.repairs,0),timeout:all.filter(t=>t.score.timeout).length,
    solved:rows.filter(t=>t.wins.length).map(id),wins:all.filter(t=>t.score.win).map(t=>[t.id,t.arm])}
}
export function book(){
  const g=setup(),rows=get(g.dir,'rows'),summary=get(g.dir,'summary')
  assert.deepEqual(get(g.dir,'plan'),g.plan)
  assert.deepEqual(rows.map(id),[...new Set(g.selected.map(z=>id(z.t)))])
  assert.deepEqual(summary,summarize(g.key,rows))
  return {...g,rows,summary}
}
export async function run(verify=false,repeat=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,dir,plan,jobs}=setup()
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    console.log(JSON.stringify({key,n:jobs.length,pid:process.pid}))
    const output=await batch(url,tag,jobs.map(t=>({...t,verify:closed,repeat})),null,2)
    const rows=[...Map.groupBy(output,id).values()].map(group=>{
      const trials=Object.assign({},...group.map(t=>t.trials))
      assert.equal(group.length,Object.keys(trials).length)
      return {...group[0],trials,results:Object.assign({},...group.map(t=>t.results)),wins:group.flatMap(t=>t.wins)}
    })
    const summary=summarize(key,rows)
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify')||process.argv.includes('--repeat'),process.argv.includes('--repeat'))
