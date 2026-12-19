import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as base} from './mistvale-evolution-duty-games.mjs'
import {history} from './mistvale-evolution-entry-sector-archive.mjs'
import {verifyWin} from './mistvale-evolution-entry-archive.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {record} from './mistvale-evolution-march-archive.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {home,parents} from './mistvale-evolution-bastion-hard-source.mjs'
import {previous,groups} from './mistvale-evolution-bastion-hard-next.mjs'
import {recovered} from './mistvale-evolution-bastion-hard-resume.mjs'
import {inspect} from './mistvale-evolution-sentry-hard-games.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
const revision=version([import.meta.url,...['bastion-hard-source','bastion-hard-next','bastion-hard-build','bastion-hard-lead',
  'bastion-hard-resume','sentry-hard-games','march-recover','march-archive',
  'entry-sector-archive','entry-archive'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const nameOf=f=>relative(root,f).replaceAll('\\','/')
export const keys={
  earlier:'20e2433f458ac2a378200e9b6dfe71ac1064e989e7e4babd7dae7902b7e811e8',
  "open": "c1aaa39272b6514826c03ee14e766297613e7298b24927a07a7a536745a94c12",
  "delayed": "9c2bebf209e6cf4ef12078647d47bdd0468186f4f8a7faf18a45beb6e3438549",
  "late": "ef3f84913fd604e42912c5b2ee54452f9ea282747bb26e69f27567df1b7a06d1",
  "other": "2752eaae228a0aff88828f995ced1e0603e2ec432f99e7329875794b5e3ed797"
}
export function sealed(){
  const prior=load(previous),roots=parents(),db=hard()
  assert.deepEqual(prior.ids,db.rows.map(t=>t.id))
  const jobs=new Map(db.rows.map(t=>[t.id,t]))
  const receipts={},games=[]
  const earlier=['1-20','1-119','2-103','6-39'].map(id=>[id,10,'sanctum'])
  for(const [group,proposals] of Object.entries({...groups,earlier})){
    const branches=recovered[group]?[recovered[group],{key:keys[group]}]:[{key:keys[group]}]
    let offset=0
    for(const {key,n} of branches){
      const dir=join(home,key),plan=read(join(dir,'plan.json'))
      assert.equal(key,digest(plan))
      assert.equal(plan.driver.previous,previous)
      if(group!=='earlier'){
        assert.equal(plan.driver.group,group)
        if(!n)assert.deepEqual(plan.driver.first,recovered[group]??null)
      }
      const captured=[]
      for(const task of plan.targets.slice(0,n??plan.targets.length)){
        const [name,start,site='sanctum']=proposals[offset++]
        const {id,arm,parent}=task,src=roots[id],job=jobs.get(id)
        assert.deepEqual([id,arm,task.start,task.spec.site],[name,group,start,site])
        assert.ok(prior.remaining.includes(id))
        assert.equal(src.link,parent)
        assert.deepEqual(src.job.proof,job.proof)
        assert.deepEqual(src.controller,task.controller)
        const file=join(dir,arm,id+'.json.gz'),sample=packed(file)
        const row=inspect({roots},{job,file,task,key:digest([key,task])})
        assert.deepEqual(sample.data.trace.slice(0,task.prefix.n),src.data.trace.slice(0,task.prefix.n))
        if(row.split)assert.deepEqual(sample.data.trace.slice(0,row.split.offset),src.data.trace.slice(0,row.split.offset))
        const proof=join(dir,'proof-'+arm+'-'+id+'.json')
        if(row.actual.result.win)assert.deepEqual(read(proof),{key:row.key,link:row.link})
        const shift=sample.data.events.filter(e=>e.stage==='shift-unavailable')
        if(shift.length){
          assert.equal(src.controller.task.controller.kind,'shift')
          assert.equal(shift.length,1)
          assert.equal(shift[0].round,src.controller.task.controller.start)
          assert.deepEqual(shift[0].action,sample.data.trace[shift[0].offset][2])
        }
        games.push({kind:group,row,sample,src,proof,job,file,shift})
        captured.push(row)
      }
      if(n){
        const cancelled=plan.targets[n]
        assert.equal(cancelled.id,'2-103')
        assert.equal(existsSync(join(dir,group,cancelled.id+'.json.gz')),false)
        receipts[group+'-prefix']={key,path:nameOf(dir),n,hash:digest(captured),
          stoppedAt:cancelled.id,message:'Lost public opportunity',restarted:keys[group]}
      }else{
        const summary=read(join(dir,'summary.json'))
        assert.deepEqual(read(join(dir,'rows.json')),captured)
        assert.equal(summary.key,key)
        assert.equal(summary.n,captured.length)
        assert.equal(summary.hash,digest(captured))
        receipts[group]={...summary,path:nameOf(dir)}
      }
    }
    assert.equal(offset,proposals.length)
  }
  return {games,jobs,receipts,prior}
}
function phase(t){
  const {job,row,sample,shift}=t
  const {id,start,arm,link,actual,baseline,spec,split}=row
  const {result}=sample.data,seat=job.proof.row.seat
  return {id,arm,site:spec.site,start,link,seat,issued:sample.log.length,shift,first:split?.offset??null,
    original:split?.before??null,proposed:split?.after??null,parent:row.parent,
    base:[baseline.survived,baseline.rank],out:[actual.survived,actual.rank],changed:!!split,
    win:actual.result.win,reached:result.rounds,reason:result.reason,survivors:result.survivors,
    outAt:result.outAt,hp:result.lordHP,loss:result.losses[seat],hash:actual.result.hash}
}
export function archive(verify=false){
  const {games,jobs,receipts,prior}=sealed(),past=history(prior,load)
  const rows=games.map(phase)
  const successful=rows.filter(t=>t.win).map(t=>[t.id,t.arm])
  const report={previous,revision,receipts,n:rows.length,hash:digest(rows),successful,
    changed:rows.filter(t=>t.changed).length,unavailable:rows.filter(t=>t.shift.length).length,
    distinct:new Set(rows.map(t=>t.hash)).size,issued:rows.filter(t=>t.issued).length}
  const destination=join(home,'transfer',digest(report))
  write(destination,'summary',report,verify)
  write(destination,'rows',rows,verify)
  console.log(JSON.stringify({destination,n:report.n,successful,distinct:report.distinct,unavailable:report.unavailable}))
  if(!successful.length)return {report,rows,destination}
  const check=w=>verifyWin(jobs.get(w.id),w,packed(join(root,w.file)))
  prior.best.forEach(check)
  const attempts=[],extra=[],seen=new Map()
  for(const {kind,row,sample,proof,job,file} of games){
    const {id,arm,key,link,actual,start,parent,split}=row,{data,log}=sample
    const mode='bastion-hard-next-'+kind,{seat,config}=job.proof.row,result=actual.result
    const a={id,j:prior.ids.indexOf(id),seat,players:config.races.length,terrain:job.base.terrain,
      combat:job.base.combat,base:job.base.hash,mode,link,key,file:nameOf(file),first:split?.offset??null,
      round:split?.after?.[1]??null,orders:data.events.length,controlled:log.length,parent,start,result}
    attempts.push(a)
    if(!result.win)continue
    a.proof=nameOf(proof)
    if(seen.has(result.hash)){
      a.sameAs=seen.get(result.hash)
      continue
    }
    seen.set(result.hash,mode)
    const origin={mode,key,source:link},tag=digest([origin,data])
    const dest=join(home,'wins',tag+'.json.gz')
    if(!verify&&!existsSync(dest))compress(dest,{link:tag,origin,data})
    const w={...record(job,mode,nameOf(dest),data,tag,result),origin}
    check(w)
    extra.push(w)
  }
  const union=combine(prior,extra)
  const full=combine(past.baseline,[...past.extra,...extra])
  assert.deepEqual(full.best,union.best)
  assert.deepEqual(union.added.toSorted(),[...new Set(successful.map(t=>t[0]))].sort())
  assert.deepEqual(union.improved,[])
  const winners=union.best.filter(t=>union.added.includes(t.id))
  const cumulative={previous:prior.cumulative.previous,added:full.added,improved:full.improved,training:full.training}
  const body={revision,previous,ids:prior.ids,receipts,attempts,extra,...union,cumulative}
  const key=digest(body),folder=join(base,'recovery',key)
  write(folder,'summary',{key,...body},verify)
  const saved=load(key)
  history(saved,load)
  saved.best.forEach(check)
  const receipt={key,index:nameOf(join(folder,'summary.json')),previous,training:saved.training,remaining:saved.remaining,
    added:union.added,winners,attempts,solutions:extra}
  write(join(home,'recovery',key),'receipt',receipt,verify)
  console.log(JSON.stringify({key,remaining:receipt.remaining,training:receipt.training,winners:winners.map(t=>t.file)}))
  return {key,dir:folder,body,report,rows,destination}
}
if(import.meta.main)archive(process.argv.includes('--verify'))
