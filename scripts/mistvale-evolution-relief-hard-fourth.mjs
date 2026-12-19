// A second deployment after a public lord disappears. Stay near the rim
// of next turn's two-leg firing range, away from open lines of retaliation.
import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {design,id,branch,experiment} from './mistvale-evolution-relief-hard-games.mjs'
import {run as stage,second} from './mistvale-evolution-relief-hard-second.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
const revision=version([import.meta.url,...['relief-hard-games','relief-hard-second',
 'relief-hard-divide','rally-field-policy'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function rim(M,v,c,goal,assigned,{role,slack,tight}){
  const {s,range}=c,d=M.distance
  const choices=[]
  for(const u of c.line){
    const r=range.get(u),limit=2*r.mp+r.reach
    if(u.guard||u.acted||u.z||u.hp<=0||u.transport||u.mp<=0||r.reach<3||assigned.has(u.id))continue
    if(role!==M.formation(u)||d(u,goal)>limit+u.mp)continue
    for(const p of M.moves(v,u.id,false)){
      // Fully spend MP so the unmodified controller will keep that square.
      if(p.z||!p.path.length||p.cost!==u.mp||d(p,goal)>limit-slack||d(p,goal)>=d(u,goal))continue
      if(s.fog&&!M.explored(s,p)||M.wildAt?.(s,p)||M.defensePreview?.(s,u,p)?.failed)continue
      const gap=d(p,goal),lane=d(c.chief,p)+gap-d(c.chief,goal)
      let risk=0
      for(const t of c.foes){
        const enemy=range.get(t),outside=d(p,t)-enemy.reach
        const power=Math.max(0,...enemy.attacks.map(w=>w.damage*w.strikes))
        risk+=power*(outside<=0?1:outside<=enemy.mp?.36:0)
      }
      const score=(limit-slack-gap)*1.8+lane*tight+risk*.35+.15*Math.abs(p.x-goal.x)
      choices.push({action:{kind:'move',id:u.id,x:p.x,y:p.y,z:0},gap,limit,risk,score})
    }
  }
  return choices.sort((a,b)=>a.score-b.score)[0]
}
export function reinforce(M,ctx,model,{controller,start,spec},log){
  const parent=second(M,ctx,model,controller.source,log)
  return v=>{
    const prior=parent(v)
    if(v.round!==start)return prior
    const assigned=new Set()
    let target,done=false
    return {next(live=v){
      if(target&&!done){
        const c=front(M,M.v4Visible(live)),goals=c.foes.filter(u=>u.type==='leader')
        if(!goals.some(t=>t.id===target)&&goals.length===1){
          const t=rim(M,live,c,goals[0],assigned,spec)
          if(t){
            const e={stage:'sentry',round:v.round,reason:'reserve-rim',goal:goals[0].id,...t}
            log.push(e);ctx.notify(e)
            assigned.add(t.action.id)
            if(assigned.size>=spec.n)done=true
            return t.action
          }
          done=true
        }
      }
      const a=prior.next(live)
      if(a.kind==='attack'&&M.v4Visible(live).units.some(t=>t.side&&t.type==='leader'&&t.id===a.target))target=a.target
      return a
    }}
  }
}
export function run(opts={}){
  const roots={[id]:branch(stage({verify:true}),id,'line','source')}
  const plans=[['archer','bow',0,3,1],['healer','mend',0,2,1],['close','bow',2,3,1],['pair','bow',1,.25,2]]
  const choices=plans.map(([arm,role,slack,tight,n])=>({id,start:36,arm,spec:{role,slack,tight,n}}))
  return experiment(design(roots,choices,revision),reinforce,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
