// One native command at a time. XP-only levels and talents do not spend
// town slots. A bond must improve the hero's own attack after all bonuses.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const strength=r=>Math.max(...r.attacks.map(a=>a.damage*a.strikes+13*a.reach))
  M.v133Growth=s=>{
    if(s.side||s.phase!=='playing')return
    for(const u of s.units){
      if(u.side||u.hp<=0||(!u.hero&&u.type!=='leader'))continue
      const h=M.heroInfo(u),id=u.id
      if(h.level<25&&h.xp>=h.nextXP&&M.heroUpgrade(s,u).methods.some(m=>m.id==='xp'&&!m.reason))
        return {kind:'levelHero',id,method:'xp'}
      if(h.points>0){
        const tree=M.heroTree(s,u).filter(n=>!n.reason)
        const order=[h.id+'0',h.id+'1','onslaught','strength','force','farshot','stride','footwork']
        const next=order.map(key=>tree.find(n=>n.id===key)).find(Boolean)??tree[0]
        if(next)return {kind:'talent',id,talent:next.id}
      }
      // Do not invalidate an attack queued by the tactical driver after moving.
      if(u.acted||u.hero?.bondRound===s.round||u.mp!==M.stats(u).mp)continue
      let best=strength(M.stats(u))+5,pick
      for(const b of M.heroBonds(s,u))if(!b.reason&&b.type&&strength(b)>best){
        best=strength(b)
        pick={kind:'bond',id,type:b.type,branch:b.branch}
      }
      if(pick)return pick
    }
  }
})()
