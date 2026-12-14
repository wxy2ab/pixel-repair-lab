// Small linear Monte Carlo action-value model. Only the supplied exchange
// and scouted tactical estimates enter the model, never a seed or a rollout.
;(() => {
  'use strict'
  const M=globalThis.MV??={}
  function duelFeatures(pick,{count,harm,follow},s){
    const {a,v,odds,risk,terrain}=pick
    const lord=Number(a.type==='leader'),chief=Number(v.type==='leader')
    const exposed=Math.min(1,(harm+risk.taken)/Math.max(1,a.hp))
    const home=s.units.find(w=>!w.side&&w.type==='leader')
    const enemy=M.stats(v)
    const threat=Number(!!home&&M.distance(v,home)<=enemy.reach+1)
    const power=Math.min(1,Math.max(...enemy.attacks.map(k=>k.damage*k.strikes))/40)
    return [
      threat,threat*risk.kill,power*risk.kill,power,chief*follow/12,chief*exposed,
      Math.min(1,risk.dealt/30),Math.min(1,risk.taken/30),risk.kill,risk.loss,
      lord,chief,lord*exposed,chief*risk.kill,chief*risk.dealt/30,
      Math.min(1,follow/12),Math.min(1,harm/45),Math.min(1,count/3),exposed,
      terrain/40,odds.attacker.counter/35,Number(!odds.defender),
      risk.dealt/v.hp,risk.taken/a.hp,Number(!!odds.first),
      Math.min(1,(odds.distance-1)/3),Math.min(1,a.hp/50),Math.min(1,v.hp/50),
    ]
  }
  function duelValue(x,model){
    if(!model||x.length!==model.weights.length)return 0
    let sum=model.bias
    for(let i=0;i<x.length;i++)sum+=x[i]*model.weights[i]
    return Number.isFinite(sum)?5*Math.tanh(sum):0
  }
  function duelBonus(s,pick,context){
    if(s.side||!M.duelModel||s.fog&&(!M.explored(s,pick.v)||!M.explored(s,pick.a)))return 0
    return duelValue(duelFeatures(pick,context,s),M.duelModel)
  }
  Object.assign(M,{duelFeatures,duelValue,duelBonus})
})()
