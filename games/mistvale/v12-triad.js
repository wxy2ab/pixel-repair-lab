// Three-way elimination. Plan 0 contests a local perimeter before advancing.
// Plan 1 waits for contact between close rivals and saves fire for stragglers.
;(()=>{
  'use strict'
  const M=globalThis.MV,{economy:E,distance:d}=M
  const {near,move,build,act}=M.v11Orders
  const {volley,repel}=M.v12Orders
  const works=[['academy'],['market'],['market',2],['capital',2],['mill'],
    ['capital',3],['market',3],['mill',3,2],['quarry'],['forge'],['capital',4],
    ['market',4],['mill',4,2],['sanctum',3],['academy',2],['forge',2]]
  const direct=(s,a)=>E.quote(s,a)?a:null
  const ready=u=>!u.guard&&!u.acted
  function stock(c){
    const {s,map,threats}=c,r=map.rules
    if(!r.city||M.townBlocked(s,'actions'))return
    const left=map.limit-s.round,owned=M.ecoCount(s,0)
    const stage=M.projectLevel(s,0),pending=r.project!=='off'&&stage<3
    if(!pending&&owned>=r.buildings)return
    if(left>10&&(s.round<14||threats.length>1))return
    const path=s.eco.projects?.[0]?.type??(r.project==='either'?'trade':r.project)
    if(pending&&E.projectReady(s,0,path,stage)){
      const q=direct(s,act('project',path))
      if(q)return q
      const {cost}=M.projects[path].stages[stage],bank=M.ecoStock(s,0)
      const missing=Object.keys(bank).filter(k=>cost[k]>bank[k])
      if(missing.length&&!M.townBlocked(s,'trade')){
        for(const type of missing)for(const amount of [5,3,1]){
          if(amount>cost[type]-bank[type]+1)continue
          const a=direct(s,act('buy',type,{amount}))
          if(a)return a
        }
      }
    }
    if(owned<r.buildings||pending&&owned<4){
      for(const [type] of works){
        if(type==='capital')continue
        const a=direct(s,act('build',type))
        if(a)return a
      }
    }
  }
  // Only approach sites we can see. Leave several adjacent castle cells
  // free to recruit, and avoid exposing the garrison to a second front.
  function perimeter(c,live,moved){
    const {s,chief,map,line,foes,range}=c
    const face=map.spawns.filter(v=>v.side&&v.type==='leader')
    for(const u of line){
      if(!ready(u)||!u.mp||moved.has(u.id))continue
      moved.add(u.id)
      const start=d(u,chief)
      let best=0,step
      for(const p of M.moves(live,u.id,true)){
        const radius=d(p,chief)
        if(radius>5||radius<=1)continue
        const seen=!s.fog||M.explored(s,p)
        const village=seen&&map.tiles[p.y][p.x]==='v'&&s.villages[M.villageKey(p)]!==0
        const resource=seen&&map.economy.sources.some((q,i)=>s.eco.owners[i]!==0&&!d(q,p))
        const cache=seen&&s.eco.caches.some(q=>!d(q,p))
        const reach=foes.filter(v=>d(v,p)<=range.get(v).mp+range.get(v).reach).length
        const score=(village?22:resource?9:cache?6:0)+(start<=1?6:start>5?9:-4)+
          (near(u,face)-near(p,face))*.5-2*Math.abs(radius-3)-5*reach
        if(score>best){step=p;best=score}
      }
      if(step)return move(u,step)
    }
  }
  function artillery(c,live){
    // Under elimination rules reserve enough shots to clear a nearby
    // raider instead of shooting only the opposing commanders.
    const {line,range,chief,foes}=c
    const kills=foes.filter(v=>v.type==='leader'||v.hp<21||d(chief,v)<=6)
    let high=0,shot
    for(const v of kills){
      const gap=d(chief,v),r=range.get(v)
      const intruder=gap<=r.reach+r.mp&&v.type!=='leader'
      const readyLine=line.filter(u=>ready(u)&&d(u,v)<=range.get(u).reach+u.mp)
      if(!readyLine.length)continue
      const score=(v.type==='leader'?80:0)+(intruder?100:0)+r.reach*7+Math.min(3,readyLine.length)*15-v.hp
      if(score<=high)continue
      const a=volley({...c,ranked:[{lord:v}]},live)
      if(a){high=score;shot=a}
    }
    return shot
  }
  function sweep(c,live,moved){
    const {s,line,foes,ranked}=c
    if(!s.fog||foes.length||ranked.some(a=>a.goal))return
    const goals=M.scoutGoals(s)
    if(!goals.length)return
    // Different scouts receive different sectors. Prefer a short path into
    // darkness, provided another ally is not already covering that sector.
    for(const u of line.filter(u=>ready(u)&&u.mp&&!moved.has(u.id)).sort((a,b)=>b.mp-a.mp)){
      moved.add(u.id)
      const others=line.filter(v=>u!==v)
      let best=0,pick
      for(const p of M.moves(live,u.id,true)){
        if(M.explored(s,p)&&d(u,p)<2)continue
        const score=Math.min(8,near(p,others))*.55+(M.explored(s,p)?0:4)-near(p,goals)+d(u,p)*.2
        if(score>best){pick=p;best=score}
      }
      if(pick)return move(u,pick)
    }
  }
  function wrap(s,k,base){
    if(!base)return null
    const round=s.round,map=M.mapOf(s),moved=new Set()
    const posts=map.spawns.filter(p=>p.type==='leader')
    const gap=near(posts.find(p=>!p.side),posts.filter(p=>p.side))
    const hold=k?gap<=24&&round<=4:round<=3
    let budget=28
    function next(live=s){
      if(live.phase!=='playing'||live.side||live.round!==round)return null
      if(--budget<0)return base.next(live)
      const c=M.v7Context(M.v4Visible(live))
      const {foes,threats}=c
      const civil=stock(c)
      if(civil)return civil
      // A poor opening spends the initial gems on the academy. Its income
      // then pays for the market without using a separate purchase action.
      if(k&&map.rules.richness===1&&round<=2&&!M.townBlocked(live,'build')){
        for(const [type,n=1,b] of works){
          const a=build(c.s,type,n,b)
          if(a&&a.op!=='buy'&&a.op!=='sell')return a
        }
      }
      if(threats.length&&(!k||threats.length>=2)){
        const a=repel(live,c)
        if(a)return a
      }
      if(foes.length&&(!k||!c.ranked.some(a=>a.goal)||round>=map.limit-7)){
        const a=artillery(c,live)
        if(a)return a
      }
      if(round>=10){
        const step=sweep(c,live,moved)
        if(step)return step
      }
      const a=base.next(live)
      if(a?.kind==='move'&&hold&&!threats.length){
        return perimeter(c,live,moved)||{kind:'end'}
      }
      return a
    }
    return {next,samples:base.samples,commands:base.commands}
  }
  M.v12Triad=function(s,k,search=true,running){
    if(running&&!running())return Promise.resolve(null)
    if(k!==0&&k!==1)throw Error('Unknown triad plan')
    // Both plans issue deterministic orders. The search option is shared
    // with the other league drivers and does not start a second simulation.
    const t=M.v12Fortress(s,k?0:2)
    return running?Promise.resolve(t).then(driver=>running()?wrap(s,k,driver):null):wrap(s,k,t)
  }
})()
