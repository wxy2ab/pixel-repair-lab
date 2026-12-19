// Included verbatim by campaign-export. Only the first disagreement is a
// valid decision point for choosing between two complete trajectories.
export function selector(model,primary,observe){
  const {weights,margin,version}=model.gate
  if(version!==1)throw Error('Unexpected routing model')
  let use
  return (kind,plans,natural=0)=>{
    if(use===false)return natural
    const choice=primary(kind,plans,natural)
    if(use===true||choice===natural)return choice
    const family=kind.slice(5),p=plans[choice],x=p.x,c=plans[natural].x
    const vector={bias:.55,['family/'+family]:1}
    // Relative strength, amount of contact, public rules and the proposal.
    // No raw action, unit identity, seat, map key, seed or round number.
    const scale=(v,n)=>Math.max(-1,Math.min(1,(v??0)/n))
    const force=c.troops+c.foes
    const state={duel:+(c.sides===2),four:+(c.sides===4),fog:c.fog,limited:c.limited,city:c.city,
      balance:(c.troops-c.foes)/Math.max(1,force),contact:+(c.foes>0),mass:scale(force-10,14)}
    for(const [name,v] of Object.entries(state)){
      vector[name]=v*.36
      vector[family+'/'+name]=v*.44
    }
    const econ=['upgrade','build','capital'].includes(family)
    vector.invest=+econ*.7
    if(econ){
      vector.cash=scale(x.reserve,35)*.5
      vector.saving=scale(x.saving,10)*.5
      for(const key of ['gold','wood','stone','metal','gem'])
        vector['income/'+key]=scale(x['yield_'+key],key==='gold'?4:2)*.4
      const type=p.plan?.actions?.[0]?.type
      if(['citadel','guild','haven','market','academy','hall'].includes(type))
        vector['building/'+type]=.55
    }
    if(family==='axis'){
      vector.visible=+!!x.visible*.45
      vector.near=scale(12-x.near,12)*.5
      vector.ready=scale(x.ready,5)*.4
      vector.guarded=scale(x.guarded,4)*.4
      vector.redirect=+(p.name==='redirect')*.6
      vector.commit=+(x.span>1)*.4
    }
    if(family==='strike'){
      vector.danger=scale(x.loss,1)*.6
      vector.finish=scale(x.kill,1)*.6
      vector.lord=+!!x.lord*.55
    }
    if(['army','promote','hireHero','bond'].includes(family)){
      vector.reach=scale(x.reach,3)*.5
      vector.power=scale(x.power,25)*.5
      vector.heal=scale(x.heal,10)*.5
    }
    let score=0
    for(const [k,v] of Object.entries(vector))score+=v*(weights[k]??0)
    use=score>margin
    observe?.({vector,score,use})
    return use?choice:natural
  }
}

export function ballot(gate,menu){
  if(!menu)return null
  let result
  selector({gate},()=>menu.choice,t=>{result=t})(menu.kind,menu.plans,0)
  return result
}
