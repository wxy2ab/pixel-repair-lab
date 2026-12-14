// Small linear Monte Carlo action-value model. Only the supplied exchange
// and scouted tactical estimates enter the model, never a seed or a rollout.
;(() => {
  'use strict'
  const M=globalThis.MV??={}
  function duelFeatures(pick,{count,harm,follow},s,version=M.duelModel?.version??1){
    const {a,v,odds,risk,terrain}=pick
    const lord=Number(a.type==='leader'),chief=Number(v.type==='leader')
    const exposed=Math.min(1,(harm+risk.taken)/Math.max(1,a.hp))
    const home=s.units.find(w=>!w.side&&w.type==='leader')
    const enemy=M.stats(v)
    const threat=Number(!!home&&M.distance(v,home)<=enemy.reach+1)
    const power=Math.min(1,Math.max(...enemy.attacks.map(k=>k.damage*k.strikes))/40)
    const x=[
      threat,threat*risk.kill,power*risk.kill,power,chief*follow/12,chief*exposed,
      Math.min(1,risk.dealt/30),Math.min(1,risk.taken/30),risk.kill,risk.loss,
      lord,chief,lord*exposed,chief*risk.kill,chief*risk.dealt/30,
      Math.min(1,follow/12),Math.min(1,harm/45),Math.min(1,count/3),exposed,
      terrain/40,odds.attacker.counter/35,Number(!odds.defender),
      risk.dealt/v.hp,risk.taken/a.hp,Number(!!odds.first),
      Math.min(1,(odds.distance-1)/3),Math.min(1,a.hp/50),Math.min(1,v.hp/50),
    ]
    // Keep the published first 28 columns stable for v1 comparisons.
    if(version<2)return x
    const rank=M.stats(a)
    const ally=[], rivals=[]
    for(const w of s.units){
      if(w.id===a.id||w.z!==a.z)continue
      if(!w.side)ally.push(w)
      else if(!s.fog||M.explored(s,w))rivals.push(w)
    }
    const adjacent=team=>team.filter(w=>M.distance(w,a)===1)
    const friends=adjacent(ally),attackers=adjacent(rivals)
    const ready=ally.filter(w=>!w.acted&&M.distance(w,v)<=M.stats(w).reach+w.mp)
    const ratio=(a,b)=>Math.min(1,Math.max(0,a/Math.max(1,b)))
    const pressure=ratio(harm,Math.max(1,a.hp-risk.taken))
    const close=ratio(risk.dealt,v.hp)
    const escape=ratio(odds.distance-enemy.reach,2)
    const fire=ratio(rank.reach,4)
    const remaining=ratio(v.hp-risk.dealt,25)
    const team=ratio(ready.length,3)
    const help=ratio(friends.length,2),surrounded=ratio(attackers.length,3)
    const cost=ratio(pick.u.mp-a.mp,rank.mp)
    const self=ratio(a.hp,rank.hp)
    const wound=ratio(v.hp,enemy.hp)
    x.push(
      help,surrounded,team,fire,escape,pressure,cost,self,wound,remaining,
      threat*power,chief*team,chief*remaining,chief*close,chief*pressure,
      escape*power,fire*exposed,team*risk.kill,help*pressure,surrounded*exposed,
      Number(friends.some(w=>M.stats(w).heal>0)),Number(!!a.hero),
      Number(!!odds.attacker.magic),ratio(enemy.reach,4),ratio(rivals.length,5),
      ratio(a.hp-risk.taken-harm,30),ratio(home?.hp??0,50)*threat,
      ratio(M.distance(home??a,a),8)*lord,ratio(risk.dealt-risk.taken,30)*team,
      Number(!!risk.revive),Number(!!risk.enemyRevive))
    return x
  }
  function duelValue(x,model){
    if(!model||!model.weights?.length||x.length!==model.weights.length&&!(model.weights.length===28&&x.length>28))return 0
    let sum=model.bias
    for(let i=0;i<model.weights.length;i++)sum+=x[i]*model.weights[i]
    return Number.isFinite(sum)?5*Math.tanh(sum):0
  }
  function duelBonus(s,pick,context,model=M.duelModel){
    if(s.side||!model||s.fog&&(!M.explored(s,pick.v)||!M.explored(s,pick.a)))return 0
    return duelValue(duelFeatures(pick,context,s,model.version??1),model)
  }
  Object.assign(M,{duelFeatures,duelValue,duelBonus})
})()
