// Experience is earned by a surviving attacker even if the victim lives.
// A support spell costs that action. Estimate only promotion this turn.
;(()=>{
  'use strict'
  const M=globalThis.MV
  function progress(s,u,spell){
    if(u.branch||M.promotable(u))return {left:99,restore:0}
    const drill=!spell&&!u.hero&&u.type!=='leader'&&M.heroNear?.(s,'vein',u)?3:0
    const left=M.stats(u).xp-u.xp-drill
    const hp=[1,2].map(branch=>M.stats({...u,branch,xp:0}).hp)
    return {left,restore:Math.max(0,(hp[0]+hp[1])/2-u.hp)}
  }
  M.v1312Growth=(view,row)=>{
    const s=M.v4Visible(view),x=row.x
    const byId=id=>s.units.find(u=>u.id===id)
    const b=byId(row.cast.id),a=byId(row.attack.id)
    const caster=progress(s,b,false),striker=progress(s,a,x.spell)
    const trade=x.targets&&caster.left<=12?
      Math.max(0,caster.left<=4?1-x.altLoss:Math.min(1-x.altLoss,x.altKill)):0
    const chance=striker.left>12?0:striker.left<=4?x.prevent:x.finish
    const recover=trade*(caster.restore+x.altDefense)
    const gain=chance*(striker.restore+x.taken)
    const nearby=s.units.filter(u=>u!==b&&u!==a&&!u.side&&!u.guard&&!u.acted&&
      !u.branch&&M.stats(u).xp-u.xp<=12&&M.distance(u,byId(row.attack.target))<=M.stats(u).reach+u.mp)
    const extra={promote:trade,coverHeal:gain,missHeal:recover,restore:caster.restore,
      needXP:caster.left,strikerXP:striker.left,nearPromotions:nearby.length,
      afterPromotion:x.netAfterMove+gain-recover,rankEdge:gain-recover}
    for(const key in extra)extra[key]=Math.round(extra[key]*1000)/1000
    return extra
  }
})()
