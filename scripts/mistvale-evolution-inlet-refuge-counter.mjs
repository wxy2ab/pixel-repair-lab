// Divert the fast column before the opponent's first supply wave.
// Every elixir, aim brew, lesson and extra shot is actually paid for.
// Only one order is committed. Re-price and recheck the target on arrival.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {salvos} from './mistvale-evolution-tideline-hit-policy.mjs'
export const styles=['pair','marksman','repeat']
const active=u=>u&&!u.acted&&!u.guard&&!u.transport&&!u.z&&u.hp>0&&u.type!=='leader'
export function choose(M,c,goal,style){
  const ready=c.line.filter(active).map(u=>{
    const r=c.range.get(u)
    const gap=Math.max(0,M.distance(u,goal)-r.reach-u.mp)
    const loads=Math.ceil(gap/Math.max(1,r.mp))
    const damage=Math.max(...r.attacks.map(w=>(w.damage+4)*(w.strikes+1)))
    const score=damage+5*r.reach+.12*u.hp-(style==='marksman'?5:9)*loads+(r.reach>1?9:0)
    return {id:u.id,score,loads}
  }).sort((a,b)=>b.score-a.score)
  return ready.slice(0,style==='pair'?3:2)
}
export function player(style){
  if(!styles.includes(style))throw Error('Unknown assault')
  return (M,ctx,base)=>{
    const P=masked(visible(M)),{craft,item,lesson,build,funds}=P.v11Orders
    let focus,team,eliminated=false
    return first=>{
      if(first.config.victory!=='leaders'||first.config.townLimits?.actions||
        first.round<4||first.round>6||eliminated)return base(first)
      const stage=first.round===4,fired=new Set(),moved=new Set()
      let steps=0,turn,loads=0,horns=0,last
      function plan(v){
        const s=P.v4Visible(v)
        if(!s.units.some(u=>!u.side&&u.hp>0&&u.type==='leader'))return
        const c=P.v7Context(s)
        const t=focus?c.ranked.find(t=>t.side===focus):c.ranked.find(t=>t.lord)??c.ranked.find(t=>t.goal)
        if(!t?.goal)return
        focus=t.side
        const lord=t.lord,goal=lord??t.goal
        if(last&&!s.units.some(u=>u.id===last.id)&&(!s.fog||P.explored(s,last))){
          eliminated=true
          return
        }
        team??=choose(P,c,goal,style)
        const units=team.map(t=>c.line.find(u=>t.id===u.id)).filter(active)
        const step=(a,why)=>{
          ctx.notify({stage:'column',why,round:s.round,action:a,style,focus,loads,horns,
            team:team.map(t=>t.id),funds:funds(s)})
          return a
        }
        const buy=(u,k,kind='use')=>P.usable(s,u,k)?item(u,k,kind):!s.bag[k]&&craft(s,k)
        if(!stage&&lord){
          const usedGun=c.line.find(u=>fired.has(u.id)&&u.acted&&P.inReach(s,u,lord,c.range.get(u).reach))
          if(usedGun&&horns<2){
            const a=buy(usedGun,'skyhorn')
            if(a){if(a.kind==='use')horns++;return step(a,'second-shot')}
          }
          const hit=salvos(P,s,c,lord,v,{safe:style==='repeat'})
          if(hit){
            const {u,p,attack}=hit
            if(u!==p)return step(P.v11Orders.move(u,p),'aim')
            const pool=s.commands[0]
            if(!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length){
              return step({kind:'order',id:u.id,order:'charge'},'order')
            }
            if(!fired.has(u.id)){
              if(style==='repeat'&&!s.bag.skyhorn&&!horns){
                const a=craft(s,'skyhorn')||build(s,'sanctum',4,1)
                if(a)return step(a,'save-horn')
              }
              const atk=lesson(s,u,'flurry')||lesson(s,u,'focus')||
                (!u.gear||u.gear==='boots')&&buy(u,'prism','equip')||
                !u.tonic&&buy(u,'hawkbrew')||
                u.gear&&u.gear!=='boots'&&lesson(s,u,'temper')||
                style==='marksman'&&(lesson(s,u,'aimcraft')||lesson(s,u,'vigor'))
              if(atk)return step(atk,'strengthen')
            }
            if(P.preview(s,u.id,lord.id,attack)){
              last=lord
              fired.add(u.id)
              return step({kind:'attack',id:u.id,target:lord.id,attack},'strike')
            }
          }
        }
        for(const [j,u] of units.entries()){
          if(moved.has(u.id)||!u.mp)continue
          moved.add(u.id)
          const a=approach(P,v,c,u,goal,stage?Math.max(c.range.get(u).reach+1,4):0,
            style==='pair'?(j%2?1.2:-1.2):0)
          if(a)return step(a,stage?'deploy':'advance')
        }
        if(stage||loads>=8)return
        const more=units.filter(u=>u.mp<c.range.get(u).mp&&P.distance(u,goal)>c.range.get(u).reach)
        if(!more.length)return
        const a=style==='pair'&&more.length>1&&buy(c.chief,'tailwind')||buy(more[0],'elixir')
        if(a){
          if(a.kind==='use'){
            loads++
            if(a.item==='tailwind')moved.clear()
            else moved.delete(a.id)
          }
          return step(a,'refill')
        }
      }
      return {next(v=first){
        if(!turn&&steps++<110){
          const a=plan(v)
          if(a)return a
        }
        turn??=base(v)
        return turn.next(v)
      }}
    }
  }
}
