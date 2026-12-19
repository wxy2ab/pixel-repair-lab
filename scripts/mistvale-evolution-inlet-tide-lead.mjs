// Leave a whole upstream block in flight between the fitting cutoff and
// the next panel. Store each ticket before reading any of that panel.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get,home,save,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {root as feed,jobs} from './mistvale-evolution-inlet-tide-feed.mjs'
import {root as flow} from './mistvale-evolution-inlet-tide-flow.mjs'
import {root as stream} from './mistvale-evolution-inlet-hex-forward.mjs'
import {evaluate,act} from './mistvale-evolution-inlet-tide-learn.mjs'
import {measure} from './mistvale-evolution-inlet-tide-cycle.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-tide-lead.mjs')])
export const root=join(home,'tide-lead',revision)
const exists=(d,k)=>existsSync(join(d,k+'.json'))
const styles=['table','hex','purse','plain','intent']
const first=a=>a==='caravan'||a==='foundry'?a:'wait'
const late=a=>a==='guild'||a==='line'?a:'base'
export function weights(history){
  const prior=[1.4,1.4,.75,.6,.6],all={}
  for(const n of [0,2,3,4]){
    const rows=n?history.filter(t=>t.n===n):history
    const choice={}
    for(const [j,k] of styles.entries()){
      const gain=rows.reduce((a,t)=>{
        const y=t.results[t.routes[k]],b=t.results.base
        return a+(+y.win-(+b.win)-.28*(+y.timeout-(+b.timeout)))*3/t.n
      },0)
      choice[k]=prior[j]*Math.exp(Math.max(-1,Math.min(1,gain*12/(rows.length+90))))
    }
    all[n]=choice
  }
  return all
}
export function vote(weights,n,early,deferred){
  function tally(arms,fallback){
    const scores={}
    let total=0
    for(const k of styles){
      const v=arms[k],w=Math.sqrt(weights[n][k]*weights[0][k])
      scores[v]=(scores[v]??0)+w
      total+=w
    }
    return Object.keys(scores).find(k=>scores[k]>.5*total)??fallback
  }
  const a=tally(early,'wait')
  return a==='wait'?tally(deferred(),'base'):a
}
function locked(b,flowChain){
  const d=join(flow,'block-'+(b-1)),t=get(d,'plan'),q=get(d,'model')
  eq([t.b,t.model,t.chain],[b-1,digest(q),flowChain])
  return q
}
function score(model,w,original,ts){
  const {rows}=measure(model,ts),players=['plain','intent']
  for(const [j,r] of rows.entries()){
    const t=ts[j],o=original[j]
    eq([o.i,o.seat,o.results,o.routes.purse],[r.i,r.seat,t.results,t.purse])
    const base={...o.early,purse:first(t.purse)}
    const decide=(k,p,v)=>act(model.m.live[k],p,v,model.m.choice[k].margin)
    for(const k of players)base[k]=decide(k,'start',t.start)
    r.routes.vote=vote(w,t.n,base,()=>{
      const choices={...o.later,purse:late(t.purse)}
      for(const k of players)choices[k]=decide(k,'draft',t.draft)
      return choices
    })
  }
  return rows
}
export async function run(last,mode){
  const verify=mode==='--verify'
  assert.ok(Number.isInteger(last)&&last>=10&&last<=60&&['--run','--follow','--verify'].includes(mode))
  const release=verify?()=>{}:lock(root)
  try{
    const src=inputs(),q=jobs(src),p=get(flow,'plan')
    const plan={revision,split:'search',schedule:digest(q),flow:digest(p),lag:2,from:10,to:60,
      primary:'vote vs V13.12 and Purse, search cycle vs table',reference:'include unchanged and timeout seats'}
    const group={forward:[],retrospective:[]},history=[]
    eq([p.split,p.source],['search',digest(get(feed,'plan'))])
    console.log(root)
    save(root,'plan',plan,verify)
    let chain=digest(plan),historyChain=digest(p),trained=0
    async function awaitFile(dir,key){
      while(!exists(dir,key)){
        if(verify)throw Error('Requested unsealed block')
        if(mode!=='--follow'||existsSync(join(root,'STOP'))||!alive(flow)&&!exists(flow,'summary'))return false
        await wait(15000)
      }
      return true
    }
    const settle=async b=>{
      const d=join(root,'block-'+b),t=get(d,'plan'),k='closed-'+b
      if(!await awaitFile(feed,k))return false
      const r=get(feed,'rows-'+b),u=get(feed,k),s=get(stream,k),original=get(join(stream,'block-'+b),'rows')
      eq([u.b,u.rows,u.parent,s.rows],[b,digest(r),digest(s),digest(original)])
      const w=get(d,'weights'),m=get(join(flow,'block-'+(b-1)),'model')
      eq([digest(m),digest(w)],[t.model,t.weights])
      const rows=score(m,w,original,r)
      save(d,'rows',rows,verify||exists(root,k))
      group[t.tag].push(...rows)
      const page={b,source:digest(u),ticket:digest(t),rows:digest(rows),tag:t.tag,stats:evaluate(rows),totals:evaluate(group[t.tag])}
      save(root,k,page,verify)
      console.log(JSON.stringify({b,tag:t.tag,n:page.totals.n,live:page.totals.live.vote,search:page.totals.search.cycle}))
      return true
    }
    for(let b=10;b<=last;b++){
      const d=join(root,'block-'+b),indices=q[b-1]
      while(trained<b-2){
        const j=trained+1
        if(!await awaitFile(flow,'closed-'+j))return
        const v=join(flow,'block-'+j),r=get(v,'result'),p=get(v,'plan'),s=get(flow,'closed-'+j)
        eq([digest(p),digest(r),p.chain,p.b],[s.key,s.result,historyChain,j])
        history.push(...r.rows);historyChain=digest(s);trained=j
      }
      if(!await awaitFile(join(flow,'block-'+(b-1)),'plan'))return
      const model=locked(b,historyChain),w=weights(history),known=exists(d,'plan')
      save(d,'weights',w,verify||known)
      const tag=known?get(d,'plan').tag:indices.some(j=>src.started(j))?'retrospective':'forward'
      assert.ok(Object.hasOwn(group,tag))
      const ticket={b,tag,indices,chain,historyChain,trained,n:history.length,model:digest(model),weights:digest(w)}
      save(d,'plan',ticket,verify||known);chain=digest(ticket)
      console.log(JSON.stringify({locked:b,tag,trained,chain}))
      if(b>10&&!await settle(b-1))return
    }
    if(!await settle(last))return
    if(last===60){
      const result={chain}
      for(const [key,r] of Object.entries(group))if(r.length)result[key]={scores:evaluate(r),base:compare(r,'vote','base'),purse:compare(r,'vote','purse')}
      save(root,'summary',result,verify)
    }
  }finally{release()}
}
if(import.meta.main)await run(Number(process.argv[2]),process.argv[3])
