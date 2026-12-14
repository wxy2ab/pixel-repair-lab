// Expedition supplies belong to the whole army. Only equipped gear is personal.
;(() => {
  'use strict'
  const M = globalThis.MV
  const define = (kind,zh,en,cn,english,rare=false) => ({
    kind, name:{zh,en}, desc:{zh:cn,en:english}, rare,
  })
  const heroGear = (zh,en,cn,english) => ({
    ...define('equip',zh,en,'英雄与领主专属。'+cn,'Heroes and lords only. '+english),
    heroOnly:true, effect:{zh:cn,en:english},
  })
  const draught = (zh,en,cn,english,combat) => ({
    ...define('use',zh,en,cn+'。持续本轮和下一轮。药效期间不能再用战斗药剂。',
      english+'. Lasts this round and the next. Only one combat tonic can be active.'),
    combat, tonic:true,
  })
  const items = {
    fragment:define('map','藏宝图碎片','Map fragment','集齐本章三张碎片，藏宝图会标出秘宝。','Collect all three fragments in this chapter to reveal the treasure.'),
    purse:define('instant','旅商钱袋','Merchant purse','拾取立即获得 12 金币。','Gain 12 gold immediately.'),
    potion:define('use','红莓药水','Berry tonic','为一支部队恢复 18 点生命和 3 点技能点。满血时也能补充技能点。','Restore up to 18 HP and 3 SP to one unit. Can restore SP even at full health.'),
    elixir:define('use','疾风露','Wind dew','未结束行动的部队恢复全部移动点。','Restore full movement to a unit that has not finished acting.'),
    medal:define('use','勇气勋章','Valor medal','未晋升的部队获得 8 点晋升经验。','Give 8 promotion XP to an unpromoted unit.'),
    boots:define('equip','旅风靴','Wayfarer boots','移动上限 +2，下回合回满。','Gain 2 maximum movement. Refill next turn.'),
    cloak:define('equip','影叶披风','Veil cloak','所有地形闪避提高 15 个百分点。','Add 15 percentage points to evasion on all terrain.'),
    prism:define('equip','火晶石','Fire prism','每击基础伤害 +2。','Add 2 base damage to every strike.'),
    bell:define('equip','回春铃','Verdant bell','回合开始时为邻格友军额外提供 6 点治疗能力。','Increase this unit’s adjacent healing by 6.'),
    emberseal:define('equip','赤焰徽印','Ember seal','每击伤害 +3，移动上限 +1。','Add 3 damage per strike and 1 maximum movement.'),
    drakeplate:define('equip','龙心重铠','Drakeplate','每击伤害 +4，生命上限 +16。穿戴时不恢复生命。','Add 4 damage per strike and 16 maximum HP. Equipping does not heal.'),
    cloudstep:define('equip','飞云履','Cloudstep boots','移动上限 +3，闪避提高 12 个百分点。','Gain 3 maximum movement and 12 points of evasion.'),
    starlamp:define('equip','星泉灯','Wellspring lantern','邻格和主动治疗量 +12，闪避提高 15 个百分点。可主动治疗友军。','Gain 12 adjacent and active healing and 15 points of evasion. Grants a healing skill.'),
    oathblade:heroGear('誓约长剑','Oathblade','每击伤害 +2，生命上限 +5。','Add 2 damage per strike and 5 maximum HP.'),
    mistorb:heroGear('雾光宝珠','Mistlight orb','邻格和主动治疗量 +6，闪避提高 5 个百分点。','Gain 6 adjacent and active healing and 5 points of evasion.'),
    sunlance:heroGear('烈日长枪','Sun lance','每击伤害 +3，移动上限 +1，生命上限 +6。','Add 3 damage per strike, 1 maximum movement and 6 maximum HP.'),
    moonaegis:heroGear('皓月圣盾','Moonlit aegis','邻格和主动治疗量 +9，生命上限 +12，闪避、物防、魔防各 +5 个百分点。','Gain 9 adjacent and active healing, 12 maximum HP and 5 points each of evasion, physical defense and magic defense.'),
    lionheart:heroGear('狮心战甲','Lionheart plate','每击伤害 +5，生命上限 +22，闪避提高 5 个百分点。','Add 5 damage per strike, 22 maximum HP and 5 points of evasion.'),
    starveil:heroGear('星幕法袍','Starveil robe','邻格和主动治疗量 +15，闪避提高 15 个百分点，移动上限 +2。','Gain 15 adjacent and active healing, 15 points of evasion and 2 maximum movement.'),
    riftbrand:define('equip','裂隙战印','Rift seal','每击伤害 +4，移动上限 +1。','Gain 4 damage per strike and 1 maximum movement.'),
    wardglass:define('equip','守望明镜','Watchglass','治疗量 +10，生命上限 +10，闪避 +8、魔防 +7 个百分点。','Gain 10 healing, 10 maximum HP, 8 points of evasion and 7 points of magic defense.'),
    keenlens:define('equip','鹰眼瞄镜','Hawkeye lens','暴击率 +10 个百分点，物理伤害 +14%。','Critical chance +10 points. Physical damage +14%.'),
    moonquartz:define('equip','月蚀棱晶','Eclipse quartz','魔法伤害 +19%，魔防 +8 个百分点。','Magic damage +19%. Magic defense +8 points.'),
    lamellar:define('equip','鳞纹护甲','Scale armor','物防 +15、魔防 +6 个百分点。','Physical defense +15 points. Magic defense +6 points.'),
    unityseal:define('equip','同辉印','Concord seal','所有伤害 +13%，也强化真实伤害。暴击率 +4 个百分点。','All damage +13%, including true damage. Critical chance +4 points.'),
    deepheart:define('equip','地心之核','Deepheart','矮人秘制。生命上限 +24，每击伤害 +4。','Dwarven masterwork. Gain 24 maximum HP and 4 damage per strike.'),
    daystar:heroGear('曜日冠冕','Daystar crown','每击伤害 +5，移动上限 +2，生命上限 +10。','Gain 5 damage per strike, 2 maximum movement and 10 maximum HP.'),
    nightbloom:heroGear('月华花杖','Moonbloom staff','治疗量 +18，生命上限 +16，闪避提高 8 个百分点。','Gain 18 healing, 16 maximum HP and 8 points of evasion.'),
    jetstream:heroGear('天穹羽翼','Gale mantle','云翼秘制。每击伤害 +4，移动上限 +3，闪避提高 12 个百分点。','Skywing masterwork. Gain 4 damage per strike, 3 maximum movement and 12 points of evasion.'),
    tailwind:define('use','风行香','Wind incense','为同层所有未结束行动的友军回满移动点。','Refill movement for all allies on this layer who can still act.'),
    skyhorn:define('use','云海号角','Sky horn','让一支已行动部队恢复 12 点生命，可原地再次行动。移动点仍为 0。','Heal a spent unit for up to 12 HP and let it act again with zero movement.'),
    laurel:define('use','荣光花环','Laurel wreath','使用者及邻格友军中，未晋升者各获得 8 点晋升经验。','Grant 8 promotion XP to each unpromoted ally on or adjacent to the selected hex.'),
    daybreak:define('use','破晓圣油','Dawn oil','为同层所有友军恢复 20 点生命，清除技能施加的负面状态。','Restore up to 20 HP and clear skill debuffs for all allies on this layer.'),
    hawkbrew:draught('锐眼药剂','Keeneye tonic','暴击率 +16 个百分点','Critical chance +16 points',{crit:16}),
    oakbalm:draught('铁树脂膏','Ironbark balm','物防 +18、魔防 +4 个百分点','Physical defense +18 points, magic defense +4 points',{physicalDefense:18,magicDefense:4}),
    veilmist:draught('银雾药剂','Silvermist tonic','魔防 +20、物防 +4 个百分点','Magic defense +20 points, physical defense +4 points',{magicDefense:20,physicalDefense:4}),
    crown:define('equip','万军王冠','Crown of Hosts','佩戴时全军每击伤害 +2。多顶王冠不叠加。','While worn, all allied strikes deal 2 more damage. Does not stack.',true),
    phoenix:define('equip','不死鸟之羽','Phoenix plume','承受致命一击时消耗羽毛，恢复半数生命并结束交战。','Breaks on a fatal hit, restoring half HP and ending combat.',true),
    hourglass:define('use','逆流沙漏','Hourglass','恢复一支已行动部队的移动和攻击机会。','Fully refresh a unit that has finished acting.',true),
    aurora:define('use','极光圣杯','Aurora chalice','全军立即恢复 24 点生命，不受层级限制。','Restore up to 24 HP to each ally across the entire map.',true),
    trueglass:define('equip','定星镜','Starfinder','普攻、反击和攻击技能命中率 +10 个百分点。','Add 10 hit chance points to basic attacks, counters and offensive skills.'),
  }
  const held = id => Object.hasOwn(items,id) && ['equip','use'].includes(items[id].kind)
  // Combat percentages are applied once by the combat profile. Per-hit
  // equipment remains in gearStats and never raises the power of a spell.
  const specialist = {
    moonaegis:{physicalDefense:5,magicDefense:5}, wardglass:{magicDefense:7},
    keenlens:{crit:10,physicalDamage:14}, moonquartz:{magicDamage:19,magicDefense:8},
    lamellar:{physicalDefense:15,magicDefense:6}, unityseal:{allDamage:13,crit:4},
  }
  const refined = {
    keenlens:{crit:3}, moonquartz:{magicDamage:5}, lamellar:{magicDefense:6}, unityseal:{allDamage:3},
  }
  function gearCombat(u) {
    const base=specialist[u.gear]
    if(!base)return {}
    const result={...base}
    if(u.training?.temper)for(const [stat,n] of Object.entries(refined[u.gear]??{}))result[stat]+=n
    return result
  }
  function tonicCombat(s,u) {
    const effect=u.tonic
    return effect&&effect.until>=s?.round?{...items[effect.item]?.combat}:{}
  }
  function tonicTurn(s) {
    for(const u of s.units)if(u.tonic&&u.tonic.until<s.round)delete u.tonic
  }
  function initItems(s,inherit={}) {
    s.bag = {...inherit}
    s.taken = []
    s.opened = false
  }
  const loot = s => M.mapOf(s).loot
  const same = (a,b) => a.x===b.x && a.y===b.y && (a.z??0)===(b.z??0)
  const fragments = s => s.taken.filter(i=>loot(s)[i].item==='fragment').length
  function lootAt(s,p) {
    const i=loot(s).findIndex(a=>same(a,p))
    if(i>=0)return s.taken.includes(i)?undefined:loot(s)[i]
    const chest=M.mapOf(s).treasure
    if(!s.opened && same(chest,p) && fragments(s)===3)return chest
  }
  function pickup(s,u,events) {
    if(u.side||M.wildAt?.(s,u))return
    const point=lootAt(s,u)
    if(!point)return
    const {item}=point
    if(items[item].rare)s.opened=true
    else s.taken.push(loot(s).indexOf(point))
    if(item==='purse')s.gold[0]+=12
    if(held(item))s.bag[item]=(s.bag[item]??0)+1
    events.push({kind:'loot',id:u.id,...point})
    // An ally may have stopped on the concealed cache before the map was complete.
    if(item==='fragment'&&fragments(s)===3){
      const waiting=s.units.find(a=>!a.side&&same(a,M.mapOf(s).treasure))
      if(waiting)pickup(s,waiting,events)
    }
  }
  const bonuses = {
    trueglass:{accuracy:10},
    prism:{damage:2}, boots:{mp:2}, bell:{heal:6}, cloak:{evade:15},
    emberseal:{damage:3,mp:1}, drakeplate:{damage:4,hp:16},
    cloudstep:{mp:3,evade:12}, starlamp:{heal:12,evade:15},
    oathblade:{damage:2,hp:5}, mistorb:{heal:6,evade:5},
    sunlance:{damage:3,mp:1,hp:6}, moonaegis:{heal:9,hp:12,evade:5},
    lionheart:{damage:5,hp:22,evade:5}, starveil:{heal:15,evade:15,mp:2},
    riftbrand:{damage:4,mp:1}, wardglass:{heal:10,hp:10,evade:8}, deepheart:{hp:24,damage:4},
    daystar:{damage:5,mp:2,hp:10}, nightbloom:{heal:18,hp:16,evade:8}, jetstream:{damage:4,mp:3,evade:12},
  }
  // The engine evaluates each direction of an exchange from its starting
  // positions. Keep the numbers in the bag, forge and forecast in sync.
  function tactic(who,percent,zh,en,when) {
    const sign=(percent>0?'+':'−')+Math.abs(percent)+'%'
    const text=who==='ally' ? {
      zh:zh+'，受到的伤害 '+sign+'。护邻只取最高值。',
      en:en+' take '+sign+' damage. Only the strongest gear aura applies.',
    } : {
      zh:zh+'，'+(who==='unit'?'伤害':'受到的伤害')+' '+sign+'。',
      en:en+(who==='unit'?' deal ':' take ')+sign+' damage.',
    }
    return {who,percent,when,text}
  }
  const tactics = {
    trueglass:tactic('unit',8,'主动普攻森林或丘陵上的目标时','Basic attacks initiated against enemies in woods or on hills',
      c=>!c.retaliation&&(c.to==='f'||c.to==='h')),
    keenlens:tactic('unit',12,'相距至少两格，对半血及以下目标发动物理普攻时',
      'Physical strikes at range 2+ against foes at half HP or below',
      c=>!c.attack.magic&&c.distance>=2&&c.target.hp*2<=M.stats(c.target).hp),
    moonquartz:tactic('unit',13,'与友军相邻且发动魔法普攻时','Magic strikes beside an ally',
      c=>c.attack.magic&&c.allies.length>0),
    lamellar:tactic('target',-12,'在道路或桥面受到物理普攻时','On roads and bridges, against physical strikes, you',
      c=>!c.attack.magic&&['r','b'].includes(c.to)),
    unityseal:tactic('ally',-12,'满血邻军遭敌军主动普攻时','Adjacent allies defending at full HP',
      c=>!c.retaliation&&c.target.hp===M.stats(c.target).hp),
    boots:tactic('unit',12,'主动近战夹击时','Flanking melee attacks',c=>c.flank),
    cloak:tactic('target',-14,'身处森林且敌人相距至少两格时','In woods, against strikes from 2+ hexes away, you',
      c=>c.to==='f' && c.distance>=2),
    prism:tactic('unit',12,'招式克制目标阵型时','Strikes with a favorable matchup',c=>c.counter>0),
    bell:tactic('ally',-14,'邻军遭敌人主动攻击，交战之初生命不超过一半时',
      'Adjacent allies that start combat defending at half HP or less',
      c=>!c.retaliation && c.target.hp*2<=M.stats(c.target).hp),
    emberseal:tactic('unit',15,'攻击村庄、城墙或主堡上的目标时',
      'Strikes against units on villages, ramparts or keeps',c=>['v','c','k'].includes(c.to)),
    drakeplate:tactic('target',-16,'遭近战攻击且攻击者有同伴贴身围攻时',
      'When facing two or more adjacent foes of one side in melee, you',c=>c.attack.range==='melee' && c.supports.length>0),
    cloudstep:tactic('unit',16,'占据擅长地形且没有相邻友军时',
      'On favored terrain with no adjacent allies, you',c=>c.ground>0 && !c.allies.length),
    starlamp:tactic('ally',-18,'邻军遭魔法普攻时（反击和技能除外）',
      'Adjacent allies attacked by a magic strike (excluding counters and skills)',c=>!c.retaliation && c.attack.magic),
    oathblade:tactic('unit',15,'紧邻友军并发动近战反击时','With an adjacent ally, your melee counters',
      c=>c.retaliation && c.attack.range==='melee' && c.allies.length>0),
    mistorb:tactic('unit',14,'紧邻卫队或重甲友军，攻击距离至少两格时',
      'With adjacent allied Line or Armored troops, your strikes at 2+ hexes',
      c=>c.distance>=2 && c.allies.some(u=>['line','armor'].includes(M.formation(u)))),
    sunlance:tactic('unit',18,'攻击受掩护或被夹击的目标时',
      'Strikes against screened or flanked targets',c=>c.flank || c.screen),
    moonaegis:tactic('ally',-16,'邻军被两格及以外的敌人主动攻击时',
      'Adjacent allies attacked from 2+ hexes away',c=>!c.retaliation && c.distance>=2),
    lionheart:tactic('unit',16,'反击时若没有相邻友军','Without adjacent allies, your counters',
      c=>c.retaliation && !c.allies.length),
    starveil:tactic('ally',-20,'穿戴者行动结束后，邻军遭反击时',
      'After the wearer acts, adjacent allies facing a counter', (c,owner)=>c.retaliation && owner.acted),
    riftbrand:tactic('unit',23,'对重甲或卫队阵型出击时','Strikes against Armored or Line targets',
      c=>['armor','line'].includes(M.formation(c.target))),
    wardglass:tactic('ally',-20,'邻军在村庄、城墙、主堡或桥上时','Adjacent allies on villages, ramparts, keeps or bridges',
      c=>'vckb'.includes(c.to)),
    deepheart:tactic('unit',25,'在山丘、城墙或主堡上反击时','Counters on hills, ramparts or keeps',
      c=>c.retaliation && 'hck'.includes(c.from)),
    daystar:tactic('unit',22,'主动攻击满生命目标时','Initiating strikes against a target at full HP',
      c=>!c.retaliation && c.target.hp===M.stats(c.target).hp),
    nightbloom:tactic('ally',-22,'邻军受到贴身攻击且攻击者有同伴围攻时',
      'Adjacent allies facing an attacker and at least one of its supporters in melee',
      c=>c.distance===1 && c.supports.length>0),
    jetstream:tactic('unit',24,'主动攻击相距至少三格的敌人时','Attacks initiated from 3+ hexes',
      c=>!c.retaliation && c.distance>=3),
  }
  const gearTacticText=id=>tactics[id]?.text??null
  for(const [id,rule] of Object.entries(tactics)){
    const item=items[id]
    item.effect??=item.desc
    item.desc={zh:item.desc.zh+rule.text.zh,en:item.desc.en+' '+rule.text.en}
  }
  function gearTactics(ctx,add) {
    const {unit,target,protectors}=ctx
    const attack=tactics[unit.gear],defense=tactics[target.gear]
    if(attack?.who==='unit' && attack.when(ctx))add(items[unit.gear].name,attack.percent)
    if(defense?.who==='target' && defense.when(ctx))add(items[target.gear].name,defense.percent)
    let best
    for(const ally of protectors){
      const rule=tactics[ally.gear]
      if(rule?.who==='ally' && (!best || rule.percent<tactics[best].percent) && rule.when(ctx,ally))best=ally.gear
    }
    if(best)add(items[best].name,tactics[best].percent)
  }
  function gearStats(r,id) {
    const bonus=bonuses[id]
    if(!bonus)return r
    const rank={...r}
    for(const [stat,amount] of Object.entries(bonus)){
      if(stat==='damage')rank.attacks=r.attacks.map(a=>({...a,damage:a.damage+amount}))
      else rank[stat]=(r[stat]??0)+amount
    }
    return rank
  }
  function changeGear(s,u,item) {
    if(u.gear)s.bag[u.gear]=(s.bag[u.gear]||0)+1
    wear(u,item)
  }
  function wear(u,item) {
    if(item)u.gear=item
    else delete u.gear
    // Clamp once against the final loadout so a swap keeps earned HP and movement.
    const rank=M.stats(u)
    u.mp=Math.min(u.mp,rank.mp)
    u.hp=Math.min(u.hp,rank.hp)
  }
  function dropGear(s,u) {
    if(u.gear)changeGear(s,u)
  }
  function revive(s,u,events) {
    if(u.gear!=='phoenix')return false
    delete u.gear
    u.hp=Math.ceil(M.stats(u).hp/2)
    events.push({kind:'revive',id:u.id,hp:u.hp})
    return true
  }
  const relicBonus = (s,u) => !u.side && s.units.some(v=>v.gear==='crown'&&!v.side) ? 2 : 0
  const debuff=e=>M.skills?.[e.skill]?.enemy
  const canLearn=u=>!u.branch&&u.xp<M.stats(u).xp
  const canRefill=u=>!u.acted&&u.mp<M.stats(u).mp
  const wounded=u=>u.hp<M.stats(u).hp
  function recipients(s,u,item) {
    if(item==='aurora')return s.units.filter(a=>!a.side)
    if(item==='tailwind'||item==='daybreak'||item==='laurel'){
      return s.units.filter(a=>!a.side&&(a.z??0)===(u.z??0)&&(item!=='laurel'||M.distance(a,u)<=1))
    }
    return [u]
  }
  const canWear = (u,item) => u.side===0 && items[item].kind==='equip' &&
    (!items[item].heroOnly || u.type==='leader' || !!M.heroInfo?.(u))
  // After an attack, passing one damage item down the line would give the
  // whole army its bonus. A newly recruited unit can still fill an empty slot.
  const gearLocked = u => !!(u?.gear && u.acted)
  function usable(s,u,item) {
    if(!u || u.side || s.side || s.phase!=='playing'||!held(item)||!s.bag[item])return false
    if(items[item].kind==='equip')return !gearLocked(u) && u.gear!==item && canWear(u,item)
    if(items[item].tonic)return !u.tonic
    switch(item){
      case 'potion':return wounded(u) || !!M.skillPoints && M.skillPoints(u) < M.skillCap(u)
      case 'aurora':return recipients(s,u,item).some(wounded)
      case 'elixir':
      case 'tailwind':return recipients(s,u,item).some(canRefill)
      case 'medal':
      case 'laurel':return recipients(s,u,item).some(canLearn)
      case 'daybreak':return recipients(s,u,item).some(a=>wounded(a)||a.effects?.some(debuff))
      case 'skyhorn':
      case 'hourglass':return u.acted
      default:return false
    }
  }
  function itemAction(s,u,{kind,item},events) {
    if(!u||u.side||s.side)return false
    if(kind==='unequip'){
      if(!u.gear||gearLocked(u))return false
      item=u.gear
      dropGear(s,u)
    }else{
      if(!usable(s,u,item)||items[item].kind!==kind)return false
      if(--s.bag[item]===0)delete s.bag[item]
      if(kind==='equip'){
        changeGear(s,u,item)
      }else if(items[item].tonic){
        u.tonic={item,until:s.round+1}
      }else if(item==='hourglass'){
        u.mp=M.stats(u).mp;u.acted=false
      }else if(item==='elixir'||item==='tailwind'){
        for(const a of recipients(s,u,item))if(canRefill(a))a.mp=M.stats(a).mp
      }else if(item==='medal'||item==='laurel'){
        for(const a of recipients(s,u,item))if(canLearn(a))a.xp=Math.min(M.stats(a).xp,a.xp+8)
      }else{
        if(item==='skyhorn'){u.mp=0;u.acted=false}
        const healing={potion:18,aurora:24,skyhorn:12,daybreak:20}[item]
        for(const a of recipients(s,u,item)){
          if(item==='potion')M.restoreSP?.(a,3)
          if(item==='daybreak'&&a.effects?.some(debuff)){
            a.effects=a.effects.filter(e=>!debuff(e))
            if(!a.effects.length)delete a.effects
          }
          const amount=Math.min(M.stats(a).hp-a.hp,healing)
          if(!amount)continue
          a.hp+=amount
          events.push({kind:'heal',id:a.id,hp:a.hp,amount})
        }
      }
    }
    events.push({kind:'item',id:u.id,item})
    return true
  }
  // An army refit can pass one unit's old gear to another in the same action.
  // Check the net inventory before touching the real pack or clamping any stats.
  function autoEquip(s,action,events) {
    const changes=M.gearPlan?.(s,action)
    if(!changes?.length)return false
    const delta=new Map()
    for(const {unit,item} of changes){
      if(unit.gear)delta.set(unit.gear,(delta.get(unit.gear)||0)+1)
      delta.set(item,(delta.get(item)||0)-1)
    }
    const bag={...s.bag}
    for(const [item,n] of delta){
      const count=(bag[item]||0)+n
      if(count<0||!Number.isSafeInteger(count))return false
      if(count)bag[item]=count
      else delete bag[item]
    }
    s.bag=bag
    for(const {unit,item,reason} of changes){
      events.push({kind:'item',id:unit.id,item,previous:unit.gear,reason})
      wear(unit,item)
    }
    return true
  }
  function carryItems(s) {
    const supplies={...s.bag}
    for(const u of s.units)if(!u.side&&u.gear)supplies[u.gear]=(supplies[u.gear]||0)+1
    return supplies
  }
  function validItems(s) {
    if(!s.bag||typeof s.bag!=='object'||Array.isArray(s.bag)||!Array.isArray(s.taken)||typeof s.opened!=='boolean')return false
    if(s.taken.length>loot(s).length||new Set(s.taken).size!==s.taken.length||
      !s.taken.every(i=>Number.isInteger(i)&&i>=0&&i<loot(s).length))return false
    if(s.opened&&fragments(s)!==3)return false
    if(!Object.entries(s.bag).every(([id,n])=>held(id)&&Number.isSafeInteger(n)&&n>=1))return false
    return s.units.every(u=>{
      if(u.gear!==undefined&&!(typeof u.gear==='string'&&held(u.gear)&&canWear(u,u.gear)))return false
      const t=u.tonic
      if(t===undefined)return true
      return u.side===0&&!!t&&typeof t==='object'&&!Array.isArray(t)&&Object.keys(t).length===2&&
        typeof t.item==='string'&&Object.hasOwn(items,t.item)&&items[t.item].tonic===true&&
        Number.isInteger(t.until)&&t.until>=s.round&&t.until<=s.round+1
    })
  }
  Object.assign(M,{items,initItems,fragments,lootAt,pickup,gearStats,gearCombat,tonicCombat,tonicTurn,gearTactics,gearTacticText,gearLocked,
    dropGear,revive,relicBonus,usable,itemAction,autoEquip,carryItems,validItems})
})()
