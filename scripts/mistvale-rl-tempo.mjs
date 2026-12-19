// A public, weight-independent proposal distribution and additive log prior.
// Sampling and logp both use the unmodified recurrent actor on the same slate.
import {infer} from './mistvale-rl-actor.mjs'
import {kinds,menu,newTurn,record,random,encode} from './mistvale-rl-menu.mjs'
import {observe} from './mistvale-rl-observe.mjs'

export function tempoSample(all,rand,cap=48){
  if(all[0]?.kind!=='end'||!Number.isInteger(cap)||cap<2)throw Error('Invalid tempo menu')
  if(all.length<=cap)return all
  const out=[all[0]],pool=new Set(all.slice(1))
  // First keep every command class. Then cover as many distinct actors
  // and economic operations as fit, with equal chance per subgroup.
  const draw=q=>{
    const i=Math.floor(rand()*q.length),a=q[i]
    q[i]=q.at(-1);q.pop()
    return a
  }
  const cover=key=>{
    const seen=new Set(out.map(key)),by=new Map()
    for(const a of pool){
      const k=key(a)
      if(seen.has(k))continue
      if(!by.has(k))by.set(k,[])
      by.get(k).push(a)
    }
    const groups=[...by.values()]
    while(groups.length&&out.length<cap){
      const a=draw(draw(groups))
      pool.delete(a)
      out.push(a)
    }
  }
  cover(a=>a.kind)
  cover(a=>a.kind==='economy'?'eco/'+a.op:a.kind==='move'||a.kind==='attack'?a.kind+'/'+a.id:a.kind)
  const rest=[...pool]
  while(out.length<cap)out.push(draw(rest))
  return out
}

function group(a){
  switch(a.kind){
    case 'move':case 'attack':case 'end':case 'economy':return a.kind
    case 'recruit':case 'hireHero':return 'muster'
    default:return 'other'
  }
}
const total=(turn,g)=>kinds.reduce((s,kind,i)=>s+(group({kind})===g?turn.history[i]:0),0)

export function tempoBias(M,v,turn,options){
  const map=M.mapOf(v),layer=map.layers?.[0]??map
  const known=p=>!v.fog||M.explored(v,p)
  const units=new Map(v.units.filter(u=>u.hp>0&&(!u.side||known(u))).map(u=>[u.id,u]))
  const foes=[...units.values()].filter(u=>u.side>0),leaders=foes.filter(u=>u.type==='leader')
  const goals=leaders.length?leaders:foes.length?foes:
    [{x:Math.floor(layer.w/2),y:Math.floor(layer.h/2),z:0}]
  const distance=p=>goals.reduce((n,q)=>Math.min(n,M.distance(p,q)),Infinity)
  const fresh=options.some(a=>a.kind==='move'&&!turn.last.has(a.id))
  const fight=options.some(a=>a.kind==='attack')
  const contact=foes.length>0||!!v.fog
  const city=v.config.mode==='city'
  const needsProject=city&&v.config.project!=='off'&&M.projectLevel(v,0)<3
  const develop=city&&(needsProject||M.ecoCount(v,0)<v.config.buildings)
  const work=develop&&options.some(a=>a.op==='project'||a.op==='build')
  const mass={
    attack:4.6,move:!contact?-2:fresh?2:-1.2,
    end:fight?-3:fresh&&contact?-2.3:1.6,
    muster:(develop?-.4:1.2)-1.7*total(turn,'muster'),
    economy:(work?2.6:develop?1.3:0)-.95*total(turn,'economy'),
    other:.7-1.2*total(turn,'other')
  }
  const preferences=options.map(a=>{
    if(a.kind==='attack'){
      const target=units.get(a.target)
      return target?.type==='leader'?1.8:0
    }
    if(a.kind==='move'){
      const u=units.get(a.id)
      const delta=distance(u)-distance(a)
      const reach=M.stats(u).attacks.reduce((n,x)=>Math.max(n,x.reach),0)
      const near=foes.some(q=>M.distance(a,q)<=reach)
      const village=known(a)&&layer.tiles[a.y][a.x]==='v'&&v.villages[M.villageKey(a)]!==0
      return .8*Math.max(-4,Math.min(4,delta))+(near?1.3:0)+(village?1:0)
        -(turn.last.has(a.id)?3:0)+(v.fog&&!known(a)?.6:0)
    }
    if(a.kind==='economy'){
      if(a.op==='project')return 5
      if(a.op==='build')return (develop?2.8:1)+(['mill','quarry'].includes(a.type)?1:0)
      if(develop&&a.op==='buy'){
        const project=v.eco.projects?.[0]
        const cost=project&&M.projects[project.type].stages[project.level]?.cost
        const need=(cost?.[a.type]??(['wood','stone'].includes(a.type)?4:0))-M.ecoStock(v,0)[a.type]
        return need>0?2-.25*Math.abs(a.amount-need):-2
      }
      return develop?-1:0
    }
    return a.kind==='promote'||a.kind==='talent'?1:0
  })
  // Average over each group using its own normalizer. Larger armies and
  // repeated shop offers cannot silently change the chance of ending a turn.
  const sums={}
  options.forEach((a,i)=>{
    const g=group(a)
    sums[g]=(sums[g]??0)+Math.exp(preferences[i])
  })
  return options.map((a,i)=>mass[group(a)]+preferences[i]-Math.log(sums[group(a)]))
}

export function tempoPlayer(M,net,{seed=1,cap=48,greedy=false,onDecision=null,onLimit=null}={}){
  const history={},rand=random(seed),proposals=random(seed^0xbde1a5)
  let hidden
  return initial=>{
    const turn=newTurn(initial)
    return {next(v=initial){
      const all=menu(M,v,turn)
      if(all.length===1){
        if(turn.n>=turn.limit)onLimit?.(v.round)
        return all[0]
      }
      const options=tempoSample(all,proposals,cap)
      const input=encode(M,v,observe(M,v),turn,options,history)
      input.bias=tempoBias(M,v,turn,options)
      const y=infer(net,input,hidden,greedy?null:rand)
      const action=options[y.chosen]
      onDecision?.({input,options,raw:all.length,round:v.round,seat:v.seat,previous:hidden,...y})
      hidden=y.h
      record(turn,action)
      return action
    }}
  }
}
