// The original army was strongest just before the first engagement.
// Test an early sanctum upgrade and a timed advance to the more distant
// public starting fort instead of waiting for the local lord to fall.
import {version} from './mistvale-evolution-jobs.mjs'
import {trials,options} from './mistvale-evolution-sequence-hard-games.mjs'
import {restricted} from './mistvale-evolution-sequence-hard-menu.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {attack} from './mistvale-evolution-sequence-hard-breach.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {stock,flank} from './mistvale-evolution-concert-hard-wind.mjs'
const revision=version([import.meta.url,...['sequence-hard-games','sequence-hard-menu','concert-hard-wind',
  'outrider-wing','sequence-hard-breach','rally-field-policy','crossfire-hard-policy'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function route(M,c,side){
  const choices=c.ranked.filter(t=>t.goal)
  return choices.find(t=>t.side===side)??choices.sort((a,b)=>M.distance(b.goal,c.chief)-M.distance(a.goal,c.chief))[0]
}
export function early(M,ctx,model,task,log){
  const {spec,start}=task
  const prev=restricted(M,ctx,model,task,log)
  let focus
  return live=>{
    const dt=live.round-start
    if(dt<0||dt>=spec.turns)return prev(live)
    let driver,trades=0,pending,supplied=false,count=0
    const moved=new Set()
    return {next(v=live){
      const issue=(a,k,info)=>send(ctx,log,v.round,a,k,info)
      if(!driver&&count++<44){
        const s=M.v4Visible(v)
        if(s.units.some(t=>!t.side&&t.hp>0&&t.type==='leader')){
          if(pending){
            const a=pending;pending=null
            if(M.preview(s,a.id,a.target,a.attack))return issue(a,'confirm')
          }
          if(trades++<5&&!supplied){
            const a=stock(M,s,spec.keep)
            if(a)return issue(a,'prepare',{gold:s.gold[0]})
          }
          if(spec.wing&&dt>=spec.wait){
            const c=front(M,s),t=route(M,c,focus)
            const shot=attack(M,v,{short:false,charge:true})
            if(shot){
              pending=shot.pending
              return issue(shot.a,'volley',shot.info)
            }
            if(t){
              const {side,goal}=t
              focus=side
              if(moved.size<spec.wing)for(const u of flank(M,c,goal,spec,moved)){
                const a=approach(M,v,c,u,goal,0,spec.axis)
                if(!a)continue
                moved.add(u.id)
                return issue(a,'pass',{heading:[goal.x,goal.y],side})
              }
              if(!supplied&&moved.size>=2&&M.usable(s,c.chief,'tailwind')){
                supplied=true
                const n=moved.size
                moved.clear()
                return issue(M.v11Orders.item(c.chief,'tailwind'),'tailwind',{n})
              }
            }
          }
        }
      }
      driver??=prev(v)
      return driver.next(v)
    }}
  }
}
export const choices=[[0,0,0],[0,6,1],[0,6,-1],[2,10,1],[2,10,-1],[3,5,0,true]]
export function run(opts={}){
  const tasks=choices.map(([wait,wing,axis,clear=false],i)=>({id:'1-125',arm:'early-'+i,offset:-1,
    spec:{span:0,keep:0,guard:3,wait,wing,axis,clear,turns:16}}))
  return trials(early,tasks,revision,opts)
}
if(import.meta.main)run(options())
