// Chapter-local transport. A unit owns the equipment, but terrain and the current
// formation determine which bonuses apply, including in hypothetical forecasts.
;(() => {
  'use strict'
  const M=globalThis.MV??={}
  const name=(zh,en)=>({zh,en})
  const hulls={
    ship:{
      title:name('船坞','Shipyard'),mode:name('舟上作战','On deck'),cover:name('船身掩护','Hull cover'),buy:name('建造折舟','Build skiff'),
      fee:{gold:8,wood:3,metal:1},gold:18,base:25,
      buffs:{
        base:{damage:0,guard:8,accuracy:-4,evade:0,power:0},
        line:{damage:5,guard:15}, armor:{damage:-10,guard:20,evade:-6},
        rider:{damage:-18,guard:4,accuracy:-8,evade:-4}, blade:{damage:12,guard:0,evade:5},
        bow:{damage:16,accuracy:-6}, spell:{damage:6,power:2}, mend:{damage:-8,power:3},
        wing:{damage:-6,guard:10}, lord:{damage:6,guard:10},
      },
    },
    air:{
      title:name('飞行坞','Aerie'),mode:name('浮空作战','Aloft'),cover:name('高空防御','Air guard'),buy:name('购风翼兽并起飞','Buy windsteed and fly'),
      fee:{gold:28,gem:2,crystal:2},gold:48,base:30,
      buffs:{
        base:{damage:15,guard:4,accuracy:6,evade:12,power:0},
        line:{damage:12,guard:10}, armor:{guard:14,evade:6},
        rider:{damage:22}, blade:{damage:20,evade:16},
        bow:{damage:22,accuracy:10}, spell:{damage:12,power:3}, mend:{damage:8,power:4},
        wing:{damage:18,evade:17}, lord:{damage:12,guard:10},
      },
    },
  }
  const antiAir=name('对空射击','Bow vs. mount')
  const stats={
    damage:name('普攻','Strikes'),guard:name('减伤','Guard'),accuracy:name('命中','Aim'),
    evade:name('闪避','Evade'),power:name('技能威力','Power'),
  }
  const materials=['gold','wood','stone','metal','gem','crystal']
  const record=x=>x&&typeof x==='object'&&!Array.isArray(x)
  const costOK=cost=>record(cost)&&Object.keys(cost).length>0&&Object.entries(cost).every(([key,n])=>
    materials.includes(key)&&Number.isInteger(n)&&n>0&&n<=99999)
  const buffsOK=buffs=>record(buffs)&&Object.entries(buffs).every(([role,mods])=>
    (role==='base'||Object.hasOwn(M.roles,role)||M.unitTypes.includes(role))&&
    record(mods)&&Object.entries(mods).every(([field,n])=>Object.hasOwn(stats,field)&&
      Number.isInteger(n)&&Math.abs(n)<=(field==='power'?5:50)))
  function validDocks(list){
    return Array.isArray(list)&&list.every(d=>!!(record(d)&&['ship','air'].includes(d.kind)&&
      Number.isInteger(d.x)&&d.x>=0&&Number.isInteger(d.y)&&d.y>=0&&
      (d.z===undefined||[0,1,2].includes(d.z))&&
      (d.cost===undefined||costOK(d.cost))&&(d.buffs===undefined||buffsOK(d.buffs))))
  }
  // The save stores indexes only. Costs and bonuses always come from the map.
  function validTransport(s){
    const docks=M.mapOf(s).docks
    if(docks!==undefined&&!validDocks(docks))return false
    return s.units.every(u=>{
      const t=u.transport
      if(t===undefined)return true
      if(!record(t)||t.air===undefined&&t.ship===undefined)return false
      return Object.entries(t).every(([key,n])=>key==='readyRound'?Number.isInteger(n)&&n>=1&&n<=s.round:
        key==='airborne'?n===true&&t.air!==undefined:
        (key==='ship'||key==='air')&&Number.isInteger(n)&&docks?.[n]?.kind===key)
    })
  }

  const modeAt=(t,z,code)=>t.airborne?'air':t.ship!==undefined&&code==='w'&&z!==1?'ship':null
  // A folded skiff changes future water routes even while stationed on land.
  const travelRoute=u=>u.transport?.airborne?'air':u.transport?.ship!==undefined?'ship':'ground'
  // Spending the first MP on transport still leaves one ordinary AI march.
  // A subsequent step lowers MP, and a new round invalidates the allowance.
  const travelReady=(s,u,rank)=>u.transport?.readyRound===s.round&&u.mp===rank.mp-1
  function travelMode(s,u){
    if(!u?.transport)return null
    return modeAt(u.transport,u.z,M.atLayer(s,u.z)?.tiles[u.y]?.[u.x])
  }
  const travelBase=(s,u)=>hulls[travelMode(s,u)]?.base
  function modifiers(dock,u){
    const role=M.formation(u), preset=hulls[dock.kind].buffs, local=dock.buffs
    // A local base override affects every formation. A unit-specific rule
    // wins over its current formation. "rider" is also a formation name.
    return {...preset.base,...preset[role],...local?.base,...local?.[role],
      ...(!Object.hasOwn(M.roles,u.type)&&local?.[u.type])}
  }
  function travelBuff(s,u){
    const mode=travelMode(s,u)
    if(mode)return modifiers(M.mapOf(s).docks[u.transport[mode]],u)
  }
  function travelTerrain(s,p,u,rank,code){
    if(!code||!u.transport)return
    const mode=modeAt(u.transport,p.z,code)
    if(!mode)return
    if(code==='m'||(code==='w'&&p.z===1))return {cost:1,defense:0,transit:true}
    const dock=M.mapOf(s).docks[u.transport[mode]]
    const evade=modifiers(dock,u).evade
    const defense=hulls[mode].base+evade+((rank??M.stats(u)).evade??0)+(u.order==='ward'?15:0)
    return {cost:1,defense:Math.max(0,Math.min(90,defense))}
  }
  function travelTactics({s,unit,target,attack},add){
    const off=travelMode(s,unit),def=travelMode(s,target)
    if(off){
      const buff=travelBuff(s,unit)
      if(buff.damage)add(hulls[off].mode,buff.damage)
      if(buff.accuracy)add(hulls[off].mode,buff.accuracy,'accuracy')
    }
    if(def){
      const {guard}=travelBuff(s,target)
      if(guard)add(hulls[def].cover,-guard)
      if(def==='air'&&attack.school==='bow')add(antiAir,12)
    }
  }

  const price=(s,d)=>d.cost??(s.eco?hulls[d.kind].fee:{gold:hulls[d.kind].gold})
  const stock=(s,u,key)=>key==='gold'?s.gold[u.side]:s.eco?.stocks[u.side]?.[key]??0
  const canAct=(s,u)=>u&&s.phase==='playing'&&u.side===s.side&&!u.acted&&u.mp>0
  const landing=u=>{
    const transport={...u.transport}
    delete transport.airborne
    return transport
  }
  function unavailable(s,u,op,d){
    if(!u||u.side!==s.side)return name('请选择己方部队','Select one of your units')
    if(!canAct(s,u))return name('需要 1 移动且未行动','Needs 1 MP and an unused action')
    const t=u.transport
    if(op==='launch'||op==='land'){
      if(t?.air===undefined||!!t.airborne!==(op==='land'))return name('无法升降','Cannot change altitude')
      if(op==='land'&&!M.canStand(s,u,{...u,transport:landing(u)}))
        return name('这里无法降落，先移至陆地','Move to a safe landing site')
      return
    }
    if(!d||d.kind!==op)return name('坞点不符','Wrong dock')
    if(t?.[op]!==undefined)return name('已配备','Already equipped')
    if(M.distance(u,d)>1)return name('移到坞点或邻格','Move onto or next to this dock')
    if(s.units.some(v=>v.side!==u.side&&M.distance(v,d)===0))return name('被敌军封锁','Blockaded')
    if(!costOK(price(s,d))||Object.entries(price(s,d)).some(([k,n])=>stock(s,u,k)<n))
      return name('物资不足','Short of supplies')
  }
  const messages={
    ship:name('折舟建成，入水自动登船','Skiff ready. Board automatically on water.'),
    air:name('风翼兽起飞','Windsteed purchased and airborne'),
    launch:name('腾空','Take off'),land:name('降落','Land'),
  }
  function transportAct(s,{id,op,dock},events){
    if(typeof op!=='string'||!Object.hasOwn(messages,op))return false
    const buy=op==='ship'||op==='air'
    if(buy?!Number.isInteger(dock):dock!==undefined)return false
    const u=s.units.find(v=>v.id===id)
    const d=buy&&M.mapOf(s).docks?.[dock]
    if(unavailable(s,u,op,d))return false
    if(buy){
      for(const [key,n] of Object.entries(price(s,d))){
        if(key==='gold')s.gold[u.side]-=n
        else s.eco.stocks[u.side][key]-=n
      }
      u.transport??={}
      u.transport[op]=dock
    }
    if(op==='air'||op==='launch')u.transport.airborne=true
    if(op==='land')delete u.transport.airborne
    if(u.mp===M.stats(u).mp)u.transport.readyRound=s.round
    u.mp--
    events.push({kind:'transport',op,id,side:u.side,message:messages[op]})
    return true
  }
  // A new company at a working shipyard can embark on its next turn.
  // Save the posted fare only if a water step shortens the approach.
  function skiffReserve(s,cell,nearest){
    const map=M.mapOf(s)
    if(!map.docks||map.front==='trade'||map.rules?.city||cell.z===1)return 0
    const dock=map.docks.find(d=>d.kind==='ship'&&M.distance(cell,d)<=1&&
      !s.units.some(v=>v.side!==s.side&&M.distance(v,d)===0))
    if(!dock)return 0
    const tiles=M.atLayer(s,cell.z).tiles,dist=nearest(cell)
    return M.neighbors(cell.x,cell.y,cell.z).some(p=>tiles[p.y]?.[p.x]==='w'&&
      (s.side||!s.fog||M.explored(s,p))&&nearest(p)<dist)?price(s,dock).gold??0:0
  }
  function transportAI(s){
    const map=M.mapOf(s)
    if(!map.docks?.length)return
    let score=0,choice
    for(const u of s.units){
      if(!canAct(s,u)||u.guard)continue
      if(u.transport?.air!==undefined&&!u.transport.airborne)return {kind:'transport',op:'launch',id:u.id}
      // Keep money earmarked for the seven-port race or a required town project.
      if(u.transport||map.front==='trade'||map.rules?.city&&u.side===0&&
        (M.ecoCount(s)<map.rules.buildings||map.rules.project!=='off'&&M.projectLevel(s)<3))continue
      for(const [dock,d] of map.docks.entries()){
        if(M.distance(u,d)>1||unavailable(s,u,d.kind,d))continue
        const rank=M.stats(u)
        if(rank.mobility.fly||d.kind==='ship'&&rank.mobility.water==='aquatic')continue
        if(s.gold[u.side]-(price(s,d).gold??0)<8)continue
        const buff=modifiers(d,u)
        const value=buff.damage+buff.guard+buff.evade+buff.accuracy+2*buff.power+
          (rank.reach>1?8:0)+(u.hero?5:0)+(d.kind==='air'?10:0)
        if(value>score){
          score=value
          choice={kind:'transport',id:u.id,op:d.kind,dock}
        }
      }
    }
    return choice
  }

  const boat='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 15h20l-4 5H6zM11 3v12M11 3L4 12h7M14 5l5 7h-5z"/></svg>'
  function transportPanel({s,selected:u,icon,T,L,btn}){
    const docks=M.mapOf(s).docks
    if(!docks?.length)return ''
    const t=u?.transport
    const port=travelMode(s,u)
    const status=port?L(hulls[port].mode):T('地面','Grounded')
    const who=u?L(M.stats(u).name)+' · '+L(M.roles[M.formation(u)])+' · '+status:T('请先选中部队','Select a unit first')
    const controls=[]
    if(t?.air!==undefined){
      const op=t.airborne?'land':'launch'
      const why=unavailable(s,u,op)
      controls.push(btn('transport:'+op,icon('sky')+L(messages[op])+' · 1 MP','',!!why))
      if(why)controls.push('<small>'+L(why)+'</small>')
    }
    // Generated maps may have several identical docks per realm. Show the
    // offer once, but keep each location available for map navigation.
    const offers=new Map()
    for(const [i,d] of docks.entries()){
      if(s.fog&&!M.explored(s,d))continue
      const key=JSON.stringify([d.kind,price(s,d),d.buffs])
      if(!offers.has(key))offers.set(key,[])
      offers.get(key).push({d,i,dist:u?M.distance(d,u):Infinity,why:unavailable(s,u,d.kind,d)})
    }
    const groups=[...offers.values()].map(rows=>rows.sort((a,b)=>Number(!!a.why)-Number(!!b.why)||a.dist-b.dist))
    const cards=groups.sort((a,b)=>a[0].dist-b[0].dist).map(rows=>{
      const {d,i,dist,why}=rows[0]
      const model=hulls[d.kind],owned=t?.[d.kind]!==undefined
      const equipped=owned&&rows.some(row=>row.i===t[d.kind])
      const locate=rows.map(({d,i})=>{
        const layer=T(['地表','地下','天空'],['Surface','Depths','Sky'])[d.z??0]
        return btn('transport:locate:'+i,icon('target')+layer+' '+(d.x+1)+', '+(d.y+1))
      }).join('')
      const fee=Object.entries(price(s,d)).map(([key,n])=>{
        const held=stock(s,{side:0},key)
        const title=key==='gold'?T('金币','Gold'):L(M.ecoResourceNames[key])
        return `<span class="${held<n?'short':''}">${title} ${held}/${n}</span>`
      }).join('')
      const terms=u?Object.entries(modifiers(d,u)).filter(([,v])=>v).map(([k,v])=>
        `<span class="${v<0?'short':''}">${L(stats[k])} ${v>0?'+':''}${v}${k==='power'?'':'%'}</span>`).join(''):''
      const ship=d.kind==='ship'
      const where=ship?T('水上','On water'):T('浮空','Aloft')
      const brief=ship?
        T('入水自动登船，水上每格 1 移动，可停深水。上岸自动收舟，不能渡熔岩。','Board automatically on water for 1 MP per hex. Stop in deep water, pack up on land. Cannot cross lava.'):
        T('浮空每格 1 移动。可悬停水面，山峰及熔岩只能飞越。敌方弓击对你 +12%。','Fly for 1 MP per hex. Hover on water, cross peaks and lava without stopping. Enemy bows deal +12% damage.')
      const buy=btn('transport:'+d.kind+':'+i,L(model.buy)+' · 1 MP','gold',!!why)
      return `<section class="dock-offer ${d.kind}">
        <div class="dock-name"><b>${ship?boat:icon('sky')} ${L(model.title)}</b>${rows.length===1?locate:''}</div>
        ${rows.length>1?`<div class="dock-locations">${locate}</div>`:''}
        <small>${brief}</small>
        ${terms&&(!owned||equipped)?`<div class="dock-line"><b>${where}</b>${terms}</div>`:''}
        ${owned?`<b>${equipped?icon('check')+T(' 已配备',' Equipped'):T('已在其他坞点配备','Equipped elsewhere')}</b>`:
          `<div class="dock-line"><b>${T('库存 / 所需','Stock / cost')}</b>${fee}</div>
           ${dist<=1&&u?.side===0?buy:''}${why?'<small>'+L(why)+'</small>':''}`}
      </section>`
    }).join('')
    return `<div class="dock-panel"><h3>${T('水陆空行军','Travel')}</h3><b>${who}</b>
      ${controls.join('')}
      <small>${T('本章每队各限一件。选择己方部队，移到坞上或邻格。造船、购骑及升降各耗 1 移动。舟上与浮空时以对应加成替代地形攻防。','One of each per unit this chapter. Visit a dock or an adjacent hex. Build, buy, take off or land for 1 MP each. Vessel and flight modifiers replace terrain bonuses while active.')}</small>
      ${cards}</div>`
  }
  function transportClick(ui,value){
    const [cmd,op,n]=value.split(':')
    if(cmd!=='transport')return false
    if(op==='locate'){
      const d=M.mapOf(ui.s).docks?.[+n]
      if(d&&(!ui.s.fog||M.explored(ui.s,d)))ui.locate(d)
    }else if(ui.selected?.side===0&&!ui.s.side){
      ui.act({kind:'transport',op,id:ui.selected.id,...(n===undefined?{}:{dock:+n})})
    }
    return true
  }
  Object.assign(M,{validDocks,validTransport,travelMode,travelBuff,travelBase,travelTerrain,travelTactics,
    travelRoute,travelReady,transportAct,transportAI,skiffReserve,transportPanel,transportClick})
})()
