// The pre-registered vote remains the control, including during rollback.
// Only complete prior blocks are eligible. Never inspect current seats to
// decide whether to trust this panel.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get,home,save,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {root as lead} from './mistvale-evolution-inlet-tide-lead.mjs'
import {root as flow} from './mistvale-evolution-inlet-tide-flow.mjs'
import {evaluate} from './mistvale-evolution-inlet-tide-learn.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-tide-guard.mjs')])
export const root=join(home,'tide-guard',revision)
const exists=(d,k)=>existsSync(join(d,k+'.json'))
export function decide(live,history){
  if(live.reason==='reset')return 'cycle-reset'
  const weak=a=>a.vote.wins<a.base.wins||a.vote.timeout>a.base.timeout
  return history.length>=2&&history.slice(-2).every(weak)?'vote-reset':'vote'
}
export async function run(last,mode){
  const verify=mode==='--verify'
  assert.ok(Number.isInteger(last)&&last>=10&&last<=60&&['--run','--follow','--verify'].includes(mode))
  const release=verify?()=>{}:lock(root)
  try{
    const src=inputs(),p=get(lead,'plan')
    eq([p.split,p.from,p.to,p.lag],['search',10,60,2])
    const plan={revision,lead:digest(p),split:'search',lag:2,primary:'guard vs base, vote unchanged in parallel'}
    save(root,'plan',plan,verify);console.log(root)
    async function ready(dir,k){
      while(!exists(dir,k)){
        if(verify)throw Error('Unsealed '+k)
        if(mode!=='--follow'||existsSync(join(root,'STOP'))||!alive(lead)&&!exists(lead,'summary'))return false
        await wait(10000)
      }
      return true
    }
    const pool={forward:[],retrospective:[]},history=[]
    let chain=digest(plan),prior=plan.lead,ref=plan.lead
    const settle=async b=>{
      const k='closed-'+b,d=join(root,'block-'+b),ticket=get(d,'plan')
      if(!await ready(lead,k))return false
      const q=get(lead,k),rows=get(join(lead,'block-'+b),'rows')
      eq([q.b,q.ticket,q.rows,q.stats],[b,ticket.ticket,digest(rows),evaluate(rows)])
      history.push(q.stats.live)
      for(const r of rows)r.routes.guard=ticket.decision==='vote'?r.routes.vote:'base'
      const group=pool[ticket.tag]
      group.push(...rows)
      save(d,'rows',rows,verify||exists(root,k))
      const page={b,prior,source:digest(q),ticket:digest(ticket),rows:digest(rows),tag:ticket.tag,stats:evaluate(rows),totals:evaluate(group)}
      save(root,k,page,verify)
      prior=digest(page)
      console.log(JSON.stringify({b,tag:ticket.tag,n:group.length,guard:page.totals.live.guard}))
      return true
    }
    for(let b=10;b<=last;b++){
      const dir=join(lead,'block-'+b),d=join(root,'block-'+b)
      if(!await ready(dir,'plan'))return
      const t=get(dir,'plan'),m=get(join(flow,'block-'+(b-1)),'model')
      eq([t.chain,t.b,t.trained,t.model,history.length],[ref,b,b-2,digest(m),Math.max(0,b-11)])
      ref=digest(t)
      const old=exists(d,'plan'),tag=old?get(d,'plan').tag:
        t.tag==='forward'&&!t.indices.some(j=>src.started(j))?'forward':'retrospective'
      assert.ok(Object.hasOwn(pool,tag)&&!(t.tag!=='forward'&&tag==='forward'))
      const decision=decide(m.live,history)
      const ticket={b,chain,prior,ticket:ref,tag,decision,through:b-2}
      save(d,'plan',ticket,verify||old)
      chain=digest(ticket)
      console.log(JSON.stringify({locked:b,tag,decision,chain}))
      if(b>10&&!await settle(b-1))return
    }
    if(!await settle(last))return
    if(last===60){
      const result={chain,prior}
      for(const [tag,g] of Object.entries(pool))if(g.length)
        result[tag]={scores:evaluate(g),base:compare(g,'guard','base'),vote:compare(g,'guard','vote')}
      save(root,'summary',result,verify)
    }
  }finally{release()}
}
if(import.meta.main)await run(Number(process.argv[2]),process.argv[3])
