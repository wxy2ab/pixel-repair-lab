// Turn-level observations. The teacher and the one-turn browser preview
// use independent common random numbers. Neither gets the game's actual rolls.
;(() => {
  'use strict'
  const M=globalThis.MV,{distance:d,villageKey:key}=M
  const sum=(a,fn)=>a.reduce((n,x)=>n+fn(x),0)
  const ratio=(a,b)=>a/Math.max(1,b)
  const n4=n=>Math.round(n*10000)/10000

  function describe(s){
    const map=M.mapOf(s),{goals,keep}=M.frontSites(map)
    const own=s.units.filter(u=>!u.side),foes=s.units.filter(u=>u.side)
    const home=own.find(u=>u.type==='leader'),king=foes.find(u=>u.type==='leader')
    const orders=goals.filter(p=>s.villages[key(p)]!==0)
    const progress=M.progress(s)
    const need=Math.max(0,progress.required-progress.current)
    const traffic=(team,p)=>p?sum(team,u=>{
      const reach=M.stats(u).reach,gap=d(u,p)
      return gap<=reach&&M.sight(s,u,p)?1:gap<=reach+M.stats(u).mp?.5:0
    }):0
    const turns=(team,p)=>p&&team.length?Math.min(...team.map(u=>Math.max(0,d(p,u)-M.stats(u).reach)/M.stats(u).mp)):5
    const delays=orders.map(p=>turns(own,p)).sort((a,b)=>a-b).slice(0,need)
    const hp=u=>u?u.hp/M.stats(u).hp:0
    const time=map.limit-s.round+1
    const shares=Object.values(s.villages)
    const pincer=u=>own.some(w=>u!==w&&d(w,u)<=2)
    const flank=p=>own.some(w=>d(p,w)<=1)
    const danger=traffic(foes,home),press=traffic(own,king)
    const w=own.length,h=foes.length
    const critical=sum(own,u=>Number(hp(u)<.48&&traffic(foes,u)>0))
    const threat=home?sum(foes,u=>{
      const r=M.stats(u),gap=d(home,u)
      if(gap>r.mp+r.reach)return 0
      const damage=Math.max(...r.attacks.map(k=>k.damage*k.strikes))
      return damage*(gap<=r.reach?1:.54)
    })/home.hp:3
    return [
      Number(s.phase==='won'),Number(s.phase==='lost'),w/6,h/6,
      sum(own,u=>u.hp)/260,sum(foes,u=>u.hp)/260,hp(home),hp(king),
      danger/5,press/5,Math.min(2,threat),Number(threat>1),
      home?sum(own,u=>Number(u!==home&&d(home,u)<=2))/4:0,
      turns(foes,home)/4,turns(own,king)/4,traffic(foes,keep)/5,
      ratio(sum(own,u=>Number(pincer(u))),w),critical/5,
      ratio(sum(own,u=>M.groundEvasion(map.tiles[u.y][u.x])),w*35),
      ratio(sum(own,u=>Number(M.stats(u).reach>=3&&map.tiles[u.y][u.x]==='h')),w),
      sum(own,u=>Number(M.stats(u).heal>0))/2,sum(foes,u=>Number(M.stats(u).heal>0))/2,
      sum(own,u=>Number(u.branch>0))/5,sum(foes,u=>Number(u.branch>0))/5,
      shares.filter(side=>!side).length/5,shares.filter(side=>side===1).length/5,
      ratio(progress.current,progress.required),need/5,
      sum(delays,t=>Math.min(3,t))/6,Math.max(...delays,0)/Math.max(1,time),
      goals.length?sum(goals,p=>Number(s.villages[key(p)]===0&&flank(p)))/goals.length:0,
      goals.length?sum(goals,p=>Number(s.villages[key(p)]===0&&traffic(foes,p)>0))/goals.length:0,
      sum(own,u=>Number(traffic(foes,u)>=1.5&&!pincer(u)))/5,
      sum(own,u=>Number(traffic(foes,u)>=1))/6,
      sum(foes,u=>Number(traffic(own,u)>=1))/6,
      home?d(home,keep)/map.w:1,
    ]
  }
  function preview(s,style,stream){
    const desc=Object.getOwnPropertyDescriptors(s)
    delete desc.seed
    delete desc.rng
    const view=structuredClone(Object.defineProperties({},desc))
    view.rng=view.seed=stream
    for(let i=0;view.phase==='playing'&&!view.side;i++){
      if(i>64||!M.act(view,M.frontAction(view,style)))throw Error('Invalid front preview')
    }
    return describe(view)
  }
  function frontOptions(s){
    if(s.side||s.phase!=='playing'||!M.mapOf(s).frontDrill)return []
    const map=M.mapOf(s),before=describe(s)
    const tasks=['commander','beacons','villages','hold'].map(k=>Number(map.mission===k))
    const left=map.limit-s.round+1
    const context=[...tasks,s.round/map.limit,1/left,map.w/17,map.h/12,
      sum(map.waves??[],wave=>wave.round>s.round&&wave.round<=s.round+2?wave.spawns.length:0)/3,
      before[2]-before[3],before[4]-before[5],before[6],before[7],before[10],before[26]]
    return M.frontStyles.map(style=>{
      // Independent from training rollouts. Applying a command to the game
      // is always left to the caller after the style has been selected.
      const a=preview(s,style,0x8a23df01)
      const b=preview(s,style,0x75dc20fe)
      const after=a.map((v,i)=>(v+b[i])*.5)
      const variation=[0,1,2,3,4,5,6,7,10,26].map(i=>Math.abs(a[i]-b[i]))
      const delta=[2,3,4,5,6,7,8,9,10,14,16,24,25,26,28,32].map(i=>after[i]-before[i])
      const x=[...M.frontStyles.map(k=>Number(k===style)),...context,...after,...delta,...variation]
      return {style,x:x.map(v=>n4(Math.min(3,Math.max(-3,v))))}
    })
  }
  Object.assign(M,{frontOptions})
})()
