// Synchronous deployment of the training edit menus. Never patch a global
// controller or expose the outer selector to the base policy's decisions.
import {actions,axes} from './mistvale-evolution-adaptive-menu.mjs'
import {sortie} from './mistvale-evolution-sortie.mjs'

const editable=new Set(['attack','skill','recruit','economy','promote','bond','hireHero','levelHero'])

export function adaptiveDriver(M,previous,live,model,decide){
  const {memory}=model
  const parent='decide' in model?{...model}:model
  if(parent!==model)delete parent.decide
  const view=M.v4Visible(live)
  const context={sides:view.gold.length,turn:view.round,fog:+!!view.fog,
    limited:+!!M.townLimits(view).actions,city:+!!M.mapOf(view).rules.city,
    troops:view.units.filter(u=>!u.side).length,foes:view.units.filter(u=>u.side).length}
  function select(group,a,items){
    if(!items.length)return
    const plans=[{name:'keep',x:context,plan:a?{actions:[a]}:undefined}]
    for(const {name,action,x} of items)plans.push({name,x:{...context,...x},
      plan:action?{actions:[action]}:undefined})
    const choice=decide('edit-'+group,plans,0)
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
    driver??=previous(v,parent)
    const a=driver.next(v)
    if(!a||!editable.has(a.kind))return a
    const [group,items]=actions(M,M.v4Visible(v),a)
    const pick=select(group,a,items)
    if(!pick)return a
    driver=null
    return pick.action
  }}
}
