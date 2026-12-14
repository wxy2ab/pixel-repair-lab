// One field guide for terrain warnings, transport and contested sites.
;(() => {
  'use strict'
  const M=globalThis.MV
  const names={ship:{zh:'船坞',en:'Shipyard'},air:{zh:'飞行坞',en:'Aerie'}}
  const colors={ship:'#6fe3fe',air:'#ffd97a',house:'#ff9953',harvest:'#a8e878',bastion:'#ffbc77',spring:'#a89fff'}
  function worldMarkers(s){
    const map=M.mapOf(s)
    const list=(map.docks??[]).map(p=>({...p,name:names[p.kind],tab:'travel'}))
    if(s.domains)for(const p of M.domainMarkers(s))list.push({...p,tab:'land'})
    if(s.shifts)map.terrainEvents.forEach((e,i)=>{
      if(e.enter)list.push({...e.enter,name:e.name,kind:'house',tab:'events',done:s.shifts.fired.includes(i)})
    })
    return list.filter(p=>!s.fog||M.explored(s,p)).map(p=>({...p,color:M.colors[p.side]??colors[p.kind]}))
  }
  const worldAt=(s,p)=>worldMarkers(s).find(q=>!M.distance(q,p))
  function worldGuide(ui,tab){
    const {s,selected:u,T,L,icon,box,btn,dialog}=ui
    const map=M.mapOf(s)
    const tabs=[]
    if(map.docks?.length)tabs.push(['travel','sky',T('舟与飞骑','Travel')])
    if(s.domains)tabs.push(['land','home',T('领地','Domains')])
    if(s.shifts)tabs.push(['events','turn',T('地貌事件','Events')])
    if(!tabs.length)return
    const closeBy=u&&worldAt(s,u)
    const active=tabs.find(t=>t[0]===(tab||closeBy?.tab))?.[0]??tabs[0][0]
    function events(){
      const tile=T({r:'道路',f:'森林',m:'岩壁',h:'高地',b:'桥梁',w:'水域',c:'城墙','.':'平地'},
        {r:'Road',f:'Woods',m:'Peak',h:'Hill',b:'Bridge',w:'Water',c:'Wall','.':'Plain'})
      const changes=map.terrainEvents.map((e,i)=>{
        const done=s.shifts.fired.includes(i)
        const label=e.enter?T({lord:'领主',ally:'我方任一队',hero:'我方英雄或领主'},{lord:'Lord',ally:'Any ally',hero:'Hero or lord'})[e.by]+T('进入小屋并停下',' stops at the house'):
          T('第 '+e.round+' 回合开始','Start of round '+e.round)
        const find=(p,j,title)=>{
          if(s.fog&&!M.explored(s,p))return ''
          const plane=T(['','地下','天空'],['','Depths ','Sky '])[p.z??0]
          const delayed=done&&s.shifts.waiting.includes(M.villageKey(p))?T(' · 待撤离',' · Occupied'):''
          return btn('lookEvent:'+i+':'+j,icon('target')+plane+title+' · '+(p.x+1)+','+(p.y+1)+delayed)
        }
        return `<article class="seismic ${done?'past':''}"><b>${L(e.name)}</b>
          <strong>${done?icon('check')+T('已触发','Occurred'):label}</strong>
          <p>${L(e.message)}</p><div>${e.enter?find(e.enter,-1,T('小屋','House')):''}
          ${e.changes.map((p,j)=>find(p,j,p.z===1&&p.tile==='w'?T('熔岩','Lava'):tile[p.tile])).join('')}</div></article>`
      })
      return `<p>${T('点击坐标定位。橙色虚线预告变化位置。若新地形不能落脚，原有驻军离开后才会塌落。','Tap coordinates to locate a hex. Orange outlines mark changes. Occupied ground gives way after the unit leaves.')}</p>${changes.join('')}`
    }
    const hidden=s.fog&&(active==='events'?map.terrainEvents.flatMap(e=>[e.enter,...e.changes]).filter(Boolean):
      active==='travel'?map.docks:map.sanctums).some(p=>!M.explored(s,p))
    box('world',T('战场地标','Field guide'),`<nav class="world-tabs">${tabs.map(([key,symbol,title])=>
      btn('world:'+key,icon(symbol)+title,key===active?'chosen':'')).join('')}</nav>${hidden?'<p class="fog-note">'+T('部分地点仍在雾中，探索后显示位置。','Explore the mist to locate undiscovered sites.')+'</p>':''}${
      active==='events'?events():active==='travel'?M.transportPanel(ui):M.domainPanel(ui)}`)
    if(active==='land')M.paintDomains?.(dialog)
    dialog.scrollTop=0
  }
  function worldStrip({s,T},u){
    const mode=M.travelMode(s,u)
    const status=mode==='ship'?T('乘船','Aboard'):mode==='air'?T('浮空','Aloft'):
      u.transport?.air!==undefined?T('可起飞','Mount ready'):u.transport?.ship!==undefined?T('随军折舟','Skiff ready'):''
    const domain=s.domains?M.domainSummary(s,u,T):''
    const here=worldAt(s,u)
    const places=(M.mapOf(s).docks??[]).filter(p=>M.distance(p,u)<=1)
    const message=[status,domain,places.length&&!u.side&&!u.acted?T('可查看坞点','Inspect docks'):here?.name?.[T('zh','en')]].filter(Boolean).join(' · ')
    return message?`<button class="world-status" data-do="world:${status||places.length?'travel':here?.tab??'land'}">${message} ›</button>`:''
  }
  // Small heraldic signs use different silhouettes as well as colors at low zoom.
  function worldToken(c,{x,y},p,taken){
    c.save()
    c.translate(x+(taken?29:0),y-(taken?32:5))
    if(taken)c.scale(.65,.65)
    const color=p.done?'#b1c4c7':p.color
    c.fillStyle='#0b1426cc';c.beginPath();c.ellipse(0,15,25,9,0,0,Math.PI*2);c.fill()
    c.strokeStyle=color;c.lineWidth=2.5;c.stroke()
    c.imageSmoothingEnabled=false
    if(p.tab==='land'&&M.buildingArt)c.drawImage(M.buildingArt(p.kind,p.level,p.branch),-32,-42,64,64)
    else c.drawImage(M.stamp(p.kind),-27,-32,54,54)
    if(p.kind==='house'){
      const mark=p.done?'✓':'!'
      c.font='bold 24px Georgia';c.textAlign='center';c.lineJoin='round'
      c.fillStyle=p.done?'#befade':'#ffda72';c.strokeStyle='#25190d';c.lineWidth=5
      c.strokeText(mark,17,-14);c.fillText(mark,17,-14)
    }
    if(p.level)for(let i=0;i<p.level;i++){
      const x=8*i-4*(p.level-1)-2.5
      c.fillStyle='#191a2c';c.fillRect(x-1.5,15,8,8)
      c.fillStyle='#ffe8af';c.fillRect(x,16.5,5,5)
    }
    c.restore()
  }
  function drawMount(c,mode){
    c.save();c.lineJoin='round';c.lineWidth=2.4;c.strokeStyle='#192431'
    if(mode==='ship'){
      const hull=new Path2D('M-33 6L-16 13L18 13L33 5L24 20L-20 20Z')
      c.fillStyle='#a16534';c.fill(hull);c.stroke(hull)
      c.strokeStyle='#f0d093';c.beginPath();c.moveTo(-30,9);c.lineTo(-13,15);c.lineTo(20,15);c.lineTo(29,9);c.stroke()
      c.strokeStyle='#64ebff';c.stroke(new Path2D('M-30 22Q-23 18 -15 22T0 22T15 22T30 22'))
    }else{
      const wing=new Path2D('M4 2L15 -12L41 -31L36 -16L29 -11L34 -12L29 -4L19 2L23 4L8 9Z')
      for(const k of [1,-1]){
        c.save();c.scale(k,1);c.fillStyle='#f0dde0';c.fill(wing);c.stroke(wing)
        c.strokeStyle='#bc8d54';c.stroke(new Path2D('M12 1L32 -18M15 2L28 -9'));c.restore()
      }
    }
    c.restore()
  }
  Object.assign(M,{worldMarkers,worldAt,worldGuide,worldStrip,worldToken,drawMount})
})()
