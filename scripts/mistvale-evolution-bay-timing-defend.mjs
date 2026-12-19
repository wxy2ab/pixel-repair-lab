import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {get,baseline} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {inspect} from './mistvale-evolution-harbor-hard-games.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {book as panel,home,id} from './mistvale-evolution-bay-timing-games.mjs'
import {layout,refuge} from './mistvale-evolution-bay-timing-refuge.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['bay-timing-refuge','bay-timing-games','bay-timing-policy',
 'harbor-retain','harbor-revisit-policy','detach-lanes','contact-field','toll-position',
 'toll-hard-quarry','harbor-hard-policy'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const arm='timing-refuge',tag=arm+'/'+revision
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify,choice,repeat})=>{
    const {i,index,players,terrain,seat}=t,src=fetch(t),old=baseline(t,src).data
    const request=digest([key,t,src.proof,src.env.config.policy,choice,arm])
    const file=join(dir,arm,i+'-'+seat+'.json.gz')
    function replay(){
      const log=[],repairs=[],decisions=[]
      const data=match(M,src.proof,ctx=>{
        const team=parent(ctx,src.env.config.policy)
        const policy=refuge(M,team,intent,choice.q,e=>log.push(e),e=>decisions.push(e))
        return checked(M,team,policy,e=>repairs.push(e))
      })
      return {data,log,repairs,decisions}
    }
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=replay()
      inspect(t,old,game,choice.q)
      compress(file,{game,request,link:digest([request,game])})
    }
    const {game,link,request:w}=packed(file)
    assert.equal(w,request)
    assert.equal(link,digest([request,game]))
    const {data,log,repairs,decisions}=game
    const {result:r,edits,first}=inspect(t,old,game,choice.q)
    if(r.win||repairs.length){
      const folder=join(dir,arm),name='proof-'+i+'-'+seat,done=existsSync(join(folder,name+'.json'))
      if(repeat||!done)assert.deepEqual(replay(),game)
      write(folder,name,{arm,link,request,hash:r.hash},verify||done)
    }
    if(!r.win)scan({proof:src.proof,base:{...data,win:false}},undefined,[])
    const wins=r.win?[evidence(t,src.proof,arm,file,link,data,r)]:[]
    const start=decisions.find(t=>t.reason)
    const uses=data.trace.filter(([k,h,a])=>k===seat&&a.kind==='use'&&a.item==='tailwind').map(([,h])=>h)
    const roles=Object.fromEntries([...Map.groupBy(log,t=>t.reason)].map(([k,v])=>[k,v.length]))
    const trial={link,repairs:repairs.length,first,choice,edits,launch:start?.launched??null,reason:start?.reason??null,uses,roles}
    return {i,index,players,terrain,seat,results:{base:t.source,[arm]:r},wins,trials:{[arm]:trial}}
  })
}

function setup(){
  const g=panel(),selected=g.selected
  const plan={revision,source:g.key,records:digest(g.summary),selected,arm}
  assert.equal(selected.length,26)
  const key=digest(plan),dir=join(home,'reinforce',key)
  return {dir,key,plan,selected}
}
function summarize(rows,key){
  const triggered=k=>rows.filter(t=>t.trials[arm].roles[k]>0).length
  return {key,n:rows.length,hash:digest(rows),unique:rows.length,
    solved:rows.filter(r=>r.wins.length).map(id),pending:rows.filter(r=>!r.wins.length).map(id),
    timeout:rows.filter(r=>r.results[arm].timeout).length,repairs:rows.reduce((n,t)=>n+t.trials[arm].repairs,0),
    changes:rows.filter(r=>r.trials[arm].first).length,defendWind:triggered('defend-wind'),
    retaliate:triggered('retaliate'),shift:triggered('displace'),brace:triggered('brace')}
}
export function book(){
  const g=setup(),rows=get(g.dir,'rows'),summary=get(g.dir,'summary')
  assert.deepEqual(get(g.dir,'plan'),g.plan)
  assert.deepEqual(rows.map(id),g.selected.map(z=>id(z.t)))
  assert.deepEqual(summary,summarize(rows,g.key))
  return {...g,summary,rows}
}
function archived(g){
  const base=join(home,'archive')
  if(!existsSync(base))return false
  return readdirSync(base).some(k=>existsSync(join(base,k,'summary.json'))&&get(join(base,k),'plan').source===g.plan.source)
}
export async function run(verify=false,repeat=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const g=setup(),{dir,key,plan,selected}=g
  const closed=verify||existsSync(join(dir,'summary.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=selected.map(({t,town})=>({key,t,dir,verify:closed,repeat,choice:{q:layout(town,t.players)}}))
    console.log(JSON.stringify({key,dir,n:jobs.length,pid:process.pid}))
    const rows=[]
    while(rows.length<jobs.length){
      const threads=archived(g)?2:1
      const chunk=jobs.slice(rows.length,threads===2?jobs.length:rows.length+4)
      rows.push(...await batch(url,tag,chunk,null,threads))
      console.log(rows.length+'/'+jobs.length)
    }
    const summary=summarize(rows,key)
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify')||process.argv.includes('--repeat'),process.argv.includes('--repeat'))
