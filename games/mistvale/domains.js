// Only ownership and the chosen upgrade path are saved. Coverage, combat
// modifiers and linked production are recomputed from the live battlefield.
;(() => {
  'use strict'
  const M = globalThis.MV ??= {}
  const text = (zh,en) => ({zh,en})
  const tier = (zh,en,cost,effects) => ({name:text(zh,en),cost,effects})
  const plans = {
    harvest:{
      base:tier('丰饶灵树','Tree of Plenty',{}, {wood:1,village:1}),
      paths:[
        [tier('林间驿道','Forest trail',{gold:5,wood:3,stone:2},{trail:true}),
          tier('巡林者之路','Ranger road',{gold:9,wood:5,metal:2,gem:1},{trail:true,accuracy:8})],
        [tier('沃土根网','Living roots',{gold:6,stone:3,crystal:1},{source:1}),
          tier('地脉之心','Heartwood',{gold:10,stone:5,metal:2,crystal:2},{source:2})],
      ],
    },
    bastion:{
      base:tier('守望烽塔','Watchfire',{}, {guard:8}),
      paths:[
        [tier('猎手旗','Hunter banner',{gold:6,wood:3,metal:2},{advantage:12}),
          tier('破阵战旗','Vanguard banner',{gold:10,metal:4,gem:2},{advantage:20,accuracy:6})],
        [tier('石盾营','Stone ward',{gold:5,stone:4,metal:1},{guard:15}),
          tier('回声壁垒','Echo rampart',{gold:10,stone:6,crystal:2},{guard:20,retaliation:12})],
      ],
    },
    spring:{
      base:tier('星泉','Starlit spring',{}, {recovery:1}),
      paths:[
        [tier('聚星池','Star pool',{gold:6,gem:2,crystal:1},{power:2}),
          tier('星海圣所','Astral sanctuary',{gold:10,gem:3,crystal:3},{power:4})],
        [tier('凝晶泉','Crystal spring',{gold:5,wood:3,gem:1},{crystal:1}),
          tier('明镜星湖','Mirror lake',{gold:10,stone:4,metal:2,gem:2},{crystal:2,accuracy:8})],
      ],
    },
  }
  const radius = state => 3+(state?.level??1)
  const plots = s => M.mapOf(s).sanctums
  const rank = (plan,state) => state?.branch ? plan.paths[state.branch-1][state.level-2] : plan.base
  const inside = (p,site,state) => M.distance(p,site)<=radius(state)
  const neutral = Object.freeze({damage:0,guard:0,accuracy:0,trail:false,power:0,recovery:0,advantage:0,retaliation:0})
  function initDomains(s){
    if(plots(s)?.length)s.domains=plots(s).map(()=>null)
  }
  function validDomains(s){
    if(s.domains===undefined)return true
    const sites=plots(s)
    return !!s.eco&&!!sites?.length&&Array.isArray(s.domains)&&s.domains.length===sites.length&&
      sites.every((site,i)=>{
        const d=s.domains[i]
        return Object.hasOwn(plans,site.kind)&&(d===null||!!d&&Object.keys(d).length===3&&
          Number.isInteger(d.side)&&d.side>=0&&d.side<s.gold.length&&
          (d.level===1?d.branch===0:[2,3].includes(d.level)&&[1,2].includes(d.branch)))
      })
  }
  function domainMarkers(s){
    if(!s.domains)return []
    return plots(s).map((site,index)=>{
      const d=s.domains[index],active=!!d&&!M.defeated?.(s,d.side)
      return {...site,z:site.z??0,index,active,side:active?d.side:-1,level:active?d.level:0,branch:active?d.branch:0,
        radius:radius(active&&d),name:rank(plans[site.kind],active&&d).name}
    })
  }
  function notify(s,index,events,id){
    const p=domainMarkers(s)[index]
    const verb=p.level===1?text('占领','Captured'):text('进化','Evolved')
    const who=M.armyNames?.[s.side]??(s.side?text('敌军','Rival'):text('我军','Allies'))
    events.push({kind:'objective',op:'domain',index,level:p.level,id,side:s.side,
      message:text(who.zh+verb.zh+p.name.zh+' · 范围 '+p.radius+' 格',
        who.en+' · '+verb.en+' '+p.name.en+' · Radius '+p.radius)})
  }
  function domainArrive(s,u,events){
    if(!u.hp||u.wild!==undefined)return
    const index=plots(s).findIndex(p=>!M.distance(u,p))
    if(index<0||s.domains[index]?.side===u.side)return
    s.domains[index]={side:u.side,level:1,branch:0}
    u.mp=0
    notify(s,index,events,u.id)
  }
  function upgrades(s,index){
    const d=s.domains[index],site=plots(s)[index]
    if(!d||d.side!==s.side||d.level===3)return []
    const plan=plans[site.kind],level=d.level+1
    const builder=s.units.find(u=>u.side===s.side&&M.distance(u,site)<=1)
    const stock=M.ecoStock(s)
    return (d.branch?[d.branch]:[1,2]).map(branch=>{
      const next=rank(plan,{branch,level})
      const poor=Object.entries(next.cost).some(([k,n])=>(k==='gold'?s.gold[s.side]:stock[k])<n)
      const reason=!builder?text('派友军到一格内','Bring an ally within 1 hex'):
        M.townBlocked(s,'build')?text('本轮建设已满','Build limit reached'):
        poor?text('资源不足','Need supplies'):null
      return {...next,reason,builder,action:{kind:'domain',index,branch,level}}
    })
  }
  function domainAct(s,a,events){
    if(!s.domains||s.phase!=='playing'||!Number.isInteger(a.index)||!s.domains[a.index])return false
    const order=upgrades(s,a.index).find(o=>o.action.branch===a.branch&&o.action.level===a.level)
    if(!order||order.reason)return false
    M.recordTown(s,'build')
    for(const [k,n] of Object.entries(order.cost)){
      if(k==='gold')s.gold[s.side]-=n
      else M.ecoStock(s)[k]-=n
    }
    Object.assign(s.domains[a.index],{level:a.level,branch:a.branch})
    notify(s,a.index,events,order.builder.id)
    return true
  }

  // Range checks use the proposed location so movement costs and combat
  // previews agree with the action. Overlapping fields take the best per stat.
  function domainBuff(s,u){
    if(!s?.domains||!u||u.side<0)return neutral
    const sites=plots(s)
    let buffs
    for(let i=0;i<sites.length;i++){
      const d=s.domains[i]
      if(!d||d.side!==u.side||!inside(u,sites[i],d))continue
      const plan=plans[sites[i].kind]
      buffs??={...neutral}
      const effects=rank(plan,d).effects
      for(const stat in buffs){
        const value=effects[stat]??plan.base.effects[stat]
        if(value&&(!buffs[stat]||value>buffs[stat]))buffs[stat]=value
      }
    }
    if(buffs&&s.round%2)buffs.recovery=0
    return buffs??neutral
  }
  function domainTactics({s,unit,target,counter,retaliation},add){
    const off=domainBuff(s,unit),def=domainBuff(s,target)
    if(def.guard)add(text('烽塔守望','Watchfire cover'),-def.guard)
    if(off.accuracy)add(text('领域指引','Field guidance'),off.accuracy,'accuracy')
    if(off.advantage&&counter>0)add(text('猎手战旗','Hunter banner'),off.advantage)
    if(off.retaliation&&retaliation)add(text('壁垒反击','Echo riposte'),off.retaliation)
  }
  function domainProduction(s,side,result){
    if(!s.domains)return
    const map=M.mapOf(s), network=new Map()
    // Each village or mine pays at most once even under several canopies.
    for(const [i,d] of s.domains.entries()){
      if(d?.side!==side)continue
      const p=map.sanctums[i],plan=plans[p.kind],bonus=rank(plan,d).effects
      if(bonus.crystal)result.crystal+=bonus.crystal
      if(p.kind!=='harvest')continue
      result.wood+=plan.base.effects.wood
      for(const v of map.economy.villages){
        if(s.villages[M.villageKey(v)]===side&&inside(v,p,d))network.set(v,plan.base.effects.village)
      }
      if(!bonus.source)continue
      for(const [j,node] of map.economy.sources.entries()){
        if(s.eco.owners[j]!==side||!inside(node,p,d))continue
        const amount=M.fortLevel(s,node)?bonus.source:1
        network.set(node,Math.max(network.get(node)??0,amount))
      }
    }
    for(const [p,n] of network)result[p.type??'gold']+=n
  }
  function domainAI(s){
    if(!s.domains||s.phase!=='playing')return
    const side=s.side,sites=plots(s)
    const ready=s.units.filter(u=>u.side===side&&!u.acted&&!u.guard&&u.mp&&u.type!=='leader')
    // Use an idle field unit for captures. Never divert a courier or interrupt
    // a scripted defence, and avoid leading a damaged unit under hostile fire.
    for(const [index,site] of sites.entries()){
      if(!side&&s.fog&&!M.explored(s,site))continue
      const d=s.domains[index]
      if(d?.side===side){
        if(d.level===3||s.gold[side]<15)continue
        const options=upgrades(s,index).filter(o=>!o.reason&&s.gold[side]-o.cost.gold>=10)
        if(!options.length)continue
        const near=s.units.filter(u=>u.side===side&&inside(u,site,d))
        const prefer=site.kind==='harvest'?M.mapOf(s).economy.sources.some((p,j)=>
          s.eco.owners[j]===side&&M.distance(site,p)<=5):
          site.kind==='spring'?!near.some(u=>M.abilities?.(u).length):near.some(u=>u.hp<M.stats(u).hp/2)
        return (options.find(o=>o.action.branch===(prefer?2:1))??options[0]).action
      }
      if(s.units.some(u=>!M.distance(u,site)))continue
      const threats=s.units.filter(v=>v.side!==side&&M.inReach(s,v,site))
      for(const u of ready){
        if(M.distance(u,site)>u.mp||M.missionReserved?.(s,u)||M.operationReserved?.(s,u)||
            M.targets(s,u.id).length||threats.length>1||threats.length&&u.hp<M.stats(u).hp*.7)continue
        if(M.moves(s,u.id,true).some(p=>!M.distance(p,site)))
          return {kind:'move',id:u.id,x:site.x,y:site.y,z:site.z??0}
      }
    }
  }

  function bonusText(b,T){
    return [
      b.wood&&T('木材 +1','+1 wood'), b.village&&T('每座友村金币 +1','+1 gold per friendly village'),
      b.source&&T('每个己方产地增产 1','+1 yield at each friendly source'),
      b.source===2&&T('有工事时改为 +2','+2 instead if fortified'),
      b.trail&&T('林地、山丘移动消耗 1','Woods and hills cost 1 MP'),
      b.crystal&&T('水晶 +'+b.crystal,'+'+b.crystal+' crystal'),
      b.guard&&T('普攻减伤 ','Strike protection ')+b.guard+'%',
      b.accuracy&&T('命中 +','Accuracy +')+b.accuracy,
      b.advantage&&T('克制普攻 +','Favorable strikes +')+b.advantage+'%',
      b.retaliation&&T('反击 +','Retaliation +')+b.retaliation+'%',
      b.recovery&&T('偶数轮技能点 +1','+1 SP on even rounds'),
      b.power&&T('技能威力 +','Skill power +')+b.power,
    ].filter(Boolean).join(' · ')
  }
  const domainSummary=(s,u,T)=>bonusText(domainBuff(s,u),T)
  const preview=(kind,level,branch)=>`<canvas class="domain-art" width="64" height="64" aria-hidden="true" data-kind="${kind}" data-level="${level}" data-branch="${branch}"></canvas>`
  function paintDomains(root){
    if(!M.buildingArt||!root?.querySelectorAll)return
    for(const canvas of root.querySelectorAll('canvas.domain-art')){
      const {kind,level,branch}=canvas.dataset
      const c=canvas.getContext('2d')
      c.clearRect(0,0,64,64)
      c.drawImage(M.buildingArt(kind,Number(level),Number(branch)),0,0)
    }
  }
  function domainPanel({s,T,L,btn,icon}){
    if(!s.domains)return ''
    const price=cost=>Object.entries(cost).map(([k,n])=>n+'&nbsp;'+(k==='gold'?T('金币','gold'):L(M.ecoResourceNames[k]))).join(' · ')
    const status=p=>p.side<0?T('中立','Neutral'):p.side===0?T('己方','Allied'):L(M.armyNames[p.side])
    const cards=domainMarkers(s).filter(p=>!s.fog||M.explored(s,p)).map(p=>{
      const plan=plans[p.kind],d=p.active&&s.domains[p.index],now=rank(plan,d)
      const place=T(['地表','地下','天空'][p.z],['Surface','Depths','Sky'][p.z])
      const headline='<b>'+L(p.name)+'</b> '+(d?'Lv.'+d.level+' · ':'')+status(p)
      const locate=btn('domain:locate:'+p.index,preview(p.kind,p.level,p.branch)+'<span>'+headline+
        '<small>'+place+' ('+(p.x+1)+', '+(p.y+1)+') · '+T('半径 ','Radius ')+p.radius+'</small></span>'+icon('target'),'domain-locate')
      const current=bonusText({...plan.base.effects,...now.effects},T)
      const nearby=q=>M.distance(p,q)<=p.radius
      const side=p.side<0?0:p.side
      const troops=s.units.filter(u=>u.side===side&&nearby(u)&&(!s.fog||M.explored(s,u))).length
      const eco=M.mapOf(s).economy
      const links=p.kind==='harvest'?' · '+T('村庄 ','Villages ')+
        eco.villages.filter(v=>s.villages[M.villageKey(v)]===side&&nearby(v)&&(!s.fog||M.explored(s,v))).length+
        ' · '+T('产地 ','Sources ')+eco.sources.filter((v,j)=>s.eco.owners[j]===side&&nearby(v)&&(!s.fog||M.explored(s,v))).length:''
      const coverage='<small>'+T(side?'范围内敌军 ':'范围内友军 ',side?'Rivals in range ':'Allies in range ')+troops+links+'</small>'
      const paths=p.level>1?'':'<details><summary>'+T('比较两条进化路线','Compare both paths')+'</summary>'+
        plan.paths.map((path,j)=>path.map((r,i)=>'<p>'+preview(p.kind,i+2,j+1)+
          '<span><b>Lv.'+(i+2)+' '+L(r.name)+'</b> · '+bonusText(r.effects,T)+
          '<small>'+price(r.cost)+'</small></span></p>').join('')).join('')+'</details>'
      const choices=p.side!==0?'':
        upgrades(s,p.index).map(o=>{
          const {level,branch}=o.action
          const end=level===2?' <span class="domain-next">→ Lv.3 '+L(plan.paths[branch-1][1].name)+'</span>':''
          const effects=bonusText(o.effects,T)
          return btn('domain:'+p.index+':'+branch+':'+level,preview(p.kind,level,branch)+
            '<b>Lv.'+level+' '+L(o.name)+end+'</b><span>'+effects+'</span><small>'+price(o.cost)+
            (o.reason?' · '+L(o.reason):'')+'</small>','domain-upgrade',!!o.reason||s.phase!=='playing')
        }).join('')
      return '<article data-domain="'+p.kind+'">'+locate+'<p>'+current+'</p>'+coverage+paths+choices+'</article>'
    })
    return '<section class="domain-list"><h3>'+T('中立建筑','Neutral landmarks')+'</h3><p>'+
      T('停在建筑上接管并用尽移动，易手回到一级。派友军到一格内进化，计入建设次数。二级选定路线。各级影响同层 4、5、6 格，同类增益取最高值。',
        'Land to claim and spend remaining movement. Capture resets the site to tier I. Bring an ally within one hex to upgrade. Each upgrade counts as a build. Choose a path at tier II. Range is 4, 5 or 6 on this layer. Only the strongest matching bonus applies.')+
      '</p>'+cards.join('')+'</section>'
  }
  function domainClick(ui,value){
    const [cmd,key,field,next]=value.split(':')
    if(cmd!=='domain'||!ui.s.domains)return false
    if(key==='locate'){
      const site=domainMarkers(ui.s)[Number(field)]
      if(site&&(!ui.s.fog||M.explored(ui.s,site)))ui.locate(site)
    }else ui.act({kind:'domain',index:Number(key),branch:Number(field),level:Number(next)})
    return true
  }
  Object.assign(M,{initDomains,validDomains,domainArrive,domainAct,domainProduction,domainBuff,
    domainTactics,domainAI,domainPanel,paintDomains,domainClick,domainSummary,domainMarkers})
})()
