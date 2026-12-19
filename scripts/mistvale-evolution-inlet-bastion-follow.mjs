// Evaluate the new two-step schedule on a full paired stream, without
// affecting the producer. A block is never also its own training data.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {home,get,save,alive,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {frame,arms,fixed,policy,search,report,train} from './mistvale-evolution-inlet-advance-cover.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {sample,compare,counts} from './mistvale-evolution-inlet-bastion-retry.mjs'
export const root=join(home,'bastion-retry')
export const input=join(home,'advance-cover','bf848d756c3ee0d37afa28e246541dc843b3639eff0631bf82e28e2c68fbfec1')
const exists=(d,k)=>existsSync(join(d,k+'.json'))
const eq=assert.deepEqual
export function row(t,model){
  const v=frame(t.x),read=k=>t[k].y
  const out=compare(model,arms,v,t.base,read,fixed,t.picks.order)
  const possible=arms.some(k=>improves(t.base,read(k)))
  return {i:t.i,seat:t.seat,won:t.base.win,...out,possible}
}
export function readBlock(b,chain,past,blocks){
  const dir=join(input,'block-'+b),ticket=get(dir,'plan'),models=get(dir,'models'),key=digest(ticket)
  eq([ticket.b,ticket.chain,ticket.models,ticket.scheduled.length],[b,chain,digest(models),8])
  eq(models,train(past,blocks))
  const batch=[]
  for(const [slot,m] of ticket.scheduled.entries()){
    const j=(b-1)*8+slot+1,folder=join(dir,String(m.i)),data=get(folder,'rows')
    eq([m.slot,m.players,m.config.seed<0x80000000,m.seats],[slot,2,true,[0,1]])
    const page=get(input,'map-'+j)
    eq(page,{chain,key,j,i:m.i,rows:digest(data),stats:report(data.rows)})
    chain=digest(page)
    eq(data.rows.map(t=>t.seat),[0,1])
    for(const t of data.rows){
      eq(t.i,m.i)
      eq(t.picks,{live:policy(models,t.x),order:search(models,t.x,t.base)})
      for(const k of arms)eq(t[k].arm,k)
      batch.push(t)
    }
  }
  const end=get(input,'closed-'+b)
  eq(end,{b,chain,key,report:report(batch),totals:report(past.concat(batch))})
  return {batch,report:end.report,chain:digest(end)}
}
export async function run(mode){
  assert.ok(['--run','--follow','--verify'].includes(mode))
  const verify=mode==='--verify',p=get(input,'plan'),spec=get(root,'plan')
  const hash=createHash('sha256').update(readFileSync(new URL('./mistvale-evolution-inlet-bastion-retry.mjs',import.meta.url))).digest('hex')
  eq([spec.split,p.split,spec.parent,spec.rule,spec.prefix,spec.afterBlock,p.arms,p.fixed],
    ['search','search',digest(p),hash,14,2,arms,fixed])
  const model=[],past=[],blocks=[],rows=[],pages=[]
  let chain=spec.parent
  for(let b=1;b<=6;b++){
    while(!exists(input,'closed-'+b)){
      if(mode!=='--follow'||!alive(input)||existsSync(join(root,'STOP')))return
      await wait(12000)
    }
    const source=readBlock(b,chain,past,blocks)
    const traces=source.batch.map(t=>row(t,model))
    const page={b,chain:source.chain,previous:digest(model),trained:model.length,diagnostic:b<=spec.afterBlock,
      traces,stats:counts(traces)}
    save(root,'block-'+b,page,verify)
    console.log(JSON.stringify({b,trained:model.length,stats:page.stats}))
    pages.push(digest(page))
    for(const t of source.batch)model.push(sample(arms,frame(t.x),t.base,k=>t[k].y))
    chain=source.chain
    past.push(...source.batch);blocks.push(source.report)
    if(!page.diagnostic)rows.push(...traces)
  }
  eq([model.length,rows.length,new Set(past.map(t=>t.i)).size],[96,64,48])
  const summary={spec:digest(spec),chain,pages,model:digest(model),all:counts(rows),
    rescue:counts(rows.filter(t=>!t.won)),polish:counts(rows.filter(t=>t.won))}
  save(root,'model',model,verify);save(root,'summary',summary,verify)
  return summary
}
if(import.meta.main)await run(process.argv[2])
