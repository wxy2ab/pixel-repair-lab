// Re-open every distinct victory in a sealed Outlook block. All outcomes
// stay downstream of forward evaluation. Never feed a polished result back
// into a block that has already been played.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as polish} from './mistvale-evolution-inlet-polish.mjs'
import {options,revised} from './mistvale-evolution-inlet-polish-play.mjs'
import {suggest,update} from './mistvale-evolution-inlet-polish-rank.mjs'
import {improves,amend} from './mistvale-evolution-inlet-revisit-rank.mjs'
import {root as upstream} from './mistvale-evolution-inlet-outlook-flow.mjs'
import {queue} from './mistvale-evolution-inlet-outlook-bank.mjs'
import {arms,response} from './mistvale-evolution-inlet-outlook-rush.mjs'
import {plan,summarize} from './mistvale-evolution-inlet-outlook-learn.mjs'

const revision=version([...sources('mistvale-evolution-inlet-outlook-revisit.mjs')])
export const root=join(home,'outlook-revisit',revision)
const eq=assert.deepEqual,exists=(d,k)=>existsSync(join(d,k+'.json'))
const group='leaders/limited/2'

export function winners(t,baseline){
  const out=[],seen=new Set()
  for(const arm of ['base',...arms]){
    const r=arm==='base'?{y:t.base,link:baseline}:t.results[arm]
    if(!r?.y.win||seen.has(r.y.hash))continue
    seen.add(r.y.hash)
    out.push({i:t.i,seat:t.seat,arm,link:r.link,y:r.y})
  }
  return out
}
export function pool(points,attempts,parent){
  const key=(p,a)=>p.offset+'/'+digest(a)
  const used=new Set(attempts.filter(t=>t.before.hash===parent.hash).map(t=>key(t.point,t.action)))
  return points.map(p=>({...p,choices:p.choices.filter(q=>!used.has(key(p,q.action)))}))
}
export function block(b,maps,chain){
  const dir=join(upstream,'block-'+b),heads=get(dir,'heads'),ticket=get(dir,'plan')
  const scheduled=maps.slice(8*b-8,8*b).map((m,slot)=>({...m,slot}))
  eq(ticket,{b,chain,scheduled,heads:digest(heads)})
  const key=digest(ticket),jobs=[],batch=[]
  for(const m of scheduled){
    const j=(b-1)*8+m.slot+1,folder=join(dir,String(m.i))
    const row=get(folder,'rows'),choices=get(folder,'choices'),page=get(upstream,'map-'+j)
    eq(page,{chain,key,j,i:m.i,rows:digest(row),stats:summarize(row.examples)})
    eq(row.examples.map(t=>[t.i,t.seat,t.terrain]),m.seats.map(s=>[m.i,s,m.terrain]))
    eq(choices.key,key)
    eq(row.examples.map(t=>plan(heads,t.trip,t.base)),choices.picks)
    eq(row.examples.map(t=>t.decision),choices.picks)
    const ref=verified(folder,key,m,null,'base')
    eq([choices.baseline,row.examples.map(t=>t.base)],[ref.link,m.seats.map(s=>terminal(ref.one.data,s))])
    for(const t of row.examples)jobs.push(...winners(t,ref.link))
    batch.push(...row.examples)
    chain=digest(page)
  }
  const close=get(upstream,'closed-'+b)
  eq([close.key,close.chain,close.b,close.report],[key,chain,b,summarize(batch)])
  return {chain:digest(close),heads,jobs,key,dir,scheduled}
}
function improve(M,mask,source,folder,key,job,model,verify){
  const {i,seat,arm}=job,map=source.scheduled.find(t=>t.i===i)
  const origin=join(source.dir,String(i)),raw=arm==='base'
  let item=verified(raw?origin:join(origin,'seat-'+seat),source.key,map,raw?null:seat,arm)
  const build=raw?((M,ctx,base)=>base):response(source.heads.hazard,arm)
  eq([item.link,terminal(item.one.data,seat)],[job.link,job.y])
  let edits=[],best=job.y,points,remaining=3
  const attempts=[]
  while(remaining-->0){
    const data=item.one.data
    points??=options(M,mask,map,seat,data,edits)
    const a=suggest(model,group,best,pool(points,attempts,best),attempts)
    if(!a)break
    const label='try-'+(attempts.length+1),next=amend(edits,{round:a.point.round,method:a.method})
    const driver=revised(build,next)
    const play=(check,recompute)=>runOne(M,mask,map,seat,label,folder,key,driver,check,recompute)
    const test=play(verify,verify),out=test.one.data,offset=a.point.offset
    eq([out.combat,out.repairs,test.receipt.repairs],[data.combat,[],0])
    eq(out.trace.slice(0,offset),data.trace.slice(0,offset))
    eq(out.trace[offset],[seat,a.point.round,a.action])
    for(const t of test.one.orders[seat])eq(out.trace[t.offset],[seat,t.round,t.action])
    const after=terminal(out,seat),accepted=improves(best,after)
    assert.notEqual(after.hash,best.hash)
    const row={label,from:item.link,link:test.link,...a,before:best,after,edits:next,accepted,prior:digest(model)}
    if(accepted&&!verify)eq(play(true,true).link,test.link)
    save(folder,label,row,verify)
    attempts.push(row)
    update(model,group,row)
    if(accepted){
      item=test;best=after;edits=next;points=null
      remaining=Math.max(remaining,2)
    }
  }
  return {job,attempts,best,link:item.link}
}
export async function run(last,mode){
  const verify=mode==='--verify'
  assert.ok(['--verify','--run','--follow'].includes(mode)&&Number.isInteger(last)&&last>=1&&last<=6)
  const {maps,key:bank}=queue(),ref=get(upstream,'plan')
  eq([ref.bank,ref.split,ref.engine,ref.opponent,ref.block,ref.arms],[bank,'search',environment(),opponent,8,arms])
  const prior=get(polish,'visit-530'),original=digest(prior),model=prior.model
  eq(original,'ece2e9ee82bde82a23d06fa57206244f36ce1016ae44e77645bfeebd0ebb5969')
  const ticket={revision,split:'search',source:digest(ref),original,group}
  const release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    console.log(root)
    save(root,'plan',ticket,verify)
    let chain=digest(ticket),previous=ticket.source
    const totals={routes:0,tried:0,attempts:0,wins:0,accepted:0,changed:0,multiple:0,rounds:0,losses:0}
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    for(let b=1;b<=last;b++){
      while(!exists(upstream,'closed-'+b)){
        assert.ok(!verify)
        if(mode!=='--follow'||!alive(upstream)||existsSync(join(root,'STOP')))return
        await wait(15000)
      }
      const source=block(b,maps,previous)
      previous=source.chain
      const dir=join(root,'block-'+b),spec={chain,previous,jobs:source.jobs,prior:digest(model)},key=digest(spec)
      save(dir,'plan',spec,verify)
      for(const [id,job] of source.jobs.entries()){
        const name='route-'+(id+1),folder=join(dir,name),closed=exists(folder,'done')
        if(!closed&&!verify&&existsSync(join(root,'STOP')))return
        const old=closed&&!verify,prior=digest(model)
        const row=old?get(folder,'done').row:improve(M,mask,source,folder,key,job,model,verify)
        eq(job,row.job)
        let best=job.y,link=job.link,hits=0
        for(const a of row.attempts){
          eq([a.from,a.before,a.accepted],[link,best,improves(best,a.after)])
          if(old){
            eq([get(folder,a.label),a.prior],[a,digest(model)])
            update(model,group,a)
          }
          totals.attempts++;totals.wins+=Number(a.after.win)
          if(a.accepted){best=a.after;link=a.link;hits++}
        }
        eq([best,link],[row.best,row.link])
        totals.routes++;totals.tried+=Number(row.attempts.length>0)
        totals.accepted+=hits;totals.changed+=Number(hits>0);totals.multiple+=Number(hits>1)
        totals.rounds+=job.y.rounds-best.rounds;totals.losses+=job.y.losses-best.losses
        const page={key,chain,prior,row,after:digest(model),totals}
        save(folder,'done',page,verify||closed)
        chain=digest(page)
        if(!old)console.log(JSON.stringify({b,i:job.i,seat:job.seat,arm:job.arm,hits,totals}))
      }
      const report={chain,key,previous,totals,model}
      save(root,'closed-'+b,report,verify)
      chain=digest(report)
    }
    if(last===6)save(root,'summary',{chain,totals,model},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??6),process.argv[3]??'--follow')
