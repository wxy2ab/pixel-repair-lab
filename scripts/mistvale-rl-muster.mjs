// Public priors for one legal slate. No event is forced after the policy draw.
import {tempoBias,tempoSample} from './mistvale-rl-tempo.mjs'
import {kinds} from './mistvale-rl-menu.mjs'

export function musterSample(all,rand,cap=48){
  if(all.length<=cap||cap<16)return tempoSample(all,rand,cap)
  // Large armies can leave only one recruit among hundreds of destinations.
  // Sample a cell per type without allowing one type to crowd out the rest.
  const types=new Map(),commands=new Set()
  for(const a of all){
    commands.add(a.kind)
    if(a.kind!=='recruit')continue
    if(!types.has(a.type))types.set(a.type,[])
    types.get(a.type).push(a)
  }
  const slots=Math.min(Math.floor(cap/6),cap-commands.size,types.size)
  if(slots<2)return tempoSample(all,rand,cap)
  const groups=[...types.values()],picks=new Set()
  while(picks.size<slots){
    const [q]=groups.splice(Math.floor(rand()*groups.length),1)
    picks.add(q[Math.floor(rand()*q.length)])
  }
  return [...tempoSample(all.filter(a=>!picks.has(a)),rand,cap-picks.size),...picks]
}

function group(kind){
  if(kind==='recruit'||kind==='hireHero')return 'muster'
  return ['move','attack','economy','end'].includes(kind)?kind:'other'
}
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
const reach=rank=>rank.reach??rank.attacks.reduce((n,a)=>Math.max(n,a.reach),0)

export function musterBias(M,v,turn,options){
  const base=tempoBias(M,v,turn,options)
  const map=M.mapOf(v),layer=map.layers?.[0]??map
  const known=p=>!v.fog||M.explored(v,p)
  const tile=p=>known(p)?layer.tiles[p.y][p.x]:null
  const units=new Map(v.units.filter(u=>u.hp>0&&(!u.side||known(u))).map(u=>[u.id,u]))
  const friends=[...units.values()].filter(u=>!u.side)
  const lord=friends.find(u=>u.type==='leader')
  if(!lord)return base
  const rank=new Map([...units.values()].map(u=>[u.id,M.stats(u)]))
  const foes=[...units.values()].filter(u=>u.side>0)
  // Geometry estimates exposure only. It never opens a path or an enemy view.
  const danger=p=>foes.reduce((score,u)=>{
    const power=rank.get(u.id),d=M.distance(u,p)-reach(power)
    return score+(d<=0?1.5:d<=(power.mp??0)? .45:0)
  },0)
  const home=tile(lord)==='k'
  const keep=home?lord:map.spawns?.find(u=>u.side===0&&u.type==='leader'&&known(u))
  const pressure=danger(lord)
  const guards=friends.filter(u=>u!==lord&&M.distance(lord,u)<=2).length
  const ranged=friends.filter(u=>reach(rank.get(u.id))>1).length
  const counts={muster:0,other:0,economy:0,attack:0,move:0,end:0}
  kinds.forEach((k,i)=>{counts[group(k)]+=turn.history[i]})
  const groups=options.map(a=>group(a.kind)),sums={}
  base.forEach((b,i)=>{const g=groups[i];sums[g]=(sums[g]??0)+Math.exp(b)})
  const fight=!!sums.attack
  const offered=!!sums.muster
  const city=v.config.mode==='city'
  const develop=city&&(M.ecoCount(v,0)<v.config.buildings||
    (v.config.project!=='off'&&M.projectLevel(v,0)<3))
  const construction=options.some(a=>['build','upgrade','capital','project'].includes(a.op))
  const fronts=foes.length>0||!!v.fog
  const quota=Math.max(1,Math.ceil((friends.length-1)*(v.round<=4? .3:.55)))
  const fresh=a=>a.kind==='move'&&a.id!==lord.id&&!turn.last.has(a.id)
  const contact=a=>foes.some(u=>M.distance(u,a)<=reach(rank.get(a.id)))
  const active=options.some(a=>fresh(a)&&(contact(a)||pressure>0))
  const advance=active||(fronts&&turn.last.size<quota&&options.some(fresh))
  const escape=pressure>=1.5&&options.some(a=>a.kind==='move'&&a.id===lord.id&&danger(a)<pressure)
  const build=construction&&!counts.economy
  const expand=offered&&!counts.muster
  // Group targets replace the old normalizers before applying local costs.
  // In particular, if only the leader can move, its penalty must still matter.
  const mass={
    attack:4.6,
    move:active?2.3:advance||escape?1.8:-1.6,
    end:fight?-3.5:expand||build?-1.9:advance||escape?-1:1.2,
    muster:(friends.length<11?3.7:2.7)-1.5*counts.muster,
    economy:(construction?2.2:develop?1.1:-.4)-1.1*counts.economy,
    other:.9-1.1*counts.other
  }
  const recruits=new Map()
  const adjustment=a=>{
    const u=units.get(a.id)
    if(a.kind==='hireHero')return 1.3
    if(a.kind==='recruit'){
      if(!recruits.has(a.type)){
        const troop=M.twilightUnit(v,{side:0,type:a.type})
        const long=reach(M.stats(troop))>1
        recruits.set(a.type,long?(ranged*2<friends.length?1.6:.45):0)
      }
      return recruits.get(a.type)
    }
    if(a.kind==='move'){
      const repeat=turn.last.has(u.id)?1.8:0
      if(u===lord){
        const safe=danger(a)
        const retreat=clamp(pressure-safe,-3,3)
        const distance=keep?M.distance(lord,keep)-M.distance(a,keep):0
        const back=tile(a)==='k'
        const exit=home&&!back?(pressure>=1.5?2:7):0
        return 1.6*retreat-.8*safe-exit+(back?3:0)
          +(!home? .9*clamp(distance,-3,3):0)-repeat
      }
      const guarding=M.distance(lord,u)<=2,screen=M.distance(lord,a)<=2
      const support=friends.some(f=>f!==u&&M.distance(f,a)<=2)
      const hit=contact(a)
      const gap=guarding&&!screen&&guards<=2
      const ground=tile(a)
      return (hit?1.1:0)+(screen&&pressure>0?1:0)-(gap&&!hit?2.2:0)
        +(support? .4:hit?-.3:-.8)+(['f','h','k','v'].includes(ground)? .35:0)-repeat
    }
    if(a.kind==='attack'){
      const t=units.get(a.target),weapon=rank.get(a.id).attacks[a.attack??0]
      if(!t||!weapon)return 0
      const power=(weapon.damage??0)*(weapon.strikes??1)
      return Math.min(1.4,power/t.hp)+(weapon.reach>1? .4:0)
    }
    if(a.kind==='economy'){
      if(a.op==='upgrade'||a.op==='capital')return develop?2.7:1.8
      if(a.op==='build'&&['market','hall'].includes(a.type))return .8
      if(a.op==='sell'||a.op==='buy'&&!develop)return -1.3
    }
    if(a.kind==='order'&&a.order==='ward')return pressure>0?2.3:1
    if(a.kind==='learn'||a.kind==='unequip')return -2
    if(a.kind==='levelHero'&&offered)return -1
    if(a.kind==='promote'||a.kind==='talent')return 1.4
    return 0
  }
  return options.map((a,i)=>{
    const g=groups[i]
    return base[i]-Math.log(sums[g])+mass[g]+adjustment(a)
  })
}
