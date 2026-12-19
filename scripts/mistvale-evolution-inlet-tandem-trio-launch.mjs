import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {salvos} from './mistvale-evolution-tideline-hit-policy.mjs'

const ready=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport&&u.type!=='leader'
const damage=r=>Math.max(...r.attacks.map(w=>w.damage*w.strikes))

// The assignment is made against two public targets. Keep the first rider
// on the closest lord and stage the second line on the other approach.
export function roles(P,c,q){
  const goals=c.ranked.filter(t=>t.lord)
  if(goals.length<2)return
  const line=c.line.filter(ready)
  const score=u=>{
    const r=c.range.get(u)
    return 6*r.mp+damage(r)+Number(r.reach===1)*8
  }
  const lead=line.sort((a,b)=>score(b)-score(a))[0]
  if(!lead)return
  const rank=u=>{
    const r=c.range.get(u)
    return damage(r)+5*r.reach+20*Number(r.attacks[0].magic===true)+(q.archer?4:-8)*r.mp
  }
  const wings=line.filter(a=>a!==lead&&c.range.get(a).reach>=2).sort((a,b)=>rank(b)-rank(a)).slice(0,q.count)
  return {first:goals[0].side,second:goals[1].side,lead:lead.id,wings:wings.map(t=>t.id)}
}
export function trio(M,ctx,base,create,q){
  const P=masked(visible(M)),{craft,lesson,item}=P.v11Orders
  const pending=[],start=create({...ctx,notify:t=>pending.push(t)})
  let rolesNow,watch,armed,first
  return live=>{
    let driver,alt,n=0,doses=0,horns=0,endPhase=false
    const moved=new Set(),fired=new Set(),marched=new Set()
    const emit=(v,action,why)=>{
      pending.length=0
      ctx.notify({stage:'tandem',round:v.round,action,mode:q.name,why,roles:rolesNow,armed:armed??0})
      return action
    }
    function marshal(v,c,t){
      if(!t||v.round<(q.start??1))return
      const {first,second,lead,wings}=t
      for(const id of [...wings,...q.gate?[lead]:[]]){
        if(marched.has(id))continue
        marched.add(id)
        const u=c.line.find(a=>a.id===id&&ready(a)&&!a.acted&&a.mp)
        const target=c.ranked.find(g=>g.side===(id===lead||q.helper&&id===wings[1]?first:second))?.lord
        if(!u||!target)continue
        const step=approach(P,v,c,u,target,id===lead?q.gate:q.standoff,id===wings[0]?1:-1)
        if(step)return step
      }
    }
    function pursue(v){
      const s=P.v4Visible(v),c=P.v7Context(s),enemy=c.ranked.find(t=>t.lord?.id===first)?.lord??c.ranked.find(t=>t.lord)?.lord
      if(!enemy||!c.chief)return
      const promoted=c.line.find(P.promotable)
      if(promoted)return {kind:'promote',id:promoted.id,branch:q.branch??2}
      const {lead,wings}=rolesNow
      const pendingFirst=enemy.id===first,go=v.round>armed+(q.pause??0)||pendingFirst,follow=v.round>=armed+2||pendingFirst
      const active=c.line.filter(ready)
      const others=active.filter(a=>a.id!==lead&&!wings.includes(a.id)&&c.range.get(a).reach>=2)
      const priority=follow?[...wings,lead,...others.map(u=>u.id)]:q.reverse?[...wings,lead]:[lead,...wings]
      const chosen=go&&!follow&&q.reserve?[wings[0]]:go&&!follow&&q.drain?[lead]:priority
      const line=chosen.map(id=>active.find(u=>u.id===id)).filter(Boolean)
      if(!line.length)return {kind:'end'}
      const mage=line.find(a=>wings.includes(a.id)&&!a.acted)
      if((!go||q.pass&&follow&&fired.size)&&mage&&!mage.gear&&s.bag.boots&&P.usable(s,mage,'boots'))return item(mage,'boots','equip')
      const supply=(u,k,mode='use')=>P.usable(s,u,k)?item(u,k,mode):!s.bag[k]&&craft(s,k)
      if(go){
        const spent=line.find(a=>a.acted&&(fired.has(a.id)||pendingFirst&&a.id===lead)&&P.inReach(s,a,enemy,c.range.get(a).reach))
        if(spent&&horns<2&&(!q.one||!pendingFirst||horns===0)&&(!q.duo||follow||!line.some(a=>!a.acted))){
          const a=supply(spent,'skyhorn')
          if(a){if(a.kind==='use')horns++;return a}
        }
        const shot=salvos(P,s,{...c,line},enemy,v,{safe:!!q.safe})
        if(shot){
          const {p,u,attack}=shot
          if(u!==p)return P.v11Orders.move(u,p)
          const pool=s.commands[0]
          if((!q.save||follow||u.id!==lead)&&!pool.used&&pool.points>=3&&P.recipients(s,u.id,'charge').length)
            return {kind:'order',id:u.id,order:'charge'}
          const hold=q.keep&&u.id!==lead&&!horns&&!s.bag.skyhorn&&P.v11Orders.funds(s)>=67
          const reserve=hold?67:0
          const readyHit=P.preview(s,u.id,enemy.id,attack)
          if(enemy.hp<=readyHit?.attacker.damage){
            fired.add(u.id)
            return {kind:'attack',id:u.id,target:enemy.id,attack}
          }
          const a=q.cheap&&u.id===lead&&!pendingFirst?null:q.vigor&&u.id!==lead&&lesson(s,u,'vigor',reserve)||lesson(s,u,'flurry',reserve)||
            (!u.gear||u.gear==='boots')&&(s.bag.prism||P.v11Orders.funds(s)>=17+reserve)&&supply(u,'prism','equip')||
            u.gear==='prism'&&lesson(s,u,'temper',reserve)||!u.tonic&&P.v11Orders.funds(s)>=reserve+12&&supply(u,'hawkbrew')||(!q.defer||!follow||readyHit.attacker.chance>60)&&lesson(s,u,'sight',reserve)
          if(a)return a
          fired.add(u.id)
          return {kind:'attack',id:u.id,target:enemy.id,attack}
        }
      }
      const team=line.filter(u=>!u.acted&&(follow||!go||q.reserve||q.duo||u.id===lead||!line.some(a=>a.id===lead)))
      for(const a of team){
        if(!a.mp||moved.has(a.id))continue
        moved.add(a.id)
        const step=approach(P,v,c,a,enemy,go?0:q.standoff,a===line[0]?1:-1)
        if(step)return step
      }
      const need=team.filter(a=>a.mp<c.range.get(a).mp&&P.distance(a,enemy)>c.range.get(a).reach)
      if(go&&need.length&&doses<12){
        const a=q.shared&&need.length>1&&supply(c.chief,'tailwind')||supply(need[0],'elixir')
        if(a?.kind==='use'){
          doses++
          if(a.item==='tailwind')moved.clear()
          else moved.delete(a.id)
        }
        if(a)return a
      }
      if(!go&&v.round>armed&&q.evade&&c.chief.mp&&!moved.has(c.chief.id)){
        moved.add(c.chief.id)
        const d=P.distance,options=P.moves(v,c.chief.id,true).filter(z=>z.path?.length&&!z.z)
        const score=z=>Math.min(...c.foes.map(f=>d(f,z)-c.range.get(f).reach-c.range.get(f).mp))
        const far=options.sort((a,b)=>score(b)-score(a))[0]
        if(far&&score(far)>score(c.chief))return P.v11Orders.move(c.chief,far)
      }
      if(q.push&&go&&!follow){
        for(const id of wings){
          const extra=active.find(u=>u.id===id&&!u.acted&&u.mp&&!moved.has(id))
          if(extra){
            moved.add(id)
            const step=approach(P,v,c,extra,enemy,q.push,-1)
            if(step)return step
          }
        }
      }
      return {kind:'end'}
    }
    return {next(v=live){
      if(watch){
        const s=P.v4Visible(v)
        if(!s.fog||P.explored(s,watch)){armed=v.round;first=watch.id}
        watch=null
      }
      if(armed&&v.round<=armed+3){
        if(!alt&&n++<120){
          const a=pursue(v)
          if(a)return emit(v,a,'attack')
        }
        alt??=base(v)
        return alt.next(v)
      }
      driver??=start(v)
      if(!rolesNow)rolesNow=roles(P,P.v7Context(P.v4Visible(v)),q)
      for(let skipped=0;skipped<10;skipped++){
        if(q.school&&!endPhase&&v.round>=q.school){
          const s=P.v4Visible(v),u=s.units.find(t=>t.id===rolesNow?.lead)
          const action=u&&!u.acted&&(P.v11Orders.build(s,'academy',2,1)||lesson(s,u,'flurry'))
          if(action)return emit(v,action,'train')
        }
        const a=endPhase?{kind:'end'}:driver.next(v)
        if(rolesNow&&!armed){
          if(a.kind==='attack')watch=P.v4Visible(v).units.find(t=>t.id===a.target&&t.type==='leader'&&t.side)
          if(a.kind==='move'&&v.round>=(q.start??1)&&rolesNow.wings.includes(a.id)){
            pending.length=0
            continue
          }
          if(a.kind==='end'){
            endPhase=true
            const action=marshal(v,P.v7Context(P.v4Visible(v)),rolesNow)
            return emit(v,action||a,'stage')
          }
        }
        for(const event of pending)ctx.notify(event)
        pending.length=0
        return a
      }
      return emit(v,{kind:'end'},'limit')
    }}
  }
}
