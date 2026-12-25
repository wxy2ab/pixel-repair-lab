// Keep all displayed numbers attached to the same live rules as the forecast.
;(() => {
  'use strict'
  const M=globalThis.MV
  function codexClanIndex(u){
    const clan=M.neutralClan(u)
    return clan?M.clans.length+M.neutralClans.indexOf(clan):M.clanOf(u)
  }
  const skillIcon=k=>({heal:'heal',buff:'star',debuff:'moon',aura:'sun',attack:'blade',restore:'star'})[k]
  const sign=n=>(n>0?'+':'')+n
  const span=(T,n)=>n+T(' 格',n===1?' hex':' hexes')
  const badge=(icon,kind)=>icon(skillIcon(kind))
  const damageName=(T,a)=>T({physical:'物理',magic:'魔法',true:'真实'},{physical:'Physical',magic:'Magic',true:'True'})[a.damageType??(a.magic?'magic':'physical')]
  const specialist=T=>`<span class="crit-specialty">${T('暴击专精','Crit specialist')}</span>`
  const specialtyHelp=T=>`<div class="crit-passive">${specialist(T)} ${T('追击破绽 · 夹击，或目标受到物防削弱、显形时，物理暴击率额外提高 5 个百分点。多项满足只生效一次。',
    'Exploit opening · Gain 5 extra physical crit points when flanking or facing a foe with reduced physical defense or evasion. Applies once per hit.')}</div>`
  const tonicActive=(s,u)=>u.tonic&&s.round<=u.tonic.until
  const coreLabels=T=>({
    crit:T('物暴','P crit'),magicCrit:T('法暴','M crit'),
    physicalDefense:T('物防','P def'),magicDefense:T('魔防','M def')
  })
  // Use the same four cells on the field, in the guide and before promotion.
  // Card deltas compare the two ranks while retaining the same hero and gear.
  function combatLine({T},r,base){
    const stats=Object.entries(coreLabels(T)).map(([key,label])=>{
      const delta=base&&r[key]-base[key]
      return `<span data-attribute="${key}">${label} <b>${r[key]}%</b>${delta?`<i class="${delta<0?'down':''}">${sign(delta)}</i>`:''}</span>`
    })
    return `<span class="combat-line">${r.critSpecialist?specialist(T):''}${stats.join('')}</span>`
  }
  function combatSheet({s,T,L},u,r,field){
    const p=M.combatProfile(field?s:null,u)
    const labels={...coreLabels(T),crit:T('暴击','Crit'),physicalDamage:T('物伤','P dmg'),magicDamage:T('魔伤','M dmg'),allDamage:T('通用增伤','All dmg')}
    const sources=[]
    const add=(name,values)=>{
      const bonuses=Object.entries(labels).filter(([k])=>values[k]).map(([k,label])=>label+' '+sign(values[k])+'%')
      if(bonuses.length)sources.push(`<li><b>${name}</b> · ${bonuses.join(' · ')}</li>`)
    }
    if(u.gear)add(L(M.items[u.gear].name),M.gearCombat(u))
    if(field){
      add(T('城建与训练','Town & training'),M.townCombat(s,u))
      const guard=M.cityBonus(s,u.side)?.guard
      if(guard)add(T('主城','Capital'),{physicalDefense:guard,magicDefense:guard})
      if(tonicActive(s,u))add(L(M.items[u.tonic.item].name)+T(' · 至第 '+u.tonic.until+' 轮结束',' · Through round '+u.tonic.until),M.tonicCombat(s,u))
    }
    const row=(title,a,b,format=n=>n)=>`<div><span>${title}</span><b data-attribute="${a}">${format(p[a]??0)}%</b><b data-attribute="${b}">${format(p[b]??0)}%</b></div>`
    return `<section class="combat-sheet">
      <div><b>${field?T('战场属性','In battle'):T('兵种属性','Unit stats')}</b><b>${T('物理','Physical')}</b><b>${T('魔法','Magic')}</b></div>
      ${row(T('基础暴击','Base crit'),'crit','magicCrit')}
      ${row(T('防御减伤','Defense'),'physicalDefense','magicDefense')}
      ${row(T('分类增伤','Type bonus'),'physicalDamage','magicDamage',sign)}
      ${field?`<p><b data-attribute="accuracy">${T('通用命中修正','General aim')} ${sign(M.attackAim(s,u))}</b> · <b data-attribute="evade">${T('当前闪避','Evasion here')} ${M.evasion(s,u)}%</b></p>
      <small>${T('命中率为 100% 加命中修正，再减目标闪避，通常限制在 60% 至 98%。魔法加 8 点。普攻未命中后，本次交战的下一击额外加 20 点。','Hit chance is 100% plus aim minus evasion, capped at 60–98%. Magic adds 8 points. After a weapon miss, the next strike in this exchange gains 20 points.')}</small>`:''}
      <p><b data-attribute="allDamage">${labels.allDamage} ${sign(p.allDamage??0)}%</b> · ${T('含真实伤害','Includes true damage')}</p>
      ${sources.length?`<ul>${sources.join('')}</ul>`:''}
      <small>${T('暴击另计地形与克制。防御为负时，受到的对应伤害增加。','Terrain and matchups can change crit odds. Negative defense increases damage taken.')}</small>
      ${r.critSpecialist?specialtyHelp(T):''}
    </section>`
  }
  function damageBreakdown(T,rolls){
    const rows=rolls.filter(([,a])=>a?.damageType)
    if(!rows.length)return ''
    const pure=rows.some(([,a])=>a.damageType==='true')
    return `<section class="damage-breakdown">${rows.map(([name,a])=>
      `<div data-damage="${a.damageType}"><b>${name} · ${damageName(T,a)}</b>
        <span>${T('增伤','Bonus')} ${sign(a.damageBonus)}%</span>
        <span>${a.damageType==='true'?T('无视防御','Bypass defense'):
          (a.damageType==='magic'?T('魔防','M def'):T('物防','P def'))+' '+a.resistance+'%'}</span>
        ${a.strikes?'':`<small class="cast-hit"><b>${T('命中率 ','Hit ')}${a.chance}%</b> · ${T('命中修正 ','Aim ')}${sign(a.accuracy)} · ${T('闪避 ','Evade ')}${a.evade}%</small>`}</div>`).join('')}
      ${pure?`<small>${T('真实伤害可闪避。命中后只受通用增伤影响，不能暴击或会心。','True damage can miss. On hit, only all-damage bonuses apply. No critical or perfect strikes.')}</small>`:''}
    </section>`
  }
  const actionName=(T,k)=>T({heal:'治疗',buff:'增益',debuff:'减益',aura:'光环',attack:'攻击',restore:'回能'},{heal:'Heal',buff:'Buff',debuff:'Debuff',aura:'Aura',attack:'Attack',restore:'Recharge'})[k]
  const skillName=(T,k)=>k.kind==='attack'?damageName(T,k)+T('伤害',' damage'):
    (k.school==='magic'?T('魔法 · ','Magic · '):k.school==='skill'?T('战技 · ','Art · '):'')+actionName(T,k.kind)
  const info=(s,u,id)=>M.skillInfo(u,id,undefined,s)
  const spHint=(T,u,k)=>T('技能点不足，还差 '+(k.spCost-M.skillPoints(u))+' 点。','Need '+(k.spCost-M.skillPoints(u))+' more SP.')
  const active=(s,u)=>!s.side&&!u.side&&s.phase==='playing'&&!u.acted
  const tiles=T=>T({'.':'草地',r:'道路',f:'森林',h:'山丘',w:'水域',b:'桥梁',k:'主堡',c:'城墙',v:'村庄'},
    {'.':'Meadow',r:'Road',f:'Woods',h:'Hills',w:'Water',b:'Bridge',k:'Keep',c:'Rampart',v:'Village'})
  function waterHelp(T,travel){
    return T({
      aquatic:'深浅水域均可停留，耗 1 点。无法进入熔岩。',
      hover:'水域耗 1 点，可悬停。可飞越熔岩，不可停留。',
      soar:'水域和熔岩耗 1 点，只能飞越。须留足移动点落地。',
      wade:'浅水耗 '+travel.ford+' 点，只能穿过。须一步指令抵达对岸，深水和熔岩不可通行。',
      bridge:'水域与熔岩不可通行。请从桥梁绕行。'
    },{
      aquatic:'Hold shallow or deep water for 1 move. Lava is impassable.',
      hover:'Hover over water for 1 move. Fly over lava without stopping.',
      soar:'Cross water or lava for 1 move per tile. Land on dry ground in the same move.',
      wade:'Shallows cost '+travel.ford+' moves. Reach land in one command. No entry into deep water or lava.',
      bridge:'Cannot enter water or lava. Use bridges.'
    })[travel.water]
  }

  function battleStrip({s,T,L,icon},u,cast){
    if(u.side&&M.explored?.(s,u)===false)return ''
    const a=M.auraOf(u),live=M.skillEffects(s,u).list.slice()
    if(tonicActive(s,u)){
      const item=M.items[u.tonic.item]
      live.push({kind:'buff',name:item.name,description:item.desc})
    }
    const ids=M.abilities(u), crowded=ids.length>2
    const activeSkills=ids.map(id=>{
      const k=info(s,u,id), targets=M.skillTargets(s,u.id,id), low=M.skillPoints(u)<k.spCost
      const label=L(k.name)+' · '+k.spCost+' SP · '+span(T,k.reach)+' · '+(low?spHint(T,u,k):T('目标 ','Targets ')+targets.length)+' · '+L(k.description)
      return `<button data-do="ability:${id}" class="${k.kind} ${targets.length?'usable':''}" aria-pressed="${id===cast}" title="${label}">
        ${badge(icon,k.kind)}${L(k.name)}<b class="${low?'debuff':''}">${k.spCost} SP</b></button>`
    }).join('')
    const ground=M.travelBuff?.(s,u)?.damage??M.groundPower(u,M.atLayer(s,u.z).tiles[u.y][u.x])
    return `<div class="battle-strip${crowded?' many':''}">
      <button data-do="profile" title="${T('兵种、技能、地形与相克','Unit, skills, terrain and counters')}">${icon('info')}${crowded?T('全部技能 ','All skills ')+ids.length:L(M.roles[M.formation(u)])}
      ${a?icon('sun'):''}${ground?`<em class="${ground>0?'buff':'debuff'}">${sign(ground)}%</em>`:''}</button>
      ${active(s,u)&&!cast?`<button class="plan-open" data-do="formation" title="${T('比较站位、交战和威胁范围','Compare positions, attacks and threats')}">${icon('target')}${T('布阵','Plan')}</button>`:''}
      ${crowded?`<div class="ability-pages">
        <button data-do="skills:prev" aria-label="${T('上一组技能','Previous skills')}">${icon('end')}</button>
        <div class="ability-rail" role="group" aria-label="${T('滑动选择技能','Scroll to select a skill')}">${activeSkills}</div>
        <button data-do="skills:next" aria-label="${T('下一组技能','Next skills')}">${icon('end')}</button>
      </div>`:activeSkills}
      ${live.length?`<button data-do="profile" class="effects">${live.map(k=>`<span class="${k.kind}" title="${L(k.description)}">${badge(icon,k.kind)}${L(k.name)}</span>`).join('')}</button>`:''}
    </div>`
  }
  function trainingNotes({s,T,L,icon},u){
    const rank=M.stats(u), aura=M.auraOf(u)
    const travel=rank.mobility
    const mode=M.travelMode?.(s,u), bonus=mode&&M.travelBuff(s,u)
    const codes=tiles(T)
    const attacks=rank.attacks.map(a=>{
      const match=Object.entries(M.counters[a.school])
      const list=positive=>match.filter(([,n])=>n>0===positive).map(([role,n])=>L(M.roles[role])+' '+sign(n)+'%').join(' · ')
      return `<section class="attack-row">
        <b>${icon(a.magic?'star':a.range==='melee'?'blade':'bow')} ${L(a.name)} · ${damageName(T,a)} · ${a.range==='melee'?T('近战','Melee'):span(T,a.reach)} · ${a.damage} × ${a.strikes}</b>
        <div class="buff">${list(true)}</div><div class="debuff">${list(false)}</div>
      </section>`
    }).join('')
    const grounds=Object.entries(codes).map(([t,name])=>{
      const value=M.groundPower(u,t)
      const cost=t==='f'?travel.woods:t==='h'?travel.hills:t==='w'?null:1
      return `<div><span>${name}</span><b>${cost??L(M.travelTypes[travel.water])}</b><em class="${value>0?'buff':value<0?'debuff':''}">${value?sign(value)+'%':'–'}</em></div>`
    }).join('')
    return `<h3>${icon('blade')} ${T('相克 · 每击伤害修正','Matchups · damage per strike')}</h3>${attacks}
      <h3>${icon('surface')} ${T('地形 · 移动消耗 · 攻击','Terrain · move cost · attack')}</h3>
      ${bonus?`<div class="active-note">${mode==='air'?T('浮空','Aloft'):T('舟上','On deck')} · ${T('普攻 ','Strikes ')}${sign(bonus.damage)}% · ${T('减伤 ','Guard ')}${sign(bonus.guard)}%
        <br>${T('当前每格耗 1 点移动。下表为未乘载时的基础属性，地形攻防已由载具替代。','Moving costs 1 MP per hex. Transport replaces the base terrain modifiers shown below.')}</div>`:''}
      <div class="ground-table">${grounds}</div><p>${waterHelp(T,travel)}
      ${T('桥梁耗 1 点。四面及以上临水的格子是深水。险峰阻挡通行和远攻。','Bridges cost 1. Water touching four or more water hexes is deep. Peaks block movement and shots.')}</p>
      ${aura?`<h3>${icon('sun')} ${L(aura.name)} · ${T('被动光环','Passive aura')}</h3><p>${L(aura.description)}</p>`:''}
      ${M.abilities(u).includes('channel')?`<h3>${icon('sun')} ${T('静心 · 被动光环','Stillness · Passive aura')}</h3><p>${T('偶数轮己方回合开始时，邻格友军额外恢复 1 SP。与冥想或其他静心光环不叠加。','At the start of your turn on even rounds, adjacent allies gain 1 extra SP. Does not stack with Meditation or another Stillness aura.')}</p>`:''}
      ${rank.heal?`<p>${T('邻格疗愈','Adjacent healing')} +${rank.heal} · ${T('己方回合开始时自动生效','Automatic at the start of your turn')}</p>`:''}`
  }
  function showProfile(ui,u,focus){
    const {s,T,L,icon,portrait,box,btn}=ui
    const field=u.id!==undefined
    if(field&&u.side&&M.explored?.(s,u)===false)return
    const r=M.stats(u)
    const hero=field&&M.heroInfo?.(u)
    const tactic=hero&&M.heroTactic(hero.id)
    const fieldTrait=M.unitTactic(u)
    const updates=field?M.skillEffects(s,u).list:[]
    const ready=field&&active(s,u)
    const ids=M.abilities(u).sort((a,b)=>Number(b===focus)-Number(a===focus))
    const skills=ids.map(id=>{
      const k=info(s,u,id)
      const targets=ready?M.skillTargets(s,u.id,id):[]
      const winded=ready&&s.supply&&M.supplyReason(s,{kind:'skill',id:u.id,skill:id})
      const hint=M.skillPoints(u)<k.spCost?spHint(T,u,k):winded?L(winded):ready?T('暂无有效目标','No eligible targets'):T('本次无法使用','Unavailable this turn')
      const targetList=targets.map(t=>{
        const v=s.units.find(x=>x.id===t),verdict=M.skillPreview(s,u.id,id,t)
        return btn('castOn:'+id+':'+t,portrait(v)+`<span>${L(M.stats(v).name)}
        <small>${v.x+1}, ${v.y+1}　${verdict.sp?'SP '+M.skillPoints(v)+' +'+verdict.sp:'HP '+v.hp+(verdict.damage?' −'+skillDamage(verdict)+'<br>'+T('命中 ','Hit ')+verdict.chance+'%':verdict.amount?' +'+verdict.amount:'')}</small></span>`)
      }).join('')
      const title=`<b>${badge(icon,k.kind)} ${L(k.name)}</b>
        <span class="ability-facts"><span>${k.spCost} SP</span><span>${skillName(T,k)}</span><span>${span(T,k.reach)}</span></span>`
      const body=`<p>${L(k.description)}</p>
        ${field?targets.length?`<div class="ability-targets">${targetList}</div>${btn('ability:'+id,icon('target')+T('在地图选择','Pick on map'))}`:`<small>${hint}</small>`:''}`
      if(ids.length<=2)return `<section class="ability-box ${k.kind}"><div>${title}</div>${body}</section>`
      const count=ready?`<small>${icon('target')}${targets.length}</small>`:''
      return `<details class="ability-box ${k.kind}" data-skill="${id}" ${id===focus?'open':''}>
        <summary>${count}${title}</summary>${body}</details>`
    }).join('')
    const den=ui.returnTo?.startsWith('wild:')
    const neutral=M.neutralClan(u)
    const next=field?s.round+Number(u.side<=s.side):0
    const power=field?M.fieldPower(s,u):0
    const back=ui.returnTo?btn(ui.returnTo,den?T('返回守护者','Back to guardian'):ui.returnTo==='promote'?T('返回晋升选择','Back to promotions'):T('返回招募','Back to recruitment')):''
    const prefix=den?'wildProfile:'+ui.returnTo.split(':')[1]+':':'codex:'+u.type+':'+u.side
    const tabs=field?'':back+(back&&!den?'':`<div class="row">${[0,1,2].map(branch=>btn(prefix+branch,T(['基础','晋升一','晋升二'],['Base','Path I','Path II'])[branch],u.branch===branch?'chosen':'')).join('')}</div>`)
    box('profile',L(r.name),`
      <div class="troop-head">${portrait(u)}<div><b>${L(M.roles[r.role])} · ${L(M.travelTypes[r.mobility.water])}</b> ${M.heroBadge?.(ui,hero)??''}
      <small><span>HP ${field?u.hp+'/':''}${r.hp}</span><span>${icon('move')} ${r.mp}</span><span>${icon('bow')} ${span(T,r.reach)}</span></small></div></div>
      ${neutral?`<div class="wild-ancestry"><b>${L(neutral.name)}</b> · ${L(neutral.trait)}
        ${field?btn('clan:'+codexClanIndex(u),icon('book')+T('查看种族图鉴','Open clan guide'),'wild-find'):''}</div>`:''}
      ${tabs}
      ${fieldTrait?`<div class="unit-tactic">${icon('flag')} ${L(fieldTrait)}</div>`:''}
      ${combatSheet(ui,u,r,field)}
      ${M.birthTraits?.(ui,hero)??''}
      ${tactic?M.tacticLine(ui,hero):''}
      ${M.gearTacticText?.(u.gear)?`<div class="ac-tactic"><b>${L(M.items[u.gear].name)}</b>${L(M.gearTacticText(u.gear))}</div>`:''}
      ${updates.map(k=>`<div class="active-note ${k.kind}">${badge(icon,k.kind)} <b>${L(k.name)}</b> · ${L(k.description)}
       ${k.until?T('第 '+k.until+' 轮该方行动前失效。',' Expires before this side acts in round '+k.until+'.'):''}</div>`).join('')}
      ${skills?`<h3>${T('主动技能','Active skills')} · SP ${M.skillPoints(u)}/${M.skillCap(u)}</h3>
      ${field?`<p>${T('保持站位，下一己方回合恢复 ','At this position, next turn restores ')}${M.skillRegen(s,u,next)} SP${power?' · '+T('战场威力 ','Field power ')+sign(power):''}</p>`:''}
      ${skills}
      <p>${T('己方回合开始时恢复 1 技能点（SP）。偶数轮若已掌握冥想，或与祭司、花灵、珊瑚祭司相邻，额外恢复 1 SP，不叠加。红莓药水和引泉也能补充。','Recover 1 skill point (SP) at the start of your turn. On even rounds, Meditation or standing next to a Priest, Dryad or Reef Tender gives 1 extra SP. These do not stack. Berry tonic and Wellspring can also restore SP.')}</p>
      <p>${T('不能对自己使用。发动后结束行动。相同属性的同类状态不能重复施加。','Target another unit. Casting ends your action. Like effects on the same stat cannot be reapplied.')}</p>`:''}
      ${trainingNotes(ui,u)}
      ${tacticsGuide(ui)}
      ${back||(field?btn('close',T('返回战场','Return')):btn('clan:'+codexClanIndex(u),T('返回种族图鉴','Back to peoples')))}`)
    ui.dialog.scrollTop=0
  }
  // The spell list gives a range. Confirmation separates the normal result
  // from the independent rolls on the main target and a visible chain target.
  function skillDamage(p){
    const high=M.maxHit(p)
    return high>p.damage?p.damage+'…−'+high:p.damage
  }
  function confirmSkill({s,T,L,portrait,icon,box,btn},u,id,v){
    const k=info(s,u,id),p=M.skillPreview(s,u.id,id,v.id)
    if(!p)return
    const rolls=[[T('主目标','Primary'),p]]
    for(const e of p.extra??[]){
      const secondary=s.units.find(unit=>unit.id===e.id)
      if(secondary&&M.explored?.(s,secondary)!==false)rolls.push([T('连锁','Chain'),e])
    }
    const target=r=>`<div>${portrait(r)}<b>${L(M.stats(r).name)}</b><small>HP ${r.hp} / ${M.stats(r).hp}</small></div>`
    box('cast',L(k.name),`<div class="casting ${k.kind}">${target(u)}${icon('end')}${target(v)}</div>
      <div class="cast-summary ${k.kind}"><div><span>${badge(icon,k.kind)} ${skillName(T,k)}</span><span>${span(T,M.distance(u,v))}</span>
       ${p.amount||p.damage?`<span>${p.damage?T('命中时 ','On hit '):''}HP ${v.hp} → ${v.hp+p.amount-(p.damage??0)}</span>`:''}
       ${p.cleanses?`<span>${T('净化 ','Cleanse ')}${p.cleanses}</span>`:''}</div>
       <div><span>${T('施法者','Caster')} SP ${M.skillPoints(u)} → ${M.skillPoints(u)-p.spCost}</span>
       ${p.sp?`<span>${T('目标','Target')} SP ${M.skillPoints(v)} → ${M.skillPoints(v)+p.sp}</span>`:''}</div></div>
      ${damageBreakdown(T,rolls)}
      ${impactTable(T,L,rolls)}
      ${p.detail?`<div class="ac-tactic" data-kind="active">${L(p.detail)}</div>`:''}
      <p>${k.damageType==='true'&&!k.art?T('基础伤害 '+k.power+'，目标无法反击。','Base damage '+k.power+'. The target cannot counter.'):L(k.description)}</p>
      <p>${p.damage?T('每个目标单独判定。未命中也消耗技能点和本次行动。','Roll separately for each target. A miss still costs SP and ends this action.'):T('施放必定生效，施法者本回合行动结束。','Guaranteed effect. This ends the caster’s action.')}</p>
      <div class="row">${btn('close',T('取消','Cancel'))}${btn('cast:'+id+':'+v.id,L(k.name),'gold')}</div>`)
  }
  function modifiers({T,L},u,v,a){
    if(!a)return ''
    const base=M.stats(u).attacks.find(k=>k.name===a.name)
    const row=(zh,en,n,tail='%')=>n?`<span class="${n>0?'buff':'debuff'}">${T(zh,en)} ${sign(n)}${tail}</span>`:''
    return `<div class="combat-stats"><b>${L(M.roles[a.school])} → ${L(M.roles[M.formation(v)])} · ${a.multiplier}%</b>
      ${row('时段威力','Time bonus',a.phase,'')}
      ${row('基础加成','Base',a.base-(base?.damage??a.base)-(a.phase??0),'')}
      ${row('相克','Matchup',a.counter)}${row('地形','Ground',a.ground)}${row('距离','Distance',-a.falloff)}
      ${row('主堡','Keep',-a.fort)}
      ${a.tactics.map(t=>t.stat==='accuracy'?row(t.label.zh+' · 命中',t.label.en+' · Accuracy',t.percent,''):row(t.label.zh,t.label.en,t.percent)).join('')}
      ${row('倍率限制','Damage cap',a.limit)}
      ${row('命中','Accuracy',a.accuracy-(a.aim??0),'')}${row('闪避','Evasion',-a.evade,'')}
      ${a.coverTime?`<span>${T('闪避含时段加成 ','Evade includes time bonus ')}+${a.coverTime}</span>`:''}</div>`
  }
  const probability=n=>n>0&&n<.005?'&lt;1%':n>.995&&n<1?'&gt;99%':Math.round(100*n)+'%'
  // These are per-hit chances. The exchange estimate also accounts for
  // misses and either combatant falling before all strikes are made.
  function impactTable(T,L,rolls){
    const rows=rolls.filter(([,a])=>a?.crit!=null||a?.precision!=null)
    if(!rows.length)return ''
    const hit=(chance,damage)=>chance?`<b>${chance}%</b> · ${damage}${T(' 点',' dmg')}`:'0%'
    const points=n=>n?sign(n):'—'
    const crit=T('暴击','Critical'),perfect=T('会心一击','Perfect')
    return `<details class="impact-table">
      <summary title="${T('查看概率来源','View chance breakdown')}">
        <span class="impact-line impact-head"><span>${T('命中后','On hit')}</span><span>${crit} ×1.5</span><span>${perfect} ×2</span></span>
        ${rows.map(([name,a])=>`<span class="impact-line impact-roll"><span>${name}</span>
          <span>${hit(a.crit,a.critDamage)}</span><span>${hit(a.precision,a.precisionDamage)}</span></span>`).join('')}
      </summary>
      <div class="impact-breakdown">
        ${T('每次命中独立判定，暴击和会心一击不叠加。下表列出概率变化，单位为百分点。','Each hit rolls separately. A critical and a perfect strike cannot occur together. Chance changes are in percentage points.')}
        ${rows.map(([name,a])=>`<div class="impact-line impact-head"><span>${name}</span><span>${crit}</span><span>${perfect}</span></div>
          ${a.impactReasons.map(r=>`<div class="impact-line"><span>${L(r.label)}</span><span>${points(r.crit)}</span><span>${points(r.precision)}</span></div>`).join('')}`).join('')}
      </div>
    </details>`
  }
  function exchangeSummary({T,L},u,v,odds,risk=M.exchangeOdds(u,v,odds)){
    const result=(n,hp,label,p)=>`<div><span>${n} <b>${hp.toFixed(1)}</b></span><span>${label} <b>${probability(p)}</b></span></div>`
    const feather=T('耗羽','Revive')
    return `<div class="exchange-risk">${result(T('预计造成','Est. dealt'),risk.dealt,v.gear==='phoenix'?feather:T('击杀','Kill'),risk.kill+risk.enemyRevive)}
      ${result(T('预计承受','Est. taken'),risk.taken,u.gear==='phoenix'?feather:T('阵亡','Loss'),risk.loss+risk.revive)}</div>
      ${damageBreakdown(T,[[T('进攻','Attack'),odds.attacker],[T('反击','Counter'),odds.defender]])}
      ${impactTable(T,L,[[T('进攻','Attack'),odds.attacker],[T('反击','Counter'),odds.defender]])}
      ${odds.first?`<div class="first-strike">${L(odds.first)} · ${T('守方先出手，近战夹击可破','Defender strikes first. Break with a pincer.')}</div>`:''}`
  }
  function tacticsGuide({T,L}){
    const roles=Object.keys(M.roles)
    const head=role=>`<th>${L(M.roles[role])}</th>`
    const row=role=>`<tr>${head(role)}${roles.map(target=>{
      const n=M.counters[role][target]
      return `<td class="${!n?'':n>0?'good':'bad'}">${n?sign(n):'·'}</td>`
    }).join('')}</tr>`
    return `<details class="battle-guide"><summary>${T('布阵要领与兵种相克表','Positioning and matchup table')}</summary>
      <p>${T('纵向看招式，横向看守方阵型，格内为伤害修正百分比。换招会改变攻击类别，防守仍用本身阵型。','Rows show the attack school, columns the defending formation. Values change damage by percentage points. Bonds change attacks only.')}</p>
      <div class="match-scroll"><table><thead><tr><th>↓ / →</th>${roles.map(head).join('')}</tr></thead><tbody>${roles.map(row).join('')}</tbody></table></div>
      <p><b>${T('暴击与会心一击','Critical and perfect strikes')}</b>　${T('每次命中后，暴击造成 1.5 倍伤害，会心一击造成 2 倍伤害，两者不叠加。试试克制兵种、夹击或高地远攻。点开预测里的「命中后」查看概率来源。','A critical hit deals 1.5× damage and a perfect strike deals 2×. Only one can occur per hit. Try a favorable matchup, a pincer or shooting downhill. Expand On hit to see the odds for this position.')}</p>
      <p><b>${T('抢先反击','First strike')}</b>　${T('卫队迎击骑乘或飞行近战，游击守森林，卫队和重甲守桥梁或城墙时，若能反击则守方先出手。桥梁、城墙上的卫队或重甲还减免 20% 近战伤害。','A line facing mounted or flying melee, a skirmisher in woods, or a line or armored unit on a bridge or rampart can counter first. The last two formations also take 20% less melee damage on those crossings and walls.')}</p>
      <p><b>${T('两面夹击','Pincer')}</b>　${T('把有近战招式的友军放到目标正对面，再从另一侧近战。攻击 +30%，敌方反击 −20%，并破掉上述先手和隘口减伤。友军行动过也能配合。','Place a melee-capable ally directly opposite across the target. Melee attacks gain 30%, counters lose 20%, and first strike and chokepoint protection are canceled. A spent ally still helps.')}</p>
      <p><b>${T('前排掩护','Screen')}</b>　${T('卫队或重甲紧贴后排，且距射手比后排近一格，两格及以外的非魔法射击伤害 −25%。从侧面绕过或用魔法破解。多名护卫不叠加。','An adjacent line or armored guard one hex closer to the shooter reduces nonmagic fire from 2+ hexes by 25%. Use another angle or magic. Extra guards do not stack.')}</p>
      <p><b>${T('地形与孤军','Ground and isolation')}</b>　${T('两格及以外从山丘打向非山丘 +12%，非魔法射击打入森林 −15%。游击招式在林中近战 +20%，两栖单位从水面攻桥 +20%。骑乘招式主动攻击草地或道路上没有邻军的目标 +15%。','From 2+ hexes, shooting downhill adds 12% and nonmagic shots into woods lose 15%. Skirmisher melee from woods and amphibious attacks from water onto bridges gain 20%. Mounted attacks gain 15% against isolated targets on roads or grass.')}</p>
      <p>${T('每次攻防只取最强的一项英雄战术和最强的一件护邻装备。百分比相加，最终倍率限制在 35% 至 200%。主动施放的技能独立结算。','Only the strongest hero tactic and strongest allied protection item apply to each strike. Modifiers add up, with damage limited to 35–200% of base. Active skills resolve separately.')}</p>
    </details>`
  }
  Object.assign(M,{battleStrip,showProfile,confirmSkill,modifiers,tacticsGuide,exchangeSummary,codexClanIndex,combatLine,damageName,specialtyHelp})
})()
