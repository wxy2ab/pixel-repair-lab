// A style delegates one turn, never the outcome. Recompute after every
// order. This code runs unchanged in the search workers and in a browser.
;(() => {
  'use strict'
  const M=globalThis.MV,{distance:d,villageKey:key}=M
  const frontStyles=Object.freeze(['line','spear','screen','wings','rally'])
  const cache=new WeakMap()
  function frontSites(map){
    if(cache.has(map))return cache.get(map)
    const sites=[]
    for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++)if(map.tiles[y][x]==='v')sites.push({x,y,z:0})
    const goals=map.mission==='beacons'?map.beacons:map.mission==='villages'?sites:[]
    const result={sites,goals,keys:new Set(goals.map(key)),keep:map.spawns.find(u=>!u.side&&u.type==='leader')}
    cache.set(map,result)
    return result
  }
  const nearest=(p,list)=>{let v=Infinity,best
    for(const el of list){const gap=d(p,el);if(gap<v){v=gap;best=el}}
    return best
  }
  const step=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0})
  function frontAction(s,style='line'){
    if(s.phase!=='playing')return null
    const map=M.mapOf(s),side=s.side,own=[],enemy=[]
    const ranks=new Map()
    let lord,chief
    for(const u of s.units){
      if(u.side===side){
        own.push(u)
        if(M.promotable(u))return {kind:'promote',id:u.id,branch:style==='spear'||style==='wings'?2:1}
        if(u.type==='leader')lord=u
      }else{
        enemy.push(u)
        if(u.type==='leader')chief=u
      }
      ranks.set(u,M.stats(u))
    }
    const {sites,goals,keys,keep}=frontSites(map)
    const defend=map.mission==='hold'&&!side,invade=map.mission==='hold'&&side
    const flags=goals.filter(p=>s.villages[key(p)]!==side)
    const assault=style==='spear',guard=style==='screen',spread=style==='wings',camp=style==='rally'
    const urgent=map.limit-s.round<=1
    const seek=spread||goals.length&&!assault
    const safe=guard||camp
    const victory=side||map.mission==='commander'
    const focus=lord&&nearest(lord,enemy)
    const ready=own.filter(u=>!u.acted)
    function priority(u){
      const r=ranks.get(u)
      const pressed=enemy.some(v=>d(u,v)<=r.reach)
      return (u.mp<r.mp?100:0)+(pressed?25:0)+(r.heal?8:0)+(u===lord?(assault?5:-12):0)+
        (spread?r.mp:r.reach*2)+(r.hp-u.hp)*-.03
    }
    const order=ready.map(u=>({u,score:priority(u)})).sort((a,b)=>b.score-a.score)
    for(const {u} of order){
      const r=ranks.get(u),lead=u===lord,fresh=u.mp===r.mp&&u.mp>0
      const rooted=lead&&defend
      const moves=fresh&&!rooted?M.moves(s,u.id,true):[]
      if(invade){
        const capture=moves.find(p=>!d(p,keep))
        if(capture)return step(u,capture)
      }
      const local=nearest(u,enemy)
      const anchor=lord??keep
      let goal=local??nearest(u,flags)
      if(invade)goal=keep
      else if(!enemy.length||flags.length&&urgent&&(!lead||own.length<=2))goal=nearest(u,flags)
      else if(assault&&chief)goal=chief
      else if(guard||defend&&!spread)goal=focus&&d(focus,anchor)<7?focus:flags.length&&!defend?nearest(u,flags):anchor
      else if(camp&&(u.hp<r.hp*.75||d(u,anchor)>3))goal=nearest(u,sites.filter(p=>d(p,anchor)<6))??anchor
      else if(seek&&flags.length){
        // Avoid committing a second wing to an already covered point.
        let low=Infinity
        for(const t of flags){
          const count=own.filter(w=>w!==u&&d(w,t)<d(u,t)&&d(w,t)<=2).length
          const score=d(u,t)+(spread?4:1)*count
          if(score<low){goal=t;low=score}
        }
      }else if(spread){
        goal=nearest(u,sites.filter(p=>s.villages[key(p)]!==side))??local
      }
      // A cheap position scan chooses one or two firing hexes per target.
      // The final choice uses full exchange odds, never nominal weapon damage.
      const approach=goal?d(u,goal):0
      const close=enemy.filter(v=>d(u,v)<=r.reach+u.mp)
      let march,scoreMove=-Infinity
      const shots=new Map()
      const distanceToGoal=p=>goal?d(p,goal):0
      function inspect(p){
        const t=map.tiles[p.y][p.x],moving=p!==u
        const capture=moving&&t==='v'&&s.villages[key(p)]!==side
        const flag=capture&&keys.has(key(p))
        const gain=approach-distanceToGoal(p)
        const adjacent=own.some(w=>w!==u&&d(w,p)===1)
        let force=0
        for(const f of enemy){
          const range=d(p,f),fr=ranks.get(f)
          if(range<=fr.reach)force+=1
          else if(range<=fr.reach+fr.mp)force+=lead?.6:range<=fr.reach+4?.32:.13
        }
        const wound=1-u.hp/r.hp
        const shelter=(t==='v'?8:t==='k'?5:0)*Math.min(1,wound*4)
        const terrain=M.groundEvasion(t)*.19+(r.reach>1&&t==='h'?4:0)
        const group=adjacent?(safe?6:2):0
        const home=d(p,anchor)
        const risk=force*(lead?(assault?7:16):camp?6:guard?4:2)*(1+.6*wound)
        const protect=guard&&!lead?Math.max(-14,6-home*3):0
        const point=flag?(spread?44:assault?8:23)+(urgent?20:0):capture?(spread?12:4):0
        const cover=terrain+group+protect+shelter*(camp?2.5:1)+point-risk-
          (lead&&!assault&&force>=1.7&&!urgent?25:0)
        const race=goal===chief&&assault||goal===keep&&invade
        const route=cover+gain*(race?6:seek?4:3)-Math.max(0,-gain)
        if(route>scoreMove){scoreMove=route;march=moving?p:null}
        for(const v of close){
          const gap=d(p,v)
          if(gap>r.reach||!M.sight(s,p,v))continue
          const flank=gap===1&&M.pincerPartner({x:p.x,y:p.y,z:0,id:u.id,side},v,own)
          const score=cover+(moving?-1:2)+(flank?7:0)+(gap>ranks.get(v).reach?6:0)-gap*.45+gain*.35
          if(!shots.has(v)||shots.get(v).score<score)shots.set(v,{score,p})
        }
      }
      inspect(u)
      for(const p of moves)inspect(p)
      let action,best=0
      const pick=(a,value)=>{if(value>best){action=a;best=value}}
      if(march){
        const capture=map.tiles[march.y][march.x]==='v'&&s.villages[key(march)]!==side
        if(capture||distanceToGoal(march)<approach||safe&&scoreMove>3)
          pick(step(u,march),scoreMove+Number(!!capture)*4)
      }
      const bonus=v=>(v===chief&&victory?(assault?42:18)+(urgent?20:0):0)+
        (guard&&d(v,anchor)<=ranks.get(v).reach+2?24:0)
      for(const [v,{p,score}] of shots){
        const a=p===u?u:{...u,x:p.x,y:p.y,z:0,mp:u.mp-p.cost}
        for(const [i,w] of r.attacks.entries()){
          if(w.reach<d(a,v))continue
          const odds=M.forecast(s,a,v,w),risk=M.exchangeOdds(a,v,odds)
          const fatal=v===chief&&victory
          const terrain=M.evasion(s,a)
          const trained=!side&&M.duelBonus?M.duelBonus(s,{u,a,v,risk,odds,terrain},{count:0,harm:0,follow:0}):0
          const value=12+score+trained+bonus(v)+risk.dealt+(fatal?112:25)*risk.kill-
            (lead?1:.65)*risk.taken-(lead?105:27)*risk.loss
          pick(p===u?{kind:'attack',id:u.id,target:v.id,attack:i}:step(u,p),value)
        }
      }
      for(const id of M.abilities(u)){
        const skill=M.skills[id]
        if(M.skillPoints(u)<M.skillCost(id))continue
        if(!['heal','attack','buff','debuff'].includes(skill.kind))continue
        for(const v of skill.enemy?enemy:own){
          if(d(u,v)>skill.reach)continue
          const cast=M.skillPreview(s,u.id,id,v.id)
          if(!cast)continue
          const cmd={kind:'skill',skill:id,id:u.id,target:v.id}
          if(cast.amount)pick(cmd,cast.amount*(camp?2.3:1.35)+(v===lord?15:0))
          else if(cast.damage)pick(cmd,12+cast.expected+bonus(v)+(v.gear==='phoenix'?0:v===chief&&victory?115:26)*cast.killChance)
          else if(!march&&v!==u&&(skill.enemy||!v.acted&&enemy.some(f=>d(v,f)<=v.mp+ranks.get(v).reach)))pick(cmd,7)
        }
      }
      if(action)return action
      if(fresh&&!rooted&&goal&&approach>1&&(!safe||!enemy.length||seek&&flags.length&&urgent)&&(!lead||assault||!enemy.length||urgent)){
        const path=M.pursue(s,u,goal)
        if(path)return path
      }
    }
    return {kind:'end'}
  }
  Object.assign(M,{frontStyles,frontSites,frontAction})
})()
