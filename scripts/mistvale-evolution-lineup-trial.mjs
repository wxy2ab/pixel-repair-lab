// Real third-arm games. One model per held-out terrain, trained only on
// the other maps' paired opening results. No assignment ID enters play.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {previous,file,outcome,summarize} from './mistvale-evolution-lineup-games.mjs'
import {analyze} from './mistvale-evolution-lineup-fit.mjs'
import {fit,forecast} from './mistvale-evolution-lineup-model.mjs'
import {portfolio} from './mistvale-evolution-lineup-portfolio.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['lineup-games','lineup-fit','lineup-policy',
  'lineup-portfolio','lineup-model','rendezvous-play','adaptive-driver','known-forts','rank-cache']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='lineup-trial/'+revision
export function design(db){
  const {rows,samples,base}=db
  const table=new Map(rows.map(t=>[t.id,t]))
  const tasks=[]
  for(const t of base.plan.tasks){
    if(t.mode!=='hall'||!table.has(t.id)||base.summary.recovered.includes(t.id))continue
    const a=table.get(t.id)
    if(a.x[11]<2)continue
    assert.equal(a.terrain,t.terrain)
    const pool=samples.filter(p=>p.terrain!==t.terrain)
    const model=fit(pool)
    assert.equal(model.n,a.n)
    assert.equal(forecast(model,a.x),a.estimate)
    const {policy,...task}=t
    tasks.push({...task,mode:'portfolio',expected:a.x,model,estimate:a.estimate,source:digest(pool)})
  }
  const plan={revision,previous,source:base.key,learning:db.key,predictions:db.summary.hash,tasks}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/lineup',key)
  return {plan,key,dir,jobs:base.jobs}
}
export function audit(job,t,data){
  const result=check(job,data)
  assert.deepEqual([job.id,digest(job.proof),job.base.hash],[t.id,t.proof,t.base])
  assert.equal(forecast(t.model,t.expected),t.estimate)
  const rounds=new Map()
  let offers=0,filled=0,previous
  for(const e of data.events){
    assert.equal(e.stage,'portfolio-'+e.role)
    assert.deepEqual(e.context,t.expected)
    assert.equal(e.estimate,t.estimate)
    assert.equal(e.gold-e.bill.gold,e.reserve)
    assert.ok(e.reserve>=0&&e.turn>=1&&e.turn<=5)
    for(const [k,n] of Object.entries(e.bill))if(k!=='gold')assert.ok(e.stock[k]>=n)
    if(e.role==='hall'){
      assert.deepEqual(e.action,{kind:'economy',op:'build',type:'hall'})
      assert.ok(t.estimate>0)
    }else{
      const n=(rounds.get(e.round)??0)+1
      rounds.set(e.round,n)
      assert.ok(n<=(e.turn===1?2:1))
      assert.ok(['recruit','hireHero'].includes(e.action.kind))
      if(e.partner){
        offers++
        assert.equal(e.turn,1)
        assert.notEqual(e.cell,e.partner.cell)
        assert.ok(e.reserve>=e.partner.bill.gold)
        for(const [k,n] of Object.entries(e.partner.bill))if(k!=='gold')
          assert.ok(e.stock[k]>=n+(e.bill[k]??0))
      }
      if(e.honored){
        assert.equal(previous.round,e.round)
        assert.deepEqual(previous.partner.action,e.action)
        assert.equal(previous.partner.cell,e.cell)
        filled++
      }
    }
    previous=e
  }
  assert.ok(offers<=1&&filled<=offers)
  return {result,offers,filled,steps:rounds.size}
}

if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({job,t,key,dir})=>{
    const data=match(M,job.proof,c=>portfolio(M,c,t.model))
    const {result}=audit(job,t,data)
    const path=file(dir,t),link=digest([key,t,data])
    if(repeat)assert.equal(link,packed(path).link)
    else{
      assert.ok(!existsSync(path))
      compress(path,{link,data})
    }
    console.log(t.id,t.estimate>0?'hall':'wing',result.win?'WIN':'lost',
      data.events.map(e=>e.turn+'-'+(e.action.hero??e.action.type)).join('/'))
    return link
  })
}
export function inspect({dir,key,jobs},t){
  const job=jobs[t.local],path=file(dir,t),{link,data}=packed(path)
  assert.equal(link,digest([key,t,data]))
  const {result,steps,offers,filled}=audit(job,t,data)
  const {seat}=t
  const orders=data.events.map(({offset,round,stage,role,action,bill,reserve})=>
    ({offset,round,stage,role,action,bill,reserve}))
  const row={id:t.id,mode:t.mode,seat,players:t.players,local:t.local,victory:t.victory,link,
    ...outcome(data,seat),control:outcome(job.base,seat),steps,offers,filled,orders,x:t.expected,
    estimate:t.estimate,model:digest(t.model)}
  const win=result.win?{job,mode:'lineup-'+t.mode,data,result,
    origin:{key,source:link,local:t.local,model:row.model,training:t.source}}:null
  return {row,win}
}
export async function run({threads=2,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=2)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const learned=await analyze({verify:true})
  const db=design(learned),{plan,key,dir,jobs}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const queue=plan.tasks.flatMap(t=>{
      if(repeat?!inspect(db,t).win:sealed||existsSync(file(dir,t)))return []
      return [{t,job:jobs[t.local],key,dir}]
    })
    console.log(JSON.stringify({dir,todo:queue.length,repeat}))
    if(queue.length)await batch(url,tag+(repeat?'/repeat':'/run'),queue,null,threads)
    const checked=plan.tasks.map(t=>inspect(db,t))
    const rows=checked.map(t=>t.row),wins=checked.map(t=>t.win).filter(Boolean)
    const summary={...summarize(key,rows),offers:rows.reduce((n,t)=>n+t.offers,0),
      filled:rows.reduce((n,t)=>n+t.filled,0),
      distinct:rows.filter(t=>!learned.base.rows.some(p=>p.id===t.id&&p.result.hash===t.result.hash)).length}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return {...db,rows,summary,wins,learned}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
