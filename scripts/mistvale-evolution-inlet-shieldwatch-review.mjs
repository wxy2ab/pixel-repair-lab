// Post-game only. No planner imports this module. Positions and bearings
// below are measured at execution, never from hidden future match states.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {root,source} from './mistvale-evolution-inlet-grid.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'

const revision=version([...sources('mistvale-evolution-inlet-shieldwatch-review.mjs')])
const pairs='2414df9509e4621d7ba52189f1247ffe65d12188a308eaa7aae054647a41eca5',locked='b0d172d116d990c81dbd3c4d855e2e58d84723a752e5d9c851fa246fdc1fc48f'
function archive(folder,key){
  const dir=join(home,'../inlet-shieldwatch-'+folder,key)
  const p=get(dir,'plan'),rows=get(dir,'rows'),s=get(dir,'summary')
  assert.deepEqual([digest(p),digest(rows),s.key],[key,s.hash,key])
  return {dir,key,p,rows}
}
export function direction(shooter,target){
  const dx=(shooter.x-target.x)*Math.sqrt(3)
  const dy=2*(shooter.y-target.y)+(shooter.x&1)-(target.x&1)
  return ['E','SE','S','SW','W','NW','N','NE'][(8+Math.round(4*Math.atan2(dy,dx)/Math.PI))%8]
}
const coord=u=>[u.x,u.y]
function review(M,map,t,item,arm,r){
  const {i,index,seat}=t,{one,link}=item,report=arm==='prior'?r.old:r.report
  assert.deepEqual([link,one.data.hash],[arm==='prior'?t.link:r.link,report.hash])
  const trace=one.data.trace,game=open(map.config)
  const inbound=[],holds=[],foe=new Map(),ownAttacks=[]
  const alerts=new Map((arm==='prior'?[]:r.alerts).map(e=>[e.round,e]))
  const commands=new Map(one.orders[seat].filter(e=>e.stage==='command/shieldwatch').map(e=>[e.offset,e]))
  let lock
  try{
    for(const [offset,[k,round,a]] of trace.entries()){
      assert.equal(game.side,k)
      const units=game.s.units,unit=id=>units.find(u=>u.id===id)
      if(k!==seat&&a.kind==='move'&&!foe.has(round+'/'+a.id))foe.set(round+'/'+a.id,coord(unit(a.id)))
      if(a.kind==='attack'){
        const u=unit(a.id),v=unit(a.target)
        if(k===seat)ownAttacks.push({round,actor:a.id,target:a.target,leader:v.type==='leader'})
        const event=report.incoming.find(e=>e.offset===offset)
        if(event){
          assert.equal(a.target,event.target)
          const guards=units.filter(w=>w.side===v.side&&w.hp>0&&w.id!==v.id&&M.distance(w,v)===1)
          const screen=guards.filter(w=>M.canScreen(u,v,w)).map(w=>w.id)
          inbound.push({ordinal:offset+1,round,attacker:u.id,class:u.type,side:k,origin:foe.get(round+'/'+u.id)??coord(u),
            from:coord(u),target:coord(v),azimuth:direction(u,v),range:M.distance(u,v),neighbors:guards.map(w=>w.id),
            screen,hp:event.hp,left:event.left,refills:event.refills,horns:event.horns})
        }
      }
      if(k===seat&&lock){
        if(a.kind==='end'){
          const l=unit(lock.lord),g=unit(lock.id)
          lock.held=!!g&&!!l&&M.distance(l,g)===1
          lock.guardEnd=g&&coord(g)
          lock.lordEnd=l&&coord(l)
          holds.push(lock);lock=null
        }else if(a.kind==='move'&&a.id===lock.id)lock.relocated=true
        else if(a.id!==lock.id)lock.other++
      }
      if(commands.get(offset)?.why==='close'){
        const self=unit(a.id)
        const l=units.find(w=>w.side===self.side&&w.type==='leader')
        lock={round,id:a.id,lord:l.id,lordStart:coord(l),station:[a.x,a.y],other:0,relocated:false}
      }
      game.act(a)
    }
    assert.equal(inbound.length,report.incoming.length)
    assert.equal(ownAttacks.filter(e=>e.leader).length,report.own.length)
    return {index,i,seat,arm,hash:report.hash,rounds:report.rounds,alive:report.alive,won:report.won,
      firstKill:report.own.find(e=>e.removed)?.round??null,kills:report.kills,shots:report.own.length,allAttacks:ownAttacks.length,
      ownAttacks,inbound,holds,guardBudget:[...alerts.values()].reduce((n,a)=>n+a.cost,0),
      direct:inbound.filter(e=>e.range===1).length,aligned:inbound.filter(e=>e.screen.length).length}
  }finally{game.dispose()}
}
function summary(rows){
  const total=f=>rows.reduce((n,t)=>n+f(t),0)
  return {n:rows.length,won:total(t=>+t.won),alive:total(t=>t.alive),kills:total(t=>t.kills),shots:total(t=>t.shots),
    attacks:total(t=>t.allAttacks),incoming:total(t=>t.inbound.length),direct:total(t=>t.direct),aligned:total(t=>t.aligned),
    held:total(t=>t.holds.filter(h=>h.held).length),moved:total(t=>t.holds.filter(h=>h.relocated).length),
    assigned:total(t=>t.holds.length),other:total(t=>t.holds.filter(h=>h.other).length),guardBudget:total(t=>t.guardBudget)}
}
export function run(){
  const a=archive('run',pairs),b=archive('station',locked)
  assert.deepEqual(a.p.tasks,b.p.tasks)
  const previous=get(join(home,'../inlet-harbor-rescue',a.p.archive),'plan')
  assert.equal(digest(previous),a.p.archive)
  const M=native(),rows=[]
  for(const t of a.p.tasks){
    const ref=previous.grids.find(o=>o.index===t.index).key
    const grid=get(join(root,String(t.index),ref),'plan')
    assert.equal(digest(grid),ref)
    const map=grid.maps.find(m=>m.i===t.i)
    const old=verified(join(t.fromResume?source:root,String(t.index),t.ref),t.ref,map,t.seat,'prior')
    rows.push(review(M,map,t,old,'prior',a.rows.find(r=>r.index===t.index)))
    for(const arc of [a,b])for(const r of arc.rows.filter(r=>r.index===t.index)){
      const item=verified(arc.dir,arc.key,map,t.seat,r.arm)
      rows.push(review(M,map,t,item,r.arm,r))
    }
  }
  const plan={revision,pairs,locked},key=digest(plan),dir=join(home,'../inlet-shieldwatch-review',key)
  const byArm=Object.fromEntries([...Map.groupBy(rows,t=>t.arm)].map(([k,rs])=>[k,summary(rs)]))
  const csv=[['批次','地图','座次','执行','胜','主将存活截至回合','首杀回合','我方攻击','攻击敌将','协防支出估值','调位','回合末留位','本方主将受击','其中贴身','屏护适用','进攻方位和距离','首击起点','首击发射位','我将位置','首次攻击部队','行动哈希']]
  for(const t of rows){
    const x=t.inbound[0]
    csv.push([t.index,t.i,t.seat,t.arm,+t.won,t.alive,t.firstKill,t.allAttacks,t.shots,t.guardBudget,t.holds.length,
      t.holds.filter(k=>k.held).length,t.inbound.length,t.direct,t.aligned,t.inbound.map(k=>k.azimuth+k.range).join(' '),
      x?.origin.join('/'),x?.from.join('/'),x?.target.join('/'),x&&x.class+' '+x.attacker,t.hash])
  }
  const table='\ufeff'+csv.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n'
  const closed=existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,closed);write(dir,'rows',rows,closed)
  const file=join(dir,'intercepts.csv')
  if(existsSync(file))assert.equal(readFileSync(file,'utf8'),table)
  else writeFileSync(file,table,{encoding:'utf8',flag:'wx'})
  const out={key,byArm,hash:digest(rows),table:digest(table)}
  write(dir,'summary',out,closed)
  console.log(out)
}
if(import.meta.main)run()
