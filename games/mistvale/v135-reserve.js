// Try to keep the second rank in action through the next enemy turn.
// A reclaimed item costs no town action. A purchase must leave enough
// material and a town slot when the capital needs emergency healing.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,economy:E}=M
  const {act,item,build}=M.v11Orders
  function refit(c,type){
    const {s,chief,line,range,foes,map,threats}=c
    if(!chief||!line.length)return
    const unit=type==='plate'?'drakeplate':type==='screen'?'cloak':'prism'
    const allow=u=>!u.gear||type==='plate'&&u.gear==='prism'
    const score=u=>{
      const r=range.get(u)
      const contact=foes.some(v=>d(u,v)<=r.reach+u.mp)
      const breach=foes.some(v=>v.type==='leader'&&d(u,v)<=r.reach+u.mp)
      return 15*breach+8*contact+3*!!u.branch+r.reach+Math.max(...r.attacks.map(w=>w.strikes))+u.hp/70
    }
    const waiting=line.filter(u=>!u.acted&&!u.guard&&allow(u))
    if(!waiting.length)return
    if(s.bag[unit]){
      const who=waiting.sort((a,b)=>score(b)-score(a))[0]
      if(M.usable(s,who,unit))return item(who,unit,'equip')
    }
    if(line.length<5||chief.hp+12<range.get(chief).hp||threats.length>=2||M.townBlocked(s,'actions')||
      map.limit-s.round<=1||s.gold[0]<14)return
    const count=line.filter(u=>u.gear===unit).length
    if(count>=Math.min(type==='plate'?6:11,Math.ceil(line.length*.6)))return
    if(type==='plate'){
      if(!E.has(s,0,'forge',1,3))return
      const b=build(s,'forge',4,1)
      if(b?.op==='upgrade'&&map.limit-s.round>4)return b
    }else{
      if(E.quote(s,act('craft','emberseal'))||s.bag.emberseal)return
      if(type==='screen'&&count>=4)return
    }
    const a=act('craft',unit)
    if(E.quote(s,a))return a
  }
  M.v135Reserve=(s,arm,track)=>{
    let front=M.v135Front(s,M.townLimits(s).actions===1?'raid':'both',track),left=14
    return live=>{
      if(live.round<14)return
      if(left>0){
        const q=refit(M.v7Context(M.v4Visible(live)),arm)
        if(q){left--;track?.(q.kind+'/'+(q.item??q.type));return q}
        left=0
      }
      return front(live)
    }
  }
})()
