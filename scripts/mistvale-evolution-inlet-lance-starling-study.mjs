import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as sleep} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {read,plan as source} from './mistvale-evolution-inlet-lance-harbor-data.mjs'
import {root as previous} from './mistvale-evolution-inlet-lance-pool-study.mjs'
import {root as evaluation,plan as reference} from './mistvale-evolution-inlet-lance-harbor-eval.mjs'
import {entries,routes} from './mistvale-evolution-inlet-lance-starling-policy.mjs'
import {player,learn,empty,rank} from './mistvale-evolution-inlet-lance-starling-learn.mjs'
import {methods,simulate} from './mistvale-evolution-inlet-lance-starling-pay.mjs'
import {pack,outcome,report} from './mistvale-evolution-inlet-lance-starling-stats.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-starling-study.mjs')].sort())
export const root=join(home,'lance-starling-study',revision)
export const limit=30
const ready=n=>existsSync(join(evaluation,'through-'+n+'.json'))
const compare=(group)=>['grid','series'].includes(group)
export function meter(ys,inputs){
  const eligible=new Set(inputs.filter(t=>t.incumbent==='base').map(t=>t.seat))
  return {
    pay(seat,arm,room){
      const y=ys[seat][arm]
      if(y.actions>room)return {cost:room}
      if(arm==='base')eligible.add(seat)
      return {cost:y.actions,y}
    },
    control(seat,from){
      assert.ok(eligible.has(from),'Unpaid reference game')
      return ys[seat].base
    }
  }
}
function totals(records){
  return {all:report(records),three:report(records.filter(t=>t.n===3)),four:report(records.filter(t=>t.n===4))}
}
function authenticate(group,tag){
  if(!compare(group))return null
  const orig=get(previous,'rows-'+tag)
  eq(digest(orig),get(previous,tag).rows)
  return new Map(orig.map(t=>[t.terrain,t]))
}
export function run(n,verify){
  assert.ok(Number.isInteger(n)&&n>=10&&n<=limit&&ready(n))
  const plan={revision,split:'search',source:digest(source),comparison:digest(reference),
    prior:digest(get(previous,'summary')),n:[3,4],warmup:[184,204],historical:[[205,210],[1,9]],
    retrospective:10,future:11,learnFrom:'price',protocol:'Lock public choices and ranking per complete map. Only results paid by price may train either model. All other results for reporting only.'}
  eq([source.split,reference.split,get(evaluation,'plan'),get(previous,'plan').split],['search','search',reference,'search'])
  const write=(k,v)=>save(root,k,v,verify)
  write('plan',plan)
  console.log(root)
  const state=empty(),history=[],later=[],seen=new Set()
  let chain=digest(plan),prior=digest(reference),batchTen
  for(const p of read(n)){
    const {group,tag}=p,ys=p.labels(),page=get(evaluation,tag),control=get(evaluation,'rows-'+tag)
    eq([page.chain,page.rows,page.tag,ys.length],[prior,digest(control),tag,72])
    prior=digest(page)
    const old=authenticate(group,tag),batch=[]
    const byTerrain=Map.groupBy(p.views.map((t,k)=>({...t,k})),t=>t.terrain)
    for(const [terrain,m] of byTerrain){
      const seats=m.length
      if(seats===2)continue
      assert.ok([3,4].includes(seats)&&!seen.has(terrain))
      seen.add(terrain)
      const i=m[0].i
      const views=m.map(t=>t.view),model=player(state),choices=views.map(v=>routes(model,v))
      const labels=m.map(t=>ys[t.k])
      const parents=m.map(({seat,view},j)=>{
        const {incumbent}=view,b=labels[j][incumbent]
        eq([seat,m[j].i,view.c.n],[j,i,seats])
        return {seat,incumbent,b,rank:rank(state,view,b,seat)}
      })
      // Only the parent outcome is visible when this map's search order is committed.
      const ticket={i,terrain,chain,policy:digest(model),parents,choices}
      const key=tag+'-'+batch.length
      write('commit-'+key,ticket)
      const runs=entries(methods,k=>simulate(parents,k,meter(labels,parents)))
      const paid=runs.price
      learn(state,views,choices,paid.rows)
      const search=entries(methods,k=>{
        const r=runs[k]
        eq(r.cap,paid.cap)
        return {...pack(r.rows,r.cap,r.spent),shared:r.shared,finished:r.calls.filter(q=>!q.cap&&q.paid).length}
      })
      if(old){
        const o=old.get(terrain),q=o.runs[o.selected]
        eq(q.cap,paid.cap)
        eq(o.inputs.map(t=>[t.seat,t.incumbent,t.b]),parents.map(t=>[t.seat,t.incumbent,t.b]))
        search.previous=pack(q.rows,q.cap,q.spent)
      }
      const harbor=m.map(({k,seat},j)=>{
        const t=control[k]
        eq([t.i,t.seat,t.terrain,t.outcomes,t.routes.keep],[i,seat,terrain,labels[j],parents[j].incumbent])
        return t.routes.auto
      })
      const scores=outcome(parents,choices,labels,harbor)
      const record={i,terrain,n:seats,key,search,...scores}
      const closed={chain,tag,seal:p.seal,commit:digest(ticket),record,paid:paid.rows,
        logs:entries(methods,k=>runs[k].calls),next:digest(player(state))}
      write('closed-'+key,closed)
      chain=digest(closed);batch.push(record)
    }
    eq(batch.length,16)
    if(compare(group))history.push(...batch)
    if(tag==='series-10')batchTen=batch
    if(group==='later'&&tag!=='series-10')later.push(...batch)
    const seal={tag,chain,prior,boards:state.boards,labels:state.labels,resets:state.reset,model:digest(player(state))}
    write(tag,seal)
    chain=digest(seal)
    if(state.boards%128===0)console.log(tag,state.boards,state.labels,player(state).pick)
    if(!batchTen)continue
    const j=+tag.slice(7)
    eq([get(evaluation,'through-'+j).chain,history.length,later.length],[prior,240,(j-10)*16])
    const policy=player(state)
    write('policy-'+j,policy)
    const end={chain,j,policy:digest(policy),pick:policy.pick,credit:state.credit,labels:state.labels,
      boards:state.boards,explore:state.reset,history:totals(history),batchTen:totals(batchTen),future:totals(later)}
    write('through-'+j,end)
    console.log(j,policy.pick,chain,JSON.stringify(end.history.all.search.price))
  }
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2],n=+(process.argv[3]??10),verify=mode==='--verify'
  assert.ok(['--run','--verify','--follow'].includes(mode)&&Number.isInteger(n)&&n>=10&&n<=limit)
  const unlock=verify?()=>{}:lock(root)
  try{
    if(mode!=='--follow')run(n,verify)
    else{
      let last=9
      while(last<n&&!existsSync(join(root,'STOP'))){
        let next=last
        while(next<n&&ready(next+1))next++
        if(next>last){run(next,false);last=next}
        if(last<n)await sleep(45000)
      }
    }
  }finally{unlock()}
}
