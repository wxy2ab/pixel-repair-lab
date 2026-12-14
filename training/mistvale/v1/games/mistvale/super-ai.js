// Opt-in player planning. A decision is always one ordinary command. Replan
// after it resolves so new scouting, damage, captures and interruptions count.
;(() => {
  'use strict'
  const M=globalThis.MV
  const {distance,stats,villageKey:key}=M
  const note=(zh,en)=>({zh,en})
  const plan=(action,reason)=>({action,reason})
  const at=(s,p)=>M.atLayer(s,p.z).tiles[p.y][p.x]
  const known=(s,p)=>!s.fog||M.explored(s,p)
  const routeKnown=(s,p)=>!s.fog||known(s,p)&&p.path.every(q=>known(s,q))
  const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0})
  const replace=(s,u)=>({...s,units:s.units.map(v=>v.id===u.id?u:v)})
  const free=(s,u)=>!u.guard&&!u.acted&&!M.operationReserved?.(s,u)&&!M.missionReserved?.(s,u)
  const noteMission=note('保留任务队伍和行动顺序，优先完成当前目标。','Keep the objective team and its action order intact.')
  const noteSupply=note('按当前敌情和伤势分配装备或补给。','Match supplies to visible threats and injuries.')
  const noteEconomy=note('按兵力缺口和现有产出安排招募、建设或资源争夺。','Use army gaps and production to prioritize recruitment, construction or resource control.')
  const noteHero=note('按所选培养策略安排英雄成长和组合。','Develop heroes and bonds under the selected spending policy.')

  // Enumerate the opposing unit's next legal firing positions. Other units
  // remain blockers. The moving ally's starting hex is about to be vacated.
  // Cache only within this decision, never over a real command or a reload.
  function dangerField(s,foes){
    const origins=new Map(),risks=new Map()
    function options(u,f,rank){
      const code=f.id+':'+u.id
      if(!origins.has(code)){
        const fresh={...f,mp:rank.mp,acted:false}
        const next={...s,side:f.side,units:s.units.filter(v=>v.id!==u.id).map(v=>v===f?fresh:v)}
        const stays=f.type==='leader'&&!f.guard
        origins.set(code,[fresh,...(stays?[]:M.moves(next,f.id,true).filter(p=>routeKnown(s,p)))])
      }
      return origins.get(code)
    }
    return (u,target,kill=0)=>{
      const cacheKey=u.id+'@'+key(u)
      if(!risks.has(cacheKey)){
        const threats=[]
        for(const f of foes){
          const rank=stats(f)
          if(distance(f,u)>rank.mp+rank.reach)continue
          // Only evaluate the best firing square for each attack. Avoid
          // charging through the proposed defender or counting a bow twice.
          let harm=0
          const cells=options(u,f,rank).filter(p=>distance(p,u)>0&&distance(p,u)<=rank.reach&&
            !p.path?.some(q=>!distance(q,u))&&M.sight(s,p,u))
          for(const weapon of rank.attacks){
            let high=-Infinity,best
            for(const p of cells){
              const d=distance(p,u)
              if(d>weapon.reach)continue
              const t=at(s,p)
              const score= (p.path?0:1)-12*d+(d>1&&t==='h'?12:0)+
                (f.transport?0:M.groundPower(f,t))+(d===1&&M.pincerPartner({...p,id:f.id,side:f.side},u,foes)?24:0)
              if(score>high){high=score;best=p}
            }
            if(!best)continue
            const ghost=!best.path?f:{...f,x:best.x,y:best.y,z:best.z}
            const duel=M.forecast(s,ghost,u,weapon)
            const expected=M.expected(duel.attacker)
            const loss=duel.first?M.exchangeOdds(ghost,u,duel).dealt:expected
            harm=Math.max(harm,loss)
          }
          if(harm>0)threats.push({id:f.id,harm})
        }
        risks.set(cacheKey,threats)
      }
      const damage=risks.get(cacheKey).map(t=>t.harm*(t.id===target?.id?1-kill:1))
        .filter(n=>n>.5).sort((a,b)=>b-a)
      // An opponent can focus fire but is not certain to spend every
      // available action on this soldier. Treat later attacks as pressure.
      return {count:damage.length,harm:damage.reduce((sum,n,i)=>sum+n*(i===0?1:i===1?0.6:0.25),0)}
    }
  }

  // Keep a few alternatives per attacker and defender. Strategic search
  // stays bounded even on crowded maps with many equivalent archery hexes.
  function battle(s,orders,base,foes){
    if(!foes.length||!['move','attack'].includes(base.kind))return
    const own=s.units.filter(v=>!v.side),lord=own.find(u=>u.type==='leader')
    const map=M.mapOf(s),style=orders.style
    const scripted=!s.config&&!!(s.campaign||map.mission==='foundry'||s.dispatch||s.fieldwork||map.mission==='cipher')
    const proposed=own.find(v=>v.id===base.id)
    if(!proposed||!free(s,proposed))return
    const moving=base.kind==='move',dest=moving?base:proposed
    if(moving){
      if(!known(s,dest)||map.treasure&&M.lootAt?.(s,dest)||M.defensePreview?.(s,proposed,dest))return
      if(at(s,dest)==='v'&&s.villages[key(dest)]!==0||
        map.landmarks?.some(p=>!distance(p,dest))||map.portals?.some(p=>!distance(p.a,dest)||!distance(p.b,dest)))return
      if(s.eco&&M.ecoGoals(s,0).some(p=>!distance(p,dest)))return
      if(s.puzzles&&!M.puzzleSolved(s,3))return
    }
    const threats=dangerField(s,foes)
    const pairs=new Map()
    const nearLord=v=>lord&&distance(v,lord)<=stats(v).reach+1
    const danger=foes.some(nearLord)
    const limit=scripted||s.mission
    const leaders=map.rules?.victory==='leaders'
    const endgame=leaders&&M.objectives(s).every(g=>g.current+(g.kind==='leaders'?1:0)>=g.required)
    for(const u of own){
      if(!free(s,u)||limit&&u!==proposed)continue
      const r=stats(u),walk=(!limit||moving)&&u.type!=='leader'&&u.mp===r.mp
      const local=foes.filter(v=>distance(v,u)<=r.reach+(walk?u.mp:0))
      if(!local.length)continue
      const screen=M.screenValue?.(s,u,local)
      const hold=screen?.(u)??0
      const places=walk?M.moves(s,u.id,true):[]
      for(const p of [u,...places]){
        if(p!==u&&!routeKnown(s,p))continue
        const targets=local.filter(v=>M.inReach(s,p,v,r.reach))
        if(!targets.length)continue
        const defense=p!==u&&M.defensePreview?.(s,u,p)
        if(defense&&defense.hp<=0)continue
        const a=p===u?u:{...u,x:p.x,y:p.y,z:p.z,mp:u.mp-p.cost,hp:defense?defense.hp:u.hp}
        const gain=(screen?.(p)??0)-hold
        const village=at(s,p)==='v'&&s.villages[key(p)]!==0
        const terrain=M.evasion(s,a)
        const positional=terrain*.14+gain+(village?9:0)-(defense?.damage??0)-
          (s.campaign==='tide'?M.bellDamage(s,p):0)
        for(const v of targets)for(const [i,weapon] of r.attacks.entries()){
          if(distance(p,v)>weapon.reach)continue
          const odds=M.forecast(s,a,v,weapon)
          const risk=M.exchangeOdds(a,v,odds)
          const high=u.type==='leader'
          const priority=v.type!=='leader'?0:!leaders?map.mission==='commander'?24:12:
            30+(v.side===orders.focus?12:0)+Math.min(20,Math.max(0,s.round-6))+risk.kill*30
          const match=priority+(nearLord(v)?(style==='warden'?30:17):0)+(v.side===orders.focus?15:0)
          const price=high?74:u.hero?38:26
          const onRoute=limit&&!distance(p,dest)&&(moving||v.id===base.target&&i===base.attack)
          const score=positional+match+(onRoute?9:0)+risk.dealt+22*risk.kill+10*risk.enemyRevive-
            (high?1.2:.85)*risk.taken-price*(risk.loss+.35*risk.revive)+
            (p===u?2:0)+(u===proposed?1:0)
          const id=u.id+':'+v.id
          const list=pairs.get(id)??[]
          const pick={a,v,u,i,odds,risk,score,terrain}
          list.push(pick)
          list.sort((a,b)=>b.score-a.score)
          if(list.length>3)list.pop()
          pairs.set(id,list)
        }
      }
    }
    const shortlist=[...pairs.values()].flat().sort((a,b)=>b.score-a.score).slice(0,14)
    let best
    for(const pick of shortlist){
      const {a,u,v,risk}=pick
      const {count,harm}=threats(a,v,risk.kill)
      const finish=v.type==='leader'&&risk.kill>.95&&(endgame||map.mission==='commander'&&!s.config&&!s.campaign)
      const hp=a.hp-risk.taken
      const fragile=(u===lord?1.7:u.hero?1.15:1)*(style==='raider'?.72:style==='warden'?1.18:1)
      const dangerCost=finish?0:fragile*(Math.min(harm,a.hp)*.42+Math.min(18,Math.max(0,harm-hp+4)*.85))
      // Find a second shooter or melee partner who can act without
      // repositioning. Project the first ally at the candidate hex, so a
      // pincer, aura, guard or broken screen changes the second forecast.
      let follow=0
      if(risk.kill<.95){
        const view=a===u?s:replace(s,a)
        for(const w of own){
          if(w===u||w.acted||!M.inReach(s,w,v))continue
          for(const weapon of stats(w).attacks){
            if(distance(w,v)>weapon.reach)continue
            const duel=M.forecast(view,w,v,weapon)
            const hit=M.expected(duel.attacker)
            const remaining=v.hp-risk.dealt
            const close=hit>=remaining?8:0
            const flank=M.pincerPartner(w,v,view.units)?.id===a.id?6:0
            follow=Math.max(follow,(close+flank+Math.min(hit,remaining)*.15)*(1-risk.kill))
          }
        }
      }
      // The trained value head can break close calls. Exchange odds,
      // mission constraints and the leader safety check stay authoritative.
      const learned=M.duelBonus?.(s,pick,{count,harm,follow})??0
      pick.value=pick.score+follow-dangerCost+learned
      pick.count=count
      if(!best||pick.value>best.value)best=pick
    }
    if(!best){
      if(moving&&!limit&&proposed.mp===stats(proposed).mp)return approach(s,proposed,base,foes,threats)
      return
    }
    const {u,a,v,risk,odds,terrain,count}=best
    if(moving&&limit&&!M.inReach(s,dest,v,stats(proposed).reach))return
    if(best.value<0&&!danger&&!limit&&u!==lord){
      const shelter=regroup(s,u,threats)
      if(shelter)return shelter
    }
    if(u===lord&&(risk.loss>.12||best.value<0)&&risk.kill<.85){
      if(base.id===lord.id&&base.kind==='attack')return plan(M.standardAI(s,orders,{hold:lord.id}),note('领主反击风险过高，保住主堡。','Avoid a dangerous counter against the lord.'))
      return
    }
    const action=a===u?{kind:'attack',id:u.id,target:v.id,attack:best.i}:move(u,a)
    const chance=Math.round(risk.kill*100)
    const bonus=odds.attacker.counter>0
    const dealt=Math.round(risk.dealt),taken=Math.round(risk.taken)
    return plan(action,note(
      (bonus?'兵种克制。':'')+'预计造成 '+dealt+' 点，反击承伤 '+taken+' 点，击败率 '+chance+'%。站位闪避 '+terrain+'%，约有 '+count+' 名敌人能反攻。',
      (bonus?'Favorable matchup. ':'')+'Expect '+dealt+' dealt, '+taken+' taken, '+chance+'% kill. '+terrain+'% evade, '+count+' possible attackers.'))
  }
  function regroup(s,u,threats){
    if(!u.mp||u.mp!==stats(u).mp||u.type==='leader'||at(s,u)==='v')return
    const risk=threats(u).harm
    if(risk<.7*u.hp&&u.hp>.5*stats(u).hp)return
    let best=risk,action
    for(const p of M.moves(s,u.id,true)){
      if(!routeKnown(s,p)||M.defensePreview?.(s,u,p))continue
      const a={...u,x:p.x,y:p.y,z:p.z}
      const healing=at(s,p)==='v'?8:s.units.some(w=>!w.side&&w.id!==u.id&&stats(w).heal&&distance(p,w)===1)?5:0
      const support=s.units.some(w=>!w.side&&w.id!==u.id&&distance(p,w)===1)
      const cost=threats(a).harm-Math.min(stats(u).hp-u.hp,healing)+(support?0:3)+p.cost*.7
      if(cost+3<best){best=cost;action=move(u,p)}
    }
    if(action)return plan(action,note('预计交换不利，先脱离集火区，向友军或村庄靠拢。','Break away from concentrated fire and regroup.'))
  }

  // Keep the strategic destination. Seek cover or a screen within two
  // hexes of the route without losing more than one hex of progress.
  function approach(s,u,base,foes,threats){
    if(u.type==='leader'||u.guard||!u.mp)return
    const rank=stats(u)
    if(!foes.some(v=>distance(v,base)<=stats(v).mp+stats(v).reach))return
    const screen=M.screenValue?.(s,u,foes)
    const value=p=>{
      const a={...u,x:p.x,y:p.y,z:p.z}
      const incoming=threats(a).harm
      const support=s.units.some(w=>!w.side&&u.id!==w.id&&distance(w,p)===1&&
        (stats(w).heal||M.formation(w)==='line'||M.formation(w)==='armor'))
      return (screen?.(p)??0)+M.evasion(s,a)*.32+(support?3:0)+
        (at(s,p)==='h'&&rank.reach>1?5:0)-Math.min(a.hp+12,incoming)*.8
    }
    let score=value(base)+2,choice
    for(const p of M.moves(s,u.id,true)){
      const d=distance(p,base)
      if(d>2||d===0||distance(p,u)<distance(base,u)-1||!routeKnown(s,p)||M.defensePreview?.(s,u,p))continue
      const estimate=value(p)-d*1.4
      if(estimate>score){score=estimate;choice=p}
    }
    if(choice)return plan(move(u,choice),note('沿进军路线寻找掩体，尽量避开敌军下一轮的交叉火力。','Seek cover along the route and reduce exposure to crossfire.'))
  }

  // Some objectives end movement on arrival. Collect supplies first, or
  // assign a second carrier before crossing the checkpoint. The selectors
  // read the current board (including veterans), never the seed or turn log.
  function deployment(s){
    if(s.config||s.atlas!==3||s.round!==1)return
    const map=M.mapOf(s),posts=map.landmarks??[]
    const own=s.units.filter(u=>!u.side)
    const unit=(type,z=0)=>own.find(u=>u.type===type&&u.z===z)
    const item=id=>map.loot?.find(p=>p.item===id&&known(s,p))
    const fresh=u=>u&&!u.acted&&u.mp===stats(u).mp
    const ready=(u,p)=>u&&p&&!u.acted&&u.mp&&known(s,p)&&M.moves(s,u.id,true)
      .some(q=>!distance(p,q)&&routeKnown(s,q)&&!M.defensePreview?.(s,u,q))
    const go=(u,p,via)=> (fresh(u)||u&&via&&!distance(u,via))&&ready(u,p)?move(u,p):null
    function supply(id,carrier,wearer=carrier){
      if(!wearer||wearer.gear||wearer.acted)return
      if(M.usable(s,wearer,id))return {kind:'equip',id:wearer.id,item:id}
      const p=item(id)
      if(p&&M.lootAt(s,p)&&!M.wildAt?.(s,p)&&ready(carrier,p))return move(carrier,p)
    }
    if(s.tide){
      const spear=unit('tidelance'),shell=unit('turtle'),priest=unit('coral'),siren=unit('siren')
      if(s.chapter===0&&!s.tide.boats.some(Boolean)){
        // Shelter both rescue teams. The northern crossing is one step
        // beyond the cloak, and the southern reef has a cache on the way.
        return supply('cloak',spear)||supply('bell',priest)||go(priest,item('elixir'),item('bell'))||
          go(shell,{...posts[0],x:posts[0].x-1,y:posts[0].y+1})||
          go(siren,map.loot.find(p=>p.item==='fragment'&&p.y>posts[2].y&&known(s,p)))
      }
      if(s.chapter===1){
        return supply('bell',shell)||go(shell,posts[2],item('bell'))||supply('cloak',spear)||
          supply('prism',siren)||go(siren,posts[1],item('prism'))
      }
      if(s.chapter===2&&!s.tide.carrier&&!s.tide.letter){
        // The first runner needs cover, the second needs speed.
        const runners=own.filter(u=>u.type==='tidelance').sort((a,b)=>distance(a,posts[0])-distance(b,posts[0]))
        return supply('boots',siren,runners[1])||supply('cloak',siren,runners[0])||go(runners[0],posts[0])
      }
      if(s.chapter===4){
        const underground=unit('cinderseer',1)
        const pass=map.portals.find(g=>g.b.x<posts[0].x)
        return supply('boots',priest,underground)||supply('prism',siren)||go(spear,posts[2])||
          go(shell,pass?.a)||go(underground,item('potion'))||go(unit('smith',1),item('medal'))
      }
      if(s.chapter===10){
        const middle=posts[1]
        const order={kind:'economy',op:'fortify',type:'village',x:middle.x,y:middle.y,z:middle.z}
        const fort=s.villages[key(middle)]===0&&!M.fortLevel(s,middle)&&M.economy.quote(s,order)
        const source=type=>M.townSites(s).find(p=>p.kind==='node'&&p.type===type&&p.side!==0&&known(s,p))
        return supply('cloak',spear)||supply('bell',priest)||go(shell,middle)||(fort?order:null)||
          supply('prism',siren)||go(unit('stag'),posts[2])||go(unit('archer'),source('stone'))||
          go(unit('groveblade'),source('wood'))
      }
    }
    if(s.campaign==='grove'&&s.chapter===6){
      const deer=own.filter(u=>u.type==='stag').sort((a,b)=>a.y-b.y)
      const lead=deer.find(u=>u.gear==='boots')??deer[1]
      const second=deer.find(v=>v!==lead)
      const landing=posts[0],south=posts[2]
      return supply('boots',unit('groveblade'),lead)||supply('cloak',second)||supply('prism',unit('thornbow'))||
        go(lead,landing)||go(unit('briarbow'),{...south,x:south.x-3,y:south.y-2})||
        go(lead,item('elixir'),landing)||go(second,landing,item('cloak'))
    }
    if(s.campaign==='sky'&&s.chapter===4){
      const west=unit('gryphon',2),east=unit('sunwing',2)
      return supply('prism',unit('tempest'))||supply('bell',unit('sunwing'))||
        go(unit('ironwall'),posts[0])||supply('cloak',west)||go(west,posts[1],item('cloak'))||
        go(east,{...posts[2],x:posts[2].x-1,y:posts[2].y-1})
    }
    if(s.campaign==='dusk'&&s.chapter===5){
      const owl=unit('wispwing'),bridge=posts[2]
      if(!owl||s.echo.spent)return
      if(owl.acted&&s.quest.bearer===owl.id&&M.duskRecall(s,owl))return {kind:'recall',id:owl.id}
      if(!s.quest.ink&&!owl.acted){
        const armor=s.units.find(v=>v.side&&M.formation(v)==='armor'&&known(s,v)&&distance(v,bridge)<=3)
        if(!armor)return
        if(at(s,owl)==='b'&&M.preview(s,owl.id,armor.id,0))return {kind:'attack',id:owl.id,target:armor.id,attack:0}
        const p=M.moves(s,owl.id,true).find(q=>routeKnown(s,q)&&at(s,q)==='b'&&distance(q,bridge)===1&&
          M.inReach(s,q,armor,stats(owl).reach))
        return go(owl,p)
      }
    }
    if(!s.campaign){
      if(map.mission==='commander'&&map.theme==='ochre')
        return supply('prism',unit('archer'),unit('runist'))
      if(map.mission==='cipher')return supply('prism',unit('tidelance'),unit('siren'))
      if(map.mission==='eclipse')return supply('boots',unit('miner'))
    }
  }

  const spending=a=>['recruit','economy','domain','hireHero','learn'].includes(a.kind)||
    a.kind==='levelHero'&&a.method!=='xp'||a.kind==='transport'&&a.op!=='launch'
  const notePrep=note('为任务分队配置物资和掩护，保留关键行动。','Stage equipment and cover for the objective team before committing.')
  function proposal(s,orders,base,intent,foes){
    const prepare=deployment(s)
    if(prepare)return plan(prepare,notePrep)
    if(intent.source)return plan(base,intent.source==='hero'?noteHero:noteMission)
    const supplies=M.superItems?.(s,orders,base,intent)
    if(supplies)return plan(supplies,noteSupply)
    const eco=M.superEconomy?.(s,orders,base)
    if(eco)return plan(eco,noteEconomy)
    if(base.kind==='attack'||base.kind==='move'){
      const response=battle(s,orders,base,foes)
      if(response)return response
    }
    const reason=spending(base)?noteEconomy:['equip','use'].includes(base.kind)?noteSupply:
      base.kind==='skill'?note('考虑技能消耗、救援和补刀机会。','Consider skill cost, rescue and finishing blows.'):
      base.kind==='end'?note('本轮部署完成。','Deployment complete for this turn.'):noteMission
    return plan(base,reason)
  }

  // Value an attack still available AFTER the move. Giving up an easy
  // finish, a protected healer or a safe retreat can cost more than a mine.
  function position(s,u,foes,threats,screen){
    let attack=0,target,kill=0
    for(const v of foes){
      if(!M.inReach(s,u,v))continue
      for(const w of stats(u).attacks){
        if(w.reach<distance(u,v))continue
        const r=M.exchangeOdds(u,v,M.forecast(s,u,v,w))
        const value=r.dealt+(v.type==='leader'?70:18)*r.kill-r.taken-30*r.loss
        if(value>attack){attack=value;target=v;kill=r.kill}
      }
    }
    const danger=threats(u,target,kill).harm
    const loss=Math.min(u.hp,danger)*.72+Math.min(1,Math.max(0,danger/u.hp-.55))*24
    const cover=screen?.(u)??0
    const healing=at(s,u)==='v'?Math.min(8,stats(u).hp-u.hp):0
    return {attack,loss,cover,healing}
  }

  function considerTrip(s,orders,preferred,intent,foes,save){
    const trip=intent.destination??preferred.action
    if(!intent.destination&&trip.kind!=='move'||!known(s,trip))return preferred
    const map=M.mapOf(s)
    const loot=map.treasure&&M.lootAt(s,trip)
    const village=p=>at(s,p)==='v'&&s.villages[key(p)]!==0
    const domains=M.domainMarkers(s).filter(d=>d.side!==0&&known(s,d))
    const domain=domains.find(d=>!distance(trip,d))
    const sites=new Set([...M.townSites(s),...domains].filter(t=>t.side!==0).map(key))
    if(!loot&&!sites.has(key(trip))&&!village(trip))return preferred
    const u=s.units.find(v=>v.id===trip.id)
    const alt={save,exclude:a=>save&&spending(a)||a.kind==='move'&&known(s,a)&&
      (sites.has(key(a))||village(a)||map.treasure&&M.lootAt(s,a))}
    const other=M.standardAI(s,orders,alt)
    const p=intent.destination??M.moves(s,u.id,true).find(t=>!distance(t,trip))
    if(!p)return plan(other,noteMission)
    const toll=M.defensePreview?.(s,u,p)?.damage??0
    const hazard=s.tide?M.bellDamage(s,p):0
    const after={...u,x:p.x,y:p.y,z:p.z,hp:Math.max(1,u.hp-toll-hazard)}
    const route=other.id===u.id&&other.kind==='move'?other:null
    const from=route?{...u,x:route.x,y:route.y,z:route.z}:u
    const threats=dangerField(s,foes)
    const screen=M.screenValue?.(s,u,foes)
    const here=position(s,u,foes,threats,screen)
    const there=position(s,after,foes,threats,screen)
    const before=route?position(s,from,foes,threats,screen):here
    const battleValue=r=>r.attack+r.cover+r.healing-r.loss
    const combat=battleValue(there)-Math.max(battleValue(here),battleValue(before))
    // A checkpoint can have value in its own right, even when a coincident
    // pickup is useless. Count only known objective hexes, not every village.
    const building=map.rules?.city&&M.ecoInspect(s,p)?.kind==='building'&&
      (M.ecoCount(s,0)<map.rules.buildings||!foes.length)
    const checkpoint=building||map.landmarks?.some(t=>!distance(t,p))||
      map.beacons?.some(t=>!distance(t,p))||map.mission==='villages'&&village(p)
    const objective=checkpoint?38:intent.source==='mission'&&preferred.action===intent.order?16:0
    const support=loot&&preferred.reason===notePrep?5:0
    const goods=loot?M.superLootValue(s,u,p):0
    const income=M.superSiteValue(s,u,p)
    let aura=0
    if(domain&&domain.kind!=='harvest'){
      for(const v of s.units){
        if(v.side||distance(v===u?p:v,p)>4)continue
        if(domain.kind==='bastion'&&foes.some(f=>distance(f,v)<=stats(f).mp+stats(f).reach))aura+=4
        if(domain.kind==='spring'&&M.abilities(v).length)aura+=3
      }
    }
    const extra=route?Math.max(0,p.cost+distance(p,route)-distance(u,route)):p.cost
    const delay=extra*(route?alt.source==='mission'?3:1.35:other.kind==='end'?.65:1)
    const use=intent.destination?(preferred.action.item==='tailwind'?9:4):0
    const gain=goods+income+aura+support+objective+Math.max(0,combat)
    const cost=toll+hazard+delay+use+Math.max(0,-combat)
    const take=gain>cost&&u.hp>toll+hazard
    const g=Math.round(gain*10)/10,c=Math.round(cost*10)/10
    const reason=note((take?'值得顺路争取':'放弃这次争夺')+'。预计收益 '+g+' 分，绕行、承伤和错失战机约 '+c+' 分。',
      (take?'Take the opportunity':'Pass on this detour')+'. Estimated benefit '+g+' vs '+c+' for travel, exposure and missed opportunities.')
    return {action:take?preferred.action:other,reason,trip:{goods,income,aura,objective,combat,delay,toll,hazard,use,gain,cost,take}}
  }

  // A routed side stops reinforcing on leader-victory maps. When the
  // player leaves focus on auto, prefer the visible commander we can
  // actually isolate. Keep an explicit player order and defend home first.
  function concentrate(s,orders,foes){
    if(!s.config||s.mission||orders.focus||M.mapOf(s).rules.victory!=='leaders')return orders
    const own=s.units.filter(v=>!v.side)
    const lord=own.find(v=>v.type==='leader')
    if(!lord||foes.some(v=>distance(v,lord)<=stats(v).reach+1))return orders
    const leaders=foes.filter(v=>v.type==='leader')
    if(!leaders.length)return orders
    const score=v=>{
      const close=own.filter(u=>u!==lord&&distance(u,v)<=stats(u).reach+stats(u).mp)
      const guards=foes.filter(f=>f.side===v.side&&distance(f,v)<=3)
      return 13*close.length-5*guards.length-30*v.hp/stats(v).hp-Math.min(25,distance(v,lord))
    }
    const goal=leaders.sort((a,b)=>score(b)-score(a))[0]
    return {...orders,focus:goal.side}
  }

  function superPlan(s,orders){
    if(s.side||!orders?.super||s.phase!=='playing')return plan(M.standardAI(s,orders))
    const foes=s.units.filter(v=>v.side&&known(s,v))
    orders=concentrate(s,orders,foes)
    const intent={}
    const base=M.standardAI(s,orders,intent)
    if(!base)return plan(base)
    intent.order=base
    const first=proposal(s,orders,base,intent,foes)
    const pick=considerTrip(s,orders,first,intent,foes,false)
    const a=pick.action
    const hero=['promote','talent','learn','hireHero','levelHero'].includes(a.kind)||
      a.kind==='economy'&&(['armory','hall'].includes(a.type)||a.op==='craft'&&M.items[a.type]?.heroOnly)
    const investment=hero?M.superGrowth?.(s,orders,a):M.superInvestment?.(s,orders,a)
    if(!investment)return pick
    const field=!hero&&M.fieldBudget?.(s,orders,a,investment)
    if(field)return field
    if(investment.action)return investment
    // A city reserve only protects the inputs that the selected route
    // still needs. Let the normal order of play surface a legal recruit,
    // then choose the best counter affordable out of the remaining gold.
    const next={exclude:action=>action.kind!=='recruit'&&spending(action)}
    let other=M.standardAI(s,orders,next)
    if(other.kind==='recruit'){
      const budget=s.gold[0]-(investment.reserve?.gold??0)
      const fit=M.superRecruit(s,orders,other,{budget})??
        (stats(M.twilightUnit(s,{type:other.type,side:0})).cost<=budget?other:null)
      if(fit&&s.round<M.mapOf(s).limit)return {...investment,action:fit,reason:note(
        investment.reason.zh+'用余款补兵。',investment.reason.en+' Use spare gold for reinforcements.')}
      next.save=true
      next.exclude=spending
      other=M.standardAI(s,orders,next)
    }
    next.order=other
    const response=!next.source&&battle(s,orders,other,foes)
    const fallback={...investment,action:response?.action??other}
    return considerTrip(s,orders,fallback,next,foes,true)
  }
  M.superPlan=superPlan
})()
