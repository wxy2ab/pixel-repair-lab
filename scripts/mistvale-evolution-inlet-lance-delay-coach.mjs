// Restartable SEARCH coordinator. Both the public R5 stream and the
// upstream R1 forecast must seal a page before that page can be learned.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {constants,setPriority} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,home,get,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {freeze,plan as source} from './mistvale-evolution-inlet-lance-routing-study.mjs'
import {root as stream} from './mistvale-evolution-inlet-lance-round5.mjs'
import {root as studyRoot,panels,study,readFrozen} from './mistvale-evolution-inlet-lance-delay-study.mjs'
import {root as old} from './mistvale-evolution-inlet-lance-pair-study.mjs'
import {group,root as allocator} from './mistvale-evolution-inlet-lance-pool-study.mjs'
import {modes,complete,pool,policy,feedback} from './mistvale-evolution-inlet-lance-pool.mjs'
import {input,rank} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {eligible,decide} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {exportPolicy} from './mistvale-evolution-inlet-lance-delay-learn.mjs'
import {order,teachSearch} from './mistvale-evolution-inlet-lance-delay-optimizer.mjs'
import {setup} from './mistvale-evolution-inlet-lance-delay-arena.mjs'
import {reorder} from './mistvale-evolution-inlet-lance-delay-queue.mjs'
import {root as queue} from './mistvale-evolution-inlet-lance-delay-queue-study.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-delay-coach.mjs')].sort())
export const root=join(home,'lance-delay-coach',revision)
const forecast=join(home,'shoal-forecast','603df8fe5c8755b03a32ba6ea47863ca68b2feb16cc8a2ddba0ad2b01c5cd84d')
const has=(d,k)=>existsSync(join(d,k+'.json'))
const count=(d,prefix,first=1)=>{
  let i=first-1
  while(i<30&&has(d,prefix+(i+1)))i++
  return i
}
export function readiness({round5,forecast,trained,prior,checked}){
  const available=Math.min(round5,forecast)
  const comparable=Math.min(available,trained,prior)
  const train=available>=9&&available>trained?available:null
  const advance=comparable>=10&&comparable>checked?comparable:null
  return {train,advance,done:checked===30}
}
export function status(){
  const r={round5:count(stream,'page-'),forecast:count(forecast,'closed-'),
    trained:has(studyRoot,'through-9')?count(studyRoot,'through-',9):0,
    prior:count(old,'model-',9),checked:count(root,'closed-',10)}
  return {...r,...readiness(r)}
}
export function choose(t){
  // Decide before the next batch, retaining the reference on a tie.
  return t.delta>0&&t.rescue>=0?'swap':'prior'
}
const blank=()=>({maps:0,n:0,keep:0,frozen:0,learner:0,flips:0,lost:0,timeoutDelta:0,lossWorse:0,
  prior:0,swap:0,auto:0,delta:0,rescue:0,priorBill:0,swapBill:0,cap:0})
