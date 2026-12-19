// Measure automatic reserve allocation with a changing benchmark. Keep
// each budget and input seal identical to the original four-board study.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as upstream} from './mistvale-evolution-inlet-lance-kestrel-wave.mjs'
import {stats,pool} from './mistvale-evolution-inlet-lance-kestrel-pool.mjs'
import {reader} from './mistvale-evolution-inlet-lance-kestrel-schedule.mjs'
import {pages,weights,strong} from './mistvale-evolution-inlet-lance-kestrel-source.mjs'
import {keyed} from './mistvale-evolution-inlet-lance-kestrel-policy.mjs'
import {prepare,propose} from './mistvale-evolution-inlet-lance-kestrel-choice.mjs'
import {build,commit,exportPlayer,feedback} from './mistvale-evolution-inlet-lance-kestrel-train.mjs'
import {contrast} from './mistvale-evolution-inlet-lance-sentry-stats.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-kestrel-relay.mjs')].sort())
export const root=join(home,'lance-kestrel-relay',revision)
export function schedule(n,s){
  if(n===2)return 'round'
  if(!s||s.rates.length<4||!s.last)return 'rescue'
  // Recent rescue rate vs this stratum's preceding moving averages.
  // Exclude the latest point itself from the reference quantile.
  const earlier=s.rates.slice(0,-1).sort((a,b)=>a-b)
  return s.rates.at(-1)>=earlier[Math.floor(earlier.length/2)]?'refine':'rescue'
}
export function step(s,boards){
  const missing=boards.flatMap(t=>t.rows).filter(t=>!t.b.win),last=missing.filter(t=>t.hits>0).length
  const rate=last/Math.max(1,missing.length),prior=s?.rates??[]
  return {last,rates:[...prior.slice(-15),.5*(prior.at(-1)??rate)+.5*rate]}
}
const add=(a,b)=>{for(const [k,n] of Object.entries(b))a[k]=(a[k]??0)+n;return a}
const chooser={2:'net',3:'guard',4:'together'}
function scale(m){return {...m,active:chooser}}
function scoreboard(){
  return {blocks:0,choices:{},auto:{},local:{},prior:{},live:{},hold:{},learned:{},routed:{}}
}
function measure(s,ys,p,old){
  const base=ys[p.moves.keep]
  for(const [k,a] of Object.entries({live:p.moves.auto,hold:p.moves.keep,learned:p.moves[old],routed:p.moves.routed})){
    const y=ys[a]
    add(s[k],{n:1,wins:+y.win,gain:+(!base.win&&y.win),lost:+(base.win&&!y.win),
      timeout:+y.timeout,changed:+(base.hash!==y.hash)})
  }
}
function summarize(rows){
  const s=scoreboard()
  for(const row of rows){
    s.blocks++;add(s.choices,{[row.mode]:1})
    for(const k of ['auto','prior','local','live','hold','learned','routed'])add(s[k],row[k])
  }
  return {...s,vsLocal:contrast(rows.map(t=>t.auto.hits-t.local.hits))}
}
function report(rows){
  return {all:summarize(rows),multi:summarize(rows.filter(t=>t.n>2)),duel:summarize(rows.filter(t=>t.n===2))}
}
export function run(n,verify=false){
  const w=(k,q)=>save(root,k,q,verify)
  const data=pages(n),map=weights(),source=get(upstream,'plan')
  eq(source.split,'search')
  const plan={revision,split:'search',upstream:digest(source),chooser,through:10,
    rule:'Online median of preceding conversions by rules. Reuse original sealed quotes. Only accepted receipts train this student. Fixed size routing chosen retrospectively on 1..10. Separate future measurement starts at 11.'}
  w('plan',plan);console.log(root)
  const state=build(data.filter(p=>p.group==='train').flatMap(p=>p.views.map(t=>t.view))),bank={}
  const history=[],future=[],pilot=[]
  let up=digest(source),chain=digest(plan)
  for(const p of data){
    const {tag,group,views}=p,fit=exportPlayer(state),model=scale(fit)
    const picks=views.map(({view:v})=>commit(model,v,prepare(map,v)))
    const pre={chain,tag,input:p.stamp,model:digest(model),adaptive:fit.active,picks}
    w('commit-'+tag,pre)
    const ys=p.reveal(),blocks=[]
    for(const [key,grouped] of Map.groupBy(p.maps,m=>m.length+'/'+m[0].view.c.goal)){
      const index=tag+'-'+blocks.length,n=grouped[0].length,mode=schedule(n,bank[key])
      const t=get(upstream,'offer-'+index),r=get(upstream,'closed-'+index)
      eq([r.chain,t.chain,t.key,r.ticket,t.offers.map(q=>q.id)],[up,up,key,digest(t),grouped.map(m=>m[0].i)])
      up=digest(r)
      const orders=t.offers.map((o,j)=>{
        const rows=grouped[j]
        eq(o.terrain,rows[0].terrain)
        for(const [seat,{view:v,k}] of rows.entries())eq([o.offers[seat].incumbent,o.offers[seat].b],[v.incumbent,ys[k][v.incumbent]])
        return {...o,read:reader(rows.map(z=>ys[z.k]))}
      })
      const paid=pool(orders,mode,t.explore)
      eq(paid.timeline,r.proof[mode])
      const s=scoreboard(),local=r.row.search.local,prior=r.row.search.auto
      for(const [j,b] of paid.boards.entries()){
        add(s.auto,stats(b))
        for(const {k,view:v,seat} of grouped[j]){
          const receipt=b.rows[seat]
          feedback(state,v,picks[k],{...receipt.results,[v.incumbent]:receipt.b},group!=='train')
          measure(s,ys[k],picks[k],fit.active[n])
        }
      }
      eq(s.auto,r.row.search[mode])
      bank[key]=step(bank[key],paid.boards)
      const row={tag,key,n,mode,...s,local,prior}
      const closed={chain,up,row,evidence:digest(paid),state:bank[key]}
      w('closed-'+index,closed);chain=digest(closed)
      blocks.push(row)
    }
    eq(blocks.length,6)
    if(['grid','series'].includes(group))history.push(...blocks)
    else if(tag==='series-10')pilot.push(...blocks)
    else if(group==='later')future.push(...blocks)
    const u=get(upstream,tag)
    eq([u.chain,u.pre],[up,digest(get(upstream,'commit-'+tag))])
    up=digest(u)
    const next=exportPlayer(state),policy=scale(next)
    const item={chain,tag,up,pre:digest(pre),policy:digest(policy),observed:state.observations}
    w(tag,item);chain=digest(item)
    if(group!=='later')continue
    const j=Number(tag.slice(7))
    eq(get(upstream,'through-'+j).chain,up)
    w('policy-'+j,policy);w('reservoir-'+j,bank)
    let probe=null
    if(j===10){
      const scores=scoreboard(),cases=[]
      for(const {j,seat,idx,view:v,results,stamp} of strong()){
        const q=propose(policy,v,prepare(map,v))
        measure(scores,results,q,next.active[v.c.n])
        cases.push({j,seat,idx,stamp,first:q.starts[q.active],arm:q.moves.auto,previous:v.incumbent})
      }
      probe={scores,cases};w('transfer',probe)
    }
    const result={chain,j,policy:item.policy,optimizer:digest(bank),up,transfer:probe&&digest(probe),
      labels:state.observations,history:report(history),pilot:report(pilot),future:report(future)}
    w('through-'+j,result)
    console.log(j,chain,result.labels,JSON.stringify(result.history.all))
  }
}
if(import.meta.main){
  const mode=process.argv[2],n=Number(process.argv[3]??10),verify=mode==='--verify'
  assert.ok(['--run','--verify','--follow'].includes(mode)&&Number.isInteger(n)&&n>=10&&n<=30)
  const unlock=verify?()=>{}:lock(root)
  try{
    if(mode!=='--follow')run(n,verify)
    else{
      let last=9
      while(last<n&&!existsSync(join(root,'STOP'))){
        let next=last
        while(next<n&&existsSync(join(upstream,'through-'+(next+1)+'.json')))next++
        if(next>last){run(next);last=next}
        if(last<n)await sleep(60000)
      }
    }
  }finally{unlock()}
}
