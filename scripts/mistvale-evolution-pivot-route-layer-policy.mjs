// Separate components of the verified ward branch. The preceding
// route is an explicit plan option, never derived from the live outcome.
import {down,detach,reinforce} from './mistvale-evolution-detach-route-policy.mjs'
import {menu} from './mistvale-evolution-lineage-policy.mjs'
import {publicAPI} from './mistvale-evolution-relief-public.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {enemies} from './mistvale-evolution-pivot-route-policy.mjs'
import {route} from './mistvale-evolution-pivot-route-entry-policy.mjs'

const active=u=>!u.guard&&!u.acted&&!u.z&&!u.transport&&u.hp>0
const unit=u=>({id:u.id,x:u.x,y:u.y,z:u.z??0,side:u.side})
export function parts(k){
  if(!['linked','plain','intercept','recall','extend'].includes(k))throw Error('Unknown control')
  return {fork:k==='linked',shoot:!['recall','plain'].includes(k),move:!['intercept','plain'].includes(k),
    extra:k==='extend'?5:4}
}
function defend(M,ctx,last,mode){
  const d=M.distance
  return live=>{
    const round=live.round,moved=new Set()
    let issued=0,rest,bought=false
    const offer=(action,stage,enemy)=>{
      issued++
      ctx.notify({round,stage:'ward-'+stage,action,...(enemy?{target:unit(enemy)}:{})})
      return action
    }
    const choose=v=>{
      const s=M.v4Visible(v),c=M.v7Context(s),line=c.line.filter(active)
      if(!bought&&round>last.round){
        bought=true
        const option=reinforce(menu(M,v))
        if(option)return offer(option.action,'recruit')
      }
      if(!line.length||round>last.round+4)return
      if(mode.shoot)for(const {enemy} of enemies(d,c,last.side,'ward')){
        if(s.fog&&!M.explored(s,enemy))continue
        const near=line.filter(u=>d(u,enemy)<=u.mp+c.range.get(u).reach)
        if(!near.length)continue
        const a=M.v12Orders.volley({...c,line:near,ranked:[{lord:enemy}]},v)
        if(!a)continue
        if(a.kind==='attack'&&!M.preview(s,a.id,a.target,a.attack))continue
        if(a.kind==='order'&&!M.recipients(v,a.id,a.order).length)continue
        return offer(a,'fire',enemy)
      }
      if(mode.move)for(const u of line){
        if(!u.mp||moved.has(u.id))continue
        if(d(u,c.chief)<=Math.max(3,c.range.get(u).reach))continue
        moved.add(u.id)
        const a=approach(M,v,c,u,c.chief,2,0)
        if(a)return offer(a,'move',c.chief)
      }
    }
    return {next(v=live){
      if(!rest&&issued<36){
        const a=choose(v)
        if(a)return a
      }
      rest??=ctx.fallback(v)
      return rest.next(v)
    }}
  }
}
export function layer(M,ctx,model,k,log){
  const mode=parts(k)
  let check,resume,stop
  const team={...ctx,notify:e=>{
    if(e.stage==='chief'&&e.action.kind==='attack')check={...e.goal,side:e.focus,id:e.action.target}
    ctx.notify(e)
  }}
  const start=mode.fork?route(M,team,model,'fork',log):detach(M,team,model,'sever',log)
  return live=>{
    if(resume)return live.round<=stop?resume(live):ctx.fallback(live)
    let driver=start(live)
    return {next(v=live){
      if(check){
        const seen=check
        check=null
        if(down(M,M.v4Visible(v),seen)){
          const last={...seen,round:v.round}
          log.push({pivot:'ward',...last})
          resume=defend(publicAPI(M),ctx,last,mode)
          stop=last.round+mode.extra
          driver=resume(v)
        }
      }
      return driver.next(v)
    }}
  }
}
