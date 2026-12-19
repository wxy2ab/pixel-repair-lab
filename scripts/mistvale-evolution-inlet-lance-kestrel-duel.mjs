// SEARCH only. Compare committed duel decisions on the exact same terrain,
// physical seat and opponent. A post-hoc union is never a policy.
import assert from 'node:assert/strict'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {freeze} from './mistvale-evolution-inlet-lance-routing-study.mjs'
import {common} from './mistvale-evolution-inlet-lance-routing.mjs'
import {decide,predict} from './mistvale-evolution-inlet-shoal-value.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {parameters} from './mistvale-evolution-inlet-shoal-release.mjs'
import {load} from './mistvale-evolution-inlet-shoal-study.mjs'
import {root as forecast} from './mistvale-evolution-inlet-shoal-forecast.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {read as board,root as stream} from './mistvale-evolution-inlet-shoal-board-stream.mjs'
import {read} from './mistvale-evolution-inlet-lance-harbor-data.mjs'
import {rowsOf,root as harbor,plan,frozenPolicy} from './mistvale-evolution-inlet-lance-harbor-eval.mjs'
import {init,exportPlayer,teach} from './mistvale-evolution-inlet-lance-harbor-fit.mjs'
import {evaluate} from './mistvale-evolution-inlet-lance-harbor-effect.mjs'
import {decide as delay,menu} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {read as versus,root as fill} from './mistvale-evolution-inlet-lance-harbor-fill.mjs'

const eq=assert.deepEqual
const early=['caravan','foundry']
const sum=(rows,f)=>rows.reduce((s,r)=>s+Number(f(r)),0)
const split=(rows,key,fn)=>Object.fromEntries([...Map.groupBy(rows,key)].map(([k,rs])=>[k,fn(rs)]))

