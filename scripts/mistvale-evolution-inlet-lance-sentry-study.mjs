import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {constants,setPriority} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as prior} from './mistvale-evolution-inlet-lance-breakwater-duel.mjs'
import {root as panel,labels} from './mistvale-evolution-inlet-lance-sentry-panel.mjs'
import {create,exportPolicy,plan as decide,learn} from './mistvale-evolution-inlet-lance-sentry-policy.mjs'
import {rules,allocate} from './mistvale-evolution-inlet-lance-sentry-search.mjs'
import {summary,sum} from './mistvale-evolution-inlet-lance-sentry-stats.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {actions} from './mistvale-evolution-inlet-ferry-lineup.mjs'

export const revision=version([...sources('mistvale-evolution-inlet-lance-sentry-study.mjs')].sort())
export const root=join(home,'lance-sentry-study',revision)
const entries=(xs,f)=>Object.fromEntries(xs.map(k=>[k,f(k)]))
const eq=assert.deepEqual
const name=(t,k)=>k==='base'?t.b:t.trials[k].y
const limit=84
function replay(past,pair,views,old){
  const info=pair.map(({seat,x,b,offset})=>({seat,x:x[6],b,offset,f:views[seat][6].f}))
  const read=(seat,a,cut,room)=>{
    const y=pair[seat].trials[a].y,paid=y.actions-cut
    return paid<=room?{paid,y}:{paid:room}
  }
  const options=entries(rules,k=>allocate(past,info,k,read))
  const runs=pair.map((t,k)=>{
    const q=old.sample[k]
    eq([q.i,q.seat,q.results.base],[t.i,k,t.b])
    return {split:t.b.win?q.runs.table:q.runs.adaptive,...entries(rules,r=>options[r][k])}
  })
  for(const r of ['split',...rules])assert.ok(sum(runs,t=>t[r].spent)<=4*pair[0].b.actions)
  return {runs,info}
}
// Pick an offline allocation rule on older evidence only. Prioritize
// unconquered seats but still credit repeated improvements to earlier wins.
export function selected(scores){
  let pick='split',best=-Infinity
  for(const [k,x] of Object.entries(scores)){
    const v=x.rescue*2+x.polish+x.repeat*.15
    if(v>best){pick=k;best=v}
  }
  return pick
}
export function run(verify){
  const unlock=verify?()=>{}:lock(root)
  try{
    const {boards,source}=labels(),p=get(panel,'plan'),seal=get(panel,'summary')
    const a=get(prior,'plan'),end=get(prior,'summary')
    eq([boards.length,p.source,p.revision,p.split,a.split,a.revision,seal.n],
      [limit,source,basename(panel),'search','search',basename(prior),limit])
    const plan={revision,split:p.split,source,limit,panel:digest(seal),prior:digest(end),rules,
      policy:'Commit both seats before feedback, R4 then R6 only if still unchanged.',
      search:'4x total physical orders per board. Split=adaptive for losses, table for wins. Only older maps and fully paid trials may guide the pool.'}
    const write=(k,v)=>save(root,k,v,verify)
    write('plan',plan)
    console.log(root)
    let chain=digest(plan),up=digest(p),prev=digest(a),state
    const rows=[],past=[],bySeat=[0,0]
    const scores=entries(['split',...rules],()=>({rescue:0,polish:0,repeat:0}))
    let possible=0,possibleRescue=0
    for(const [j,{m,pair}] of boards.entries()){
      const snap=get(panel,'closed-'+j),{views}=snap,old=get(prior,'closed-'+j)
      eq([snap.j,snap.i,snap.terrain,snap.chain,snap.source,old.chain,old.j,old.i],
        [j,m.i,m.terrain,up,digest(pair),prev,j,m.i])
      up=digest(snap);prev=digest(old)
      state??=create(views[0][4].f)
      const model=exportPolicy(state),rule=selected(scores)
      const decisions=views.map(v=>decide(model,v))
      const commit={chain,j,i:m.i,model:digest(model),rule,decisions,view:digest(views)}
      write('commit-'+j,commit)
      const {runs,info}=replay(past,pair,views,old)
      const sample=pair.map((t,k)=>{
        const {route,p}=decisions[k]
        const results=entries(Object.keys(route),a=>name(t,route[a]))
        const run=runs[k]
        const q=(bySeat[k]+3)/(j+6)
        return {i:m.i,seat:k,b:t.b,p:{...p,prior:q},results,runs:{...run,auto:run[rule]}}
      })
      const item={chain,commit:digest(commit),j,i:m.i,sample}
      write('closed-'+j,item)
      chain=digest(item);rows.push(...sample)
      learn(state,pair,views,decisions)
      for(const [seat,t] of pair.entries()){
        bySeat[seat]+=+t.b.win
        const ys=entries(actions.map(t=>t.name),k=>name(t,k))
        past.push({...info[seat],ys})
        const good=Object.values(ys).some(y=>strict(t.b,y))
        possible+=+good;possibleRescue+=+(!t.b.win&&good)
        for(const [k,h] of Object.entries(scores)){
          const n=runs[seat][k].best.length
          h.rescue+=+(!t.b.win&&n>0);h.polish+=+(t.b.win&&n>0);h.repeat+=Math.max(0,n-1)
        }
      }
      if((j+1)%21===0)console.log(j+1,selected(scores),exportPolicy(state).route)
    }
    eq([prev,up],[end.chain,seal.chain])
    const policy=exportPolicy(state),optimizer={rule:selected(scores),scores,past}
    const report={chain,possible,possibleRescue,policy:digest(policy),optimizer:digest(optimizer),
      route:policy.route,rule:optimizer.rule,all:summary(rows),last:summary(rows.slice(84)),
      second:summary(rows.filter(t=>t.seat===1))}
    eq(report.all.cap,end.all.cap)
    write('player',policy);write('optimizer',optimizer);write('summary',report)
    console.log(chain,report.rule,report.route,possible,possibleRescue)
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(process.argv[2]==='--verify')
}
