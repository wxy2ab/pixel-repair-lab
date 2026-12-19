// Verified all-seat search panels train two heads. The playable head
// receives only x. A completed reference result is offline-only.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as parent,deck,reuse} from './mistvale-evolution-inlet-contact-series.mjs'
import {arms} from './mistvale-evolution-inlet-contact-policy.mjs'
import {choose,empty,update,retry,strict,score} from './mistvale-evolution-inlet-contact-model.mjs'

const revision=version([...sources('mistvale-evolution-inlet-contact-learn.mjs')])
export const root=join(home,'contact-learn',revision)
const windowSize=18
const sum=(a,f)=>a.reduce((n,t)=>n+f(t),0)
const sq=x=>x*x
const risk={balanced:.5,bold:0,cautious:1,recent:.5}
const trial=['base',...arms,...Object.keys(risk),'live']
export function forecast(model,x){
  const picked={base:'base'}
  for(const a of arms)picked[a]=x?a:'base'
  for(const [kind,caution] of Object.entries(risk))
    picked[kind]=choose(kind==='recent'?model.recent:model.long,x,caution)
  picked.live=picked[model.head]
  return picked
}
// Guard against sustained regression. Continue training a short window
// during a rollback so it can eventually win a fresh comparison.
export function adapt(past){
  const history=past.filter(p=>!p.trainOnly).slice(-windowSize)
  const table={}
  for(const k of Object.keys(risk)){
    const delta=history.map(t=>sum(t.decisions,r=>score(r.live[k])-score(r.live.base))/t.decisions.length)
    const net=sum(delta,x=>x),penalty=Math.sqrt(sum(delta,sq))
    const changed=history.filter((t,j)=>delta[j]!==0).length
    table[k]={net,edge:net-penalty,changed}
  }
  const best=Object.keys(risk).sort((a,b)=>table[b].edge-table[a].edge)[0]
  const ready=table[best].changed>=3&&table[best].edge>0
  const stalled=history.length>=6&&table.balanced.changed>=3&&table.balanced.net<0
  return {table,batches:history.length,head:ready?best:stalled?'base':'balanced',
    state:ready?'supported':stalled?'fallback':'learning'}
}
export function decide(model,row,ordinal){
  const x=row.contact?.x
  const routes=forecast(model,x)
  const live=Object.fromEntries(Object.entries(routes).map(([k,a])=>[k,row.results[a]]))
  const search={focus:'focus',paired:'paired',early:'early',rotate:arms[ordinal%arms.length],
    adaptive:retry(model.long,x,live.base.win,ordinal)}
  const offline=Object.fromEntries(Object.entries(search).map(([k,a])=>[k,row.results[a]]))
  return {i:row.i,seat:row.seat,contact:!!x,early:x?.early===1,routes,search,live,offline}
}
export function report(pages){
  const stats={maps:pages.length,seats:0,contacts:0,early:0,live:{},search:{}}
  for(const p of pages)for(const t of p.decisions){
    stats.seats++
    stats.contacts+=Number(t.contact)
    stats.early+=Number(t.early)
    const b=t.live.base
    for(const k of trial){
      const y=t.live[k],a=stats.live[k]??={wins:0,gain:0,lost:0,changed:0,timeout:0,improved:0}
      a.wins+=Number(y.win)
      a.gain+=Number(!b.win&&y.win)
      a.lost+=Number(b.win&&!y.win)
      a.timeout+=Number(y.timeout)
      a.changed+=Number(b.hash!==y.hash)
      a.improved+=Number(b.win&&strict(b,y))
    }
    for(const [k,y] of Object.entries(t.offline)){
      const a=stats.search[k]??={games:0,commands:0,solved:0,rescued:0,improved:0,repeated:0}
      a.games+=2
      a.commands+=b.actions+y.actions
      a.solved+=Number(b.win||y.win)
      a.rescued+=Number(!b.win&&y.win)
      a.improved+=Number(b.win&&strict(b,y))
      a.repeated+=Number(b.hash===y.hash)
    }
  }
  return stats
}
function validateRows(job,rows){
  const {map}=job
  assert.deepEqual(rows.map(r=>[r.i,r.seat]),map.seats.map(k=>[map.i,k]))
  for(const row of rows){
    const {contact,first,results,links,alias}=row
    assert.deepEqual(Object.keys(results),['base',...arms])
    const offset=Math.min(...Object.values(first).map(t=>t.offset),Infinity)
    assert.equal(contact?.offset??Infinity,offset)
    if(contact){
      assert.equal(contact.x.round,contact.round)
      assert.equal(contact.x.flags,arms.map(k=>Number(first[k]?.offset===offset)).join(''))
    }
    for(const [a,y] of Object.entries(results)){
      assert.ok(y.hash.length===64&&links[a].length===64&&y.win===(y.winner===row.seat)&&y.actions>0)
      if(a==='base')continue
      const from=reuse(a,first)
      assert.equal(alias[a],from)
      if(from)assert.deepEqual([results[from],links[from]],[y,links[a]])
    }
  }
}
export async function run(limit,mode){
  const source=get(parent,'plan')
  assert.deepEqual(source,deck())
  assert.ok(Number.isSafeInteger(limit)&&limit>=1&&limit<=source.jobs.length&&['run','follow','verify'].includes(mode))
  const verify=mode==='verify',release=verify?()=>{}:lock(root)
  try{
    const spec={revision,source:digest(source),split:'search',windowSize,risk}
    save(root,'plan',spec,verify)
    const past=[],recentRows=[],long=empty()
    let chain=digest(spec),upstream=spec.source,ordinal=0
    console.log(JSON.stringify({revision,mode,limit}))
    for(let n=0;n<=source.jobs.length;n++){
      const job=source.jobs[n],map=job?.map,model={long,recent:recentRows.reduce(update,empty()),...adapt(past)}
      const dir=join(root,'step-'+n),arrived=job&&existsSync(join(parent,String(map.i),'plan.json'))
      const fixed=existsSync(join(dir,'ready.json')),trainOnly=fixed?get(dir,'ready').trainOnly:!!arrived
      const setup={chain,upstream,n,job:job?digest(job):null,model:digest(model),trainOnly}
      save(dir,'model',model,verify||fixed)
      save(dir,'ready',setup,verify||fixed)
      const mark=digest(setup)
      if(!job){
        save(root,'summary',{mark,chain,upstream,all:report(past),forward:report(past.filter(t=>!t.trainOnly))},verify)
        return
      }
      if(n>=limit)return
      const stampName='map-'+(n+1),file=join(parent,stampName+'.json')
      while(mode==='follow'&&!existsSync(file)&&alive(parent))await wait(10000)
      if(!existsSync(file)&&!verify)return
      const stamp=get(parent,stampName),raw=join(parent,String(map.i))
      const meta=get(raw,'plan'),rows=get(raw,'rows')
      assert.deepEqual(meta,{chain:upstream,job,split:'search'})
      assert.deepEqual([stamp.chain,stamp.key,stamp.i,stamp.hash],[upstream,digest(meta),map.i,digest(rows)])
      validateRows(job,rows)
      upstream=digest(stamp)
      const decisions=rows.map(row=>decide(model,row,ordinal++))
      const data={mark,upstream,trainOnly,i:map.i,decisions}
      past.push(data)
      const results={...data,all:report(past),forward:report(past.filter(t=>!t.trainOnly))}
      save(dir,'closed',results,verify)
      chain=digest(results)
      recentRows.push(rows)
      if(recentRows.length>windowSize)recentRows.shift()
      update(long,rows)
      console.log(JSON.stringify({n:n+1,i:map.i,trainOnly,head:model.head,live:results.all.live.live,
        search:results.all.search.adaptive,forward:results.forward.maps}))
    }
  }finally{release()}
}
if(import.meta.main)await run(Number(process.argv[2]??323),process.argv[3]?.slice(2)??'run')
