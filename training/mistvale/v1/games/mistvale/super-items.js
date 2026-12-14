// Advanced autoplay only. Every choice spends real inventory through the
// normal engine. A projected exchange never rolls a die or changes a unit.
;(() => {
  'use strict'
  const M=globalThis.MV
  const use=(u,item)=>({kind:'use',id:u.id,item})
  const chief=u=>u.type==='leader'
  const reserved=(s,u)=>s.mission?.carrier===u.id||M.missionReserved?.(s,u)||M.operationReserved?.(s,u)
  const known=(s,p)=>!s.fog||M.explored(s,p)
  const project=(s,u)=>({...s,units:s.units.map(v=>v.id===u.id?u:v)})

  // Compare the best exchange offered by each side at these exact hexes.
  // Respect first strike, limited HP, double defenses, crit caps, plumes
  // and the chance of killing before a counter. Never sum exclusive attacks.
  function strike(s,u,v){
    let best=0
    for(const a of M.stats(u).attacks){
      if(!M.inReach(s,u,v,a.reach))continue
      const duel=M.forecast(s,u,v,a)
      const r=M.exchangeOdds(u,v,duel)
      const value=r.dealt+(chief(v)?38:15)*r.kill+5*r.enemyRevive
        -.45*r.taken-(chief(u)?55:11)*r.loss-5*r.revive
      best=Math.max(best,value)
    }
    return best
  }
  function edge(s,u,foes){
    let attack=0,danger=0
    for(const v of foes){
      if(!u.acted)attack=Math.max(attack,strike(s,u,v))
      danger=Math.max(danger,strike(s,v,u))
    }
    return {attack,danger}
  }
  function equipment(s,orders,own,foes){
    const crowned=own.some(u=>u.gear==='crown')
    const items=Object.keys(s.bag).filter(id=>M.items[id].kind==='equip'&&
      (!M.items[id].heroOnly||orders.heroMode==='full')&&!(id==='crown'&&crowned))
    if(!items.length)return
    let best=0,pick
    for(const u of own){
      // Respect personal loadouts. Filling empty slots only also guarantees
      // that two subsequent calls cannot trade an item back and forth.
      if(u.gear)continue
      const local=foes.filter(v=>M.distance(u,v)<=Math.max(M.stats(u).reach,M.stats(v).reach))
      const before=edge(s,u,local)
      for(const item of items){
        if(!M.usable(s,u,item)||item==='boots'&&chief(u))continue
        const wearer={...u,gear:item}
        const after=edge(project(s,wearer),wearer,local)
        // The advisor prices adjacent protection, training, channel affinity,
        // mobility and healing, including when no enemy is yet in reach.
        const fit=M.gearAdvisor?.(s,u,item).score??M.gearFit(s,u,item)
        const gain=after.attack-before.attack
        const saved=before.danger-after.danger
        const score=fit/3+4*gain+(chief(u)||orders.style==='warden'?7:5)*saved
        if(score>best){best=score;pick={kind:'equip',item,id:u.id}}
      }
    }
    return pick
  }
  function recovery(s,own,foes){
    const bag=s.bag
    if(!bag.potion&&!bag.daybreak&&!bag.aurora)return
    const missing=u=>M.stats(u).hp-u.hp
    let best=0,pick
    function offer(u,item,score){
      if(score>best&&M.usable(s,u,item)){best=score;pick=use(u,item)}
    }
    for(const u of own){
      if(bag.potion&&missing(u)>0&&foes.some(v=>M.inReach(s,v,u))){
        const hurt=missing(u)
        if(hurt>=14||hurt>=7&&u.hp<=12)offer(u,'potion',Math.min(hurt,18)+(chief(u)?10:0))
      }
      if(bag.daybreak){
        const group=own.filter(a=>a.z===u.z)
        const wounds=group.reduce((n,a)=>n+Math.min(20,missing(a)),0)
        const cleanses=group.filter(a=>a.effects?.some(e=>M.skills[e.skill]?.enemy)).length
        if(wounds>=28||cleanses>=2||cleanses&&wounds>=10)
          offer(u,'daybreak',wounds+cleanses*10)
      }
    }
    if(bag.aurora&&own.length){
      const wounds=own.reduce((n,u)=>n+Math.min(24,missing(u)),0)
      if(wounds>=38)offer(own[0],'aurora',wounds-8)
    }
    return pick
  }
  function promote(s,own){
    if(!s.bag.laurel&&!s.bag.medal)return
    let best=0,pick
    const ready=own.filter(u=>!u.branch&&u.xp<M.stats(u).xp)
    for(const u of own){
      for(const item of ['laurel','medal']){
        if(!M.usable(s,u,item))continue
        const group=ready.filter(v=>item==='medal'?u===v:M.distance(u,v)<=1)
        if(item==='laurel'&&group.length<2)continue
        let score=0
        for(const v of group){
          const gap=M.stats(v).xp-v.xp
          if(gap<=8)score+=18+(1-v.hp/M.stats(v).hp)*10+Number(!v.acted)*3
          else if(item==='laurel')score+=5
        }
        if(score>best){best=score;pick=use(u,item)}
      }
    }
    return pick
  }
  function tonic(s,own,foes,ordinary){
    const {hawkbrew,veilmist,oakbalm}=s.bag
    if(!hawkbrew&&!veilmist&&!oakbalm)return
    let pick,best=0
    for(const u of own){
      if(u.tonic)continue
      const local=foes.filter(v=>M.inReach(s,u,v)||M.inReach(s,v,u))
      if(!local.length)continue
      const before=edge(s,u,local)
      for(const item of ['oakbalm','veilmist','hawkbrew']){
        if(!M.usable(s,u,item))continue
        const offense=item==='hawkbrew'
        if(offense&&(u.acted||!before.attack||ordinary.kind==='attack'&&ordinary.id!==u.id))continue
        if(!offense&&before.danger<Math.min(u.hp*.6,12))continue
        const buffed={...u,tonic:{item,until:s.round+1}}
        const after=edge(project(s,buffed),buffed,local)
        const gain=after.attack-before.attack
        const saved=before.danger-after.danger
        const score=offense?gain-1.3:saved*(chief(u)?1.5:1)+.4*gain-2.5
        if(score>best){best=score;pick=use(u,item)}
      }
    }
    return pick
  }
  // A horn restores an action but no movement. Only spend it for a real
  // follow-up from this hex. Keep the hourglass if the horn can do the job.
  function followUp(s,own,foes){
    const item=s.bag.skyhorn?'skyhorn':'hourglass'
    if(!s.bag[item])return
    let pick,best=13
    for(const u of own){
      if(!M.usable(s,u,item)||reserved(s,u))continue
      const fresh={...u,acted:false,hp:item==='skyhorn'?Math.min(M.stats(u).hp,u.hp+12):u.hp}
      const view=project(s,fresh)
      for(const foe of foes){
        const score=strike(view,fresh,foe)
        if(score>best){best=score;pick=use(u,item)}
      }
    }
    return pick
  }
  // Supplies go into a shared pack. Price the *next* copy on its best
  // remaining recipient, in expected HP, without charging for the route.
  function lootValue(state,u,p){
    if(!u||!p||u.side||state.side||state.phase!=='playing'||!known(state,p))return 0
    const map=M.mapOf(state)
    if(!map.loot)return 0
    const site=map.treasure?M.lootAt(state,p):map.loot.find((q,i)=>!M.distance(q,p)&&!state.taken.includes(i))
    if(!site||M.wildAt?.(state,p))return 0
    const item=site.item,def=M.items[item],left=map.limit-state.round+1
    if(!def||left<1)return 0
    if(item==='fragment'){
      // Never look at the unrevealed treasure, even on a fully lit board.
      const n=M.fragments(state)
      return n<3?[3,7,16][n]*Math.min(1,left/(4-n)):0
    }
    if(item==='purse'){
      if(!state.eco&&(!map.recruits?.length||M.atCapacity(state)))return 0
      return Math.min(1,left/3)*12/(1+state.gold[0]/28)
    }
    const copies=state.bag[item]??0
    const arrive={...u,x:p.x,y:p.y,z:p.z??0,mp:Math.max(0,u.mp-(p.cost??0))}
    const units=state.units.filter(v=>!v.side||known(state,v)).map(v=>v.id===u.id?arrive:v)
    const s={...state,units,bag:{...state.bag,[item]:copies+1}}
    const own=units.filter(v=>!v.side),foes=units.filter(v=>v.side)
    const recipients=own.filter(v=>M.usable(s,v,item))
    const next=values=>values.sort((a,b)=>b-a)[copies]??0
    const horizon=Math.min(1,left/4)
    const missing=v=>M.stats(v).hp-v.hp
    if(def.kind==='equip'){
      const empty=recipients.filter(v=>!v.gear&&(item!=='boots'||!chief(v)))
      if(copies>=empty.length)return 0
      if(item==='crown')return copies||own.some(v=>v.gear===item)?0:Math.min(42,own.length*9)*horizon
      if(item==='boots'&&left===1)return 0
      // The advisor models the wearer's actual attacks, terrain and nearby
      // allies. One point of damage over three hits is worth about 4 HP
      // over two connected exchanges, not a bonus on every weapon.
      return horizon*next(empty.map(v=>{
        if(item==='phoenix')return Math.ceil(M.stats(v).hp/2)*(missing(v)>v.hp?1:.6)
        const fit=M.gearAdvisor?.(s,v,item).score??M.gearFit(s,v,item)
        return Math.min(30,.4*fit)
      }))
    }
    if(item==='potion'||item==='daybreak'||item==='aurora'){
      // A second dose may still help a badly wounded veteran. Rank the
      // uncovered HP per dose, counting a cleanse or spell unlock only once.
      const groups=new Map(),cap={potion:18,daybreak:20,aurora:24}[item]
      for(const v of recipients){
        const key=item==='potion'?v.id:item==='aurora'?0:v.z
        const doses=groups.get(key)??[]
        const clear=item==='daybreak'&&v.effects?.some(e=>M.skills[e.skill]?.enemy)
        const sp=M.skillPoints(v)
        const cast=item==='potion'&&!v.acted&&M.abilities(v).some(id=>M.skillCost(id)>sp&&M.skillCost(id)<=sp+3)
        doses[0]=(doses[0]??0)+(clear?6:cast?7:0)
        for(let hurt=missing(v),i=0;hurt>0;hurt-=cap,i++)
          doses[i]=(doses[i]??0)+Math.min(cap,hurt)
        groups.set(key,doses)
      }
      return next([...groups.values()].flat())
    }
    if(item==='medal'||item==='laurel'){
      const xp=v=>{
        const gap=M.stats(v).xp-v.xp
        if(v.branch||gap<=0)return 0
        return gap<=8?Math.min(18,missing(v))+9*horizon:3*horizon
      }
      if(item==='medal')return next(recipients.map(xp))
      if(copies)return 0
      return Math.max(0,...recipients.map(v=>own.reduce((n,w)=>n+(M.distance(v,w)<=1?xp(w):0),0)))
    }
    if(item==='skyhorn'||item==='hourglass'){
      return next(recipients.filter(v=>!reserved(s,v)).map(v=>{
        const heal=item==='skyhorn'?Math.min(12,missing(v)):0
        const fresh={...v,acted:false,hp:v.hp+heal}
        const extra=edge(project(s,fresh),fresh,foes).attack
        return extra>13?heal+extra:0
      }))
    }
    if(def.tonic){
      return next(recipients.map(v=>{
        const local=foes.filter(f=>M.inReach(s,v,f)||M.inReach(s,f,v))
        if(!local.length)return 0
        const before=edge(s,v,local)
        const afterUnit={...v,tonic:{item,until:s.round+1}}
        const after=edge(project(s,afterUnit),afterUnit,local)
        return Math.max(0,after.attack-before.attack+before.danger-after.danger)*(left>1?1.5:1)
      }))
    }
    if(item==='elixir'||item==='tailwind'){
      const refill=v=>v.acted?0:M.stats(v).mp-v.mp
      if(item==='elixir')return next(recipients.map(refill))
      const layers=new Set(recipients.map(v=>v.z))
      return next([...layers].map(z=>own.reduce((n,v)=>n+(v.z===z?refill(v):0),0)))
    }
    return 0
  }
  // Use remaining movement to collect a known, unguarded prize instead of
  // giving up the turn. Refill only for a fresh objective, never for roaming.
  function forage(s,own,foes,intent){
    const map=M.mapOf(s)
    if(!map.loot)return
    const loot=map.loot.filter((p,i)=>known(s,p)&&!s.taken.includes(i))
    if(map.treasure&&M.fragments(s)===3&&!s.opened&&known(s,map.treasure))loot.push(map.treasure)
    if(!loot.length)return
    let best=0,pick
    const refresh=[]
    for(const u of own){
      if(chief(u)||u.acted||reserved(s,u)||foes.some(v=>M.inReach(s,u,v)))continue
      const max=M.stats(u).mp
      const canRefill=(s.bag.elixir||s.bag.tailwind)&&u.mp<max
      const targets=loot.filter(p=>M.distance(u,p)<=(canRefill?max:u.mp)&&!M.wildAt?.(s,p)&&
        !foes.some(v=>M.inReach(s,v,p)))
      if(!targets.length)continue
      const view=canRefill?project(s,{...u,mp:max}):s
      for(const p of M.moves(view,u.id,true)){
        const target=targets.find(t=>!M.distance(t,p))
        if(!target||p.path.some(t=>!known(s,t))||M.defensePreview?.(s,u,p))continue
        const value=lootValue(s,u,p)-p.cost*.6
        if(value<=0)continue
        if(p.cost>u.mp){
          if(target.item!=='elixir'&&target.item!=='tailwind')refresh.push({u,target,value,p})
        }else if(value>best){
          best=value
          pick={kind:'move',id:u.id,x:p.x,y:p.y,z:p.z}
        }
      }
    }
    if(pick)return pick
    refresh.sort((a,b)=>b.value-a.value)
    for(const a of refresh){
      const group=s.bag.tailwind&&refresh.some(b=>b.u!==a.u&&b.u.z===a.u.z&&
        b.target!==a.target&&b.value+a.value>9)
      if(!group&&!(s.bag.elixir&&a.value>4))continue
      if(intent)intent.destination={...a.p,id:a.u.id}
      return use(a.u,group?'tailwind':'elixir')
    }
  }

  function superItems(state,orders={},ordinary,intent){
    if(!orders?.super||state.side||state.phase!=='playing'||!state.bag||
      !['use','equip','attack','move','skill','end'].includes(ordinary?.kind))return null
    const s=state.fog?{...state,units:state.units.filter(v=>!v.side||known(state,v))}:state
    const map=M.mapOf(s)
    // A chapter may require a particular courier, instrument, seal or
    // witness. Its scripted pickup, wearer and stock always take priority.
    const scripted=s.quest||s.tide||s.mission||s.dispatch||s.bells!==undefined||
      s.fieldwork||map.sealSupply||map.rules?.puzzle
    if(scripted&&['use','equip'].includes(ordinary.kind))return null
    const own=s.units.filter(u=>!u.side),foes=s.units.filter(v=>v.side)
    if(!scripted){
      // Leave a caster's SP refill intact for a lethal spell or urgent heal.
      if(ordinary.item==='potion'&&own.some(u=>u.id===ordinary.id&&M.skillPoints(u)<4))return null
      const supplies=recovery(s,own,foes)||promote(s,own)||equipment(s,orders,own,foes)
      if(supplies)return supplies
    }
    if(['attack','end','use'].includes(ordinary.kind)){
      const dose=tonic(s,own,foes,ordinary)
      if(dose)return dose
    }
    if(ordinary.kind==='end'&&!scripted)
      return followUp(s,own,foes)??forage(s,own,foes,intent)??null
    return null
  }
  M.superItems=superItems
  M.superLootValue=lootValue
})()

