// Classify the deployed rank, including promotions and the two ancestries
// that share type IDs. A healer can provide ranged magic only if it really
// has such an attack. Melee magic cannot fill that slot.
export function role(M,u){
  if(!u||u.type==='leader'||u.hp<=0)return null
  const r=M.stats(u)
  let ranged=null,melee=false
  for(const a of r.attacks){
    if(a.range==='melee')melee=true
    else if(a.range==='ranged'&&(a.reach??r.reach)>=2){
      if(!ranged||a.damage*a.strikes>ranged.damage*ranged.strikes)ranged=a
    }
  }
  return ranged?(ranged.magic?'magic':'bow'):melee?'front':null
}

// One replacement at the same legal recruitment cell. Assess a second
// marching group from troops near the keep, not from distant survivors.
export function formation(M,v,a){
  if(a?.kind!=='recruit')return null
  const s=M.v4Visible(v)
  if(s.side!==0||s.phase!=='playing')return null
  const cell=M.recruitCells(s).find(p=>p.x===a.x&&p.y===a.y&&(a.z==null||a.z===(p.z??0)))
  if(!cell)return null
  const gold=s.gold[0]
  function unit(u){
    const kind=role(M,u)
    if(!kind)return null
    const r=M.stats(u),line=['armor','line'].includes(M.formation(u))
    const attacks=r.attacks.filter(w=>kind==='front'?w.range==='melee':
      w.range==='ranged'&&!!w.magic===(kind==='magic'))
    const power=Math.max(...attacks.map(w=>w.damage*w.strikes))
    return {kind,type:u.type,line,power,hp:r.hp,mp:r.mp,cost:r.cost,heal:r.heal??0}
  }
  const roster=M.recruitTypes(s).map(type=>unit(M.twilightUnit(s,{...cell,side:0,type}))).filter(Boolean)
  const available=roster.filter(t=>t.cost<=gold)
  const natural=available.find(t=>t.type===a.type)
  if(!natural||available.length<2)return null
  const zero=()=>({front:0,bow:0,magic:0})
  const army=zero(),before=zero()
  let screen=0,healingMagic=0,incoming=0
  for(const u of s.units){
    if(u.hp<=0||u.guard)continue
    if(u.side){
      // Visible physical shooters may justify a line or armored unit.
      const r=M.stats(u)
      if(r.attacks.some(w=>w.range==='ranged'&&!w.magic&&M.distance(u,cell)<=r.mp+w.reach))incoming++
      continue
    }
    const t=unit(u)
    if(!t)continue
    army[t.kind]++
    if(M.distance(u,cell)>6)continue
    before[t.kind]++
    if(t.line)screen++
    if(t.kind==='magic'&&t.heal)healingMagic++
  }
  const attackMagic=before.magic-healingMagic
  const caster=available.some(t=>t.kind==='magic'&&!t.heal)
  const kinds=['front','bow','magic']
  // First fill a real vacancy. Thereafter prefer a full-strength spell
  // attack over counting a healer twice as both damage and sustain.
  const missing=kinds.filter(k=>!before[k])
  const effective={...before,magic:caster?attackMagic:before.magic}
  const min=Math.min(...Object.values(effective))
  const cover=incoming&&!screen&&available.some(t=>t.line&&t.kind==='front')
  const target=missing.length?missing:cover?['front']:kinds.filter(k=>effective[k]===min)
  // A lone caster should not lead an empty wave. Once there is a front,
  // break ties in favour of the spell channel, which ignores physical screens.
  const order=before.front?['magic','front','bow']:['front','magic','bow']
  const kind=order.find(k=>target.includes(k)&&available.some(t=>t.kind===k))
  if(!kind)return null
  const specialist=t=>Number(kind==='magic'?!t.heal:kind==='front'&&t.line)
  const value=t=>t.power*2+t.hp*(kind==='front'?1:.2)+t.mp-t.cost
  const pick=available.filter(t=>t.kind===kind).sort((a,b)=>
    specialist(b)-specialist(a)||value(b)-value(a))[0]
  if(pick.type===a.type)return null
  if(natural.kind===pick.kind&&
      !(pick.kind==='magic'&&natural.heal&&!pick.heal)&&
      !(pick.kind==='front'&&pick.line&&!natural.line))return null
  const after={...before,[pick.kind]:before[pick.kind]+1}
  const reason=missing.length?'vacancy':cover?'screen':pick.kind==='magic'&&caster&&!attackMagic?'caster':'balance'
  return {action:{...a,type:pick.type},features:{
    from:natural.kind,to:pick.kind,reason,before,after,army,screen,attackMagic,healingMagic,
    incoming,canScreen:pick.line,heals:pick.heal,complete:kinds.every(k=>after[k]>0),
    triosBefore:Math.min(...Object.values(before)),triosAfter:Math.min(...Object.values(after)),
    gold,cost:pick.cost
  }}
}
