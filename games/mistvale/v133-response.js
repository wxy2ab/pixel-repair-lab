// Estimate P(not pursuing goal on the next activation), conditional on a reply.
// Pass the observer's visible board AFTER a proposed move. No map identifiers,
// opponent policy, hidden army, path overlay, RNG or future action is consulted.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats}=M
  const clamp=x=>Math.min(1,Math.max(-1,x))
  // The trainer replays the exact same features with the observed ranks.
  M.v133ResponseFeatures=(s,foe,goal,rank=stats)=>{
    const f=rank(foe),g=rank(goal),mp=Math.max(1,f.mp),r=f.reach
    const gap=d(foe,goal)-r,chief=goal.type==='leader',lord=foe.type==='leader'
    let other=Infinity,crown=Infinity,third=Infinity,near=0,fire=0,cover=0,press=0,low=0
    for(const u of s.units){
      if(u.id===foe.id||u.id===goal.id||u.hp<=0)continue
      if(u.side===foe.side){
        if(d(u,goal)<=3)press++
        continue
      }
      const a=d(foe,u)-r
      if(a<=mp)near++
      if(a<=0)fire++
      if(a<=mp&&u.hp<=16)low++
      if(u.type==='leader')crown=Math.min(crown,a)
      if(u.side)third=Math.min(third,a)
      if(!u.side&&d(u,goal)<=2)cover++
      other=Math.min(other,a)
    }
    const alt=clamp((gap-other)/mp),hot=gap<=mp,shot=gap<=0
    const weakness=1-goal.hp/g.hp,injury=1-foe.hp/f.hp
    return [1,+chief,+lord,+!!s.fog,(s.gold.length-2)/2,+(M.mapOf(s).rules?.victory==='leaders'),
      Math.min(s.round/15,1),clamp(gap/mp),+hot,+shot,+((gap+r)===1),
      Math.min(r/4,1),Math.min(mp/8,1),weakness,injury,Math.min(goal.hp/60,1),
      alt,+(other<=0),+(other<=mp),+(crown<=mp),+(crown<=0),+(third<=mp),
      Math.min(near/5,1),Math.min(fire/3,1),Math.min(cover/4,1),Math.min(press/4,1),
      Math.min(low/2,1),+(hot&&chief),+(shot&&chief),+(hot&&lord),hot?alt:0,
      hot?weakness:0,hot?injury:0,hot?Math.min(near/5,1):0,+(hot&&third<=mp),
      +(hot&&!!s.fog),+(hot&&crown<=mp),+(hot&&other<=0),+(hot&&other<=mp),
      +(other<gap),+(other===gap),+(gap>mp*2),+(hot&&gap===1)]
  }
  M.v133ResponseProbability=(x,model=M.v133ResponseWeights)=>{
    let z=0
    for(let i=0;i<x.length;i++)z+=x[i]*model[i]
    return 1/(1+Math.exp(-z))
  }
  M.v133Response=(s,foe,goal,model=M.v133ResponseWeights)=>
    M.v133ResponseProbability(M.v133ResponseFeatures(s,foe,goal),model)
})()
