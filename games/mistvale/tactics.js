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
  // Use only available equipment and supplies. Avoid swapping gear repeatedly.
  function supplies(s,own){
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
    for(const item of ['crown','phoenix','prism','boots','cloak','bell']){
      if(!s.bag[item]||(item==='crown'&&own.some(u=>u.gear==='crown')))continue
      const wearer=own.find(u=>!u.gear&&(item!=='boots'||u!==chief))
      if(wearer)return {kind:'equip',id:wearer.id,item}
    }
  }
  // Each AI move returns one public command. A handover never teleports units,
  // bypasses prices, restores spent actions or advances the combat RNG.
  function ordersAI(s,prefs={},combatScore){
    const side=s.side, map=M.mapOf(s)
    const allies=s.units.filter(u=>u.side===side), foes=s.units.filter(u=>u.side!==side)
    const style=side?map.tactics?.[side]??'raider':prefs.style??'balanced'
    if(!side){
      const supply=supplies(s,allies)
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
    if(foes.length&&staff.length&&allies.filter(u=>!u.guard).length<cap){
      const picks=M.recruitTypes(s).map(type=>({type,...M.stats({side,type})})).filter(v=>v.cost<=s.gold[side])
      const healing=allies.some(u=>M.stats(u).heal>0)
      const value=u=>(!healing&&u.heal?14:0)+(style==='warden'?u.hp/4:style==='raider'||style==='settler'?u.mp*1.7:
        style==='mystic'&&u.attacks.some(a=>a.magic)?14:0)+u.attacks[0].damage*u.attacks[0].strikes/3+
        ((s.round+u.mp+u.cost*3)%5)-allies.filter(v=>v.type===u.type).length*3
      const pick=picks.sort((a,b)=>value(b)-value(a))[0]
      if(pick){
        const nearest=p=>Math.min(...foes.map(u=>M.distance(u,p)))
        staff.sort((a,b)=>nearest(a)-nearest(b))
        return {kind:'recruit',type:pick.type,...staff[0]}
      }
    }
    // A threatened commander takes priority over an unfinished expedition.
    const emergency=chief&&foes.some(u=>M.distance(u,chief)<=2)
    if(!side&&s.mission){
      const step=M.missionAI(s)
      if(step)return step
    }
    const skill=foes.length&&M.skillAI?.(s)
    if(skill)return skill
    const clue=puzzle?M.puzzleAI(s):null
    if(clue && (clue.kind==='puzzle'||!foes.length||style==='explore'||!emergency&&s.round%2===1))return clue
    if(!foes.length && !map.rules.city)return {kind:'end'}
    // A defeated army can still hold outlying property. A sole survivor
    // must be able to leave the keep to retake it, even on another layer.
    if(!foes.length && M.ecoCount(s,side)<map.rules.buildings){
      const sites=M.ecoMarkers(s).filter(p=>p.kind==='building'&&p.side!==side)
      const pairs=sites.flatMap(p=>allies.filter(u=>!u.acted&&u.mp&&!M.missionReserved?.(s,u)).map(u=>({p,u,cost:M.distance(p,u)/M.stats(u).mp})))
      for(const {p,u} of pairs.sort((a,b)=>a.cost-b.cost)){
        const capture=M.pursue(s,u,p)
        if(capture)return capture
      }
    }
    const home=map.spawns.find(p=>p.side===side&&p.type==='leader')
    const goals=(s.eco?M.ecoGoals(s,side):[])
    const threats=home?foes.filter(f=>M.distance(home,f)<=3):[]
    const priority=side?[]:foes.filter(f=>f.side===prefs.focus)
    const objectives=threats.length?threats:priority.length?priority:foes
    const main=objectives.filter(u=>u.type==='leader')
    const hunt=(main.length&&map.rules.victory==='leaders')?main:objectives
    const fields=new Map()
    const phase=style==='settler'||map.rules.city
    let best=-Infinity,choice
    function consider(score,action){
      if(score>best){best=score;choice=action}
    }
    for(const u of allies){
      if(u.acted||!side&&M.missionReserved?.(s,u))continue
      const id=u.id,rank=M.stats(u)
      const local=foes.filter(v=>v.z===u.z&&(!u.guard||M.distance(u.guard,v)<=3))
      if(u.guard&&!local.length)continue
      const link=M.portalAt(s,u)
      const march=(u!==chief||allies.length===1)&&u.mp>0&&(u.mp===rank.mp||link?.can)
      const places=march?M.moves(s,id):[]
      const guard=style==='warden'&&home&&id%3===1&&allies.length>=4&&!threats.length
      const aims=u.guard?[]:guard?[home]:hunt
      const code=u.type+':'+u.branch+':'+rank.mp+':'+guard
      if(places.length&&aims.length&&!fields.has(code))fields.set(code,M.routes(s,u,aims))
      const field=fields.get(code)
      const cost=p=>field?.get(M.villageKey(p))?.cost??10000
      if(march&&link?.can&&cost(link.to)<cost(u))consider(28,{kind:'travel',id})
      for(const p of [u,...places]){
        const moving=p!==u
        const move={kind:'move',id,x:p.x,y:p.y,z:p.z}
        const cover=M.terrainInfo(s,p.x,p.y,u).defense
        const village=M.atLayer(s,p.z).tiles[p.y][p.x]==='v'&&s.villages[M.villageKey(p)]!==side
        const resource=goals.find(g=>same(g,p))
        const loot=side?null:M.lootAt(s,p)
        const bonus=(village?(phase?28:17):0)+(resource?Math.min(24,resource.weight??10)*(phase?1.1:.65):0)
          +(loot?(loot.item==='fragment'?14:8):0)
        const near=local.filter(f=>M.inReach(s,p,f,rank.reach))
        if(moving){
          const gain=cost(u)-cost(p)
          if(gain>0 || bonus>0){
            const danger=near.length*(style==='warden'?4:1)
            const score=(style==='raider'?3:2)*Math.max(-8,gain)+cover/15+bonus-danger
            if(score>0)consider(score,move)
          }
        }
        for(const f of near)for(const [attack,a] of rank.attacks.entries()){
          if(M.distance(p,f)>a.reach)continue
          const est=combatScore(s,moving?{...u,x:p.x,y:p.y}:u,f,a)
          if(est<0&&u===chief&&u.hp<rank.hp*.5)continue
          const focus=priority.includes(f)?12:0
          const objective=threats.includes(f)?22:0
          consider(43+est+focus+objective+cover/12+bonus*.35+(moving?0:18),
            moving?move:{kind:'attack',id,target:f.id,attack})
        }
      }
    }
    if(clue&&best<44)return clue
    return choice??{kind:'end'}
  }
  Object.assign(M,{commandTypes:types,initOrders,validOrders,commandTurn,recipients,command,ordersAI})
})()
