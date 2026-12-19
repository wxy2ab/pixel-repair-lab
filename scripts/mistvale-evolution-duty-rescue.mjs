// One receipt for previously unsolved training assignments. A shorter
// victory can improve a witness without increasing the number of maps.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {clashes} from './mistvale-evolution-rendezvous-labels.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {design,unpack,summary} from './mistvale-evolution-duty-hard.mjs'
import {trials as first} from './mistvale-evolution-duty-first-games.mjs'
import {trials as volley} from './mistvale-evolution-duty-volley-games.mjs'
import {trials as shelter} from './mistvale-evolution-duty-lord-games.mjs'
import {trials as stay} from './mistvale-evolution-duty-stay-games.mjs'
import {dir as depth,search} from './mistvale-evolution-duty-depth.mjs'
import {dir as cuts,run as prefixes} from './mistvale-evolution-duty-prefix.mjs'
import {replay} from './mistvale-evolution-duty-audit.mjs'
import {track,describe} from './mistvale-evolution-duty-first-audit.mjs'

const path=file=>relative(root,file).replaceAll('\\','/')
export function choose(a,b){
  if(!a)return b
  assert.equal(a.id,b.id)
  if(b.result.rounds!==a.result.rounds)return b.result.rounds<a.result.rounds?b:a
  if(b.result.losses!==a.result.losses)return b.result.losses<a.result.losses?b:a
  return b.orders.length<a.orders.length?b:a
}
function witness(M,job,mode,file,data,link,result){
  const {id,base,proof}=job,{seat,config,rival}=proof.row
  assert.ok(result.win&&!base.win)
  const contact=clashes(M,{proof,base:{...data,win:true}}).find(e=>e.actor===seat||e.defender===seat)
  assert.equal(data.hash,result.hash)
  const orders=data.events.map(({offset,round,stage,action})=>({offset,round,stage,action}))
  assert.ok(orders.length)
  const fork=data.trace.findIndex((e,i)=>JSON.stringify(e)!==JSON.stringify(base.trace[i]))
  assert.ok(fork>=orders[0].offset)
  return {id,seat,players:config.races.length,rival,mode,file:path(file),link,terrain:data.terrain,
    combat:data.combat,base:base.hash,result,orders,contact:contact??null,
    fork:{offset:fork,before:base.trace[fork]??null,after:data.trace[fork]}}
}
function screen(M,model,job,row,data){
  const {id,seat,link}=row,config=job.proof.row.config,win=row.results.trial.win
  const {value,pairs}=track(M,data,seat,()=>replay(M,model,{group:'hard',id,seat,config,data,link,win}))
  assert.equal(value.pairs.length,pairs.length)
  for(const [k,p] of pairs.entries())Object.assign(value.pairs[k],p)
  return {...value,results:row.results,shots:value.shots.filter(t=>t.paired)}
}
export async function recover({passes=2,verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const M=runtime(),{model}=teamModel(),restore=installKnownForts(M)
  try{
    const prev=design('duty'),base=prev.all.map(t=>unpack(t).row)
    const old=summary(prev.id,base)
    assert.deepEqual(old,read(join(prev.folder,'summary.json')))
    assert.equal(old.won.length,0)
    const ids=base.map(r=>r.id),receipts={duty:old},winners=[],held=[]
    assert.equal(ids.length,69)
    assert.equal(new Set(ids).size,ids.length)
    const enabled=[['first',first],['close',first],['volley',volley],['shelter',shelter],['stay',stay]]
    let reference
    for(const [mode,trials] of enabled){
      const db=trials.readTrial('hard',mode)
      assert.equal(db.plan.source,prev.plan.book)
      assert.deepEqual(db.plan.tasks,prev.plan.tasks)
      if(mode==='first')reference=db
      for(const job of db.jobs){
        const {row,data}=trials.unpack(job)
        assert.deepEqual(row,db.rows[job.j])
        const result=row.results.trial
        assert.equal(row.results.control.win,false)
        if(mode==='stay')held.push(screen(M,model,job,row,data))
        if(result.win)winners.push(witness(M,job,mode,job.file,data,row.link,result))
      }
      receipts[mode]=db.summary
    }
    const {summary:cut,rows}=await prefixes({verify:true})
    receipts.prefixes={key:digest(cut),count:cut.count,wins:cut.won}
    for(const r of rows.filter(t=>t.result.win)){
      const job=reference.jobs.find(j=>j.id===r.id)
      const file=join(cuts,'games',r.id+'-'+r.k+'.json.gz')
      const {link,data}=packed(file)
      assert.equal(link,r.link)
      if(r.k===reference.rows[job.j].stages.length)continue
      winners.push(witness(M,job,'prefix-'+r.k,file,data,link,r.result))
    }
    const {book,summary:status}=await search({passes,verify:true})
    receipts.depth=status
    for(const {job,history} of book)for(const r of history){
      if(!r.pass||!r.result.win)continue
      const file=join(depth,'pass-'+r.pass,'games',job.id+'.json.gz')
      const {link,data}=packed(file)
      assert.equal(link,r.link)
      winners.push(witness(M,job,'depth-'+r.pass,file,data,link,r.result))
    }
    const best=ids.map(id=>winners.filter(t=>t.id===id).reduce(choose,null)).filter(Boolean)
    const recovered=best.map(t=>t.id),remaining=ids.filter(id=>!recovered.includes(id))
    assert.equal(recovered.length+remaining.length,ids.length)
    assert.ok(winners.every(t=>recovered.includes(t.id)))
    const body={revision:version([import.meta.url,'mistvale-evolution-duty-first-audit.mjs']),
      previous:prev.plan.book,ids,receipts,stay:describe(held),winners,best,recovered,remaining,
      training:{total:1024,before:1024-ids.length,after:1024-remaining.length}}
    const key=digest(body),folder=join(home,'recovery',key)
    write(folder,'summary',{key,...body},verify)
    console.log({folder,recovered,remaining:remaining.length,training:body.training,
      stay:body.stay.formation,actual:body.stay.actual})
    return {folder,body}
  }finally{restore()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{passes:{type:'string',default:'2'},verify:{type:'boolean'}}})
  await recover({...v,passes:Number(v.passes)})
}
