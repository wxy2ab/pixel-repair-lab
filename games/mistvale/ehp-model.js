// Browser and trainer use identical arithmetic. No map key, starting seed,
// private roll, plan label or terminal state is an input.
;(()=>{
  'use strict'
  const M=globalThis.MV
  function ehpInputs(v){
    const x=[1,2*v.side-1,v.fraction,v.city,v.leaders,...v.parts.slice(0,5).map(n=>n/100)]
    for(const [i,t] of v.teams.entries()){
      const active=i===v.side
      x.push(t.hp/300,t.forecast/300,t.threat/120,t.incoming/120,t.retaliation/55,
        t.healing/50,t.future/160,t.commandRisk,
        t.bodies/6,t.ready/6,t.king/75,t.close/4,t.lethal/2,t.turns/20,
        active?t.threat/120:0,active?0:t.commandRisk,active?0:t.lethal/2,
        active?0:t.incoming/Math.max(20,t.hp))
    }
    // Extra usable reserves cannot hurt otherwise identical combat states.
    // Keep these two inputs on a monotone path outside the hidden layer.
    return [...x.map(n=>Math.max(-4,Math.min(4,n))),v.parts[5]/100,v.parts[6]/100]
  }
  function ehpForward(x,{w,h},hidden=[]){
    const y=[0,0,0]
    let k=0
    hidden[0]=1
    for(let j=1;j<=h;j++){
      let n=0
      for(let i=0;i<x.length-2;i++)n+=w[k++]*x[i]
      hidden[j]=Math.tanh(n)
    }
    for(let a=0;a<3;a++)for(let j=0;j<=h;j++)y[a]+=hidden[j]*w[k++]
    y[0]+=w[k]*x.at(-2)+w[k+1]*x.at(-1)
    return y
  }
  function ehpPredict(v,model=M.ehpModel){
    if(!model||!v.canEstimate||v.phase!=='playing')return
    const y=ehpForward(ehpInputs(v),model)
    v.estimate=.98*Math.tanh(y[0]/2)
    v.next=v.teams.map((t,i)=>t.bodies?Math.max(0,t.hp+100*y[1+i]):0)
  }
  Object.assign(M,{ehpInputs,ehpForward,ehpPredict})
})()
