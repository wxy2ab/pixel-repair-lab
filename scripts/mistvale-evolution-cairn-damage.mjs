// Pure forecast for a legal attack followed by immediate sky horns on the
// same attacker, against the same target with the same weapon. The caller
// checks reach, sight and available items. Damage counts each hit capped at
// remaining HP, before heals, as in exchangeOdds. No XP upgrade is ordered.
export function barrage(P,s,attacker,target,attackIndex,horns=1){
  if(!Number.isSafeInteger(horns)||horns<0)throw RangeError('Expected a nonnegative number of horns')
  const result={kill:0,loss:0,dealt:0,taken:0}
  if(attacker.hp<=0||target.hp<=0)return result
  const ar=P.stats(attacker),br=P.stats(target)
  if(!ar.attacks[attackIndex])throw RangeError('Unknown weapon')
  const plume=u=>u.gear==='phoenix'
  const plain=u=>{
    if(!plume(u))return u
    const copy={...u}
    delete copy.gear
    return copy
  }
  const bareA=plain(attacker),bareB=plain(target)
  const nakedA=plume(attacker)?P.stats(bareA):ar,nakedB=plume(target)?P.stats(bareB):br
  const reviveA=Math.ceil(nakedA.hp/2),reviveB=Math.ceil(nakedB.hp/2)
  const stride=Math.max(target.hp,br.hp,reviveB)+1
  const key=(a,b,flags)=>(a*stride+b)*4+flags
  const initial=Number(plume(attacker))+2*Number(plume(target))
  let states=new Map([[key(attacker.hp,target.hp,initial),1]])
  const units=s.units.slice(),ai=units.findIndex(u=>u.id===attacker.id),bi=units.findIndex(u=>u.id===target.id)
  if(ai<0||bi<0||ai===bi)throw Error('Expected both combatants on the board')
  const board=Object.create(s,{units:{value:units,enumerable:true}})
  // In the ground FFA attack rules (units, heroes, items), an exchange
  // profile can depend on full HP or at most half HP. Only cache profiles,
  // never HP or strike outcomes. Custom scenarios may have other triggers.
  const cache=P.unitTactics&&P.townTactics&&!s.pact&&!s.campaign&&!s.fieldwork&&
    !s.domains&&!attacker.transport&&!target.transport?new Map():null
  const band=(hp,max)=>hp===max?2:+(hp*2<=max)
  const add=(map,k,p)=>{if(p>0)map.set(k,(map.get(k)??0)+p)}

  // During one exchange the two strike sequences have independent rolls.
  // Track their unnormalised surviving HP masses separately. Multiply only
  // on the first lethal blow (even a plume), or at the exchange boundary.
  // The low bit of each HP key records a preceding miss by the opponent.
  function strike(dist,w){
    const after=new Map(),crit=(w.crit??0)/100,prec=(w.precision??0)/100
    let damage=0,fatal=0
    for(const [code,p] of dist){
      const hp=Math.floor(code/2)
      const hit=p*(code%2?Math.min(100,w.chance+20):w.chance)/100
      add(after,hp*2+1,p-hit)
      function land(amount,mass){
        if(!(mass>0))return
        damage+=mass*Math.min(hp,amount)
        if(hp<=amount)fatal+=mass
        else add(after,(hp-amount)*2,mass)
      }
      land(w.damage,hit*(1-crit-prec))
      if(crit)land(w.critDamage,hit*crit)
      if(prec)land(w.precisionDamage,hit*prec)
    }
    return {after,damage,fatal}
  }

  for(let step=0;step<=horns&&states.size;step++){
    const next=new Map()
    for(const [code,weight] of states){
      const flags=code%4,pair=Math.floor(code/4)
      const hpA=Math.floor(pair/stride),hpB=pair%stride
      const a=units[ai]={...(flags&1?attacker:bareA),hp:hpA}
      const b=units[bi]={...(flags&2?target:bareB),hp:hpB}
      if(step){a.acted=false;a.mp=0}
      const rank=flags&1?ar:nakedA
      const tag=cache&&((flags*3+band(hpA,rank.hp))*3+band(hpB,(flags&2?br:nakedB).hp))
      let f=step&&cache?.get(tag)
      if(!f){
        f=P.forecast(board,a,b,rank.attacks[attackIndex])
        if(step)cache?.set(tag,f)
      }
      if(step===horns){
        const out=P.exchangeOdds(a,b,f)
        for(const k of ['kill','loss','dealt','taken'])result[k]+=weight*out[k]
        continue
      }
      const again=(x,y,gear,probability)=>{
        const hp=Math.min((gear&1?ar:nakedA).hp,x+12)
        add(next,key(hp,y,gear),weight*probability)
      }
      let left=new Map([[hpA*2,1]]),right=new Map([[hpB*2,1]])
      let aliveA=1,aliveB=1
      function swing(counter,w){
        const {after,damage,fatal}=strike(counter?left:right,w)
        if(counter){
          result.taken+=weight*aliveB*damage
          if(fatal&&(flags&1)){
            for(const [y,p] of right)again(reviveA,Math.floor(y/2),flags-1,fatal*p)
          }else result.loss+=weight*aliveB*fatal
          left=after
          aliveA=Math.max(0,aliveA-fatal)
        }else{
          result.dealt+=weight*aliveA*damage
          if(fatal&&(flags&2)){
            for(const [x,p] of left)again(Math.floor(x/2),reviveB,flags-2,fatal*p)
          }else result.kill+=weight*aliveA*fatal
          right=after
          aliveB=Math.max(0,aliveB-fatal)
        }
      }
      const {attacker:hit,defender:reply,first}=f
      for(let i=0;i<Math.max(hit.strikes,reply?.strikes??0)&&left.size&&right.size;i++){
        if(first&&i<reply.strikes)swing(true,reply)
        if(left.size&&i<hit.strikes)swing(false,hit)
        if(right.size&&!first&&reply&&i<reply.strikes)swing(true,reply)
      }
      for(const [x,p] of left)for(const [y,q] of right)
        again(Math.floor(x/2),Math.floor(y/2),flags,p*q)
    }
    states=next
  }
  result.kill=Math.min(1,result.kill)
  result.loss=Math.min(1,result.loss)
  return result
}
