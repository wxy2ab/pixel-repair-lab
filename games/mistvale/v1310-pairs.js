// Same-turn candidates. No forecasting later activations or changing
// the rules for hit, damage, retaliation, SP, formations or movement.
;(()=>{
  'use strict'
  const M=globalThis.MV,d=M.distance
  const unit=(s,id)=>s.units.find(u=>u.id===id)
  function shots(s,team,v){
    const out=[]
    for(const u of team){
      if(u.acted||u.guard||u.hp<=0||d(u,v)>M.stats(u).reach)continue
      let best
      for(const i of M.stats(u).attacks.keys()){
        const f=M.preview(s,u.id,v.id,i)
        if(!f)continue
        const o=M.exchangeOdds(u,v,f)
        const net=o.dealt-o.taken-20*o.loss
        if(net>0&&(!best||net>best.net))best={...o,net,id:u.id,
          action:{kind:'attack',id:u.id,target:v.id,attack:i}}
      }
      if(best)out.push(best)
    }
    return out.sort((a,b)=>b.net-a.net)
  }
  function focus(c){
    const {s,foes,line,range,threats,chief,map}=c
    const list=[]
    for(const v of foes){
      if(v.guard||v.gear==='phoenix')continue
      const ready=line.filter(u=>!u.acted&&d(u,v)<=range.get(u).reach)
      if(ready.length<2)continue
      const [a,b]=shots(s,ready,v)
      if(!b||a.kill>.55||a.loss>.2||b.loss>.2)continue
      const damage=Math.min(v.hp,a.dealt+b.dealt)
      const gain=damage-a.dealt-b.taken
      if(gain<2||damage<v.hp*.8)continue
      const actors=[a.id,b.id],team=actors.map(id=>unit(s,id)),r=range.get(v)
      const risk=extra=>Math.max(...team.map(u=>foes.filter(e=>e!==v&&
        d(e,u)<=range.get(e).reach+(extra?range.get(e).mp:0)).length))
      const value=damage-a.taken-b.taken,loss=a.loss+b.loss
      const x={gain,value,damage,healing:0,loss,kill:a.kill,saved:0,cost:0,sp:0,moves:0,
        overkill:(a.dealt+b.dealt)/v.hp,enemyHP:v.hp,risk:risk(true),riskChange:0,exposed:risk(false),
        allies:line.filter(u=>!team.includes(u)&&team.some(t=>d(u,t)<=2)).length,
        backup:line.filter(u=>!team.includes(u)&&d(u,v)<=u.mp+range.get(u).reach).length,
        shots:ready.length-2,thin:Math.min(...team.map(u=>u.hp/range.get(u).hp)),
        heroes:team.filter(u=>u.hero).length,ties:team.filter(u=>u.hero?.bond).length,reach:r.reach,
        cover:Math.min(...team.map(u=>M.terrainInfo(s,u.x,u.y,u,u.z??0,range.get(u)).defense)),
        danger:threats.length,protect:+threats.includes(v),home:d(chief,v),lord:+(v.type==='leader'),
        ownLord:0,lordHP:chief.hp,rivals:foes.length,army:line.length,near:foes.filter(u=>d(u,v)<=3).length,
        sides:s.gold.length,eliminate:+(map.rules.victory==='eliminate'),fog:+!!s.fog,
        left:map.limit-s.round,order:s.commands?.[0]?.points??0}
      for(const k of M.v139Names.slice(1))x[k]=0
      const priority=gain*.55+value*.24+12*x.lord+5*x.protect-12*loss-2*x.exposed
      list.push({kind:'focus',actors,target:v.id,actions:[a.action,b.action],gain,value,damage,loss,priority,x})
    }
    return list.sort((a,b)=>b.priority-a.priority).slice(0,2)
  }
  function describe(c,p){
    const {s,range,foes,map}=c,x=p.x,v=unit(s,p.target)
    const team=p.actors.map(id=>unit(s,id)),attacker=unit(s,p.actions.at(-1).id)
    const pos=u=>p.actions.find(a=>a.kind==='move'&&a.id===u.id)??u
    const ground=(u,t)=>M.terrainInfo(s,t.x,t.y,u,t.z??0,range.get(u)).defense
    const support=p.actions.find(a=>a.kind==='skill'&&a.id!==attacker.id)
    const cast=support&&M.skills[support.skill]
    x.focus=+(p.kind==='focus')
    x.quality=p.priority
    x.finish=+(x.left<=5)
    x.unanswered=+(d(pos(attacker),v)>range.get(v).reach)
    x.ground=ground(attacker,pos(attacker))-ground(attacker,attacker)
    x.city=+!!map.rules.city
    x.points=+(p.kind==='volley')*3
    x.paid=+(x.cost>0)
    x.spLeft=cast?M.skillPoints(unit(s,support.id))-x.sp:0
    x.offensive=+(!!cast&&['accuracy','crit','damage','magicDamage','physicalDamage'].includes(cast.stat))
    x.water=+team.some(u=>range.get(u).mobility.water==='aquatic')
    x.threats=foes.filter(u=>u!==v&&d(u,pos(attacker))<=range.get(u).reach).length
    x.separated=d(...team.map(pos))
    x.alt=foes.filter(e=>e!==v&&d(attacker,e)<=range.get(attacker).reach).length
    x.reliable=+(x.kill>=.8&&x.loss<.1)
    x.crowded=+(x.backup>x.near)
    x.pressure=x.army/Math.max(1,x.rivals)
    for(const k in x)x[k]=Math.round(x[k]*1000)/1000
    return p
  }
  M.v1310Candidates=(live,rows)=>{
    const s=M.v4Visible(live)
    if(!s.units.some(v=>!v.side&&v.type==='leader')||!s.units.some(v=>v.side))return []
    const c=M.v7Context(s)
    return [...rows,...focus(c)].map(p=>describe(c,p)).sort((a,b)=>b.priority-a.priority)
  }
  M.v1310Proposals=live=>M.v1310Candidates(live,M.v139Proposals(live))
})()
