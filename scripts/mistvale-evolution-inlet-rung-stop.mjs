// Learn an optimal-stopping approximation over fully evaluated prefixes.
// A decline ends all interventions, so every policy path has a real game.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {setPriority,constants} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime,game,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {root as parent,setup} from './mistvale-evolution-inlet-rung-loop.mjs'
import {check} from './mistvale-evolution-inlet-rung-play.mjs'
import {opportunity} from './mistvale-evolution-inlet-rung-policy.mjs'
import {guarded,vector} from './mistvale-evolution-inlet-rung-stop-policy.mjs'
import {fit,evaluate,summary} from './mistvale-evolution-inlet-rung-stop-learn.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-rung-stop.mjs')].sort())
export const root=join(home,'rung-stop',revision)
export function header(){
  const plan=get(parent,'plan')
  eq(plan,setup())
  eq(plan.split,'search')
  return {revision,split:plan.split,limit:plan.limit,source:digest(plan),
    policy:'Prior-map stopping rule. Score every seat by native execution. Learn future credit only from actual continuation under the same rule.'}
}
function source(j,prev){
  const dir=join(parent,'map-'+j),seal=get(parent,'closed-'+j)
  const ticket=get(dir,'ticket'),rows=get(dir,'rows'),model=get(dir,'model')
  eq([j,prev,ticket.j,ticket.chain,digest(ticket),digest(rows),digest(model),digest(get(dir,'labels'))],
    [seal.j,seal.chain,j,prev,seal.ticket,seal.rows,seal.model,seal.labels])
  assert.ok(ticket.m.config.seed>0&&ticket.m.config.seed<0x80000000)
  eq(rows.map(r=>[r.i,r.seat]),ticket.m.seats.map(k=>[ticket.m.i,k]))
  return {dir,ticket,rows,model,source:digest(seal)}
}
function collect(rt,input,seat,stop,rerun){
  const {dir,ticket,rows}=input,{m}=ticket,r=rows[seat],key=digest(ticket)
  const read=(s,arm,link,y)=>{
    const q=verified(dir,key,m,s,arm)
    eq([q.link,q.receipt.repairs,q.one.data.repairs,terminal(q.one.data,seat)],[link,0,[],y])
    return q
  }
  const items=[read(null,'control',r.control,r.b)],changes=[]
  const start={link:r.control,y:r.b}
  let prev=null
  function add(t,level){
    const p=items.at(-1),q=read(seat,t.arm,t.link,t.y)
    check(p,q,seat,t,level)
    const e=replay(rt.M,rt.mask,m,p.one.data,(s,round,a)=>s===seat&&round===t.round&&a.kind==='attack',
      (v,a,offset)=>offset===t.offset?opportunity(rt.M,v,a,prev,level):null)
    assert.ok(e)
    const o=e.options.find(z=>z.k===t.k)
    eq(o.action,t.action)
    if(level)eq(digest(o.v),digest(t.v))
    changes.push({level,offset:t.offset,k:t.k,v:vector(o.v,level),result:{link:t.link,y:t.y}})
    items.push(q)
    prev=t
  }
  if(r.first)add({...r.first,arm:'single',y:r.single,link:r.singleLink},0)
  for(const step of r.steps){
    eq(items.at(-1).link,step.from)
    const active=step.trials.filter(t=>t.live)
    assert.ok(active.length<=1)
    if(active.length)add(active[0],step.level)
  }
  eq([changes.length,items.at(-1).link],[r.changes,r.link])
  const result=evaluate(start,changes,stop,m.players)
  const item=items[result.index]
  if(rerun){
    const actual=game(rt,m,seat,guarded,{...ticket.weights.model,stop})
    eq(digest(actual),digest(item.one),'Stopping altered the selected trajectory')
    eq(audit(rt,m,actual,seat).repairs,0)
  }
  return {i:m.i,seat,start,changes,...result,proof:digest(item.one)}
}
export async function run(mode,n){
  const plan=header()
  assert.ok(['run','verify','follow','replay'].includes(mode))
  assert.ok(Number.isSafeInteger(n)&&n>0&&n<=plan.limit)
  const verify=mode==='verify'||mode==='replay'
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    save(root,'plan',plan,verify)
    rt=runtime()
    const stop=()=>!verify&&existsSync(join(root,'STOP')),history=[],totals=summary([])
    let prev=plan.source,chain=digest(plan)
    for(let j=0;j<n;j++){
      if(stop())return
      while(!existsSync(join(parent,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Waiting for a complete Rung map '+j)
        if(stop())return
        await wait(30000)
      }
      const q=source(j,prev),dir=join(root,'map-'+j)
      const closed=existsSync(join(root,'closed-'+j+'.json'))
      if(verify)assert.ok(closed)
      const ticket={j,chain,source:q.source,history:digest(history),stop:fit(history)}
      save(dir,'ticket',ticket,verify||closed)
      const rows=[]
      if(!verify&&closed)rows.push(...get(dir,'rows'))
      else{
        const disk=statfsSync(root)
        if(!verify)assert.ok(disk.bavail*disk.bsize>=5*1024**3)
        for(const seat of q.ticket.m.seats){
          if(stop())return
          const r=collect(rt,q,seat,ticket.stop,!verify||mode==='replay')
          rows.push(r)
          save(dir,'seat-'+seat,r,verify)
        }
      }
      eq(rows.map(t=>[t.i,t.seat]),q.rows.map(t=>[t.i,t.seat]))
      save(dir,'rows',rows,closed||verify)
      history.push(...rows.flatMap(r=>r.labels))
      if(history.length>4096)history.splice(0,history.length-4096)
      const model={...q.model.model,stop:fit(history)}
      save(dir,'model',model,closed||verify)
      const current=summary(rows)
      for(const k in current)totals[k]+=current[k]
      const receipt={chain,j,source:q.source,ticket:digest(ticket),model:digest(model),rows:digest(rows),current,totals}
      save(root,'closed-'+j,receipt,closed||verify)
      chain=digest(receipt);prev=q.source
      console.log('closed',j,JSON.stringify(totals))
    }
    if(n===plan.limit)save(root,'summary',{chain,totals},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?36000:1)))
}
