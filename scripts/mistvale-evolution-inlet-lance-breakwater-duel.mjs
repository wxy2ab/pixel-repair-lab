// Compare early commitment on the same 84 all-seat SEARCH positions
// as Ferry. No outcome from one seat may train its opposite.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,home,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {setup,root as panel} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {root as extension} from './mistvale-evolution-inlet-ferry-extension.mjs'
import {read,protocol,root as previous} from './mistvale-evolution-inlet-ferry-coach.mjs'
import {actions} from './mistvale-evolution-inlet-ferry-lineup.mjs'
import {create,learn,replay,player,lock as choose} from './mistvale-evolution-inlet-lance-breakwater-duel-search.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-breakwater-duel.mjs')].sort())
export const root=join(home,'lance-breakwater-duel',revision)
const entries=(keys,f)=>Object.fromEntries(keys.map(k=>[k,f(k)]))
export function summarize(rows){
  const play={},search={}
  let cap=0
  for(const {results,runs} of rows){
    const b=results.base
    cap+=2*b.actions
    for(const [k,y] of Object.entries(results)){
      const t=play[k]??={wins:0,gain:0,lost:0,timeout:0}
      t.wins+=+y.win;t.gain+=+(!b.win&&y.win);t.lost+=+(b.win&&!y.win);t.timeout+=+y.timeout
    }
    for(const [k,r] of Object.entries(runs)){
      const t=search[k]??={hits:0,rescue:0,polish:0,again:0,spent:0,attempts:0,completed:0}
      t.hits+=+(r.best.length>0);t.rescue+=+(!b.win&&!!r.best.length)
      t.polish+=+(b.win&&!!r.best.length);t.again+=Math.max(0,r.best.length-1)
      t.spent+=r.spent;t.attempts+=r.log.length;t.completed+=r.log.filter(y=>y.status!=='cap').length
      assert.ok(r.spent<=2*b.actions)
    }
  }
  return {n:rows.length,cap,play,search}
}
export function run(verify){
  const unlock=verify?()=>{}:lock(root)
  try{
    const write=(k,v)=>save(root,k,v,verify)
    const initial=setup(),p=protocol(initial),end=get(previous,'summary'),extra=get(extension,'summary')
    eq([initial.split,p.split,get(previous,'plan'),get(panel,'plan'),end.key,extra.key],
      ['search','search',p,initial,digest(p),p.more])
    const plan={revision,split:'search',sequence:digest(initial),prior:digest(end),extra:digest(extra),
      protocol:'Both seats locked together. Learn after each entire board. Same twice-parent command budget, cached public prefix, no result for incomplete trials.'}
    write('plan',plan)
    let chain=digest(plan),old=digest(p),state
    const all=[]
    for(const [j,m] of initial.maps.entries()){
      const opening=get(join(panel,String(m.i)),'opening')
      eq([opening.key,opening.j,opening.i],[p.source,j,m.i])
      state??=create(opening.positions[0])
      const model=player(state),plans=opening.positions.map(x=>choose(model,x))
      const commit={j,chain,i:m.i,model:digest(model),opening:digest(opening),plans}
      write('commit-'+j,commit)
      const source=get(previous,'done-'+j),rows=read(p,m,opening,j)
      eq([source.chain,source.j,source.i,source.source],[old,j,m.i,digest(rows)])
      eq(extra.all[j],digest(get(extension,'map-'+j)))
      old=digest(source)
      const samples=rows.map((t,k)=>{
        const {routes}=plans[k],r=source.sample[k]
        eq([r.i,r.seat,r.results.base],[m.i,k,t.b])
        const results=entries(Object.keys(routes),key=>routes[key]==='base'?t.b:t.trials[routes[key]].y)
        results.ferry=r.results.auto
        const readPaid=(name,cut,room)=>{
          const q=t.trials[name].y,paid=q.actions-cut
          return paid>room?{paid:room}:{paid,y:q}
        }
        const info={b:t.b,offset:t.offset,x:t.x}
        const runs={ferry:r.runs.auto,table:r.runs.table}
        for(const variant of ['price','adaptive'])runs[variant]=replay(state.data,info,variant,readPaid)
        return {i:t.i,seat:k,results,runs,available:actions.filter(a=>t.trials[a.name].y.win).length}
      })
      for(const [k,t] of rows.entries())learn(state,t,plans[k])
      all.push(...samples)
      const stamp={j,i:m.i,chain,commit:digest(commit),sample:samples,model:digest(player(state)),old}
      write('closed-'+j,stamp)
      chain=digest(stamp)
    }
    eq([old,all.length],[end.chain,168])
    const model=player(state),summary={chain,model:digest(model),pick:model.pick,all:summarize(all)}
    eq(summary.all.cap,end.reports[0].budget)
    write('model',model);write('summary',summary)
    console.log(root,JSON.stringify(summary))
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(process.argv[2]==='--verify')
}
