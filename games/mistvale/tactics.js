// Command points reward village control. Orders affect the formation on the
// chosen hex and its six neighbors at issue time, not units arriving later.
;(() => {
  'use strict'
  const M=globalThis.MV
  const same=(a,b)=>M.distance(a,b)===0
  const group=(s,u)=>s.units.filter(v=>v.side===u.side && M.distance(v,u)<=1)
  const types={
    ward:{cost:2,zh:'结阵',en:'Hold fast',detail:{zh:'小队闪避提高 15 个百分点，持续至己方下回合。',en:'Gain 15 points of evasion until your next turn.'}},
    heal:{cost:3,zh:'救护',en:'Rally',detail:{zh:'小队每人恢复 12 点生命。',en:'Restore up to 12 HP per unit.'}},
    charge:{cost:3,zh:'奋进',en:'Surge',detail:{zh:'小队每击伤害 +2，反击也生效，持续至己方下回合。',en:'Add 2 damage per strike, including counters, until your next turn.'}},
    march:{cost:2,zh:'急行',en:'March',detail:{zh:'未行动的队员恢复 3 点移动，最多恢复至上限。',en:'Restore up to 3 movement to each unit that has not finished acting.'}},
  }
  function initOrders(s){
    s.commands=s.gold.map(()=>({points:2,used:false}))
  }
  function commandTurn(s){
    const pool=s.commands[s.side]
    pool.used=false
    pool.points=Math.min(5,pool.points+(Object.values(s.villages).filter(n=>n===s.side).length>=2?2:1))
    for(const u of s.units)if(u.side===s.side)delete u.order
  }
  function validOrders(s){
    if(!s.config||!M.battle(M.mapOf(s)))return s.commands===undefined&&s.units.every(u=>u.order===undefined)
    return s.commands?.length===s.gold.length&&s.commands.every(p=>typeof p.used==='boolean'&&Number.isInteger(p.points)&&p.points>=0&&p.points<=5)
      &&s.units.every(u=>u.order===undefined||(['ward','charge'].includes(u.order)&&s.commands[u.side].used))
  }
  function recipients(s,id,order){
    const u=s.units.find(v=>v.side===s.side && v.id===id)
    if(!u||!s.commands||!Object.hasOwn(types,order))return []
    return group(s,u).filter(v=>order==='march' ? !v.acted&&v.mp<M.stats(v).mp : order!=='heal'||v.hp<M.stats(v).hp)
  }
  function command(s,{id,order},events){
    if(!s.commands||!Object.hasOwn(types,order))return false
    const pool=s.commands[s.side],cost=types[order].cost
    if(pool.used||pool.points<cost)return false
    const affected=recipients(s,id,order)
    if(!affected.length)return false
    pool.used=true
    pool.points-=cost
    for(const u of affected){
      if(order==='heal'){
        const amount=Math.min(12,M.stats(u).hp-u.hp)
        u.hp+=amount
        events.push({kind:'heal',id:u.id,amount,hp:u.hp})
      }else if(order==='march')u.mp=Math.min(M.stats(u).mp,u.mp+3)
      else u.order=order
    }
    events.push({kind:'order',order,id,side:s.side})
    return true
  }
  function fieldOrder(s,own,foes,style){
    const p=s.commands?.[s.side]
    if(!p||p.used||p.points<2||!foes.length)return
    let best=0, choice
    for(const u of own){
      const groupHere=group(s,u)
      const threatened=groupHere.filter(v=>foes.some(f=>M.distance(f,v)<=2))
      const wounded=groupHere.reduce((n,v)=>n+Math.min(12,M.stats(v).hp-v.hp),0)
      const able=threatened.filter(v=>!v.acted).length
      const scores={
        heal:wounded>=12?wounded:0,
        ward:threatened.length*(style==='warden'?9:5),
        charge:able*(style==='raider'?11:8),
      }
      for(const [order,value] of Object.entries(scores)){
        if(value>best&&p.points>=types[order].cost){
          choice={kind:'order',id:u.id,order}
          best=value
        }
      }
    }
    return choice
  }
  // Price the actual conditional effect of an item on the current field.
  // Project the wearer into the formation too, so protective equipment can
  // help the neighbor who is about to be hit, not just its owner.
  function gearFit(s,u,item) {
    const wearer={...u,gear:item}
    const view={...s,units:s.units.map(v=>v===u?wearer:v)}
    const nearby=view.units.filter(v=>v.side===u.side&&M.distance(v,u)<=1)
    const label=M.items[item].name
    const effect=a=>Math.abs(a?.tactics?.find(t=>t.label===label)?.percent??0)
    const rank=M.stats(wearer)
    let attack=0,defense=0,support=0
    if(rank.heal>M.stats(u).heal){
      for(const friend of nearby)if(friend!==wearer)
        support+=Math.min(rank.heal,M.stats(friend).hp-friend.hp)/3
    }
    for(const foe of s.units){
      if(foe.side===u.side||M.distance(u,foe)===Infinity||s.fog&&!u.side&&!M.explored(s,foe))continue
      const rival=M.stats(foe)
      for(const friend of nearby){
        const d=M.distance(friend,foe)
        const r=friend===wearer?rank:M.stats(friend)
        if(d>Math.max(r.reach,rival.reach)||!M.sight(s,friend,foe))continue
        if(!friend.acted)for(const a of r.attacks){
          if(a.reach<d)continue
          const exchange=M.forecast(view,friend,foe,a)
          attack=Math.max(attack,effect(exchange.attacker)+effect(exchange.defender))
        }
        for(const a of rival.attacks){
          if(a.reach<d)continue
          const exchange=M.forecast(view,foe,friend,a)
          defense=Math.max(defense,effect(exchange.attacker)+effect(exchange.defender))
        }
      }
    }
    return (attack+defense)/3+Math.min(5,support)
  }
  // Use only available equipment and supplies. Avoid swapping gear repeatedly.
  function supplies(s,own,foes){
    const chief=own.find(u=>u.type==='leader')
    const injured=own.filter(u=>u.hp<M.stats(u).hp)
      .sort((a,b)=>(a===chief?0:a.hp/M.stats(a).hp)-(b===chief?0:b.hp/M.stats(b).hp))
    const hurt=injured.find(u=>M.stats(u).hp-u.hp>=14)
    const use=(u,item)=>({kind:'use',id:u.id,item})
    if(s.bag.aurora&&injured.length>=3&&hurt)return use(hurt,'aurora')
    if(s.bag.potion&&hurt)return use(hurt,'potion')
    if(s.bag.medal){
      const trainee=own.find(u=>M.usable(s,u,'medal')&&u.xp>=4)
      if(trainee)return use(trainee,'medal')
    }
    const specialized=['deepheart','riftbrand','wardglass','keenlens','moonquartz','lamellar','unityseal']
    for(const item of ['crown','phoenix',...specialized,'prism','boots','cloak','bell']){
      if(!s.bag[item]||(item==='crown'&&own.some(u=>u.gear==='crown')))continue
      let best=-Infinity,wearer
      for(const u of own){
        if(u.gear||(item==='boots'&&u===chief))continue
        const r=M.stats(u)
        // Relics belong with the lord. A prism scales with strike count,
        // while boots need a mobile scout to exploit a flanking route.
        const value=specialized.includes(item)&&M.gearAdvisor?
          M.gearAdvisor(s,u,item).score:item==='crown'||item==='phoenix'?(u===chief?10:0):gearFit(s,u,item)+
          (item==='prism'?Math.max(...r.attacks.map(a=>a.strikes)):
           item==='boots'?r.mp/3:item==='cloak'&&M.atLayer(s,u.z).tiles[u.y][u.x]==='f'?2:0)
        if(value>best){best=value;wearer=u}
      }
      if(wearer)return {kind:'equip',id:wearer.id,item}
    }
    // Save tonics for a visible engagement. Prefer protection under immediate
    // threat. Don't spend a dose on a sure finish or an unreachable target.
    if(!s.bag.hawkbrew&&!s.bag.oakbalm&&!s.bag.veilmist)return
    for(const u of own){
      if(u.tonic)continue
      const profile=M.combatProfile(s,u)
      for(const foe of foes){
        for(const attack of M.stats(foe).attacks){
          const item=attack.magic?'veilmist':'oakbalm'
          if(!s.bag[item]||!M.inReach(s,foe,u,attack.reach))continue
          if((attack.magic?profile.magicDefense:profile.physicalDefense)>=50)continue
          const hit=M.forecast(s,foe,u,attack).attacker
          if(hit.multiplier>35&&M.expected(hit)>=Math.max(9,u.hp*.65)&&M.usable(s,u,item))return use(u,item)
        }
      }
      if(u.acted||!s.bag.hawkbrew||!M.usable(s,u,'hawkbrew'))continue
      for(const foe of foes)for(const attack of M.stats(u).attacks){
        if(!M.inReach(s,u,foe,attack.reach))continue
        const hit=M.forecast(s,u,foe,attack).attacker
        if(hit.crit<37&&hit.damage<foe.hp&&hit.damage*hit.strikes>=foe.hp*.65&&M.expected(hit)<foe.hp)
          return use(u,'hawkbrew')
      }
    }
  }
  // The delivery hex or a gate may be occupied when control changes hands.
  // Move a blocking ally to a safe side hex without abandoning another post.
  function objectiveStep(s,u,goal){
    if(!u||u.acted||!goal)return null
    const map=M.mapOf(s)
    const occupant=p=>s.units.find(v=>same(v,p))
    function clear(v){
      if(!v)return null
      if(v.side){
        let best=-Infinity, choice=null
        for(const attack of M.stats(u).attacks.keys()){
          const duel=M.preview(s,u.id,v.id,attack)
          if(!duel)continue
          const odds=M.exchangeOdds(u,v,duel)
          const score=odds.dealt+odds.kill*12-odds.taken/2-odds.loss*20
          if(score>best){
            best=score
            choice={kind:'attack',id:u.id,target:v.id,attack}
          }
        }
        return choice
      }
      if(v!==u&&(M.missionReserved?.(s,v)||M.operationReserved?.(s,v)))return null
      const marks=map.sites??map.landmarks??[]
      const free=M.moves(s,v.id,true).filter(p=>!marks.some(site=>same(p,site))&&
        !M.portalAt(s,p)&&!M.defensePreview?.(s,v,p))
      const p=free.sort((a,b)=>a.cost-b.cost)[0]
      return p?{kind:'move',id:v.id,x:p.x,y:p.y,z:p.z}:null
    }
    const v=occupant(goal)
    if(v?.side&&M.distance(u,v)===1)return clear(v)
    if(!u.mp)return null
    if(v&&!v.side){
      const aside=clear(v)
      if(aside||v===u)return aside
    }
    const action=M.pursue(s,u,goal)
    if(action)return action
    const next=M.routes(s,u,[goal]).get(M.villageKey(u))?.prev
    return clear(next&&occupant(next))
  }
  // A multi-post mission may need recruits even after the last enemy falls.
  function objectiveReinforcement(s,lord){
    if(!lord)return null
    const [cell]=M.recruitCells(s)
    if(cell){
      const cost=type=>M.stats(M.twilightUnit(s,{type,side:0})).cost
      const [type]=[...M.recruitTypes(s)].sort((a,b)=>cost(a)-cost(b))
      return type&&s.gold[0]>=cost(type)?{kind:'recruit',type,...cell}:null
    }
    const keeps=M.mapOf(s).spawns.filter(p=>p.type==='leader'&&!same(lord,p))
    keeps.sort((a,b)=>M.distance(lord,a)-M.distance(lord,b))
    const target=keeps.find(p=>!s.units.some(v=>same(v,p)))??keeps[0]
    return target?objectiveStep(s,lord,target):null
  }
  function missingProjectSite(s,rules){
    if(!rules.project||rules.project==='off')return
    const index=M.projectLevel(s)
    if(index===3)return
    const route=s.eco.projects[0]?.type??(rules.project==='either'?'trade':rules.project)
    if(M.economy.projectReady(s,0,route,index))return
    const need=M.projects[route].stages[index].need
    // An owned workshop can be upgraded in place at the final stage.
    if(!M.economy.has(s,0,need))return need
  }
  function reclaimBuilding(s,allies,neededType){
    const sites=M.ecoMarkers(s).filter(p=>p.kind==='building'&&p.side!==0)
    const actors=allies.filter(u=>!u.acted&&u.mp&&!M.missionReserved?.(s,u))
    const pairs=sites.flatMap(p=>actors.map(u=>({p,u,cost:M.distance(p,u)/M.stats(u).mp})))
    for(const {p,u} of pairs.sort((a,b)=>Number(b.p.type===neededType)-Number(a.p.type===neededType)||a.cost-b.cost)){
      if(M.defensePreview?.(s,u,p)?.failed)continue
      const capture=objectiveStep(s,u,p)
      if(capture)return capture
    }
  }
  // Reassign a small watch after casualties. Unit IDs carry no information
  // about durability, and a whole surviving army must not be put on guard.
  function sentries(s,allies,lord){
    const available=allies.filter(u=>u!==lord&&!u.guard&&!M.missionReserved?.(s,u))
    const count=Math.min(2,Math.floor(available.length/3))
    if(!count)return []
    const wounded=lord.hp*2<M.stats(lord).hp
    const nearby=available.filter(u=>M.distance(u,lord)<=M.stats(u).mp)
    const score=u=>u.hp+(M.formation(u)==='armor'?16:0)+
      (wounded&&M.stats(u).heal?36:0)-3*M.distance(u,lord)
    return nearby.sort((a,b)=>score(b)-score(a)).slice(0,count)
  }
  // Only a live line or armored unit can screen. Price the last available
  // screen for each exposed ally once, before evaluating movement options.
  function screenValue(s,unit,foes){
    if(!['line','armor'].includes(M.formation(unit)))return
    const threats=foes.filter(f=>M.stats(f).attacks.some(a=>a.reach>=2&&!a.magic))
    if(!threats.length)return
    const own=s.units.filter(u=>u.side===unit.side&&u.id!==unit.id)
    const cells=new Map()
    for(const foe of threats){
      const attacks=M.stats(foe).attacks.filter(a=>a.reach>=2&&!a.magic)
      for(const target of own){
        const d=M.distance(foe,target)
        if(d<2||!attacks.some(a=>a.reach>=d)||!M.sight(s,foe,target))continue
        if(own.some(v=>M.canScreen(foe,target,v)))continue
        const danger=attacks.some(a=>a.reach>=d&&a.damage*a.strikes>=target.hp)
        const weight=6+(danger?4:0)+(target.type==='leader'?5:0)
        for(const p of M.neighbors(target.x,target.y,target.z)){
          if(!M.canScreen(foe,target,{...unit,...p}))continue
          const k=M.villageKey(p)
          cells.set(k,Math.min(14,(cells.get(k)??0)+weight))
        }
      }
    }
    if(cells.size)return p=>cells.get(M.villageKey(p))??0
  }
  // Each AI move returns one public command. A handover never teleports units,
  // bypasses prices, restores spent actions or advances the combat RNG.
  // A reverse route to a fixed objective is independent of moving troops
  // on a static surface. Share its costs across orders and equivalent
  // movement profiles. Paths for actual orders still come from M.moves.
  const fieldsByMap=new WeakMap()
  function distanceTo(s,u,goals){
    const map=M.mapOf(s)
    if(map.w<33||!s.config||u.guard||s.shifts||s.domains||u.transport||map.portals.length||
       u.z||goals.some(p=>p.z)||!u.side&&s.units.some(v=>!v.side&&['nemi','sira'].includes(v.hero?.id))){
      const field=M.routes(s,u,goals)
      return p=>field.get(M.villageKey(p))?.cost??10000
    }
    const {w,h}=map,n=w*h,id=p=>p.x+w*p.y
    let cache=fieldsByMap.get(map)
    if(!cache){
      const edges=Array.from({length:n},(_,i)=>M.neighbors(i%w,Math.floor(i/w))
        .filter(p=>p.x>=0&&p.x<w&&p.y>=0&&p.y<h).map(id))
      fieldsByMap.set(map,cache={edges,profiles:new Map(),fields:new Map()})
    }
    const r=M.stats(u),profile=JSON.stringify(r.mobility)
    const dens=M.wildUnits?.(s)?.map(id)??[]
    const stamp=profile+'/'+r.mp+'/'+dens.join(',')+'/'+goals.map(id).join(',')
    if(cache.fields.has(stamp))return cache.fields.get(stamp)
    let grid=cache.profiles.get(profile)
    if(!grid){
      const cost=new Uint8Array(n),pass=new Uint8Array(n)
      for(let i=0;i<n;i++){
        const a=M.terrainInfo(s,i%w,Math.floor(i/w),u,0,r)
        cost[i]=Number.isFinite(a.cost)?a.cost:0
        pass[i]=Number(a.transit??false)
      }
      cache.profiles.set(profile,grid={cost,pass})
    }
    const {cost}=grid,pass=grid.pass.slice()
    for(const i of dens)pass[i]=1
    const dist=new Uint16Array(n).fill(10000),cross=new Uint16Array(n).fill(65535)
    const buckets=[goals.map(id)]
    // A later path is useful only when its unbroken crossing is shorter.
    // Encode that crossing in the quotient and the cell in the remainder.
    for(let t=0;t<buckets.length;t++){
      const layer=buckets[t]
      if(!layer)continue
      for(const entry of layer){
        const i=entry%n,water=Math.floor(entry/n)
        if(cross[i]<=water)continue
        cross[i]=water
        if(t<dist[i])dist[i]=t
        const step=cost[i]||1
        const bucket=buckets[t+step]??=[]
        for(const j of cache.edges[i]){
          if(!cost[j])continue
          const k=pass[j]?water+step:0
          if(k>=cross[j]||k&&k+cost[j]>r.mp)continue
          bucket.push(j+n*k)
        }
      }
    }
    const result=p=>dist[id(p)]??10000
    if(cache.fields.size>=128)cache.fields.delete(cache.fields.keys().next().value)
    cache.fields.set(stamp,result)
    return result
  }
  M.distanceTo=distanceTo
  function ordersAI(s,prefs={},combatScore,intent){
    const side=s.side, map=M.mapOf(s)
    const allies=s.units.filter(u=>u.side===side), rivals=s.units.filter(u=>u.side!==side)
    const scouting=!side&&!!s.fog
    const foes=scouting?rivals.filter(f=>M.explored(s,f)):rivals
    const style=side?map.tactics?.[side]??'raider':prefs.style??'balanced'
    if(!side){
      const supply=supplies(s,allies,foes)
      if(supply)return supply
    }
    // Original campaign AI has dedicated scripts for holds and beacon missions.
    if(!s.config)return null
    if(!allies.length)return {kind:'end'}
    const chief=allies.find(u=>u.type==='leader')
    const order=fieldOrder(s,allies,foes,style)
    if(order)return order
    const puzzle=map.rules.puzzle&&!side&&!M.puzzleSolved(s,3)
    const staff=M.recruitCells(s)
    const cap=side?[5,7,10][map.rules.difficulty]:13
    if(!intent?.save&&rivals.length&&staff.length&&allies.filter(u=>!u.guard).length<cap){
      const picks=M.recruitTypes(s).map(type=>({type,...M.stats(M.twilightUnit(s,{side,type}))})).filter(v=>v.cost<=s.gold[side])
      const healing=allies.some(u=>M.stats(u).heal>0)
      // On maps with specialist companies, compare the actual damage types
      // against scouted defenses. Keep the old rosters' deployment policies.
      const threats=M.specialistAccess(s,side)?.available?
        foes.map(v=>({v,armor:M.combatProfile(s,v),air:v.transport?.airborne||M.stats(v).mobility.fly})):[]
      const nearest=p=>Math.min(...foes.map(u=>M.distance(u,p)))
      staff.sort((a,b)=>nearest(a)-nearest(b))
      const fare=threats.length&&M.skiffReserve?.(s,staff[0],nearest)
      const stranded=u=>fare&&u.cost+fare>s.gold[side]&&!u.mobility.fly&&u.mobility.water!=='aquatic'
      const fit=u=>threats.length?threats.reduce((sum,{v,armor,air})=>{
        const matchup=Math.max(...u.attacks.map(a=>M.matchup(a,v)-
          (a.magic?armor.magicDefense:armor.physicalDefense)+
          (air&&a.school==='bow'?(u.type==='boltguard'?16:6):0)))
        return sum+matchup
      },0)*.15/threats.length:0
      const value=u=>fit(u)-(stranded(u)?6:0)+(!healing&&u.heal?14:0)+(style==='warden'?u.hp/4:style==='raider'||style==='settler'?u.mp*1.7:
        style==='mystic'&&u.attacks.some(a=>a.magic)?14:0)+u.attacks[0].damage*u.attacks[0].strikes/3+
        ((s.round+u.mp+u.cost*3)%5)-allies.filter(v=>v.type===u.type).length*3
      const pick=picks.sort((a,b)=>value(b)-value(a))[0]
      if(pick)return {kind:'recruit',type:pick.type,...staff[0]}
    }
    // A threatened commander takes priority over an unfinished expedition.
    const emergency=chief&&foes.some(u=>M.distance(u,chief)<=2)
    if(!side&&s.mission){
      const step=M.missionAI(s)
      if(step&&!intent?.exclude?.(step)){if(intent)intent.source='mission';return step}
    }
    const skill=foes.length&&M.skillAI?.(s)
    if(skill)return skill
    const hint=puzzle?M.puzzleAI(s):null
    const clue=hint&&!intent?.exclude?.(hint)?hint:null
    if(clue && (clue.kind==='puzzle'||!foes.length||style==='explore'||!emergency&&s.round%2===1)){if(intent)intent.source='mission';return clue}
    if(!side&&intent?.maneuver){
      const a=intent.maneuver()
      if(a)return a
    }
    if(!rivals.length && !map.rules.city)return {kind:'end'}
    // A defeated army can still hold outlying property. A sole survivor
    // must be able to leave the keep to retake it, even on another layer.
    const missing=!rivals.length&&missingProjectSite(s,map.rules)
    if(!rivals.length && (missing||M.ecoCount(s,side)<map.rules.buildings)){
      const capture=reclaimBuilding(s,allies,missing)
      if(capture&&!intent?.exclude?.(capture))return capture
    }
    const home=map.spawns.find(p=>p.side===side&&p.type==='leader')
    const goals=(s.eco?M.ecoGoals(s,side):[])
    const protect=!side&&style==='warden'&&chief
    const post=protect||home
    const threats=post?foes.filter(f=>M.distance(post,f)<=3||protect&&M.inReach(s,f,post)):[]
    const watch=protect&&!threats.length?sentries(s,allies,chief):[]
    const priority=side?[]:foes.filter(f=>f.side===prefs.focus)
    const objectives=threats.length?threats:priority.length?priority:foes
    const main=objectives.filter(u=>u.type==='leader')
    const hunt=scouting&&rivals.length&&!foes.length?M.scoutGoals(s,prefs.focus):
      (main.length&&map.rules.victory==='leaders')?main:objectives
    const fields=new Map()
    const phase=style==='settler'||map.rules.city
    let best=-Infinity,choice
    function consider(score,action){
      if(score>best){best=score;choice=action}
    }
    for(const u of allies){
      if(u.acted||intent?.hold===u.id||!side&&M.missionReserved?.(s,u))continue
      const id=u.id,rank=M.stats(u)
      const local=foes.filter(v=>v.z===u.z&&(!u.guard||M.distance(u.guard,v)<=3))
      if(u.guard&&!local.length)continue
      const link=M.portalAt(s,u)
      const march=(u!==chief||allies.length===1)&&u.mp>0&&(u.mp===rank.mp||link?.can||M.travelReady?.(s,u,rank))
      const places=march?M.moves(s,id,true):[]
      const screen=screenValue(s,u,local)
      const held=screen?.(u)??0
      const guard=side?style==='warden'&&home&&id%3===1&&allies.length>=4&&!threats.length:watch.includes(u)
      const aims=u.guard?[]:guard?[post]:hunt
      const code=u.type+':'+u.branch+':'+rank.mp+':'+guard+':'+M.travelRoute?.(u)
      if(places.length&&aims.length&&!fields.has(code))fields.set(code,distanceTo(s,u,aims))
      const field=fields.get(code)
      const cost=field??(()=>10000)
      if(march&&link?.can&&cost(link.to)<cost(u)&&!M.defensePreview?.(s,u,link.to)?.failed)consider(28,{kind:'travel',id})
      for(const p of [u,...places]){
        const moving=p!==u
        if(moving&&!side&&guard&&M.distance(p,post)>2)continue
        const move={kind:'move',id,x:p.x,y:p.y,z:p.z}
        if(moving&&intent?.exclude?.(move))continue
        const cover=M.terrainInfo(s,p.x,p.y,u,p.z,rank).defense
        const shield=screen?.(p)??0
        const known=!scouting||M.explored(s,p)
        const village=known&&M.atLayer(s,p.z).tiles[p.y][p.x]==='v'&&s.villages[M.villageKey(p)]!==side
        const resource=known&&goals.find(g=>same(g,p))
        const loot=side||!known?null:M.lootAt(s,p)
        const bonus=(village?(phase?28:17):0)+(resource?Math.min(24,resource.weight??10)*(phase?1.1:.65):0)
          +(loot?(loot.item==='fragment'?14:8):0)-(M.defensePreview?.(s,u,p)?.damage??0)
        const near=local.filter(f=>M.inReach(s,p,f,rank.reach))
        if(moving){
          const gain=cost(u)-cost(p)
          if(gain>0 || bonus>0 || shield>held){
            const danger=near.length*(style==='warden'?4:1)
            const score=(style==='raider'?3:2)*Math.max(-8,gain)+cover/15+bonus-danger+shield-held
            const value=score+(intent?.exposure?.(u,p,cover,false)??0)
            if(value>0)consider(value,move)
          }
        }
        for(const f of near)for(const [attack,a] of rank.attacks.entries()){
          if(M.distance(p,f)>a.reach)continue
          const est=combatScore(s,moving?{...u,x:p.x,y:p.y,z:p.z}:u,f,a)
          if(est<0&&u===chief&&u.hp<rank.hp*.5)continue
          const focus=priority.includes(f)?12:0
          const objective=threats.includes(f)?22:0
          consider(43+est+focus+objective+cover/12+bonus*.35+shield+(moving?0:3)+
            (intent?.exposure?.(u,p,cover,true)??0),
            moving?move:{kind:'attack',id,target:f.id,attack})
        }
      }
    }
    if(clue&&best<44){if(intent)intent.source='mission';return clue}
    return choice??{kind:'end'}
  }
  Object.assign(M,{commandTypes:types,initOrders,validOrders,commandTurn,recipients,command,ordersAI,objectiveStep,objectiveReinforcement,reclaimBuilding,gearFit,screenValue})
})()
