// Controlled training counterfactuals. One real purchase, then both
// controllers replan normally. Full traces survive even when both lose.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {checkedBook} from './mistvale-evolution-entry-archive.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {rollout,terminal,validate} from './mistvale-evolution-fork-play.mjs'
import {scan} from './mistvale-evolution-supply-menu.mjs'

const url=new URL(import.meta.url)
export const previous='9f484b76becd8b6903f449cd97bf5098fae9be7d0b4c9658de26ca973d3ed5e6'
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['supply-menu','adaptive-town','fork-play',
  'adaptive-driver','duty-hard','known-forts','rank-cache','entry-archive'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='supply-games/'+revision
const file=(dir,j,arm)=>join(dir,'games',j+'-'+arm+'.json.gz')
const mode=k=>'supply-'+k

export function panel(){
  const prior=checkedBook(previous,read(join(home,'recovery',previous,'summary.json')))
  const db=hard()
  assert.deepEqual(prior.ids,db.rows.map(r=>r.id))
  const records=db.rows.filter(t=>prior.remaining.includes(t.id))
  assert.deepEqual(records.map(t=>t.id),prior.remaining)
  const plan={revision,previous,source:db.key,records:records.map(t=>{
    const {config,seat}=t.proof.row
    const control=terminal(t.base,seat)
    assert.ok(!control.win)
    return {id:t.id,seat,players:config.sides,victory:config.victory,mode:config.mode,control,
      proof:digest(t.proof),terrain:t.base.terrain,combat:t.base.combat}
  })}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/supply',key)
  return {key,dir,plan,records}
}
export function fork(M,job,point,arm){
  const {offset,round,original,picks}=point,choice=picks[arm]
  const data=rollout(M,job,point,arm)
  const events=[{opening:true,offset,round,action:choice.action,stage:mode(choice.mode),original,
    budget:{gold:point.context.gold,bill:choice.bill,reserve:choice.reserve}}]
  return {...data,events}
}
export function reviewed(job,point,arm,data){
  const {seat}=job.proof.row
  const pick=point.picks[arm]
  assert.deepEqual(point.options[arm],[pick.action])
  assert.notDeepEqual(point.original,pick.action)
  assert.equal(data.issued,1)
  const {complete,issued,...result}=validate(job.base,seat,point,arm,data)
  assert.ok(complete)
  assert.deepEqual(check(job,data),result)
  assert.equal(data.events.length,1)
  const [e]=data.events
  assert.deepEqual([e.offset,e.round,e.original,e.action,e.stage],[point.offset,point.round,point.original,pick.action,mode(pick.mode)])
  assert.deepEqual(e.budget,{gold:point.context.gold,bill:pick.bill,reserve:pick.reserve})
  assert.equal(pick.reserve,point.context.gold-pick.bill.gold)
  assert.ok(pick.reserve>=0)
  for(const [k,n] of Object.entries(pick.bill))if(k!=='gold')assert.ok(point.context.stock[k]>=n)
  return result
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({job,j,dir,key,input})=>{
    const point=scan(M,job)
    write(join(dir,'menus'),String(j),{input,point},repeat)
    for(const [arm,pick] of (point?.picks??[]).entries()){
      const path=file(dir,j,arm),token=digest([key,j,input,point,arm])
      if(repeat||existsSync(path)){
        const old=packed(path)
        assert.equal(digest([token,old.data]),old.link)
        if(!repeat||!reviewed(job,point,arm,old.data).win)continue
      }
      const data=fork(M,job,point,arm),link=digest([token,data])
      if(repeat)assert.equal(link,packed(path).link)
      else{
        assert.ok(!existsSync(path))
        compress(path,{link,data})
      }
      if(data.result.winner===job.proof.row.seat)console.log('won',job.id,pick.mode,point.round,data.result.rounds)
    }
    return j
  })
}

export function inspect(db,j){
  const {records,dir,key,plan}=db,job=records[j],info=plan.records[j]
  const {input,point}=read(join(dir,'menus',j+'.json'))
  assert.equal(input,digest(info))
  const wins=[]
  const attempts=(point?.picks??[]).map((pick,arm)=>{
    const path=file(dir,j,arm),token=digest([key,j,input,point,arm])
    const {data,link}=packed(path)
    assert.equal(link,digest([token,data]))
    const result=reviewed(job,point,arm,data)
    if(result.win)wins.push({job,mode:mode(pick.mode),data,result,origin:{
      key,j,arm,source:link,offset:point.offset,round:point.round,action:pick.action}})
    return {arm,mode:pick.mode,action:pick.action,bill:pick.bill,link,result,
      outAt:data.result.outAt[info.seat],reason:data.result.reason}
  })
  assert.equal(attempts.length,new Set(attempts.map(t=>t.result.hash)).size)
  const row={...info,j,menu:digest(point),offset:point?.offset??null,round:point?.round??null,
    original:point?.original??null,attempts}
  return {row,wins}
}

export function summarize(key,rows){
  const all=rows.flatMap(r=>r.attempts.map(t=>({...t,id:r.id,round:r.round,players:r.players,
    victory:r.victory,original:r.original.op??r.original.kind,base:r.control})))
  function by(k){
    return Object.fromEntries([...Map.groupBy(all,t=>t[k])].map(([name,g])=>[name,{
      attempts:g.length,wins:g.filter(t=>t.result.win).length,
      timeouts:g.filter(t=>t.result.timeout).length}]))
  }
  return {key,hash:digest(rows),count:rows.length,attempts:all.length,byMode:by('mode'),
    byOriginal:by('original'),byPlayers:by('players'),byVictory:by('victory'),
    missing:rows.filter(t=>t.attempts.length<2).map(t=>t.id),
    wins:all.filter(t=>t.result.win).map(t=>[t.id,t.mode,t.round,t.result.rounds]),
    recovered:rows.filter(r=>r.attempts.some(t=>t.result.win)).map(t=>t.id)}
}

export async function run({threads=3,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=3)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=panel(),{plan,records,key,dir}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const unlock=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const jobs=records.flatMap((job,j)=>{
      const menu=join(dir,'menus',j+'.json')
      if(sealed&&!repeat)return []
      if(repeat&&!inspect(db,j).wins.length)return []
      if(!repeat&&existsSync(menu)&&
        (read(menu).point?.picks??[]).every((_,arm)=>existsSync(file(dir,j,arm))))return []
      return [{job,j,dir,key,input:digest(plan.records[j])}]
    })
    console.log(JSON.stringify({dir,todo:jobs.length,repeat}))
    if(jobs.length)await batch(url,tag+(repeat?'/repeat':'/run'),jobs,null,threads)
    const checked=records.map((_,j)=>inspect(db,j))
    const rows=checked.map(t=>t.row),wins=checked.flatMap(t=>t.wins)
    const summary=summarize(key,rows)
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return {key,dir,rows,summary,wins}
  }finally{unlock()}
}
if(import.meta.main&&isMainThread){
  const {values}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...values,threads:Number(values.threads??3)})
}
