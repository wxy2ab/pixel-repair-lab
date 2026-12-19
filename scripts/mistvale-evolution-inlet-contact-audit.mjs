// Retrospective diagnostics on sealed SEARCH traces only. No player is
// created. All actions, including opponent replies, come from the archives.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {battery} from './mistvale-evolution-inlet-salvo-policy.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {root as series} from './mistvale-evolution-inlet-contact-series.mjs'
import {root as forward} from './mistvale-evolution-inlet-contact-forward.mjs'
import {root as flow} from './mistvale-evolution-inlet-team-flow.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {get,digest,save,home} from './mistvale-evolution-inlet-purse-data.mjs'

const revision=digest(readFileSync(new URL(import.meta.url),'utf8'))
const same=assert.deepEqual
const live=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
const describe=u=>({id:u.id,type:u.type,hp:u.hp})
const ids=us=>us.map(t=>t.id)

export function firstDifference(a,b,seat){
  const n=b.findIndex((t,j)=>JSON.stringify(t)!==JSON.stringify(a[j]))
  if(n<0){same(a,b);return null}
  same(a[n].slice(0,2),[seat,b[n][1]])
  assert.equal(b[n][0],seat)
  return n
}

// This is the only policy-side measurement. Distance bounds are deliberately
// labelled as such. Movement cost, line of sight and intervening units can
// prevent contact. The stationary volleys use legal, visible previews.
export function observe(P,v){
  const s=P.v4Visible(v)
  const own=s.units.filter(u=>!u.side&&live(u)),ready=own.filter(u=>!u.acted&&u.type!=='leader')
  const enemies=s.units.filter(t=>t.side&&live(t)&&(!s.fog||P.explored(s,t)))
  const near=(u,t,mp)=>P.distance(u,t)<=mp+P.stats(u).reach
  const plans=battery(P,s).map(p=>({target:p.target,anchor:p.anchor,
    shots:p.shots.map(h=>({id:h.u.id,dealt:h.f.dealt,taken:h.f.taken,kill:h.f.kill,loss:h.f.loss}))}))
  const first=plans[0]?.shots.slice(0,2).map(t=>t.id)??[]
  const rivals=enemies.map(t=>{
    const available=ready.filter(u=>near(u,t,u.mp))
    const threatened=own.filter(u=>near(t,u,P.stats(t).mp))
    return {...describe(t),side:t.side,max:P.stats(t).hp,
      attackersInRadius:ids(available),otherAttackersInRadius:ids(available.filter(u=>!first.includes(u.id))),
      alliesInRadius:ids(threatened),healersInRadius:ids(threatened.filter(u=>P.stats(u).heal>0))}
  })
  return {round:s.round,plans,rivals}
}

// Disentangle damage received inside our attack from a subsequent hostile
// command. HP changes are net changes. Keep both kills and the response to
// a particular shooter, even when that response comes several rounds later.
export function windowOf(trace,attacks,seat,offset){
  const [,round,action]=trace[offset]
  const next=trace.findIndex(([k,r],j)=>j>offset&&k===seat&&r!==round)
  const end=next<0?trace.length:next
  const remaining=attacks.filter(t=>t.offset>=offset)
  const attacksNow=remaining.filter(t=>t.offset<end)
  const ours=attacksNow.filter(t=>t.side===seat)
  const incoming=attacksNow.filter(t=>t.target.side===seat)
  const first=ours[0]
  const response=remaining.filter(t=>t.target.side===seat)
  const victims=shots=>shots.filter(t=>t.target.left<=0).map(t=>t.target.id)
  return {offset,round,action,until:end,ours,incoming,
    killed:victims(ours),lost:victims(incoming),
    fellAttacking:ours.filter(t=>t.actor.left<=0).map(t=>t.actor.id),
    firstReply:response[0]??null,
    firstShooterHit:response.find(t=>t.target.id===first?.actor.id&&t.target.left<t.target.hp)??null,
    firstTargetReply:response.find(t=>t.actor.id===first?.target.id)??null}
}