// Only R1 input reaches the frozen map network. A later decision is
// permitted iff this new plan is on the common public prefix.
export function reroute(view,opening,window){
  const {c,x}=view
  const a=opening(c,x)
  if(!c.slots||!menu.includes(a))return a
  const now=view.now
  if(!now)return a
  const k=window({c,x,now,incumbent:a})
  assert.ok(menu.includes(k))
  return k
}
function select(model,player,v,preview,prior){
  const opening=(c,x)=>decide(predict(model,c,x),common)
  const map=opening(v.c,v.x)
  const staged=reroute(v,opening,w=>delay(player.board,w))
  const picks={base:'base',keep:v.incumbent,map,staged}
  if(prior){
    const both=reroute(v,opening,w=>evaluate(player,w,preview)?.routes.both??w.incumbent)
    Object.assign(picks,{both,auto:prior.auto,harbor:prior.both})
  }
  return picks
}
export function headroom({view:v,results:y}){
  assert.ok(v.c.slots&&v.c.n===2)
  eq(Object.keys(y).sort(),[...early,...menu].sort())
  const keep=y[v.incumbent].win
  const win=x=>x.some(a=>y[a].win)
  const prod=win(early),wait=win(menu)
  if(!wait&&!prod)return 'unsolved'
  if(keep)return 'kept'
  // The corresponding R5 sibling labels are unreachable after production.
  // If there is no common R5 turn, none of those three plans can diverge.
  if(early.includes(v.incumbent)&&wait)return 'blocked'
  if(wait){
    assert.ok(v.now,'Missing common prefix')
    return 'reachable'
  }
  return 'productionOnly'
}
function diff(rows,k){
  let wins=0,flips=0,lost=0,timeouts=0,changed=0
  const byMap=new Map()
  for(const {picks:p,results:y,terrain} of rows){
    const b=y[p.keep],a=y[p[k]]
    assert.ok(a&&b)
    wins+=+a.win;timeouts+=+a.timeout;changed+=+(a.hash!==b.hash)
    flips+=+(!b.win&&a.win);lost+=+(b.win&&!a.win)
    byMap.set(terrain,(byMap.get(terrain)??0)+Number(a.win)-Number(b.win))
  }
  const changes=Array.from(byMap.values())
  return {wins,flips,lost,timeouts,changed,better:sum(changes,x=>x>0),worse:sum(changes,x=>x<0)}
}
// Additional cost diagnostic for losses. The frozen actor attempts its
// selected replacement only; a pick equal to the incumbent costs nothing.
// The cheapest possible winning branch is an upper bound, not a schedule.
export function rescue(rows){
  const t={missing:0,possible:0,affordable:0,switched:0,finished:0,won:0,cost:0,budget:0}
  for(const {results:y,picks:{keep,map}} of rows){
    const b=y[keep]
    if(b.win)continue
    const cap=2*b.actions
    assert.ok(Number.isSafeInteger(cap)&&cap>0)
    t.missing++;t.budget+=cap
    if(keep!==map){
      const q=y[map]
      assert.ok(Number.isSafeInteger(q.actions)&&q.actions>0)
      t.switched++;t.cost+=Math.min(q.actions,cap)
      if(q.actions<=cap){t.finished++;t.won+=+q.win}
    }
    const wins=Object.values(y).filter(v=>v.win)
    t.possible+=+(wins.length>0)
    t.affordable+=+wins.some(v=>v.actions<=cap)
  }
  return t
}
export function report(rows,arms=false){
  assert.ok(rows.length)
  const n=rows.length
  const keys=Object.keys(rows[0].picks)
  const policies=Object.fromEntries(keys.map(k=>[k,diff(rows,k)]))
  const all=rows.filter(t=>Object.values(t.results).some(y=>y.win))
  const out={n,maps:new Set(rows.map(t=>t.terrain)).size,policies,union:all.length,rescue:rescue(rows)}
  if(arms){
    const options=Object.keys(rows[0].results)
    out.fixed=Object.fromEntries(options.map(k=>[k,sum(rows,t=>t.results[k].win)]))
    if(rows.every(t=>t.view.c.slots)){
      out.opportunities=split(rows,headroom,rs=>rs.length)
      eq(n-(out.opportunities.unsolved??0),out.union)
    }
  }
  return out
}
function rules(rows){
  return split(rows,t=>t.view.c.goal+'/'+(t.view.c.slots?'limited':'open'),xs=>report(xs,true))
}
function check({seat,view,results},shoal){
  eq([view.c.n,view.incumbent],[2,pick(shoal,view.c)])
  assert.ok(seat===0||seat===1)
  for(const y of Object.values(results)){
    assert.ok(y.winner===0||y.winner===1||y.winner===null)
    eq([y.win,y.timeout],[y.winner===seat,y.winner===null])
    assert.match(y.hash,/^[a-f0-9]{64}$/)
    assert.ok(Number.isSafeInteger(y.actions)&&y.actions>0)
  }
}
function validate(rows,seen,shoal){
  for(const [terrain,ts] of Map.groupBy(rows,t=>t.terrain)){
    assert.ok(!seen.has(terrain))
    seen.add(terrain)
    eq(ts.map(t=>[t.i,t.seat]),[[ts[0].i,0],[ts[0].i,1]])
    const b=ts[0].results.base,q=ts[1].results.base
    eq([b.hash,b.winner,b.actions,b.rounds],[q.hash,q.winner,q.actions,q.rounds])
    for(const t of ts)check(t,shoal)
  }
}
function unlimited(model,shoal,last){
  const a=get(forecast,'plan'),h=get(forecast,'stamp'),s=get(series,'plan')
  eq([a.split,s.split,a.source,h.plan,s.frozen],['search','search',digest(s),digest(a),digest(shoal)])
  const out=[]
  function add(row,x,later=false){
    const {i,c,terrain,seat,results}=row
    if(c.n!==2||c.slots)return
    const view={c,x,incumbent:pick(shoal,c)}
    const picks=select(model,null,view,null,{both:view.incumbent,auto:view.incumbent})
    if(row.routes)eq([picks.keep,picks.map],[row.routes.frozen,row.routes.map])
    out.push({i,terrain,seat,view,results,picks,later})
  }
  // Raw SEARCH grids, obtained from the same sealed input panels as
  // the economic branches. No model evaluation directory is needed.
  for(const row of load(205,210))add(row,row.x)
  let chain=digest(h),prev=digest(s)
  for(let page=1;page<=last;page++){
    const q=get(forecast,'closed-'+page),u=get(series,'closed-'+page)
    const rows=get(forecast,'rows-'+page),views=board(page)
    eq([q.b,q.chain,q.rows,q.source,q.board,u.prior],[page,chain,digest(rows),digest(u),digest(get(stream,'page-'+page)),prev])
    eq(rows.map(t=>[t.i,t.seat]),views.map(t=>[t.i,t.seat]))
    for(const [j,row] of rows.entries())add(row,views[j].x,page>=10)
    chain=digest(q);prev=digest(u)
  }
  return out
}
function limited(model,last){
  const data=read(last).map((p,i)=>({...p,...rowsOf(p,i)}))
  const state=init(data.filter(t=>t.group==='train').flatMap(t=>t.rows))
  let chain=digest(plan)
  const out=[]
  eq([plan.split,get(harbor,'plan')],['search',plan])
  for(const p of data){
    const {tag,rows,seal,stamp,group}=p,player=exportPlayer(state)
    const c=get(harbor,'commit-'+tag),u=get(harbor,tag)
    eq([u.tag,u.chain,u.commit,c.tag,c.chain,c.seal,c.stamp,c.policy],
      [tag,chain,digest(c),tag,chain,seal,stamp,digest(player)])
    // Follow the original chronological freeze. Do not train on labels
    // until every decision, including this diagnostic's, has been made.
    const retained=['grid','series','later'].includes(group)
    const plans=retained?rows.map((t,k)=>{
      const prior=c.plans[k].routes
      eq(prior.keep,t.view.incumbent)
      if(t.view.c.n===2)return select(model,player,t.view,t.x,prior)
    }):null
    const ys=p.labels()
    for(const [k,row] of rows.entries()){
      if(plans?.[k])out.push({...row,results:ys[k],picks:plans[k],later:group==='later'})
      teach(state,row,ys[k],group==='train'?null:c.plans[k].routes)
    }
    eq(u.next,digest(exportPlayer(state)))
    chain=digest(u)
  }
  eq(chain,get(harbor,'through-'+last).chain)
  return out
}
function stronger(model,shoal,seen){
  const p=get(fill,'plan'),s=get(fill,'summary'),player=frozenPolicy(9),out=[]
  eq(p.split,'search')
  let chain=digest(p)
  for(let i=0;i<96;i++){
    const u=get(fill,'closed-'+i)
    eq(u.chain,chain)
    chain=digest(u)
    const t=versus(i)
    if(t.view?.c.n!==2)continue
    assert.ok(!seen.has(t.terrain));seen.add(t.terrain)
    check(t,shoal)
    const picks=select(model,player,t.view,null,null)
    out.push({...t,picks})
  }
  eq([chain,out.length],[s.chain,s.counts[2]])
  return out
}
export function run(last=10){
  assert.ok(Number.isInteger(last)&&last>=10&&last<=30)
  const {model}=freeze(),shoal=parameters(),seen=new Set()
  const rows=[...limited(model,last),...unlimited(model,shoal,last)]
  validate(rows,seen,shoal)
  const history=rows.filter(t=>!t.later),later=rows.filter(t=>t.later)
  const strong=stronger(model,shoal,seen)
  eq([history.length,later.length],[360,(last-9)*24])
  const town=history.filter(t=>t.view.c.slots)
  const diagnostics={
    split:'search',last,history:report(history),historyRules:rules(history),
    town:report(town,true),townQuota:split(town,t=>t.view.c.goal+'/'+(t.view.c.slots===1?'single':'many'),xs=>report(xs,true)),
    later:report(later),laterRules:rules(later),versusShoal:report(strong,true),
    versusShoalRules:rules(strong)
  }
  return diagnostics
}
if(import.meta.main)console.log(JSON.stringify(run(Number(process.argv[2]??10))))
