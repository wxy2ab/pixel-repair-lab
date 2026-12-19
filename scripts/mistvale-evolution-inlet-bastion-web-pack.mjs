// Offline exporter. Only closed SEARCH pages can contribute a centre.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {arms,fixed,train,report,policy,search} from './mistvale-evolution-inlet-advance-cover.mjs'
import {root} from './mistvale-evolution-inlet-advance-cover-run.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {bundle,home as output,persist} from './mistvale-evolution-inlet-bastion-web-bundle.mjs'
const eq=assert.deepEqual
const planKey='439e657d2ef04385d1771a42b07cbdeae06b6041971ed7735e0a05b7a6c3b5af'
export function latest(){
  let n=0
  while(n<6&&existsSync(join(root,'closed-'+(n+1)+'.json')))n++
  return n
}
export function sample(job,k){
  const {dir,key,m,t}=job,seat=t.seat
  assert.ok(arms.includes(k))
  const item=verified(dir,key,m,seat,k),{one,link,receipt}=item
  const {observations,data,orders}=one
  verifyTrace(data)
  eq([data.terrain,receipt.repairs,receipt.n,receipt.hash],[m.terrain,0,data.trace.length,data.hash])
  eq([link,terminal(data,seat),orders[seat].length,k],[t[k].link,t[k].y,t[k].orders,t[k].arm])
  const marks=observations.filter(e=>e.value.stage==='cover')
  eq(marks.map(e=>[e.value.arm,e.value.x]),[[k,t.x]])
  eq(data.trace[marks[0].offset].slice(0,2),[seat,4])
  for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
  return item
}
export function archive(n=latest()){
  assert.ok(Number.isSafeInteger(n)&&n>0&&n<=latest(),'Choose a sealed SEARCH block')
  const plan=get(root,'plan')
  eq([digest(plan),plan.split,plan.arms,plan.fixed],[planKey,'search',arms,fixed])
  let chain=planKey
  const batches=[],all=[],reports=[],seen=new Set()
  for(let b=1;b<=n;b++){
    const close=get(root,'closed-'+b),dir=join(root,'block-'+b),ticket=get(dir,'plan'),key=digest(ticket)
    const model=train(all,reports),batch=[],jobs=[]
    eq(get(dir,'models'),model)
    eq([ticket.b,ticket.chain,ticket.models,ticket.scheduled.length],[b,chain,digest(model),8])
    for(const [slot,m] of ticket.scheduled.entries()){
      const j=8*b-7+slot,folder=join(dir,String(m.i)),data=get(folder,'rows'),page=get(root,'map-'+j)
      eq([m.slot,m.seats,m.players],[slot,[0,1],2])
      assert.ok(!seen.has(m.i)&&m.config.seed>0&&m.config.seed<0x80000000)
      seen.add(m.i)
      eq(page,{chain,key,j,i:m.i,rows:digest(data),stats:report(data.rows)})
      eq(data.rows.map(t=>t.seat),m.seats)
      for(const t of data.rows){
        const seatDir=join(folder,'seat-'+t.seat),choice=get(seatDir,'choices')
        eq(t.i,m.i)
        const {i,seat,x,base,prior,before,picks}=t
        eq(picks,{live:policy(model,x),order:search(model,x,base)})
        eq(choice,{key,origin:choice.origin,i,seat,x,base,prior,before,picks})
        const job={b,m,t,key,dir:seatDir}
        let common
        for(const k of arms){
          const {one}=sample(job,k)
          const start=one.observations.find(e=>e.value.stage==='cover').offset
          const prefix=digest([one.data.combat,one.data.trace.slice(0,start)])
          common??=prefix
          eq(prefix,common)
        }
        jobs.push(job)
      }
      chain=digest(page);batch.push(...data.rows)
    }
    all.push(...batch)
    const stats=report(batch)
    eq(close,{b,chain,key,report:stats,totals:report(all)})
    reports.push(stats);chain=digest(close)
    batches.push({b,chain,model,jobs})
  }
  return {n,chain,batches,all,model:train(all,reports)}
}
export async function pack(n=latest(),verify=false){
  const source=archive(n),{model,chain}=source
  const {js,params,bytes,key,sources}=await bundle(model),dir=join(output,'through-'+n,key)
  const manifest={split:'search',through:n,plan:planKey,chain,trained:digest(model),
    seats:source.all.length,centres:params.centres.length,pause:params.pause,
    parameters:digest(params),key,bytes,sources}
  persist(join(dir,'controller.js'),js,verify)
  save(dir,'parameters',params,verify)
  save(dir,'manifest',manifest,verify)
  return {source,js,params,manifest,dir}
}
if(import.meta.main){
  const {dir,manifest}=await pack(process.argv[2]?Number(process.argv[2]):latest(),process.argv.includes('--verify'))
  console.log(dir,JSON.stringify(manifest))
}
