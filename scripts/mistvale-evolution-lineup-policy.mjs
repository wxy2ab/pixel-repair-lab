// A bounded opening program. Re-observe the public roster, money, plots
// and hero availability at each decision. Never simulate or peek at rolls.
export const programs={
  hall:{build:true,goals:['shield','heal','reach','pace'],horizon:5,reserve:3,
    weights:[1.25,1,1,.85,1.15,.95,1,.7,1,1.5]},
  wing:{build:false,goals:['pace','reach','power','shield'],horizon:5,reserve:1,
    weights:[.9,1.3,1.2,1.1,.65,.6,1,.8,1.2,0]}
}
export const attributes=['body','mobility','range','damage','healing','screen','gap','cost','variety','hero']
const material=['wood','stone','metal','gem','crystal']
const count=(list,f)=>list.reduce((n,t)=>n+Number(!!f(t)),0)
const known=(M,s,p)=>!!p&&(!s.fog||M.explored(s,p))
function profile(M,u,stats){
  const {hp,mp,reach,heal=0,mobility,attacks}=stats
  const form=M.formation(u)
  const shield=+(['armor','line'].includes(form)||reach===1&&hp>=38)
  const fly=+!!mobility?.fly
  return {hp,mp,reach,heal,shield,fly,power:Math.max(0,...attacks.map(a=>a.damage*a.strikes))}
}

export function roster(M,s){
  const own=[],foe=[]
  for(const u of s.units){
    if(u.guard||!(u.hp>0))continue
    const p={...profile(M,u,M.stats(u)),type:u.type,hero:+!!u.hero}
    if(u.side)foe.push(p)
    else own.push(p)
  }
  const n=Math.max(1,own.length)
  const chief=s.units.find(u=>!u.side&&u.type==='leader')
  const danger=chief?count(s.units,u=>u.side&&u.hp>0&&
    M.distance(u,chief)<=M.stats(u).mp+M.stats(u).reach):0
  const gap={shield:Math.max(0,n*.28-count(own,p=>p.shield)),
    heal:Math.max(0,n*.16-count(own,p=>p.heal>0)),
    reach:Math.max(0,n*.32-count(own,p=>p.reach>=3)),
    pace:Math.max(0,n*.35-count(own,p=>p.mp>=7||p.fly))}
  const map=M.mapOf(s)
  const describe=g=>[g.length,count(g,p=>p.shield),count(g,p=>p.heal),count(g,p=>p.reach>=3),
    count(g,p=>p.fly),count(g,p=>p.mp>=7),count(g,p=>p.hero),
    g.reduce((x,t)=>x+t.power,0)/Math.max(1,g.length)]
  const stock=M.ecoStock(s,0)
  const x=[s.gold.length,+!!s.fog,+!!map.rules.city,+(map.rules.victory==='leaders'),
    M.townLimits(s).actions||0,s.gold[0],...material.map(k=>stock[k]??0),
    M.recruitCells(s).filter(p=>known(M,s,p)).length,danger,...describe(own),...describe(foe)]
  if(!x.every(Number.isFinite))throw Error('Non-finite lineup context')
  return {x,danger,gap,own,stock}
}
export function features(p,role,context,price,hero){
  const {shield,hp,mp,reach,power,heal,fly}=p
  const {gap,own,danger}=context
  const focus={shield:6*shield+hp/6,heal:heal*2,pace:mp+fly*4,
    reach:reach*4+power/10,power:power/2}[role]
  const benefit=shield*(gap.shield*3+Math.min(3,danger))+
    Math.min(1,heal)*gap.heal*4+(reach>=3?gap.reach*3:0)+(mp>=7||fly?gap.pace*2:0)
  const copies=count(own,u=>u.type===p.type)
  return [hp*.14,mp+fly*2,reach*2,power*.28,heal*.6,shield*2,benefit+focus,
    -price*.26,-Math.min(4,copies)*1.8,hero?5:0]
}
export function decide(M,s,policy,index,c){
  const E=M.economy,cell=M.recruitCells(s)[0]
  if(!known(M,s,cell)||M.atCapacity?.(s))return
  const {own,stock,danger}=c,role=policy.goals[index]
  if(!role)return
  const gold=s.gold[0],offers=[]
  if(policy.build&&!s.eco.sites.some(t=>t?.type==='hall'&&!t.side)){
    const action={kind:'economy',op:'build',type:'hall'}
    const q=E.quote(s,action)
    if(q&&known(M,s,q.p)&&gold>=10&&!danger)
      return {action,role:'hall',bill:{gold:0,...q.cost},reserve:gold-(q.cost.gold??0)}
  }
  function add(type,action,cost,hero=false){
    const bill={gold:0,...cost},reserve=gold-bill.gold
    if(reserve<(danger||!index?0:policy.reserve))return
    let price=bill.gold
    for(const k of material)if(bill[k]){
      if(bill[k]>(stock[k]??0))return
      price+=bill[k]*E.prices(s,k).sell
    }
    const unit=M.twilightUnit(s,{side:0,type,branch:0})
    const p={type,...profile(M,unit,hero?M.baseRank(unit):M.stats(unit))}
    const f=features(p,role,c,price,hero)
    const score=f.reduce((v,x,i)=>v+x*policy.weights[i],0)
    if(!Number.isFinite(score))throw Error('Invalid lineup score')
    offers.push({action,bill,reserve,f,score,type,role})
  }
  if(policy.build){
    const neutral=Object.create(s,{seed:{value:0}})
    for(const {type,id,cell:spot,cost,reason} of M.heroOffers(neutral)){
      if(!reason&&known(M,s,spot))add(type,{kind:'hireHero',hero:id},cost,true)
    }
  }
  for(const type of M.recruitTypes(s)){
    const {x,y,z=0}=cell
    const action={kind:'recruit',type,x,y,z}
    const cost=M.stats(M.twilightUnit(s,{side:0,type,x,y,z})).cost
    add(type,action,{gold:cost})
  }
  const [pick,...rest]=offers.sort((a,b)=>b.score-a.score)
  if(!pick)return
  return {...pick,alternatives:rest.slice(0,3).map(({action,f,score})=>({action,f,score}))}
}

// One new member per turn. An opening construction may precede a member.
// Start the original controller only after the prefix, with its real budget.
export function lineup(M,{fallback,notify},select){
  let policy,context,index=0,turns=0
  return initial=>{
    if(!initial.eco)return fallback(initial)
    const start=M.v4Visible(initial)
    context??=roster(M,start).x
    policy??=select(context)
    if(!policy||turns++>=policy.horizon||index>=policy.goals.length)return fallback(initial)
    let base,built=false,finished=false
    return {next(v=initial){
      if(!finished){
        const s=M.v4Visible(v)
        const c=roster(M,s),plan=decide(M,s,policy,index,c)
        if(plan&&(!built||plan.role!=='hall')){
          if(plan.role==='hall')built=true
          else{index++;finished=true}
          notify?.({round:v.round,stage:'lineup-'+plan.role,opening:true,turn:turns,
            context,gold:s.gold[0],stock:c.stock,...plan})
          return plan.action
        }
        finished=true
      }
      base??=fallback(v)
      return base.next(v)
    }}
  }
}
