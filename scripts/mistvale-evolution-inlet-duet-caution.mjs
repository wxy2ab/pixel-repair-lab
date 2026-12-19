// Replay only the last continuation decision, after a committed Rung
// action. Each candidate is either the actual live route or the played
// prefix just before level 2. Labels from a map are added after scoring.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as input,extract} from './mistvale-evolution-inlet-duet-second-loop.mjs'
import {root as stops} from './mistvale-evolution-inlet-rung-stop.mjs'
import {root as retained,adjust} from './mistvale-evolution-inlet-rung-retain.mjs'
import {width} from './mistvale-evolution-inlet-rung-policy.mjs'
import {size,accept} from './mistvale-evolution-inlet-rung-stop-policy.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {pair} from './mistvale-evolution-inlet-duet-guard.mjs'
import {player} from './mistvale-evolution-inlet-duet-guard-policy.mjs'
import {runtime,game,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-duet-caution.mjs')].sort())
export const root=join(home,'duet-caution',revision)
const map=(dir,j)=>join(dir,'map-'+j)
const all=()=>({weights:Array(size).fill(0),threshold:-.35})

// Levels 0 and 1 must always pass. All public components are bounded
// by two. Only one of the three level indicators can be active.
export function late(stop){
  const {weights,threshold}=pair({},stop).stop
  const bound=2*weights.reduce((n,t)=>n+Math.abs(t),0)+Math.abs(threshold)+1
  assert.ok(Number.isFinite(bound))
  weights[width]=weights[width+1]=bound
  return {weights,threshold}
}
export function fit(memory){
  for(const t of memory){
    assert.ok(t.v.length===size&&t.v.every(k=>Number.isFinite(k)&&Math.abs(k)<=2))
    eq(t.v.slice(width,width+3),[0,0,1])
  }
  const stop=adjust(all(),memory)
  return {stop:late(stop??all()),feasible:!!stop,count:memory.length,declines:memory.filter(r=>!r.allow).length}
}
export function label(last,prior){
  const y=last.result.y
  if(improves(y,prior.y))return {v:last.v,allow:false}
  if(y.win)return {v:last.v,allow:true}
  return null
}
export function proposal(original,history){
  eq([history.seat,history.start.y],[original.seat,original.b])
  const changes=history.changes,last=changes.at(-1)
  if(last?.level!==2||last.result.link!==original.link)return null
  eq(original.y,last.result.y)
  const prior=changes.at(-2)
  assert.ok(prior&&prior.level===1&&prior.offset<last.offset)
  eq(last.v.slice(width,width+3),[0,0,1])
  return {last,prior:prior.result}
}
const arms=['live','naive','learned']
function score(rows,previous={}){
  const total={seats:rows.length,base:0,eligible:0}
  for(const arm of arms)for(const key of ['Wins','Changed','Gain','Lost','Better','Worse'])total[arm+key]=0
  for(const r of rows){
    total.base+=+r.b.win;total.eligible+=+r.eligible
    for(const arm of arms){
      const y=r[arm].y,old=r.live.y
      total[arm+'Wins']+=+y.win
      total[arm+'Changed']+=+(y.hash!==old.hash)
      total[arm+'Gain']+=+(!old.win&&y.win)
      total[arm+'Lost']+=+(old.win&&!y.win)
      total[arm+'Better']+=+(old.win&&improves(old,y))
      total[arm+'Worse']+=+(y.win&&improves(y,old))
    }
  }
  for(const k in total)total[k]+=previous[k]??0
  return total
}
function plan(){
  const p=get(input,'plan'),s=get(stops,'plan'),r=get(retained,'plan')
  eq([p.split,s.split,r.split],['search','search','search'])
  return {revision,split:p.split,source:digest(p),stop:digest(s),retain:digest(r),limit:p.limit,screened:20,
    rule:'Level 2 only. Fit prior winning continuations and paired corrections. Abstain on infeasible constraints.'}
}
function step(j,p,state,check,rt){
  const a=get(input,'closed-'+j),s=get(stops,'closed-'+j),r=get(retained,'closed-'+j)
  const t=get(map(input,j),'ticket'),dir=map(root,j),{m}=t
  eq([a.j,s.j,r.j,t.j,a.chain,s.chain,r.chain,a.ticket],[j,j,j,j,state.a,state.s,state.r,digest(t)])
  const base=get(map(input,j),'rows'),history=get(map(stops,j),'rows'),post=get(map(retained,j),'rows')
  eq([digest(base),digest(history),digest(post)],[a.rows,s.rows,r.rows])
  eq(base.map(x=>x.seat),m.seats)
  eq(history.map(x=>x.i),m.seats.map(()=>m.i))
  const model=fit(state.memory),naive=late(state.stop??all())
  const ticket={j,chain:state.chain,source:a.ticket,history:digest(state.memory),model,naive}
  save(dir,'ticket',ticket,check)
  const rows=[],labels=[]
  for(const seat of m.seats){
    const row=base[seat],q=proposal(row,history[seat]),live={link:row.link,y:row.y}
    const select=stop=>q&&!accept(stop,q.last.v)?q.prior:live
    const learned=select(model.stop)
    rows.push({seat,b:row.b,live,eligible:!!q,naive:select(naive),learned})
    if(rt&&q){
      const actual=game(rt,m,seat,player,pair(t.weights,model.stop))
      eq(audit(rt,m,actual,seat).repairs,0)
      eq(terminal(actual.data,seat),learned.y)
    }
    const x=q&&label(q.last,q.prior)
    if(x)labels.push(x)
  }
  if(r.passed)for(const c of post)if(c.teacher&&c.test?.same){
    for(const x of c.rows)if(x.v[width+2]===1)labels.push(x)
  }
  save(dir,'rows',rows,check);save(dir,'labels',labels,check)
  state.memory=state.memory.concat(labels).slice(-512)
  const modelNext=get(map(retained,j),'model')
  eq(digest(modelNext),r.model)
  state.stop=modelNext.stop
  state.total=score(rows,state.total)
  if(j>=p.screened)state.later=score(rows,state.later)
  state.a=digest(a);state.s=digest(s);state.r=digest(r)
  const seal={j,chain:state.chain,ticket:digest(ticket),a:state.a,s:state.s,r:state.r,rows:digest(rows),
    labels:digest(labels),total:state.total,later:state.later??null}
  save(root,'closed-'+j,seal,check)
  state.chain=digest(seal)
}
export function weights(j){
  const ticket=get(map(root,j),'ticket'),seal=get(root,'closed-'+j)
  eq([ticket.j,digest(ticket),ticket.source],[j,seal.ticket,get(input,'closed-'+j).ticket])
  return pair(extract(j),ticket.model.stop)
}
export async function run(mode,n){
  const p=plan(),verify=['verify','replay'].includes(mode)
  assert.ok((verify||['run','follow'].includes(mode))&&Number.isSafeInteger(n)&&n>0&&n<=p.limit)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    save(root,'plan',p,verify)
    console.log(root)
    const state={a:p.source,s:p.stop,r:p.retain,chain:digest(p),memory:[]}
    if(mode==='replay')rt=runtime()
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=0;j<n;j++){
      if(stop())return
      while(!existsSync(join(input,'closed-'+j+'.json'))||!existsSync(join(retained,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Waiting for SEARCH '+j)
        if(stop())return
        await wait(30000)
      }
      step(j,p,state,verify||existsSync(join(root,'closed-'+j+'.json')),rt)
      console.log('closed',j,JSON.stringify(state.total))
    }
    if(n===p.limit)save(root,'summary',{chain:state.chain,total:state.total,later:state.later},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?plan().limit:1)))
}
