// All menus here are functions of the acting player's observations, before
// a command is executed. Neither the search tree nor any result enters them.
import assert from 'node:assert/strict'
import {M} from './mistvale-v13-auto-search.mjs'
import {sortie} from './mistvale-evolution-sortie.mjs'
import {townAlternatives} from './mistvale-evolution-adaptive-town.mjs'
import {draftOptions} from './mistvale-evolution-recruit-menu.mjs'

export function replacements(M,s,a){
  const actor=s.units.find(u=>u.id===a.id&&!u.side)
  if(!actor||actor.guard||actor.acted||actor.hp<=0)return []
  const base=M.v1311Exchange(s,a)
  if(!base)return []
  const r=M.stats(actor),options=[]
  for(const enemy of s.units){
    if(!enemy.side||enemy.hp<=0||enemy.guard)continue
    const distance=M.distance(actor,enemy)
    const consider=action=>{
      const same=action.target===a.target
      const attackIndex=a.kind==='attack'&&a.attack===undefined?
        r.attacks.findIndex(w=>distance<=w.reach):a.attack
      if(same&&action.kind===a.kind&&action.attack===attackIndex&&action.skill===a.skill)return
      const o=M.v1311Exchange(s,action)
      if(!o)return
      const lord=Number(enemy.type==='leader'),hero=Number(!!enemy.hero)
      const gain=o.score-base.score,pressure=o.dealt/Math.max(1,enemy.hp)
      const priority=Math.min(1,Math.max(0,.4+.35*lord+.10*hero+.2*o.kill+
        .15*Math.min(1,pressure)+Math.max(-.35,Math.min(.25,gain/35))))
      const name=lord?'leader':same?'technique':o.kill>.50?'finish':hero?'hero':'retarget'
      const x={priority,lord,hero,gain,pressure,distance,kill:o.kill,loss:o.loss,
        dealt:o.dealt,taken:o.taken,ownLeader:+(actor.type==='leader')}
      options.push({name,action,x})
    }
    for(const [attack,w] of r.attacks.entries())if(distance<=w.reach)
      consider({kind:'attack',id:a.id,target:enemy.id,attack})
    for(const skill of M.abilities(actor)){
      const info=M.skills[skill]
      if(info.kind==='attack'&&distance<=info.reach)
        consider({kind:'skill',id:a.id,target:enemy.id,skill})
    }
  }
  return options.sort((a,b)=>b.x.priority-a.x.priority)
}

export function axes(M,s){
  const {chief,line,ranked,threats,range}=M.v7Context(s)
  if(!chief||line.length<4||threats.length)return []
  const ready=line.filter(u=>!u.acted&&!u.guard&&u.mp&&range.get(u).reach>=2)
  if(!ready.length)return []
  const targets=ranked.filter(t=>t.goal)
  return targets.flatMap((target,i)=>{
    const {guarded,near,region,lord,side}=target
    const priority=Math.min(1,.39+.18*Number(!!i)+.17*Number(!!lord)+.14*Number(near<=12))
    const x={priority,guarded,near,region,ready:ready.length,visible:+!!lord,focus:side,alternatives:targets.length}
    // Compare different destinations even in fog. The only unseen goals
    // in v7Context are the initial public leader spawns.
    return [1,3].map(span=>({name:i?'redirect':'concentrate',x:{...x,span}}))
  })
}

export function actions(M,s,a){
  if(M.v1311Strike(a))return ['strike',replacements(M,s,a)]
  if(a.kind==='recruit'){
    const army=M.recruitTypes(s).map(type=>{
      const r=M.stats(M.twilightUnit(s,{side:0,type}))
      const power=Math.max(0,...r.attacks.map(t=>t.damage*t.strikes))
      return {type,mp:r.mp,reach:r.reach,fly:+!!r.mobility.fly,hp:r.hp,cost:r.cost,power,heal:r.heal??0}
    })
    return ['army',draftOptions(a,army,s.gold[0]).slice(1).map(t=>({
      name:t.name,action:t.plan.actions[0],x:{...t.x,priority:t.name.startsWith('other-') ? .34 : .6}
    }))]
  }
  const group=a.kind==='economy'?a.op:a.kind
  return [group,townAlternatives(M,s,a)]
}
const editable=new Set(['attack','skill','recruit','economy','promote','bond','hireHero','levelHero'])
export function withAdaptive(fn){
  const previous=M.v1313Turn
  try{
    M.v1313Turn=(live,model,...args)=>{
      if(!model?.decide)return previous(live,model,...args)
      const {memory}=model
      const view=M.v4Visible(live)
      const context={sides:view.gold.length,turn:view.round,fog:+!!view.fog,
        limited:+!!M.townLimits(view).actions,city:+!!M.mapOf(view).rules.city,
        troops:view.units.filter(u=>!u.side).length,foes:view.units.filter(u=>u.side).length}
      function select(group,a,items){
        if(!items.length)return
        const plans=[{name:'keep',x:context,plan:a?{actions:[a]}:undefined}]
        for(const {name,action,x} of items)plans.push({name,x:{...context,...x},
          plan:action?{actions:[action]}:undefined})
        const choice=model.decide('edit-'+group,plans,0)
        return choice?items[choice-1]:undefined
      }
      if(!memory.axis){
        const start=select('axis',null,axes(M,view))
        if(start)memory.axis={mode:'rally',focus:start.x.focus,left:start.x.span}
      }
      const state=memory.axis
      if(state&&!--state.left)delete memory.axis
      let press=state&&sortie(state),driver
      return {next(v=live){
        if(press){
          const a=press(v)
          if(a)return a
          press=null
        }
        driver??=previous(v,model,...args)
        const a=driver.next(v)
        if(!a||!editable.has(a.kind))return a
        const [group,items]=actions(M,M.v4Visible(v),a)
        const pick=select(group,a,items)
        if(!pick)return a
        // Earlier plans can have queued purchases or attacks. Do not reuse
        // an order prepared with a different balance, target or position.
        driver=null
        return pick.action
      }}
    }
    const result=fn()
    assert.ok(!result?.then)
    return result
  }finally{M.v1313Turn=previous}
}
