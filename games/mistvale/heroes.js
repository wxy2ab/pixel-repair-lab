// Heroes keep the deployment, movement rules and promotion of their base troop.
// Hero experience, talents and the adopted attack formation are independent.
;(() => {
  'use strict'
  const M=globalThis.MV??={}
  const text=(zh,en)=>({zh,en})
  const rankCap=60
  const roster={}
  const define=(id,type,zh,en,title,role,desc,story,stats,cost,bonus)=>{
    roster[id]={id,type,name:text(zh,en),title:text(title,role),description:text(desc,story),stats,cost,bonus}
  }
  define('regent','leader','银辉领主','Silver Regent','晨辉统帅','High commander',
    '三项资质均衡。统领全军，阵亡则战役失败。','Balanced affinities. Your army falls if the lord dies.',
    [0,0,0],{}, {})
  define('odan','ironwall','奥丹','Odan','玄岩卫长','Granite sentinel',
    '矮人守将，额外 8 点生命。专攻坚守与重击。','A dwarven defender with 8 extra HP and a talent for heavy blows.',
    [2,0,0],{gold:14,stone:2,metal:1},{hp:8})
  define('feye','thornbow','斐叶','Feye','林间追猎者','Briar hunter',
    '擅长远射。每击伤害 +1，适合传承多段攻击。','An elven sharpshooter. +1 damage per strike favors multi-hit attacks.',
    [0,2,0],{gold:18,wood:3,gem:1},{damage:1})
  define('mira','coral','米澜','Mira','潮歌祭司','Tide cantor',
    '两栖治疗者。额外治疗值 +4，擅长支援。','An amphibious healer with +4 healing and powerful support talents.',
    [0,0,2],{gold:18,gem:1,crystal:1},{heal:4})
  define('sol','tempest','索尔','Sol','风暴使','Storm herald',
    '飞行术士，移动上限 +1，擅长法术突袭。','A flying spellcaster with +1 movement who excels at quick magical raids.',
    [0,1,2],{gold:21,crystal:2,metal:1},{mp:1})
  define('lark','rider','洛凯','Lark','狮鹫先锋','Gryphon vanguard',
    '机动战将。额外生命 +5，移动上限 +1。','A mobile captain with 5 extra HP and +1 movement.',
    [1,2,0],{gold:22,metal:2,wood:2},{hp:5,mp:1})
  define('ves','runist','维斯','Ves','符文铸师','Rune weaver',
    '兼具力量和精神。每击伤害 +1，额外生命 +4。','A master of might and spirit. +1 damage per strike and 4 extra HP.',
    [2,0,1],{gold:24,metal:2,gem:2},{hp:4,damage:1})

  const paths=[text('武勇','Valor'),text('身法','Finesse'),text('秘法','Mysticism')]
  const talent=(id,path,zh,en,level,max,effect,needs=null)=>({id,path,name:text(zh,en),level,max,effect,needs})
  const common=[
    talent('strength',paths[0],'强韧','Endurance',3,2,{hp:6,might:1}),
    talent('force',paths[0],'破阵','Breakthrough',8,2,{damage:1},'strength'),
    talent('onslaught',paths[0],'乘胜追击','Onslaught',18,1,{strikes:1},'force'),
    talent('footwork',paths[1],'轻步','Light step',3,2,{evade:3,agility:1}),
    talent('stride',paths[1],'奔袭','Long stride',8,1,{mp:1},'footwork'),
    talent('farshot',paths[1],'远眺','Horizon',18,1,{reach:1},'stride'),
    talent('insight',paths[2],'冥想','Meditation',3,2,{spirit:1,slots:1}),
    talent('focus',paths[2],'聚能','Channel',8,2,{power:1},'insight'),
    talent('spring',paths[2],'生机','Life spring',18,1,{heal:6},'focus'),
  ]
  // Each hero has an independent late-game path on top of the three disciplines.
  const signature={
    regent:[['王者之誓','Royal oath',{hp:14,heal:3}],['辉煌战旗','Radiant standard',{strikes:1,mp:1}]],
    odan:[['山根','Mountain roots',{hp:22}],['崩岩','Rockfall',{damage:3,evade:5}]],
    feye:[['逐风','Wind seeker',{reach:1,agility:1}],['落叶飞雨','Leaf storm',{strikes:1,damage:1}]],
    mira:[['回潮','Returning tide',{heal:7,spirit:1}],['海心','Heart of the sea',{hp:16,heal:5}]],
    sol:[['雷翼','Thunder wings',{mp:1,evade:5}],['暴风眼','Storm eye',{reach:1,damage:2}]],
    lark:[['先遣','Pathfinder',{mp:2}],['狮心','Lionheart',{hp:12,strikes:1}]],
    ves:[['铭文','Inscription',{hp:10,damage:1}],['星炉','Star forge',{damage:3,heal:4}]],
  }
  const fields={
    hp:text('生命','HP'),damage:text('每击伤害','Damage per strike'),mp:text('移动上限','Movement'),
    strikes:text('首项攻击次数','First attack strikes'),reach:text('远程普攻射程','Ranged attack reach'),
    heal:text('治疗值','Healing'),evade:text('闪避百分点','Evasion points'),slots:text('研习槽','Study slots'),
    might:text('力量','Might'),agility:text('敏捷','Agility'),spirit:text('精神','Spirit'),power:text('技能威力','Skill power'),
  }
  for(const profile of Object.values(roster)){
    const own=signature[profile.id].map(([zh,en,effect],i)=>talent(profile.id+i,profile.title,zh,en,
      i?45:25,1,effect,i?profile.id+'0':null))
    profile.tree=[...common,...own].map(node=>{
      const desc=k=>Object.entries(node.effect).map(([key,n])=>fields[key][k]+' +'+n).join(' · ')
      return {...node,description:text(desc('zh'),desc('en'))}
    })
  }
  const fresh=id=>({id,level:1,xp:0,talents:{}})
  const defaultLord=fresh('regent')
  const record=u=>u&&!u.side?(u.hero??(u.type==='leader'?defaultLord:null)):null
  const earned=level=>Math.floor((level+2)/5)
  const levelXP=level=>8+Math.floor(level/2)
  function bonuses(hero,profile) {
    const sum={...profile.bonus}
    for(const node of profile.tree){
      const rank=hero.talents[node.id]
      if(rank)for(const [key,n] of Object.entries(node.effect))sum[key]=(sum[key]??0)+rank*n
    }
    return sum
  }
  function heroInfo(u){
    const h=record(u)
    if(!h)return null
    const p=roster[h.id],b=bonuses(h,p)
    const stats={}
    for(const [i,key] of ['might','agility','spirit'].entries()){
      stats[key]=Math.min(5,p.stats[i]+(b[key]??0)+Number(h.level>=20)+Number(h.level>=40))
    }
    return {id:h.id,name:p.name,title:p.title,description:p.description,level:h.level,xp:h.xp,stats,
      nextXP:h.level<rankCap?levelXP(h.level):null,
      slots:4+Math.floor(h.level/10)+(b.slots??0),bond:h.bond??null,
      points:earned(h.level)-Object.values(h.talents).reduce((a,n)=>a+n,0)}
  }
  function heroPower(u){
    const h=record(u)
    return h?Math.floor(h.level/15)+(h.talents.focus??0):0
  }
  function heroStats(u,base) {
    const h=record(u)
    if(!h||h.id==='regent'&&h.level===1&&!h.bond)return base
    const p=roster[h.id],b=bonuses(h,p)
    const source=h.bond?M.baseRank({...h.bond,side:0}):base
    const attacks=source.attacks.map((a,i)=>({...a,damage:a.damage+Math.floor(h.level/10)+(b.damage??0),
      strikes:a.strikes+(!i?b.strikes??0:0),reach:a.reach+(a.range==='ranged'?b.reach??0:0)}))
    return {...base,name:h.id==='regent'?base.name:p.name,attacks,reach:Math.max(...attacks.map(a=>a.reach)),
      hp:base.hp+h.level-1+(b.hp??0),mp:base.mp+(b.mp??0),heal:base.heal+(b.heal??0),
      evade:(base.evade??0)+(b.evade??0)}
  }
  const funds=(s,k)=>k==='gold'?s.gold[0]:s.eco?.stocks[0][k]??0
  const enough=(s,cost)=>Object.entries(cost).every(([k,v])=>funds(s,k)>=v)
  function pay(s,cost){
    for(const [key,n] of Object.entries(cost)){
      if(key==='gold')s.gold[0]-=n
      else s.eco.stocks[0][key]-=n
    }
  }
  const unavailable=text('请在我方回合操作','Wait for your turn')
  const poor=text('资源不足','Insufficient supplies')
  const ready=s=>s.phase==='playing'&&s.side===0
  const locked=s=>!s.eco?text('本章没有城建物资','No town supplies this chapter'):
    M.townBlocked(s,'train')?text('本回合训练次数已用完','Training limit reached'):null
  function heroOffers(s) {
    const cell=ready(s)?M.recruitCells(s)[0]??null:null
    const halls=s.eco?.sites.filter(b=>b?.side===0&&b.type==='hall')??[]
    const discount=Math.max(0,...halls.map(M.economy.hallDiscount))
    return Object.values(roster).filter(p=>p.id!=='regent').map(({id,type,name,title,description,cost:base})=>{
      const cost={...base,gold:base.gold-discount}
      const reason=!ready(s)?unavailable:s.hired?.includes(id)||s.units.some(u=>u.hero?.id===id)?
        text('本章已招募','Already recruited this chapter'):!s.eco?locked(s):!halls.length?
        text('请先建造或夺回英雄会馆','Build or reclaim a Heroes’ hall'):!cell?
        text('领主须驻守主堡，且相邻城墙有空位','Your lord needs a keep and an adjacent open rampart'):
        !enough(s,cost)?poor:null
      return {id,type,name,title,description,cost,discount,cell,reason,traits:M.affinities({side:0,type,hero:fresh(id)})}
    })
  }
  function heroUpgrade(s,u) {
    const h=record(u)
    if(!h)return null
    const level=h.level+1,tier=Math.floor(h.level/10)
    const xp=levelXP(h.level)
    const cost={gold:3+tier,wood:2+tier,stone:2+tier}
    if(level>=6)cost.metal=1+Math.floor(tier/2)
    if(level>=15)cost.gem=1+Math.floor(tier/3)
    if(level>=26)cost.crystal=1+Math.floor((level-26)/12)
    const options=level>rankCap?[]:h.level<25?['xp','resources']:['both']
    const methods=options.map(id=>{
      const reason=!ready(s)?unavailable:id!=='resources'&&h.xp<xp?text('英雄经验不足','Insufficient hero XP'):
        id!=='xp'?locked(s)??(enough(s,cost)?null:poor):null
      return {id,reason}
    })
    const gains=[text('生命 +1','HP +1')]
    if(level%10===0)gains.push(text('每击伤害 +1、研习槽 +1','Damage and study slots +1'))
    if(level%5===3)gains.push(text('天赋点 +1','Talent point +1'))
    if(level%15===0)gains.push(text('技能威力 +1','Skill power +1'))
    if(level===20||level===40)gains.push(text('三项资质各 +1（各项加成上限为 5）','All affinities +1 (up to +5 each)'))
    const label=k=>gains.map(g=>g[k]).join(' · ')
    return {level,xp,cost,methods,bonus:text(label('zh'),label('en'))}
  }
  function heroTree(s,u){
    const h=heroInfo(u)
    if(!h)return []
    const talents=record(u).talents,tree=roster[h.id].tree
    return tree.map(n=>{
      const rank=talents[n.id]??0
      const need=n.needs&&tree.find(t=>t.id===n.needs)
      const reason=!ready(s)?unavailable:rank>=n.max?text('已满级','Max rank'):
        h.level<n.level?text('需要 '+n.level+' 级','Requires level '+n.level):
        need&&!talents[n.needs]?text('先点亮'+need.name.zh,'Learn '+need.name.en+' first'):
        !h.points?text('天赋点不足','No talent points'):null
      return {...n,rank,reason}
    })
  }
  function heroBonds(s,u){
    const h=record(u)
    if(!h)return []
    const rows=[]
    const add=(type,branch)=>{
      if(rows.some(r=>r.type===type&&r.branch===branch))return
      const active=type===null?!h.bond:h.bond?.type===type&&h.bond.branch===branch
      const reason=!ready(s)?unavailable:active?text('当前招式','Active'):
        u.acted?text('本回合已行动','Already acted'):
        h.bondRound===s.round?text('本回合已切换','Already switched this turn'):null
      const bond=type?{type,branch}:null
      const preview=M.stats({...u,hero:{...h,bond}})
      const name=type?M.baseRank({side:0,type,branch}).name:text('原生招式','Original attacks')
      rows.push({type,branch,name,active,reason,attacks:preview.attacks})
    }
    add(null,0)
    if(h.bond)add(h.bond.type,h.bond.branch)
    for(const v of s.units)if(!v.side&&!record(v))add(v.type,v.branch)
    return rows
  }
  // Level XP is separate from the once-only promotion meter. No earned XP is
  // consumed by a resource-only level, and surplus XP carries into later ranks.
  function gainHeroXP(u,n){
    const h=record(u)
    if(!h||h.level===rankCap||!Number.isSafeInteger(n)||n<=0)return
    u.hero??=fresh('regent')
    u.hero.xp=Math.min(999999,h.xp+n)
  }
  function heroAct(s,a,events){
    if(!ready(s))return false
    if(a.kind==='hireHero'){
      const offer=heroOffers(s).find(o=>o.id===a.hero)
      if(!offer||offer.reason)return false
      pay(s,offer.cost)
      const u=M.spawn(s,{...offer.cell,side:0,type:offer.type,hero:fresh(offer.id)},true)
      ;(s.hired??=[]).push(offer.id)
      events.push({kind:'recruit',id:u.id,hero:offer.id})
      return true
    }
    const u=s.units.find(v=>v.id===a.id)
    const h=record(u)
    if(!h)return false
    const before=M.stats(u)
    if(a.kind==='levelHero'){
      const info=heroUpgrade(s,u)
      const choice=info.methods.find(m=>m.id===a.method)
      if(!choice||choice.reason)return false
      if(a.method!=='xp'){
        pay(s,info.cost)
        M.recordTown(s,'train')
      }
      u.hero={...h,level:info.level,xp:h.xp-(a.method==='resources'?0:info.xp)}
      events.push({kind:a.kind,id:u.id,level:info.level})
    }else if(a.kind==='talent'){
      const node=heroTree(s,u).find(n=>n.id===a.talent)
      if(!node||node.reason)return false
      u.hero={...h,talents:{...h.talents,[a.talent]:node.rank+1}}
      events.push({kind:a.kind,id:u.id,talent:a.talent,name:node.name})
    }else if(a.kind==='bond'){
      const row=heroBonds(s,u).find(r=>r.type===a.type&&r.branch===a.branch)
      if(!row||row.reason)return false
      u.hero={...h,bondRound:s.round}
      if(row.type)u.hero.bond={type:row.type,branch:row.branch}
      else delete u.hero.bond
      events.push({kind:a.kind,id:u.id,name:row.name})
    }else return false
    const after=M.stats(u)
    u.hp+=after.hp-before.hp
    // Never let growth refresh a spent action or refill movement.
    u.mp=Math.min(u.mp,after.mp)
    return true
  }
  function heroCarry(u){
    if(!u.hero)return undefined
    const {bondRound,...persistent}=u.hero
    return structuredClone(persistent)
  }
  function validHeroes(s){
    const hired=s.hired??[]
    if(s.hired===null||!Array.isArray(hired)||new Set(hired).size!==hired.length||
      !hired.every(id=>typeof id==='string'&&Object.hasOwn(roster,id)&&id!=='regent'))return false
    const seen=new Set()
    for(const u of s.units){
      if(!u)return false
      if(u.hero===undefined)continue
      const h=u.hero
      if(!h||u.side||typeof h.id!=='string'||!Object.hasOwn(roster,h.id)||seen.has(h.id)||
        Object.keys(h).some(k=>!['id','level','xp','talents','bond','bondRound'].includes(k)))return false
      const profile=roster[h.id]
      if(u.type!==profile.type||h.id!=='regent'&&!hired.includes(h.id))return false
      seen.add(h.id)
      if(!Number.isInteger(h.level)||h.level<1||h.level>rankCap||
        !Number.isInteger(h.xp)||h.xp<0||h.xp>999999||!h.talents||Array.isArray(h.talents)||
        typeof h.talents!=='object')return false
      if(h.bondRound!==undefined&&(!Number.isInteger(h.bondRound)||h.bondRound<1||h.bondRound>s.round))return false
      if(h.bond!==undefined&&(!h.bond||!M.unitTypes.includes(h.bond.type)||h.bond.type==='leader'||
        ![0,1,2].includes(h.bond.branch)||Object.keys(h.bond).length!==2))return false
      let spent=0
      for(const [id,rank] of Object.entries(h.talents)){
        const t=profile.tree.find(n=>n.id===id)
        if(!t||!Number.isInteger(rank)||rank<1||rank>t.max||h.level<t.level||t.needs&&!h.talents[t.needs])return false
        spent+=rank
      }
      if(spent>earned(h.level))return false
    }
    return true
  }
  Object.assign(M,{heroInfo,heroStats,heroPower,heroOffers,heroUpgrade,heroTree,heroBonds,
    gainHeroXP,heroAct,heroCarry,validHeroes})
})()
