import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {salvos} from './mistvale-evolution-tideline-hit-policy.mjs'

export const modes=[
  {name:'horse',type:'rider',delay:0,branch:1},
  {name:'horsebrew',type:'rider',delay:0,branch:1,brew:true},
  {name:'bow',type:'rider',delay:0},
  {name:'bowbrew',type:'rider',delay:0,brew:true},
  {name:'hornguard',type:'rider',delay:0,branch:1,guard:true},
  {name:'bolt',type:'mage',delay:0,branch:1,guard:true},
  {name:'pair',type:'rider',delay:0,branch:1,wing:'mage',shared:true},
  {name:'pairbow',type:'rider',delay:0,wing:'mage',shared:true}
]
export function second(M,ctx,base,create,q){
  const P=masked(visible(M)),{craft,lesson,item}=P.v11Orders
  const start=create(ctx)
  let watch,armed
  return live=>{
    let driver,alt,n=0,doses=0,horns=0
    const moved=new Set(),fired=new Set()
    function act(v){
      const s=P.v4Visible(v),c=P.v7Context(s),enemy=c.ranked.find(t=>t.lord)?.lord
      if(!enemy||!c.chief)return
      const promoted=c.line.find(P.promotable)
      if(promoted)return {kind:'promote',id:promoted.id,branch:q.branch??2}
      const follow=v.round>=armed+2
      const line=(follow?['mage','rider','priest']:[q.type,q.wing,'mage'].filter((t,i,z)=>z.indexOf(t)===i)).map(t=>c.line.find(a=>a.type===t&&a.hp>0&&!a.guard&&!a.transport)).filter(Boolean)
      const mage=line.find(a=>a.type==='mage')
      if(v.round===armed&&mage&&!mage.gear&&s.bag.boots&&P.usable(s,mage,'boots'))return item(mage,'boots','equip')
      if(!line.length)return
      if(!follow&&!q.wing&&v.round>armed)line.splice(1)
      const go=v.round>armed+q.delay
      const supply=(u,k,mode='use')=>P.usable(s,u,k)?item(u,k,mode):!s.bag[k]&&craft(s,k)
      if(go){
        const spent=line.find(a=>a.acted&&fired.has(a.id)&&P.inReach(s,a,enemy,c.range.get(a).reach))
        if(spent&&horns<3){
          const a=supply(spent,'skyhorn')
          if(a){if(a.kind==='use')horns++;return a}
        }
        const shot=salvos(P,s,{...c,line},enemy,v,{safe:false})
        if(shot){
          const {p,u,attack}=shot
          if(u!==p)return P.v11Orders.move(u,p)
          const pool=s.commands[0]
          if(!pool.used&&pool.points>=3&&P.recipients(s,u.id,'charge').length)return {kind:'order',id:u.id,order:'charge'}
          const a=(!follow&&q.brew&&!u.tonic&&supply(u,'hawkbrew'))||follow&&q.guard&&lesson(s,u,'vigor')||lesson(s,u,'flurry')||(!u.gear||u.gear==='boots')&&supply(u,'prism','equip')||
            u.gear==='prism'&&lesson(s,u,'temper')||!u.tonic&&supply(u,'hawkbrew')||lesson(s,u,'sight')
          if(a)return a
          fired.add(u.id)
          return {kind:'attack',id:u.id,target:enemy.id,attack}
        }
      }
      const active=line.filter(a=>!a.acted).slice(0,follow?1:3)
      for(const a of active){
        if(!a.mp||moved.has(a.id))continue
        moved.add(a.id)
        const step=approach(P,v,c,a,enemy,go?0:18,a===line[0]?1:-1)
        if(step)return step
      }
      const need=active.filter(a=>a.mp<c.range.get(a).mp&&P.distance(a,enemy)>c.range.get(a).reach)
      if(go&&need.length&&doses<12){
        const a=q.shared&&need.length>1&&supply(c.chief,'tailwind')||supply(need[0],'elixir')
        if(a?.kind==='use'){
          doses++
          if(a.item==='tailwind')moved.clear()
          else moved.delete(a.id)
        }
        if(a)return a
      }
      if(go&&!follow&&!line.some(a=>!a.acted))return
      return {kind:'end'}
    }
    return {next(v=live){
      if(watch){
        const s=P.v4Visible(v)
        if(!s.units.some(a=>a.id===watch.id&&a.hp>0)&&(!s.fog||P.explored(s,watch)))armed=v.round
        watch=null
      }
      if(armed&&v.round<=armed+3){
        if(!alt&&n++<112){
          const a=act(v)
          if(a){ctx.notify({stage:'next',round:v.round,action:a,mode:q.name});return a}
        }
        alt??=base(v)
        return alt.next(v)
      }
      driver??=start(v)
      const a=driver.next(v)
      if(!armed&&a.kind==='attack')watch=P.v4Visible(v).units.find(t=>t.id===a.target&&t.type==='leader'&&t.side)
      return a
    }}
  }
}