function replay(P,mask,map,seat,data,inspect){
  const g=open(map.config),attacks=[],frames={}
  const look=mask.wrap(v=>({next:()=>observe(P,v)}))
  const unit=id=>g.s.units.find(u=>u.id===id)
  try{
    same([g.s.rng>>>0,digest(P.mapOf(g.view()).tiles),data.repairs],[data.combat,map.terrain,[]])
    for(const [offset,[k,round,a]] of data.trace.entries()){
      same([g.side,g.s.round],[k,round])
      if(inspect.has(offset)){
        assert.equal(k,seat)
        const v=g.view()
        v.config.seed=0
        frames[offset]=look(v).next(v)
      }
      const u=a.kind==='attack'?unit(a.id):null,t=u?unit(a.target):null
      const side=t?(k+t.side)%map.players:null
      const shot=t&&(k===seat||side===seat)?{offset,round,side:k,actor:describe(u),target:{...describe(t),side}}:null
      const events=g.act(a)
      assert.ok(events)
      if(shot){
        shot.actor.left=u.hp
        shot.target.left=t.hp
        shot.counter=events.filter(e=>e.kind==='strike'&&e.id===t.id&&e.target===u.id)
          .reduce((n,e)=>n+e.damage,0)
        attacks.push(shot)
      }
    }
    same(g.result(),data.result)
    return {attacks,frames}
  }finally{g.dispose()}
}
function panel(P,mask,source,map,seat,base,alternatives,contact){
  const {data:b}=base.one,initial=terminal(b,seat)
  const offsets=new Set(contact?[contact.offset]:[])
  const pairs=[]
  for(const {arm,item,y,link} of alternatives){
    const {data,orders}=item.one
    same([item.link,terminal(data,seat),data.combat],[link,y,b.combat])
    for(const o of orders[seat])same(data.trace[o.offset],[seat,o.round,o.action])
    const offset=firstDifference(b.trace,data.trace,seat)
    if(offset===null){same(initial,y);continue}
    assert.ok(orders[seat][0].offset<=offset)
    offsets.add(offset)
    pairs.push({arm,item,y,link,offset,firstOrder:orders[seat][0].offset})
  }
  const ref=replay(P,mask,map,seat,b,offsets)
  const runs=pairs.map(({arm,item,y,link,offset,firstOrder})=>{
    const {data}=item.one
    const result=replay(P,mask,map,seat,data,new Set())
    return {arm,link,y,firstOrder,base:windowOf(b.trace,ref.attacks,seat,offset),
      changed:windowOf(data.trace,result.attacks,seat,offset)}
  })
  return {source,i:map.i,seat,players:map.players,contact,base:{link:base.link,y:initial},public:ref.frames,runs}
}

