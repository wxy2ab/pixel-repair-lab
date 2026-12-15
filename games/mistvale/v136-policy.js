// Evaluate paired gains relative to leaving the V13.5 turn unchanged.
// All inputs come from the current observation. Neither replay checkpoints
// nor outcomes, seed, opponent identity or action history are loaded here.
;(()=>{
  'use strict'
  const M=globalThis.MV
  M.v136Names=Object.freeze(['base','column','fund','drill','ward','burst','flank','storm','raid'])
  const clamp=x=>Math.max(0,Math.min(1,x))
  const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0)
  M.v136Inputs=f=>{
    const size=Math.max(1,f.troops)
    const balance=(f.hp-f.opposition)/(f.hp+f.opposition+120)
    const pressure=clamp(f.pressure/5),late=clamp(1-f.left/22),near=clamp(1-f.distance/20)
    const rich=clamp(f.gold/55),big=clamp(f.troops/16)
    return [1,+(f.sides===2),+(f.sides===4),f.one,f.fog,f.city,f.eliminate,
      f.unmet,late,clamp(f.round/32),big,clamp(f.hp/640),clamp(f.lord/60),
      clamp(f.missing/30),clamp(f.threats/3),pressure,clamp(f.foes/14),balance,
      clamp(f.income/36),rich,clamp(f.materials/36),near,clamp(f.guard/8),
      clamp(f.approach/6),clamp(f.shots/4),+(f.castle>0),clamp(f.castle/54),
      clamp(f.targets/2),f.push/size,f.home/size,f.speed/size,f.range/size,f.wind,
      clamp(f.order/3),big*near,f.one*late,late*balance,pressure*(1-big),rich*(1-big),
      +(f.sides===2)*balance,+(f.sides===4)*balance]
  }
  M.v136Risk=(inputs,weights)=>[clamp(dot(inputs,weights.win)),clamp(dot(inputs,weights.stall))]
  M.v136Pick=(f,weights=M.v136Weights,policy=weights.policy)=>{
    if(f.round<policy.start||f.left<0)return 'base'
    const inputs=M.v136Inputs(f)
    const [win,stall]=M.v136Risk(inputs,weights)
    const urgent=f.left<=policy.deadline
    if(!urgent&&(win>policy.protect||stall<policy.minimum))return 'base'
    const x=[...inputs,win,stall]
    let top=policy.floor-(urgent?.035:0),best='base'
    for(const arm of policy.options){
      if(arm==='column'&&(f.troops<4||f.threats>=2||f.lord<24)||
        arm==='fund'&&(f.left<3||f.missing>14||f.troops>=28)||
        (arm==='burst'||arm==='flank')&&!f.targets||
        (arm==='drill'||arm==='ward')&&!f.foes)continue
      const value=dot(x,weights.gain[arm])
      if(value>top){best=arm;top=value}
    }
    return best
  }
  M.v136Model=Object.freeze({version:'13.6',prior:M.v135Model,weights:M.v136Weights})
  M.v136Turn=(s,model=M.v136Model,search=true,running)=>{
    const wrap=t=>running?Promise.resolve(t):t
    if(!model||running&&!running())return wrap(null)
    const base=M.v135Turn(s,model.prior,search)
    if(!base)return wrap(null)
    const {round,seat}=s,weights=model.weights,policy=model.policy??weights.policy
    const name=round<policy.start?'base':M.v136Pick(M.v136Frame(s),weights,policy)
    const track=model.track?op=>model.track(name+'/'+op.replace(name+'/','')):null
    const driver=M.v136Option(s,base,name,track)
    const next=(live=s)=>{
      if(running&&!running()||live.phase!=='playing'||live.side||live.round!==round||live.seat!==seat)return null
      const command=driver.next(live)
      if(command&&(name==='storm'||name==='raid'))track?.(command.kind)
      return command
    }
    return wrap(running&&!running()?null:{...base,index:M.v136Names.indexOf(name),plan:{name},next})
  }
})()
