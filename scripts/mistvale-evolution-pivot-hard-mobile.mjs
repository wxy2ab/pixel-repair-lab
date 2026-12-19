import {version} from './mistvale-evolution-jobs.mjs'
import {trials,choices,previousDriver} from './mistvale-evolution-pivot-hard-source.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
const revision=version([import.meta.url,...['pivot-hard-source','rally-field-policy','contact-field'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const xy=p=>({x:p.x,y:p.y,z:p.z??0})
export function refuge(M,c){
  const d=M.distance,map=M.mapOf(c.s)
  return c.foes.filter(t=>t.type==='leader'&&map.tiles[t.y][t.x]==='k').map(t=>{
    const support=c.line.filter(u=>d(u,t)<=12)
    const border=c.foes.filter(u=>u.side!==t.side&&d(u,c.chief)<=14)
    const nearby=c.foes.filter(u=>u.side===t.side&&d(u,t)<=12)
    return {goal:xy(t),count:support.length,defenders:nearby.length,flank:border.length,
      score:4*support.length-1.5*nearby.length-d(c.chief,t)+border.length*2}
  }).sort((a,b)=>b.score-a.score)[0]
}
export function safePath(M,c,goal,care){
  const u=c.chief,d=M.distance,gap=d(u,goal),s=c.s
  if(!gap||!u.mp||u.guard||u.acted||u.z||u.transport)return
  const field=landings(M,s,u.id,{root:true}),map=M.mapOf(s)
  const eligible=field.filter(p=>!p.z&&!p.hold&&p.cost<=u.mp&&d(p,goal)<gap&&
    !M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p)?.failed)
  const list=eligible.map(p=>{
    let danger=0,incoming=0
    for(const t of c.foes){
      const r=c.range.get(t),delta=d(t,p)-r.reach
      if(delta<=r.mp){
        incoming++
        danger+=(delta<=0?1:.48)*Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))
      }
    }
    const ally=c.line.filter(t=>d(t,p)<=2)
    const shelter=ally.length+2*ally.filter(t=>['line','armor'].includes(M.formation(t))).length
    const hard=['h','f','c','k'].includes(map.tiles[p.y][p.x])
    const score=-d(p,goal)*16+Math.min(10,shelter)+hard*3-care*danger+(!d(p,goal)?90:0)
    return {score,danger,incoming,left:d(p,goal),action:{kind:'move',id:u.id,...xy(p)}}
  })
  return list.sort((a,b)=>b.score-a.score)[0]
}
export function mobile(M,ctx,model,{controller,start,spec},log){
  const prior=previousDriver(M,ctx,model,controller)
  let goal,arrived=false
  return v=>{
    if(v.round<start||arrived||v.round>=start+spec.span||!v.units.some(t=>!t.side&&t.type==='leader'))return prior(v)
    let driver,closing=false,passed=false,steps=0
    const send=(action,reason,detail={})=>{
      const e={stage:'sentry',round:v.round,action,reason,...detail}
      log.push(e);ctx.notify(e)
      return action
    }
    return {next(live=v){
      if(v.round===start&&!closing){
        driver??=prior(live)
        const a=driver.next(live)
        if(a.kind!=='end')return a
        closing=true
      }
      if(!passed){
        const s=M.v4Visible(live),c=front(M,s),u=c.chief
        if(!goal)goal=refuge(M,c)?.goal
        if(goal&&M.distance(u,goal)===0)arrived=true
        if(goal&&!arrived&&steps<6){
          const p=safePath(M,c,goal,spec.care)
          if(p){
            steps++
            const {action,...detail}=p
            return send(action,'relocate',{goal,...detail})
          }
          const pool=s.commands?.[0]
          if(spec.march&&pool&&!pool.used&&pool.points>=M.commandTypes.march.cost&&
            !u.acted&&!u.mp&&M.recipients(s,u.id,'march').some(t=>t.id===u.id))
            return send({kind:'order',id:u.id,order:'march'},'march')
        }
        passed=true
      }
      if(closing)return {kind:'end'}
      driver??=prior(live)
      return driver.next(live)
    }}
  }
}
export function run(opts={}){
  const plans=[['early',14,true],['cross',16,true],['last',17,true],['walk',15,false]]
    .map(([arm,start,march])=>({id:'2-52',arm,start,spec:{span:10,march,care:.38}}))
  return trials(mobile,plans,revision,opts)
}
if(import.meta.main)run(choices())