// Deliberately select outcome flips, never use this case subset as a win-rate
// estimate. Team-flow starts from losses so only focus/paired contrasts enter.
export function audit(n=11,visits=35){
  const panelPlan=get(series,'plan'),livePlan=get(forward,'plan'),teamPlan=get(flow,'plan')
  same([panelPlan.split,livePlan.split,teamPlan.split],['search','search','search'])
  assert.ok(Number.isSafeInteger(n)&&n>=0&&n<=panelPlan.jobs.length)
  assert.ok(Number.isSafeInteger(visits)&&visits>=0&&visits<=teamPlan.jobs.length)
  let chain=digest(panelPlan),head=digest(livePlan),team=digest(teamPlan)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),P=masked(visible(M))
  const cases=[],cache=new Map()
  function original(index,grid,i,seat){
    if(!cache.has(index))cache.set(index,stages(index,index)[0])
    const stage=cache.get(index),map=stage.plan.maps.find(t=>t.i===i)
    const j=stage.rows.findIndex(t=>t.i===i&&t.seat===seat),base=artifact(stage,j,'base')
    same([stage.grid,stage.rows[j].links.base,stage.rows[j].results.base],
      [grid,base.link,terminal(base.one.data,seat)])
    return {map,base}
  }
  try{
    for(const [j,job] of panelPlan.jobs.slice(0,n).entries()){
      const {map}=job,{i}=map,dir=join(series,String(i)),step=join(forward,'step-'+j)
      const stamp=get(series,'map-'+(j+1)),rows=get(dir,'rows'),closed=get(step,'closed'),ready=get(step,'ready')
      same(get(dir,'plan'),{chain,job,split:'search'})
      same([stamp.i,stamp.key,stamp.chain,stamp.hash,rows.map(t=>t.seat)],
        [i,digest(get(dir,'plan')),chain,digest(rows),map.seats])
      chain=digest(stamp)
      same([closed.ready,closed.trainOnly,closed.i,closed.chain,closed.upstream,ready.job],
        [digest(ready),ready.trainOnly,i,head,chain,digest(job)])
      head=digest(closed)
      for(const {seat,alias,results,links,contact} of rows){
        const choice=closed.decisions[seat],route=choice.routes.live
        same([choice.seat,choice.live.live],[seat,results[route]])
        if(!panelPlan.arms.some(a=>results[a].win!==results.base.win))continue
        const ref=original(map.index,job.source,i,seat)
        same([ref.map,ref.base.link,terminal(ref.base.one.data,seat)],[map,links.base,results.base])
        const items=panelPlan.arms.filter(a=>!alias[a]).map(arm=>({arm,
          item:verified(dir,stamp.key,map,seat,arm),link:links[arm],y:results[arm]}))
        const source={kind:'contact',step:j,trainOnly:closed.trainOnly,route}
        cases.push(panel(P,mask,source,map,seat,ref.base,items,contact))
      }
    }
    for(const [j,job] of teamPlan.jobs.slice(0,visits).entries()){
      const {i,seat,index,grid}=job,dir=join(flow,String(i)),meta=get(dir,'plan')
      const visit=j+1,page=get(flow,'visit-'+visit)
      same([meta.split,meta.job,meta.chain,page.chain,page.key,page.job],['search',job,team,team,digest(meta),job])
      team=digest(page)
      const pair=page.trials.filter(t=>['focus','paired'].includes(t.arm))
      if(pair.length!==2||pair[0].after.win===pair[1].after.win)continue
      const {map,base}=original(index,grid,i,seat)
      const items=pair.map(t=>({arm:t.arm,item:verified(dir,page.key,map,seat,t.arm),link:t.link,y:t.after}))
      cases.push(panel(P,mask,{kind:'team',visit},map,seat,base,items,null))
    }
    const spec={revision,split:'search',n,visits,chain,head,team}
    const summary=cases.map(t=>({i:t.i,seat:t.seat,source:t.source,base:t.base.y,
      runs:t.runs.map(r=>({arm:r.arm,y:r.y,offset:r.changed.offset,round:r.changed.round,
        first:[r.base.action,r.changed.action],kills:[r.base.killed,r.changed.killed],
        losses:[r.base.lost,r.changed.lost],fellAttacking:[r.base.fellAttacking,r.changed.fellAttacking]}))}))
    return {spec,cases,report:{key:digest(spec),hash:digest(cases),summary}}
  }finally{mask.close();undo()}
}
if(import.meta.main){
  const [mode='--read',n,visits]=process.argv.slice(2)
  assert.ok(['--save','--verify','--read'].includes(mode))
  const {spec,cases,report}=audit(n===undefined?undefined:Number(n),visits===undefined?undefined:Number(visits))
  if(mode!=='--read'){
    const dir=join(home,'..','inlet-contact-audit',report.key)
    for(const [key,v] of Object.entries({plan:spec,cases,summary:report}))save(dir,key,v,mode==='--verify')
  }
  console.log(JSON.stringify({key:report.key,hash:report.hash,cases:cases.length}))
}
