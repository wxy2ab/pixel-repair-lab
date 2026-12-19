// Training only. Expose real, legal first orders to the search, including
// turns when the incumbent has no policy decision at all. No fixed turn,
// seat, seed, private checkpoint data or future command enters this menu.
import assert from 'node:assert/strict'
import {M} from './mistvale-v13-auto-search.mjs'
import {sortie} from './mistvale-evolution-sortie.mjs'

function reposition(live,c,goal,withdraw){
  const {s,chief,line,foes,range}=c,d=M.distance
  const ready=u=>!u.acted&&!u.guard&&u.mp>0
  const value=u=>range.get(u).reach*3+u.mp-d(u,goal)*.3
  const unit=withdraw?chief:line.filter(u=>u!==chief&&ready(u)).sort((u,v)=>value(v)-value(u))[0]
  if(!unit||!ready(unit))return
  const safe=p=>(!s.fog||M.explored(s,p))&&!M.wildAt?.(s,p)&&!M.defensePreview?.(s,unit,p)
  const allies=line.filter(u=>u!==unit)
  function merit(p){
    const distance=d(p,goal),r=range.get(unit)
    const support=allies.reduce((n,v)=>n+Number(d(v,p)<=3),0)
    const reachable=foes.reduce((n,v)=>n+Number(d(v,p)<=range.get(v).mp+range.get(v).reach),0)
    const cover=M.terrainInfo(s,p.x,p.y,unit,0,r).defense
    if(withdraw)return distance-7*reachable+support*.8+cover*.04
    return -Math.abs(distance-r.reach)-reachable*.9+.3*support+cover*.02
  }
  let best=merit(unit)+.2,dest
  for(const p of M.moves(live,unit.id,false)){
    if(!safe(p)||!p.path.every(safe))continue
    const score=merit(p)
    if(score>best){dest=p;best=score}
  }
  if(dest)return {kind:'move',id:unit.id,x:dest.x,y:dest.y,z:dest.z??0}
}
export function orders(live,active){
  const s=M.v4Visible(live),c=M.v7Context(s)
  const {chief,line,foes,range,map}=c,d=M.distance
  if(!chief)return []
  const nearest=foes.slice().sort((u,v)=>d(u,chief)-d(v,chief))[0]
  const target=nearest??map.spawns.filter(u=>u.side&&u.type==='leader')
    .sort((u,v)=>d(u,chief)-d(v,chief))[0]
  const danger=foes.filter(v=>d(v,chief)<=range.get(v).reach+range.get(v).mp+2).length
  const x={danger,army:line.length,contact:+!!nearest,gold:s.gold[0],hp:chief.hp,
    distance:target?d(target,chief):0,base:+(!M.economy.has(s,0,'academy')),
    active:+!!active,funds:M.v11Orders.funds(s),goal:+c.ranked.some(t=>t.goal),
    ready:+M.economy.has(s,0,'sanctum',1,3)}
  const list=[{name:'direct',x}],seen=new Set()
  if(x.goal&&line.some(u=>!u.guard&&!u.acted&&range.get(u).reach>=2)){
    for(const name of ['rally','rush'])if(name!==active?.mode)list.push({name,x})
  }
  if(!danger&&x.goal&&x.funds>35)list.push({name:'save',x})
  function add(name,a){
    if(!a)return
    const key=JSON.stringify(a,Object.keys(a).sort())
    if(seen.has(key))return
    seen.add(key)
    list.push({name,x,plan:{actions:[a]}})
  }
  if(danger)add('shelter',reposition(live,c,nearest,true))
  if(target)add('advance',reposition(live,c,target,false))
  const cells=M.recruitCells(live)
  if(cells.length){
    const options=M.recruitTypes(s).map(type=>({type,r:M.stats(M.twilightUnit(s,{type,side:0}))}))
      .filter(t=>t.r.cost<=s.gold[0])
    if(target)cells.sort((a,b)=>d(a,target)-d(b,target))
    for(const [name,rate] of [['range',r=>r.reach*6+r.mp+r.hp/10],
      ['speed',r=>r.mp*3+4*Number(!!r.mobility.fly)+r.reach]]){
      const best=options.sort((a,b)=>rate(b.r)-rate(a.r))[0]
      if(best)add(name,{kind:'recruit',type:best.type,...cells[0]})
    }
  }
  for(const name of ['academy','hall','forge','sanctum']){
    const a=M.v11Orders.build(s,name,2,1)
    if(a)add(name,a)
  }
  if(danger){
    const driver=M.v138Execute(live,{next:()=>null},'intercept')
    add('counter',driver.next(live))
  }
  return list
}

// The hook only exists inside a synchronous worker job. Delay constructing
// the original driver until after the optional action, so it reassesses all
// legal orders, economy, threats and targets in the actual new position.
export function withOrders(fn){
  const previous=M.v1313Turn
  try{
    M.v1313Turn=(live,model,...rest)=>{
      if(!model?.decide)return previous(live,model,...rest)
      const memory=model.memory
      const plans=orders(live,memory.sortie)
      const pick=plans.length>1?model.decide('order',plans,0):0
      if(!pick&&!memory.sortie)return previous(live,model,...rest)
      const {name,plan}=plans[pick]
      if(pick)delete memory.sortie
      if(name==='save')return {next:()=>({kind:'end'})}
      if(name==='rally'||name==='rush')memory.sortie={mode:name,left:3}
      const state=memory.sortie
      if(state&&!--state.left)delete memory.sortie
      let action=plan?.actions[0],step=state&&sortie(state),driver
      return {next(v=live){
        if(action){const a=action;action=null;return a}
        if(step){
          const a=step(v)
          if(a)return a
          step=null
        }
        driver??=previous(v,model,...rest)
        return driver.next(v)
      }}
    }
    const result=fn()
    assert.ok(!result?.then,'Order hooks must run synchronously')
    return result
  }finally{M.v1313Turn=previous}
}