export function progress(t,base,frozen,learner){
  t.n++;t.keep+=+base.win;t.frozen+=+frozen.win;t.learner+=+learner.win
  t.flips+=+(!base.win&&frozen.win);t.lost+=+(base.win&&!frozen.win)
  t.timeoutDelta+=+frozen.timeout- +base.timeout
  t.lossWorse+=+(!base.win&&!frozen.win&&frozen.losses>base.losses)
}
export function validate(last,verify,plan){
  const saveOne=(k,v)=>save(root,k,v,verify)
  const {state,policy:frozen}=setup(),weights=get(allocator,'weights'),{model}=freeze()
  eq(digest(weights),get(allocator,'summary').model)
  eq(digest(frozen),plan.frozen)
  const total=blank(),split=[blank(),blank(),blank()]
  let chain=digest(plan),checked=9
  for(const p of panels(last)){
    if(p.group!=='later')continue
    const b=Number(p.tag.slice(7))
    eq(++checked,b)
    const prev=get(old,'model-'+(b-1)),stamp=get(old,p.tag)
    eq([stamp.before,stamp.seal],[digest(prev),p.seal])
    const prior=get(studyRoot,'state-'+(b-1)),header=get(studyRoot,p.tag)
    eq([header.before,header.seal,header.windows],[digest(prior),p.seal,p.windows])
    state.player=prior.heads.joint
    const pol=exportPolicy(state.player),selected=choose(total)
    const routes=p.views.map(({view:v})=>({frozen:decide(frozen,v),learner:decide(pol,v)}))
    const ticket={b,chain,selected,routes,source:p.seal,prior:digest(state),allocation:digest(weights)}
    saveOne('commit-'+b,ticket)
    const labels=p.labels(),logs=[]
    let offset=0
    for(const [terrain,map] of Map.groupBy(p.views,t=>t.terrain)){
      const key=group(map[0].view.c),mode=policy(weights,key),n=map.length
      const inputs=map.map(({seat,view:v},j)=>{
        eq(seat,j)
        const {c,x,incumbent}=v,r=routes[offset+j],ys=labels[offset+j],b=ys[incumbent]
        for(const t of [total,split[n-2]])progress(t,b,ys[r.frozen],ys[r.learner])
        return {seat,b,incumbent,ranking:rank(prev.market,input(model,c,x,incumbent),b.win)}
      })
      const changed=inputs.map((t,j)=>{
        const v=map[j].view
        return {...t,ranking:reorder(t.ranking,eligible(v)?order(state,v,t.b):null)}
      })
      const pay=(s,a,left)=>complete(labels[offset+s][a],left)
      const refs=Object.fromEntries(modes.map(k=>[k,pool(inputs,k,pay)]))
      const prior=refs[mode],swap=pool(changed,mode,pay),auto=selected==='prior'?prior:swap
      eq(prior.cap,swap.cap)
      logs.push({terrain,mode,prior,swap})
      for(const t of [total,split[n-2]]){
        t.maps++;t.prior+=prior.hit;t.swap+=swap.hit;t.auto+=auto.hit
        t.delta+=swap.hit-prior.hit;t.rescue+=swap.rescue-prior.rescue
        t.priorBill+=prior.spent;t.swapBill+=swap.spent;t.cap+=prior.cap
      }
      feedback(weights,key,refs)
      offset+=n
    }
    eq(offset,72)
    for(const [j,{view}] of p.views.entries())if(eligible(view))teachSearch(state,view,labels[j],.24/view.c.n)
    const seal={b,chain,ticket:digest(ticket),logs:digest(logs),state:digest(state),allocation:digest(weights),total,split}
    saveOne('rows-'+b,logs);saveOne('closed-'+b,seal)
    chain=digest(seal)
    console.log('checked',b,JSON.stringify(total))
  }
  eq(checked,last)
  if(last===30)saveOne('summary',{chain,total,split})
}
export function pinned(){
  eq(digest(get(forecast,'plan')),source.forecast)
  const parent=get(queue,'summary'),player=readFrozen()
  return {revision,split:'search',trainThrough:9,future:[10,30],frozen:player.report.policy,baseline:player.stamp,
    queue:digest(parent),protocol:'Freeze through page 9. Subsequent pages only. Swap the two delayed candidates, never override an economic slot.'}
}
export function retryable(error,attempt){
  return attempt<2&&['EBUSY','EMFILE','ENFILE','EAGAIN'].includes(error?.code)
}
async function follow(mode){
  const verify=mode==='--verify',unlock=verify?()=>{}:lock(root)
  const stopped=()=>!verify&&[root,studyRoot].some(d=>existsSync(join(d,'STOP')))
  try{
    let attempt=0,last=''
    console.log(root)
    while(!stopped()){
      try{
        const s=status()
        if(JSON.stringify(s)!==last){last=JSON.stringify(s);console.log('pending',last)}
        if(s.train&&!verify&&!alive(studyRoot)){
          const release=lock(studyRoot)
          try{eq(study(s.train,false),s.train)}finally{release()}
          continue
        }
        if(s.trained>=9){
          const plan=pinned()
          save(root,'plan',plan,verify)
          if(verify&&s.checked>=10)validate(s.checked,true,plan)
          if(!verify&&s.advance)validate(s.advance,false,plan)
        }
        if(s.done||mode!=='--follow')break
        attempt=0
      }catch(e){
        if(mode!=='--follow'||!retryable(e,attempt))throw e
        console.log('retry',++attempt,e.code)
        await wait(30000*attempt)
        continue
      }
      await wait(45000)
    }
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2]
  assert.ok(['--verify','--run','--follow','--status'].includes(mode))
  if(mode==='--status')console.log(status())
  else await follow(mode)
}
