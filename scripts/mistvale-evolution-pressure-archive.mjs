// Extend the full hard-training history with genuine terminal witnesses.
// Verify the winning commands from scratch before publishing a new book.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {history} from './mistvale-evolution-entry-sector-archive.mjs'
import {checkedBook,verifyWin} from './mistvale-evolution-entry-archive.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {witness} from './mistvale-evolution-joint-recover.mjs'
import {previous} from './mistvale-evolution-lineage-games.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {run as hardSet} from './mistvale-evolution-pressure-hard.mjs'
import {taskList,run as pairs} from './mistvale-evolution-pressure-pair.mjs'
import {reroute} from './mistvale-evolution-pressure-raid.mjs'
import {run as sweep} from './mistvale-evolution-pressure-sweep.mjs'

const revision=version([import.meta.url,...['entry-archive','entry-sector-archive','march-recover','joint-recover',
  'lineage-games','pressure-hard','pressure-pair','pressure-raid','pressure-sweep'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const folder=key=>join(home,'recovery',key)
const load=key=>checkedBook(key,read(join(folder(key),'summary.json')))
export async function archive({verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const prior=load(previous),past=history(prior,load),db=hard()
  assert.deepEqual(prior.ids,db.rows.map(t=>t.id))
  const jobs=new Map(db.rows.map(t=>[t.id,t]))
  const audit=w=>verifyWin(jobs.get(w.id),w,packed(join(root,w.file)))
  prior.best.forEach(audit)
  const study=await hardSet({verify:true})
  assert.deepEqual(study.rows.map(t=>t.id),prior.remaining)
  assert.deepEqual(study.summary.recovered,[])
  await pairs({verify:true})
  const pair=read(join(taskList().folder,'summary.json'))
  assert.deepEqual(pair.won,[])
  const set=await sweep({verify:true}),extra=[],attempts=[]
  const M=runtime(),undo=installKnownForts(M)
  try{
    for(const [mode,list,rows] of [['pressure-raid',set.base.games,set.base.rows],['pressure-sweep',set.jobs,set.rows]]){
      for(const [index,t] of list.entries()){
        const {id,actual,link}=rows[index],{job,plan,option}=t,{seat,config}=job.proof.row
        assert.ok(prior.remaining.includes(id))
        assert.equal(job.id,id)
        const {data}=packed(t.file)
        assert.equal(link,digest([t.key,data]))
        assert.deepEqual(job.proof,jobs.get(id).proof)
        const record={id,j:prior.ids.indexOf(id),seat,players:config.races.length,terrain:job.base.terrain,
          combat:job.base.combat,base:job.base.hash,mode,link,key:t.key,
          file:relative(root,t.file).replaceAll('\\','/'),first:plan.offset,round:plan.round,
          action:option.action,orders:data.events.length,result:actual.result}
        attempts.push(record)
        if(!record.result.win)continue
        const repeated=reroute(M,job,plan,option)
        assert.equal(digest([t.key,repeated]),link)
        assert.deepEqual(repeated.trace,data.trace)
        assert.deepEqual(repeated.result,data.result)
        const w=witness(job,mode,data,record.result,{mode,source:link,key:t.key},verify)
        audit(w)
        extra.push(w)
      }
    }
  }finally{undo()}
  const union=combine(prior,extra)
  assert.ok(union.added.length)
  assert.equal(union.added.length,new Set(extra.map(w=>w.id)).size)
  const full=combine(past.baseline,[...past.extra,...extra])
  assert.deepEqual(full.best,union.best)
  const cumulative={previous:prior.cumulative.previous,added:full.added,improved:full.improved,training:full.training}
  const receipts={hard:study.summary,pair,raid:set.base.summary,sweep:set.summary}
  const body={revision,previous,ids:prior.ids,receipts,attempts,extra,...union,cumulative}
  const key=digest(body),dir=folder(key)
  write(dir,'summary',{key,...body},verify)
  history(load(key),load)
  console.log(JSON.stringify({key,dir,attempts:attempts.length,added:union.added,training:union.training,
    remaining:union.remaining.length,winning:union.best.filter(w=>union.added.includes(w.id)).map(w=>[w.id,w.mode,w.file])}))
  return {key,dir,body}
}
if(import.meta.main)await archive(parseArgs({options:{verify:{type:'boolean'}}}).values)
