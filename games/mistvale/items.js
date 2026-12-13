// Expedition supplies belong to the whole army. Only equipped gear is personal.
;(() => {
  'use strict'
  const M = globalThis.MV
  const define = (kind,zh,en,cn,english,rare=false) => ({
    kind, name:{zh,en}, desc:{zh:cn,en:english}, rare,
  })
  const items = {
    fragment:define('map','藏宝图碎片','Map fragment','每层一片，集齐三片后标出秘宝。','Collect one in each realm to reveal the treasure.'),
    purse:define('instant','旅商钱袋','Merchant purse','拾取立即获得 12 金币。','Gain 12 gold immediately.'),
    potion:define('use','红莓药水','Berry tonic','为一支部队恢复 18 点生命。','Restore up to 18 HP to one unit.'),
    elixir:define('use','疾风露','Wind dew','未结束行动的部队恢复全部移动点。','Restore full movement to a unit that has not finished acting.'),
    medal:define('use','勇气勋章','Valor medal','未晋升的部队获得 8 经验。','Give 8 XP to an unpromoted unit.'),
    boots:define('equip','旅风靴','Wayfarer boots','移动上限 +2，下回合回满。','Gain 2 maximum movement. Refill next turn.'),
    cloak:define('equip','影叶披风','Veil cloak','所有地形闪避提高 15 个百分点。','Add 15 percentage points to evasion on all terrain.'),
    prism:define('equip','火晶石','Fire prism','每击基础伤害 +2。','Add 2 base damage to every strike.'),
    bell:define('equip','回春铃','Verdant bell','回合开始时为邻格友军额外提供 6 点治疗能力。','Increase this unit’s adjacent healing by 6.'),
    crown:define('equip','万军王冠','Crown of Hosts','佩戴时全军每击伤害 +2。多顶王冠不叠加。','While worn, all allied strikes deal 2 more damage. Does not stack.',true),
    phoenix:define('equip','不死鸟之羽','Phoenix plume','承受致命一击时消耗羽毛，恢复半数生命并结束交战。','Breaks on a fatal hit, restoring half HP and ending combat.',true),
    hourglass:define('use','逆流沙漏','Hourglass','恢复一支已行动部队的移动和攻击机会。','Fully refresh a unit that has finished acting.',true),
    aurora:define('use','极光圣杯','Aurora chalice','三层所有友军立即恢复 24 点生命。','Restore up to 24 HP to each ally in all three realms.',true),
  }
  const held = id => Object.hasOwn(items,id) && ['equip','use'].includes(items[id].kind)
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
  function gearStats(r,id) {
    if(id==='prism')return {...r,attacks:r.attacks.map(a=>({...a,damage:a.damage+2}))}
    if(id==='boots')return {...r,mp:r.mp+2}
    if(id==='bell')return {...r,heal:r.heal+6}
    if(id==='cloak')return {...r,evade:15}
    return r
  }
  function dropGear(s,u) {
    if(!u.gear)return
    s.bag[u.gear]=(s.bag[u.gear]||0)+1
    delete u.gear
    u.mp=Math.min(u.mp,M.stats(u).mp)
  }
  function revive(s,u,events) {
    if(u.gear!=='phoenix')return false
    delete u.gear
    u.hp=Math.ceil(M.stats(u).hp/2)
    events.push({kind:'revive',id:u.id,hp:u.hp})
    return true
  }
  const relicBonus = (s,u) => !u.side && s.units.some(v=>v.gear==='crown'&&!v.side) ? 2 : 0
  function usable(s,u,item) {
    if(!u || u.side || s.side || s.phase!=='playing'||!held(item)||!s.bag[item])return false
    if(items[item].kind==='equip')return u.gear!==item
    const rank=M.stats(u)
    switch(item){
      case 'potion':return u.hp<rank.hp
      case 'elixir':return !u.acted&&u.mp<rank.mp
      case 'medal':return !u.branch&&u.xp<rank.xp
      case 'hourglass':return u.acted
      case 'aurora':return s.units.some(a=>!a.side&&a.hp<M.stats(a).hp)
      default:return false
    }
  }
  function itemAction(s,u,{kind,item},events) {
    if(!u||u.side||s.side)return false
    if(kind==='unequip'){
      if(!u.gear)return false
      item=u.gear
      dropGear(s,u)
    }else{
      if(!usable(s,u,item)||items[item].kind!==kind)return false
      if(--s.bag[item]===0)delete s.bag[item]
      if(kind==='equip'){
        dropGear(s,u)
        u.gear=item
      }else if(item==='hourglass'||item==='elixir'){
        u.mp=M.stats(u).mp;u.acted=false
      }else if(item==='medal'){
        u.xp=Math.min(M.stats(u).xp,u.xp+8)
      }else{
        for(const a of item==='potion'?[u]:s.units.filter(a=>!a.side)){
          const amount=Math.min(M.stats(a).hp-a.hp,item==='potion'?18:24)
          if(!amount)continue
          a.hp+=amount
          events.push({kind:'heal',id:a.id,hp:a.hp,amount})
        }
      }
    }
    events.push({kind:'item',id:u.id,item})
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
    if(!Object.entries(s.bag).every(([id,n])=>held(id)&&Number.isInteger(n)&&n>=1&&n<=1000))return false
    return s.units.every(u=>u.gear===undefined||(!u.side&&typeof u.gear==='string'&&held(u.gear)&&items[u.gear].kind==='equip'))
  }
  Object.assign(M,{items,initItems,fragments,lootAt,pickup,gearStats,dropGear,revive,relicBonus,usable,itemAction,carryItems,validItems})
})()
