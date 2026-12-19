// Offline catalogue only. Verify complete SEARCH receipts against the
// archived parents, never simulate or resume a producer.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readdirSync,readFileSync} from 'node:fs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {project as previous,extend} from './mistvale-evolution-inlet-archive-mix.mjs'
import {count,verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {anchor,loadBase} from './mistvale-evolution-inlet-pending-source.mjs'
import {select,difference,rollup} from './mistvale-evolution-inlet-pending-wave.mjs'
import {inputs,source,end} from './mistvale-evolution-inlet-fastprefix-polish-input.mjs'
import {summarize} from './mistvale-evolution-inlet-fastprefix-polish.mjs'
import {improves,amend} from './mistvale-evolution-inlet-revisit-rank.mjs'

const eq=assert.deepEqual
const batch='0041cb4ab9422852864b5182af6068d831b709a56262e7a3e39f3f8e4ed1ce18'
const key='f6d475b82b4cccd41b4a32afdef176de8be896c03031ca36f949861428382e65'
const wave=join(home,'pending-wave',batch),polish=join(home,'../inlet-fastprefix/polish',key)
export const root=join(home,'../inlet-archive/wave')
const revision=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))

function check(item,map,seat,combat){
  const {receipt,one:{data,orders}}=item
  assert.ok(map.config.seed>0&&map.config.seed<0x80000000)
  eq([data.terrain,data.combat,receipt.hash,receipt.n,receipt.repairs],
    [map.terrain,combat,data.hash,data.trace.length,0])
  verifyTrace(data)
  for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
  return terminal(data,seat)
}
function known(row,link,y){
  assert.ok(row.attempts.some(a=>a.link===link&&a.hash===y.hash))
  eq(row.traces.find(t=>t.hash===y.hash),y)
}
export function feedback(job,choice,trials){
  const seen=new Set(job.hashes)
  let j=0
  const play=pair=>{
    let novel=0,wins=0
    for(const arm of pair){
      const t=trials[j++]
      eq([t.arm,t.novel],[arm,!seen.has(t.y.hash)])
      if(t.novel){novel++;wins+=Number(t.y.win)}
      seen.add(t.y.hash)
    }
    return {i:job.i,problem:job.problem,pair,novel,wins}
  }
  const first=play(choice.pair),out=[first]
  if(!first.novel&&choice.backup.length)out.push(play(choice.backup))
  eq(j,trials.length)
  return out
}
function queue(visits,lookup,add){
  const p=get(wave,'plan')
  eq([p.split,p.revision,p.anchor,digest(p)],['search',batch,anchor,'0be1205368e161099c1eb2bc24a58e0621358df0b5265d839f715a42aeaa5773'])
  assert.ok(Number.isSafeInteger(visits)&&visits>=0&&visits<=p.jobs.length)
  const rows=[],history=[]
  let chain=digest(p)
  for(const [j,job] of p.jobs.slice(0,visits).entries()){
    const n=j+1,name='visit-'+n,dir=join(wave,'job-'+n)
    const {map,i,seat}=job,prior=lookup(map,seat),base=loadBase(job)
    known(prior,base.link,job.base.y)
    assert.ok(job.hashes.every(h=>prior.traces.some(t=>t.hash===h)))
    eq([job.rank,map.i],[n,i])
    const choice=select(job,history,p.initial),ticket={chain,i,seat,choice,job:digest(job)}
    eq(get(dir,'plan'),ticket)
    const k=digest(ticket),page=get(wave,name),{trials}=page.row
    const report=feedback(job,choice,trials)
    for(const [idx,t] of trials.entries()){
      eq(t,get(dir,'trial-'+(idx+1)))
      const item=verified(dir,k,map,seat,t.arm),ref=base.one.data
      const y=check(item,map,seat,ref.combat),diff=difference(item.one.data.trace,ref.trace)
      if(diff)eq(diff.now[0],seat)
      eq(t,{i,seat,arm:t.arm,link:item.link,y,novel:t.novel,diff,orders:item.one.orders[seat].length})
      add(map,seat,{stream:'pending-wave',page:name,label:t.arm,y,link:t.link},
        {local:t.novel&&y.win,original:base.link,first:diff?.offset??null,novel:t.novel})
    }
    const row={i,seat,choice,trials,feedback:report}
    history.push(...report)
    rows.push(row)
    eq(page,{chain,key:k,n,row,totals:rollup(rows)})
    chain=digest(page)
  }
  return {batch,plan:digest(p),anchor,visits,chain,totals:rollup(rows)}
}
export function cut(parent,one,seat,branch){
  const {action,point:{offset,round}}=branch,a=parent.data.trace,b=one.data.trace
  assert.ok(Number.isSafeInteger(offset)&&offset>=0)
  eq(b.slice(0,offset),a.slice(0,offset))
  eq(a[offset].slice(0,2),[seat,round])
  eq(b[offset],[seat,round,action])
  assert.notDeepEqual(b[offset],a[offset])
}
function branches(lookup,add){
  const p=get(polish,'plan'),s=get(polish,'summary'),jobs=inputs(),rows=[]
  eq([digest(p),p.source,p.end,p.through,p.split,p.jobs.length,digest(s)],
    [key,source,end,449,'search',2,'d9272b421ace3c4568ae1014d24a5883f94ff7dfefdc2e6bf7cd690817dbafd1'])
  for(const [j,t] of p.jobs.entries()){
    const {map,id,seat,parent,baseline,latest,latestLink,attempts}=jobs[j],prior=lookup(map,seat)
    eq([t.id,t.seat,t.i,t.terrain,t.parent,t.baseline,t.latest,t.latestLink,t.branches.length],
      [id,seat,map.i,map.terrain,parent.link,baseline,latest,latestLink,3])
    known(prior,parent.link,baseline)
    known(prior,latestLink,latest)
    for(const b of t.branches){
      const {label,method,point:{round,offset}}=b
      eq(b.edits,amend(parent.edits,{round,method}))
      const row=get(polish,label),item=verified(polish,key,map,seat,label)
      const after=check(item,map,seat,parent.one.data.combat)
      cut(parent.one,item.one,seat,b)
      const improved=improves(baseline,after),local=improves(latest,after)
      const duplicate=attempts.find(a=>a.after.hash===after.hash)?.link??null
      const confirmed=improved?{one:digest(item.one),receipt:digest(item.receipt),hash:after.hash}:null
      eq([row.key,row.id,row.label,row.link,row.after,row.from,row.proof.cut.offset,row.improved,
        row.beatLatest,row.confirmed,row.duplicate,row.repairs],
        [key,id,label,item.link,after,parent.link,offset,improved,local,confirmed,duplicate,0])
      rows.push(row)
      add(map,seat,{stream:'fastprefix-polish',page:'summary',label,y:after,link:item.link},
        {local,original:parent.link,first:offset,improved,latestLink})
    }
  }
  eq(s,{key,hash:digest(rows),setup:s.setup,...summarize(s.setup,rows)})
  return {key,summary:digest(s),hash:s.hash}
}
export function project({base,cut,pages,visits=count(readdirSync(wave),'visit-')}={}){
  const d=previous({base,cut,pages})
  const r=extend(d,(lookup,add)=>({queue:queue(visits,lookup,add),polish:branches(lookup,add)}))
  const {changes,records,additions,pending,before,stats,byStream,effects,evidence}=r
  const plan={revision,split:'search',usage:'offline-only',base:d.plan.base,cut:d.plan.cut,pages:d.plan.pages,
    parent:d.summary.key,original:d.summary.records,visits,evidence,changes:digest(changes),additions:digest(additions)}
  const summary={key:digest(plan),parent:plan.parent,visits,before,stats,byStream,effects,
    records:digest(records),pending:digest(pending)}
  return {...d,records,pending,changes,additions,summary,plan}
}
export function snapshot(id){
  if(id!==undefined)assert.match(id,/^[a-f0-9]{64}$/)
  const args=id?get(join(root,id),'plan'):{}
  const d=project(args),dir=join(root,d.summary.key)
  if(id)eq(d.summary.key,id)
  for(const name of ['plan','summary','pending','changes','additions'])save(dir,name,d[name],!!id)
  return d.summary
}
if(import.meta.main){
  const [op,id,...rest]=process.argv.slice(2)
  assert.ok(!rest.length&&(!op||op==='--verify'&&id||op==='--snapshot'&&!id))
  console.log(JSON.stringify(op?snapshot(id):project().summary))
}
