// Only labelled SEARCH games. Reconstruct the exact parent actually
// selected by the chronological Harbor policy, including rejected attacks.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home,grid,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {validate} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {root as data} from './mistvale-evolution-inlet-lance-harbor-data.mjs'
import {root as shadow,name} from './mistvale-evolution-inlet-lance-harbor-shadow.mjs'
import {root as archive,plan} from './mistvale-evolution-inlet-lance-harbor-eval.mjs'
import {menu,eligible} from './mistvale-evolution-inlet-lance-delay-policy.mjs'

const eq=assert.deepEqual
const five=[...menu,'caravan','foundry']
export function classify(r){
  const {outcomes:y,routes,choices}=r
  for(const a of five)assert.ok(typeof y[a]?.win==='boolean')
  if(!choices.both)return 'ineligible'
  assert.ok(menu.includes(routes.both)&&menu.includes(routes.keep))
  if(y[routes.both].win)return 'win'
  if(menu.some(a=>y[a].win))return 'missed'
  return five.some(a=>y[a].win)?'early':'unsolved'
}
function origin(k,i,arm,seat){
  if(k<27){
    const index=184+k,n=String(index)
    const {grid:key}=get(grid,'batch-'+n)
    const dir=join(grid,n,key),plan=get(dir,'plan')
    eq([digest(plan),plan.index,plan.config.split],[key,index,'search'])
    const m=plan.maps.find(t=>t.i===i)
    const j=plan.tasks.findIndex(t=>t.i===i&&t.seat===seat)
    assert.ok(j>=0)
    return {m,ref:artifact({grid:key,plan,dir},j,arm)}
  }
  const p=get(series,'plan'),d=join(home,'variety',p.provenance.variety)
  eq([p.split,digest(get(d,'plan'))],['search',p.provenance.upstream])
  const dir=join(d,String(i)),q=get(dir,'plan'),m=q.map
  eq([q.split,m.i],['search',i])
  return {m,ref:verified(dir,digest(q),m,arm==='base'?null:seat,arm)}
}
export function loadParent(r){
  const {k,i,seat,arm,terrain,prefix,offset,b}=r
  const {m,ref}=origin(k,i,arm,seat),d=ref.one.data
  validate([m],'search')
  eq([m.i,m.players,m.terrain,d.terrain,ref.receipt.repairs,d.repairs],[i,r.n,terrain,terrain,0,[]])
  eq(terminal(d,seat),b)
  eq([d.trace.findIndex(([s,t])=>s===seat&&t===5),digest(d.trace.slice(0,offset))],[offset,prefix])
  return {m,ref}
}
export function panel(n=9){
  assert.ok(Number.isInteger(n)&&n>=9&&n<=30)
  eq(get(archive,'plan'),plan)
  const end=get(archive,'through-'+n)
  const records=[],terrains=new Set(),maps=new Set()
  let chain=digest(plan)
  for(let k=0;k<27+n;k++){
    const tag=name(k),p=get(archive,tag)
    eq([p.tag,p.chain],[tag,chain])
    chain=digest(p)
    if(k<21)continue
    const views=get(data,'views-'+tag),h=get(data,tag),r=get(archive,'rows-'+tag),commit=get(archive,'commit-'+tag)
    const proof=get(shadow,'proposals-'+tag),v=get(shadow,tag)
    eq([p.rows,p.commit,digest(h),h.views,v.proposals,commit.seal,commit.stamp],
      [digest(r),digest(commit),v.seal,digest(views),digest(proof),digest(h),digest(v)])
    eq([r.length,views.length,proof.length,commit.plans.length],[72,72,72,72])
    const local=new Map()
    for(const [j,t] of r.entries()){
      const {i,seat,terrain,view}=views[j],{offset,prefix}=proof[j]
      eq([proof[j].i,proof[j].seat,t.i,t.seat,t.terrain,t.n],[i,seat,i,seat,terrain,view.c.n])
      eq(commit.plans[j],{routes:t.routes,choices:t.choices})
      if(!local.has(i)){
        assert.ok(!maps.has(i)&&!terrains.has(terrain))
        maps.add(i);terrains.add(terrain);local.set(i,{terrain,seats:[]})
      }
      const group=local.get(i)
      eq([terrain,seat],[group.terrain,group.seats.length])
      group.seats.push(seat)
      const kind=classify(t)
      eq(eligible(view),kind!=='ineligible')
      if(kind==='ineligible')continue
      const arm=t.routes.both,b=t.outcomes[arm]
      assert.ok(offset>=0&&typeof prefix==='string'&&b.actions>0)
      records.push({k,i,seat,arm,b,view,kind,n:t.n,terrain,offset,prefix})
    }
  }
  eq([chain,end.plan,end.b,terrains.size],[end.chain,digest(plan),n,360+24*(n-9)])
  const old=records.filter(t=>t.k<36),remaining=old.filter(t=>t.kind==='unsolved')
  eq([old.length,remaining.length,new Set(remaining.map(t=>t.i)).size],[620,258,182])
  return {records,stamp:digest([end,records])}
}
