// Three certified continuations per seat. Store every full loss beside
// every win. Resume at missing descendants without replaying ancestors.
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
import {checkedBook} from './mistvale-evolution-entry-archive.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {fork,play,review,better,ancestor} from './mistvale-evolution-lineage-search.mjs'
import {phases} from './mistvale-evolution-lineage-policy.mjs'

const url=new URL(import.meta.url)
export const previous='da5fde82d8551cdf7f3649a0921817d5ea2453ac9e1e57520b6a56c27fd512e4'
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['lineage-policy','lineage-search','duty-hard',
  'lineup-games','rendezvous-play','adaptive-driver','known-forts','rank-cache','entry-archive']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='lineage/'+revision
export const file=(dir,id,stage)=>join(dir,'games',id+'-'+stage+'.json.gz')

export function source(){
  const prior=checkedBook(previous,read(join(home,'recovery',previous,'summary.json')))
  const db=hard()
  assert.deepEqual(db.rows.map(t=>t.id),prior.ids)
  const plans=new Map(),tasks=[]
  const records=db.rows.filter(job=>prior.remaining.includes(job.id)).map((job,local)=>{
    const {seat,config}=job.proof.row
    const initial=['hall','wing','portfolio'].map(mode=>{
      const t=prior.attempts.find(t=>t.id===job.id&&t.mode==='lineup-'+mode)
      assert.ok(t&&!t.result.win)
      const path=join(root,'training/mistvale/evolution/lineup',t.key)
      if(!plans.has(t.key)){
        const plan=read(join(path,'plan.json'))
        assert.equal(digest(plan),t.key)
        plans.set(t.key,plan)
      }
      const task=plans.get(t.key).tasks.find(q=>q.id===job.id&&q.mode===mode)
      assert.equal(task.proof,digest(job.proof))
      const {link,data}=packed(join(root,t.file))
      assert.equal(link,digest([t.key,task,data]))
      assert.equal(link,t.link)
      assert.deepEqual(check(job,data),t.result)
      return {link,mode,data,initial:true,actual:outcome(data,seat)}
    })
    const task={id:job.id,local,seat,players:config.races.length,terrain:job.base.terrain,
      combat:job.base.combat,base:job.base.hash,proof:digest(job.proof),
      parents:initial.map(t=>[t.mode,t.link]),root:ancestor(initial,0).link}
    tasks.push(task)
    return {job,initial,task}
  })
  assert.deepEqual(tasks.map(t=>t.id),prior.remaining)
  const plan={revision,previous,source:db.key,phases,tasks}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/lineage',key)
  return {key,dir,plan,records,prior}
}
export function inspect(record,key,dir,M=null,mode='read'){
  const {job,initial,task}=record,all=initial.slice(),attempts=[],wins=[]
  const {seat,id}=task
  for(const [stage,phase] of phases.entries()){
    const path=file(dir,id,stage),token=digest([key,task,stage])
    const parent=ancestor(all,stage)
    if(mode==='run'&&!existsSync(path)){
      const edit=fork(M,job,all,stage)
      assert.ok(edit,'No legal branch in '+id+'/'+stage)
      const data=play(M,job,edit)
      const actual=review(job,all,stage,edit,data)
      const link=digest([token,edit,data])
      assert.ok(!existsSync(path))
      compress(path,{link,edit,data})
      console.log(id,phase,edit.round,edit.choice.action.hero??edit.choice.action.type,
        actual.result.win?'WIN':'lost',actual.rank,actual.survived)
    }
    const {edit,data,link}=packed(path)
    assert.equal(link,digest([token,edit,data]))
    const actual=review(job,all,stage,edit,data)
    if(mode==='repeat'){
      const expected=fork(M,job,all,stage)
      assert.deepEqual(edit,expected)
      if(actual.result.win){
        const replay=play(M,job,expected)
        assert.equal(link,digest([token,expected,replay]))
        console.log('verified',id,phase,actual.result.rounds)
      }
    }
    const row={phase,stage,link,parent:parent.link,parentName:parent.mode,prior:parent.actual,
      offset:edit.offset,round:edit.round,extends:edit.extends,opportunities:edit.alternatives,
      before:parent.data.trace[edit.offset][2],action:edit.choice.action,bill:edit.choice.bill,
      reserve:edit.choice.reserve,program:edit.plan,actual}
    attempts.push(row)
    if(actual.result.win)wins.push({job,mode:'lineage-'+phase,data,result:actual.result,
      origin:{key,source:link,stage,parent:parent.link,offset:edit.offset,program:digest(edit.plan)}})
    all.push({mode:phase,link,data,edit,actual})
  }
  const best=all.reduce(better,null)
  return {wins,row:{id,seat,root:task.root,attempts,best:best.link,final:best.actual}}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({record,key,dir})=>
    digest(inspect(record,key,dir,M,repeat?'repeat':'run').row))
}
export function summarize(key,rows){
  const attempts=rows.flatMap(t=>t.attempts.map(a=>({...a,id:t.id})))
  const byPhase=Object.fromEntries([...Map.groupBy(attempts,t=>t.phase)].map(([k,g])=>[k,{
    count:g.length,extended:g.filter(t=>t.extends).length,
    wins:g.filter(t=>t.actual.result.win).map(t=>t.id),
    better:g.filter(t=>t.actual.rank<t.prior.rank).length,
    worse:g.filter(t=>t.actual.rank>t.prior.rank).length,
    operations:Object.fromEntries([...Map.groupBy(g,t=>t.action.op??t.action.kind)].map(([op,o])=>[op,o.length]))
  }]))
  return {key,count:rows.length,hash:digest(rows),attempts:attempts.length,
    recovered:rows.filter(t=>t.final.result.win).map(t=>t.id),byPhase}
}
export async function run({threads=2,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=2)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=source(),{dir,key,records,plan}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const queue=records.flatMap(record=>{
      if(repeat?!inspect(record,key,dir).wins.length:
        sealed||phases.every((_,stage)=>existsSync(file(dir,record.job.id,stage))))return []
      return [{record,key,dir}]
    })
    console.log(JSON.stringify({dir,todo:queue.length,repeat}))
    if(queue.length)await batch(url,tag+(repeat?'/repeat':'/run'),queue,null,threads)
    const all=records.map(t=>inspect(t,key,dir))
    const rows=all.map(t=>t.row),wins=all.flatMap(t=>t.wins)
    const summary=summarize(key,rows)
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return {...db,rows,wins,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
