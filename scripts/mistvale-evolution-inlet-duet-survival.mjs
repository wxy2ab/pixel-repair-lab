// Allow a new stopping policy to influence play only when its previous
// paired decisions earned more wins than they lost. No same-map votes.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as caution,fit,proposal} from './mistvale-evolution-inlet-duet-caution.mjs'
import {root as previous,extract} from './mistvale-evolution-inlet-duet-second-loop.mjs'
import {root as stops} from './mistvale-evolution-inlet-rung-stop.mjs'
import {root as retained} from './mistvale-evolution-inlet-rung-retain.mjs'
import {width} from './mistvale-evolution-inlet-rung-policy.mjs'
import {accept} from './mistvale-evolution-inlet-rung-stop-policy.mjs'
import {pair} from './mistvale-evolution-inlet-duet-guard.mjs'
const revision=version([...sources('mistvale-evolution-inlet-duet-survival.mjs')].sort())
export const root=join(home,'duet-survival',revision)
const eq=assert.deepEqual
const map=(d,j)=>join(d,'map-'+j)
export function evidence(q){
  const win=q.last.result.y.win
  return win||q.prior.y.win?{v:q.last.v,allow:win}:null
}
export function active(votes){
  // Paired wins per map, so a four-player map cannot dominate two-player maps.
  return votes.length>0&&votes.reduce((a,b)=>a+b,0)>1e-9
}
function score(rows,old={}){
  const total={seats:rows.length,base:0,live:0,trial:0,used:0,changed:0,gain:0,lost:0,adopted:0}
  for(const r of rows){
    total.base+=+r.b.win;total.live+=+r.live.y.win;total.trial+=+r.trial.y.win;total.used+=+r.y.win
    total.changed+=+(r.trial.link!==r.live.link)
    total.gain+=+(!r.live.y.win&&r.trial.y.win);total.lost+=+(r.live.y.win&&!r.trial.y.win)
    total.adopted+=+(r.chosen!==r.live.link)
  }
  for(const k in total)total[k]+=old[k]??0
  return total
}
function step(j,p,state,verify){
  const dir=map(root,j),a=get(caution,'closed-'+j),s=get(stops,'closed-'+j),r=get(retained,'closed-'+j)
  const raw=get(previous,'closed-'+j),base=get(map(previous,j),'rows')
  const history=get(map(stops,j),'rows'),post=get(map(retained,j),'rows')
  eq([a.j,a.chain,a.a,a.s,a.r,digest(base),digest(history),digest(post)],
    [j,state.parent,digest(raw),digest(s),digest(r),raw.rows,s.rows,r.rows])
  const rule=fit(state.memory),enable=rule.feasible&&active(state.votes)
  const ticket={j,chain:state.chain,source:raw.ticket,rule,enable,history:digest([state.memory,state.votes])}
  save(dir,'ticket',ticket,verify)
  const labels=[],rows=[]
  for(const original of base){
    const {seat,b,y,link}=original,live={y,link},q=proposal(original,history[seat])
    const trial=q&&!accept(rule.stop,q.last.v)?q.prior:live
    const chosen=enable?trial:live
    rows.push({seat,b,live,trial,chosen:chosen.link,y:chosen.y})
    const label=q&&evidence(q)
    if(label)labels.push(label)
  }
  if(r.passed)for(const c of post)if(c.teacher&&c.test?.same&&c.goal.res.win&&!c.y.win){
    labels.push(...c.rows.filter(x=>x.v[width+2]===1))
  }
  save(dir,'rows',rows,verify);save(dir,'labels',labels,verify)
  const delta=score(rows)
  state.votes=state.votes.concat((delta.gain-delta.lost)/rows.length).slice(-128)
  state.memory=state.memory.concat(labels).slice(-512)
  state.total=score(rows,state.total)
  if(j>=p.screened)state.later=score(rows,state.later)
  state.parent=digest(a)
  const seal={j,chain:state.chain,parent:state.parent,ticket:digest(ticket),rows:digest(rows),
    labels:digest(labels),total:state.total,later:state.later??null}
  save(root,'closed-'+j,seal,verify)
  state.chain=digest(seal)
}
export function weights(j){
  const ticket=get(map(root,j),'ticket'),seal=get(root,'closed-'+j)
  eq([ticket.j,digest(ticket),ticket.source],[j,seal.ticket,get(previous,'closed-'+j).ticket])
  const m=extract(j)
  return ticket.enable?pair(m,ticket.rule.stop):m
}
export async function run(mode,n){
  const source=get(caution,'plan'),verify=mode==='verify'
  eq(source.split,'search')
  const p={revision,source:digest(source),limit:source.limit,split:source.split,screened:source.screened,
    rule:'Only a lost win teaches a veto. Adopt on strictly positive paired wins across prior 128 maps.'}
  assert.ok(['run','follow','verify'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=p.limit)
  const unlock=verify?()=>{}:lock(root)
  try{
    save(root,'plan',p,verify)
    console.log(root)
    const state={memory:[],votes:[],chain:digest(p),parent:p.source}
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=0;j<n;j++){
      if(stop())return
      while(!existsSync(join(caution,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Missing paired SEARCH results '+j)
        if(stop())return
        await wait(30000)
      }
      step(j,p,state,verify||existsSync(join(root,'closed-'+j+'.json')))
      console.log('closed',j,JSON.stringify(state.total))
    }
    if(n===p.limit)save(root,'summary',{chain:state.chain,total:state.total,later:state.later},verify)
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?get(caution,'plan').limit:1)))
}
