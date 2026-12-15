// Duskborn multiplayer. Vigil holds a ring of archers and Sentinels.
// Night deploys a larger flying wing towards a single visible objective
// or a public starting keep. Thin forces regroup in daylight.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,economy:E}=M
  const {near,build,move,item,act}=M.v11Orders
  const works=[['market'],['academy'],['market',2],['capital',2],['mill'],
    ['capital',3],['market',3],['heritage'],['mill',2,2],['quarry'],['forge'],
    ['capital',4],['market',4],['mill',4,2],['heritage',2],['sanctum',3]]
  function muster(c,live,k){
    const {s,chief,range,line,foes,threats,map}=c
    if(map.limit-s.round<6||s.round>14)return
    const urgent=threats.length>=2||near(chief,foes)<7
    if(urgent){
      if(!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
      if(range.get(chief).hp-chief.hp>=10&&M.usable(s,chief,'potion'))return item(chief,'potion')
      const p=s.commands[0]
      if(!p.used&&p.points>=2)return {kind:'order',id:chief.id,order:'ward'}
    }
    if(!M.townBlocked(s,'build')&&(!map.rules.city||s.round<10)){
      if(urgent){
        const armor=act('train','vigor',{id:chief.id})
        if(E.quote(s,armor))return armor
        const cloak=act('craft','cloak')
        if(!chief.gear&&E.quote(s,cloak))return cloak
      }
      // A poor start has enough gems for the academy but cannot fund
      // both the academy and the market before the first income tick.
      if(!E.has(s,0,'academy')&&M.ecoStock(s).gem<=2){
        const a=act('build','academy')
        if(E.quote(s,a))return a
      }
      for(const [type,n=1,branch=1] of works){
        const a=build(s,type,n,branch)
        if(a&&a.op!=='buy'&&a.op!=='sell')return a
      }
    }
    if(line.length>=16||s.gold[0]<14)return
    const cells=M.recruitCells(live)
    if(!cells.length)return
    const count=type=>line.filter(u=>u.type===type).length
    const n=count('archer'),owls=count('wispwing')
    const guard=!k&&n>=3&&!count('gravepike')&&threats.length
    const needOwl=k?n>=2&&owls<n:n>=4&&owls<n/3
    const choices=[guard&&'gravepike',needOwl&&'wispwing','archer']
    const available=M.recruitTypes(s)
    const type=choices.find(t=>t&&available.includes(t)&&M.stats(M.twilightUnit(s,{type:t,side:0})).cost<=s.gold[0])
    if(!type)return
    const goal=threats[0]??c.ranked[0].goal??chief
    cells.sort((a,b)=>d(a,goal)-d(b,goal))
    return {kind:'recruit',type,...cells[0]}
  }
  function hold(c,live,u,k){
    const {s,range,map,foes,chief,ranked}=c
    const r=range.get(u)
    const melee=r.reach===1
    const focus=ranked[0].goal
    const forward=k&&focus&&u.type!=='priest'
    const radius=forward?7:melee?4:3
    let best=-Infinity,step
    for(const p of [u,...M.moves(live,u.id,true)]){
      const dist=d(p,chief)
      if(p!==u&&(dist>radius+1||dist<=1))continue
      const known=!s.fog||M.explored(s,p)
      const cover=known?M.terrainInfo(s,p.x,p.y,u,0,r).defense:0
      const village=known&&map.tiles[p.y][p.x]==='v'&&s.villages[M.villageKey(p)]!==0
      const cache=known&&s.eco.caches.some(t=>!d(t,p))
      const risk=foes.reduce((n,v)=>n+Number(d(v,p)<=range.get(v).mp+range.get(v).reach),0)
      const score=cover*.12+(village?24:cache?9:0)-risk*(melee?3:7)-Math.abs(radius-dist)*2+
        (forward?d(u,focus)-d(p,focus):0)+(p===u?1:0)-(dist<=1?12:0)
      if(score>best){best=score;step=p}
    }
    if(step!==u)return move(u,step)
  }
  function plan(s,k,search){
    const base=k?M.v12Fronts(s,0,search):M.v12Triad(s,1,search)
    const round=s.round
    let budget=50,buy=true
    const placed=new Set()
    function next(live=s){
      if(live.phase!=='playing'||live.side||live.round!==round)return null
      if(--budget<0)return base.next(live)
      const c=M.v7Context(M.v4Visible(live))
      if(buy){
        const a=muster(c,live,k)
        if(a)return a
        buy=false
      }
      const {line,range,chief,foes,threats}=c
      const defend=round<=(k?5:6)||(round<=15&&line.length<10&&M.time(c.s)<2)
      if(!defend)return base.next(live)
      if(threats.length){
        const a=M.v12Orders.repel(live,c)
        if(a)return a
      }
      // Keep attacks that can be made immediately. Steering a blind
      // march out of the garrison is deferred until there are reserves.
      for(let j=0;j<line.length+1;j++){
        const a=base.next(live)
        if(a?.kind!=='move')return a
        const u=line.find(t=>t.id===a.id)
        if(!u||near(a,foes)<=range.get(u).reach&&d(a,chief)<=9)return a
        if(placed.has(u.id))continue
        placed.add(u.id)
        const step=hold(c,live,u,k)
        if(step)return step
      }
      return {kind:'end'}
    }
    return {...base,next}
  }
  M.v12Dusk=function(s,k,search=true,running){
    if(running&&!running())return Promise.resolve(null)
    if(k!==0&&k!==1)throw Error('Unknown Duskborn plan')
    const t=plan(s,k,search)
    return running?Promise.resolve(running()?t:null):t
  }
})()
