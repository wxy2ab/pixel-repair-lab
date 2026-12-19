// Public, single-exchange forecast. No turn history, unseen census or roll.
const keys=['dealt','taken','kill','loss']
export function path(round,own,players){
  const p=round<=6?0:round<=10?1:round<=14?2:round<=20?3:round<=30?4:5
  return ['all','p'+p,p+'/'+own,p+'/'+own+'/'+players]
}
export function mix(table,base,{known,c3,c4,own},round,players){
  if(known)return base
  const w=path(round,own,players).reverse().map(k=>table[k]).find(Boolean)
  if(!w||w.length!==3||!w.every(t=>Number.isFinite(t)&&t>=0)||Math.abs(w[0]+w[1]+w[2]-1)>1e-8)
    throw Error('Invalid fog weights')
  const prediction={...base}
  for(const k of keys){
    prediction[k]=base[k]*w[0]+c3[k]*w[1]+c4[k]*w[2]
    if(!Number.isFinite(prediction[k]))throw Error('Invalid forecast')
  }
  return prediction
}

// M.v4Visible is supplied by the same protected runtime as the policy.
// Only hypothetical city levels change. Never write to the shared state.
export function forecast(M,v,a,table){
  if(!v.fog||!v.eco||a?.kind!=='attack')return null
  const s=M.v4Visible(v),unit=id=>s.units.find(u=>u.id===id&&u.hp>0)
  const attacker=unit(a.id),target=unit(a.target)
  if(!attacker||attacker.side||!target||!(target.side>0)||
    target.gear==='phoenix'||attacker.gear==='phoenix'||!M.explored(s,target))return null
  const side=target.side,capitals=s.eco.capitals??[]
  const spawn=M.mapOf(s).spawns.find(u=>u.type==='leader'&&u.side===side)
  if(!spawn||M.explored(s,spawn)||capitals[side])return null
  function odds(view){
    const duel=M.preview(view,a.id,a.target,a.attack)
    return duel?M.exchangeOdds(attacker,target,duel):null
  }
  function city(level){
    const copy=capitals.slice()
    copy[side]={type:'citadel',level}
    const eco=Object.create(s.eco,{capitals:{value:copy}})
    return odds(Object.create(s,{eco:{value:eco}}))
  }
  const base=odds(s)
  if(!base)return null
  const row={own:capitals[0]?.level??1,c3:city(3),c4:city(4)}
  return mix(table,base,row,s.round,s.config.sides)
}
