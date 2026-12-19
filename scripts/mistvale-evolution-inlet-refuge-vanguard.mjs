// Try to arrive with two attackers on different axes instead of buying a
// second activation for one. Quotes are payable in the actual current town.
// No command is submitted from a speculative or future combat position.
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {salvos} from './mistvale-evolution-tideline-hit-policy.mjs'
export const options=[
  {start:4,first:'ranged',load:'light',axis:0},
  {start:4,first:'fast',load:'light',axis:1},
  {start:4,first:'ranged',load:'power',axis:-1},
  {start:5,first:'ranged',load:'horn',axis:0},
  {start:5,first:'fast',load:'light',axis:-1},
  {start:5,first:'ranged',load:'power',axis:1}
]
const ready=u=>u&&!u.guard&&!u.acted&&!u.transport&&!u.z&&u.hp>0&&u.type!=='leader'
export function column(P,c,goal,first){
  const quote=c.line.filter(ready).map(u=>{
    const r=c.range.get(u),distance=P.distance(u,goal)
    const need=Math.ceil(Math.max(0,distance-r.reach-u.mp)/Math.max(1,r.mp))
    const power=Math.max(...r.attacks.map(w=>(w.damage+2)*(w.strikes+1)))
    // Commander retaliation usually uses the ranged channel. A mounted
    // melee finisher has a different exposure than a second marksman.
    return {id:u.id,need,ranged:r.reach>1,speed:r.mp,
      q:power+4*r.reach+1.7*r.mp-9*need+(r.mobility.fly?4:0)}
  })
  const best=(ranged)=>quote.filter(q=>q.ranged===ranged).sort((x,y)=>y.q-x.q)[0]
  const lead=best(first==='ranged'),back=best(first!=='ranged')
  return [lead,back,...quote.sort((x,y)=>y.q-x.q)].filter((t,i,a)=>t&&a.indexOf(t)===i).slice(0,2)
}
export function player(index){
  const spec=options[index]
  if(!spec)throw Error('Unknown opening')
  return (M,ctx,base)=>{
    const P=masked(visible(M)),{item,craft,lesson,move,funds}=P.v11Orders
    let team,focus,quit=false,target,attacked
    return initial=>{
      if(quit||initial.config.victory!=='leaders'||initial.config.townLimits?.actions||
        initial.round<spec.start||initial.round>spec.start+1)return base(initial)
      let turn,n=0,refills=0,repeat=false
      const entered=new Set(),sent=new Set(),stuck=new Set()
      function choose(v){
        const s=P.v4Visible(v)
        if(!s.units.some(u=>!u.side&&u.hp>0&&u.type==='leader'))return
        if(target&&attacked&&!s.units.some(t=>t.id===target.id)&&(!s.fog||P.explored(s,target))){
          quit=true
          return
        }
        const c=P.v7Context(s)
        const group=focus?c.ranked.find(t=>t.side===focus):c.ranked.find(t=>t.lord)??c.ranked.find(t=>t.goal)
        if(!group?.goal)return
        focus=group.side
        const foe=group.lord,goal=foe??group.goal
        team??=column(P,c,goal,spec.first)
        const units=team.map(t=>c.line.find(u=>t.id===u.id))
        function command(action,why){
          ctx.notify({stage:'vanguard',action,why,index,team,round:v.round,funds:funds(s)})
          return action
        }
        const supply=(u,k,mode='use')=>P.usable(s,u,k)?item(u,k,mode):!s.bag[k]&&craft(s,k)
        for(const [j,u] of units.entries()){
          if(!u||u.hp<=0)continue
          const r=c.range.get(u)
          if(foe&&u.acted&&sent.has(u.id)&&!repeat&&P.inReach(s,u,foe,r.reach)&&spec.load==='horn'){
            const a=supply(u,'skyhorn')
            if(a){if(a.kind==='use')repeat=true;return command(a,'repeat')}
          }
          if(!ready(u)||stuck.has(u.id))continue
          const hit=foe&&salvos(P,s,{...c,line:[u]},foe,v,{safe:false})
          if(hit){
            if(hit.u!==hit.p)return command(move(u,hit.p),'aim')
            const pool=s.commands[0]
            if(!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length)
              return command({kind:'order',order:'charge',id:u.id},'charge')
            if(!sent.has(u.id)){
              const a=lesson(s,u,'flurry')||lesson(s,u,'focus')||
                (!j||spec.load!=='light')&&!u.tonic&&supply(u,'hawkbrew')||
                !j&&spec.load==='horn'&&!s.bag.skyhorn&&craft(s,'skyhorn')||
                spec.load!=='light'&&(!u.gear||u.gear==='boots')&&supply(u,'prism','equip')||
                spec.load==='power'&&u.gear&&lesson(s,u,'temper')
              if(a)return command(a,'equip')
            }
            if(!P.preview(s,u.id,foe.id,hit.attack))throw Error('Lost public target')
            sent.add(u.id);target=foe;attacked=true
            return command({kind:'attack',id:u.id,target:foe.id,attack:hit.attack},'strike')
          }
          if(u.mp&&!entered.has(u.id)){
            const a=approach(P,v,c,u,goal,0,(j?-1:1)*spec.axis)
            entered.add(u.id)
            if(a)return command(a,'approach')
          }
          if(refills<7&&u.mp<r.mp&&P.distance(u,goal)>r.reach){
            const a=supply(u,'elixir')
            if(a){
              if(a.kind==='use'){refills++;entered.delete(u.id)}
              return command(a,'advance')
            }
          }
          stuck.add(u.id)
        }
      }
      return {next(v=initial){
        if(!turn&&n++<96){
          const a=choose(v)
          if(a)return a
        }
        turn??=base(v)
        return turn.next(v)
      }}
    }
  }
}
