// A sample represents ONE visible contact at handover. Keep the reply on the
// inferred line separate from a switch to the best other reachable victim.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats}=M
  const round=t=>Math.round(t*1000)/1000
  const values=q=>[q.fire,q.coordination,q.denial,q.reply,q.exposure].map(round)
  const cost=(u,v)=>d(u,v)-(v.type==='leader'?2:0)-Math.max(0,16-v.hp)*.18
  M.v133Raw=(state,limit=4)=>{
    const s=M.v4Visible(state)
    if(s.side||s.phase!=='playing'||s.round>=M.mapOf(s).limit)return []
    const own=s.units.filter(u=>!u.side&&u.hp>0)
    const foes=s.units.filter(u=>u.side&&own.some(v=>d(u,v)<=stats(u).mp+stats(u).reach+4))
    if(!foes.length)return []
    const {routes}=M.v132Routes(s,{foes,maxFoes:limit,maxSteps:4})
    const out=[]
    for(const route of routes){
      const {foe,goal}=route,r=stats(foe)
      const alternatives=own.filter(u=>u.id!==goal.id&&d(u,foe)<=r.mp+r.reach)
      alternatives.sort((a,b)=>cost(foe,a)-cost(foe,b))
      const direct=M.v132Field(s,{routes:[route]}).score()
      const other=alternatives[0]
      // Holding position or attacking a third party cannot guarantee a
      // free volley. Use only defenders already in range if no switch exists.
      const alt=other?M.v132Routes(s,{foes:[foe],goals:[other],horizon:1,maxSteps:3}).routes:
        [{foe,goal,steps:[{x:foe.x,y:foe.y,z:foe.z??0,turn:1,weight:1,choke:0}]}]
      const diverted=M.v132Field(s,{routes:alt}).score()
      const near=own.filter(u=>d(foe,u)<=r.mp+r.reach)
      const helpers=own.filter(u=>d(foe,u)<=stats(u).mp+stats(u).reach)
      const context=[+(foe.type==='leader'),Math.min(3,helpers.length),Math.min(3,near.length),
        +near.some(u=>u.type==='leader'),+!!other,Math.min(foe.hp,50)/50,+(s.gold.length>2)]
      out.push({id:foe.id,a:values(direct),b:values(diverted),
        x:M.v133ResponseFeatures(s,foe,goal).map(round),c:context})
    }
    return out
  }
  M.v133Features=(row,model=M.v133ResponseWeights,p=M.v133ResponseProbability(row.x,model))=>{
    // Not pursuing the designated target includes staying put. In either
    // case a second, overlapping line of fire can still be available.
    const {x}=row
    return [1,...row.a.map(t=>t*(1-.7*p)),...row.b.map(t=>t*(.3+.7*p)),...row.c,
      x[1],x[7],x[9],x[11],x[12],x[13],x[15],x[21],x[23],x[25],x[3],x[6],
      p,p*x[1],p*x[9],p*x[2],p*x[21]]
  }
  M.v133Estimate=(raw,w=M.v133Weights.value,model=M.v133ResponseWeights)=>{
    const x=M.v133Features(raw,model)
    return x.reduce((v,f,i)=>v+f*w[i],0)
  }
  M.v133Potential=(s,options={})=>M.v133Raw(s,options.limit)
    .reduce((v,row)=>v+M.v133Estimate(row,options.weights,options.response),0)
})()
