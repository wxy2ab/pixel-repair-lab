// Audit completed records by applying their saved orders. Never ask a
// controller to choose again. Partial results are explicitly labelled.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup} from './mistvale-evolution-sanctuary-games.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {replay} from './mistvale-evolution-bastion-autopsy.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
const revision=version([import.meta.url,'mistvale-evolution-sanctuary-games.mjs','mistvale-evolution-bastion-autopsy.mjs'])

export function detail(M,db,t,arm,before,after){
  const task={id:t.id,arm,start:t.round-before,stop:t.round+after},job=db.jobs.get(t.id)
  const file=join(db.dir,arm,t.id+'.json.gz')
  if(!existsSync(file))return
  const {data,log,link}=packed(file),key=digest([db.key,task])
  assert.equal(link,digest([key,data,log]))
  const {result,out,rank,survived}=outcome(data,t.seat)
  assert.deepEqual(check(job,data),result)
  if(result.win)assert.deepEqual(read(join(db.dir,'proof-'+arm+'-'+t.id+'.json')),{key,link})
  const dead=out!==null&&!result.win&&!result.timeout?replay(M,{...job,base:data}):null
  const death=dead?.death.round??null
  const count=trace=>trace.filter(([k,r,a])=>k===t.seat&&r>=task.start&&r<=task.stop&&
    a.id!==t.lord&&(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill].kind==='attack')).length
  const at=t.round
  const others=trace=>trace.filter(([k,r,a])=>k===t.seat&&r===at&&a.id!==t.lord&&
    (a.kind==='move'||a.kind==='attack'||a.kind==='skill')).map(t=>t[2])
  const changed=result.hash!==t.hash
  const events=data.events
  return {id:t.id,arm,key,link,changed,win:result.win,rank,originalRank:t.original.rank,
    originalEnd:t.original.survived,end:survived,endDelta:survived-t.original.survived,
    originalDeath:t.death,death,deathDelta:death===null?null:death-t.death,
    firstTarget:dead?.strikes[0]?.round??null,remaining:dead?.death.remaining??null,
    moves:events.filter(e=>e.stage==='withdraw').length,
    supply:events.filter(e=>e.stage==='supply').map(e=>e.action.item??e.action.type??e.action.order??e.action.kind),
    originalOthers:count(job.base.trace),others:count(data.trace),
    unchangedContactOrders:digest(others(job.base.trace))===digest(others(data.trace))}
}
export function compare(rows){
  const changes=diff=>{
    const values=rows.map(diff).filter(Number.isFinite)
    return {n:values.length,better:values.filter(d=>d>0).length,worse:values.filter(d=>d<0).length,
      equal:values.filter(d=>!d).length,sum:values.reduce((a,b)=>a+b,0)}
  }
  return {n:rows.length,wins:rows.filter(t=>t.win).map(t=>t.id),changed:rows.filter(t=>t.changed).length,
    moved:rows.filter(t=>t.moves).length,supplied:rows.filter(t=>t.supply.length).length,
    unchangedContactOrders:rows.filter(t=>t.unchangedContactOrders).length,
    lord:changes(t=>t.deathDelta),end:changes(t=>t.endDelta),rank:changes(t=>t.originalRank-t.rank)}
}

export function audit(mode,verify){
  assert.ok(['once','sustained','all'].includes(mode))
  const M=runtime(),db=setup(M),restore=installKnownForts(M)
  try{
    const data=[]
    for(const [arm,before,after] of [['once',0,0],['sustained',0,5],['early',3,5]]){
      const rows=[]
      for(const t of db.plan.targets){
        const row=detail(M,db,t,arm,before,after)
        if(row)rows.push(row)
      }
      if(arm!=='early')assert.equal(rows.length,db.plan.targets.length)
      const summary=compare(rows)
      console.log(JSON.stringify({arm,summary}))
      console.log(JSON.stringify(rows.map(r=>[r.id,r.moves,r.supply.length,r.deathDelta,r.endDelta])))
      data.push({arm,summary,rows})
      if(mode===arm)break
    }
    if(mode==='all'){
      const summary=read(join(db.dir,'summary.json')),book=read(join(db.dir,'rows.json'))
      assert.equal(summary.key,db.key)
      assert.equal(summary.hash,digest(book))
      assert.deepEqual(data.flatMap(t=>t.rows.map(r=>r.link)),book.map(t=>t.link))
    }
    const name='audit-'+mode
    const body={revision,key:db.key,mode,data}
    write(db.dir,name,{...body,hash:digest(body)},verify||existsSync(join(db.dir,name+'.json')))
  }finally{restore()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{mode:{type:'string',default:'all'},verify:{type:'boolean'}}})
  audit(v.mode,v.verify)
}
