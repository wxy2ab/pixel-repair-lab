import {M} from './mistvale-v13-auto-search.mjs'
import './mistvale-evolution-policy.mjs'

// A second family of multi-turn actions. Do not replace the starting build,
// auction, draft, or ordinary controller. Stock a shared movement refill
// after the economy is working, then compare legal attacks on visible goals.
export function installInitiative(M){
  const previous=M.v1313Turn,E=M.economy
  const {item,act,build}=M.v11Orders
  function quote(s,op,type,extra){
    const a=act(op,type,extra)
    if(E.quote(s,a))return a
  }
  function prepare(c,p){
    const {s,chief,line,range,threats,map}=c
    const missing=range.get(chief).hp-chief.hp
    if(p.armor&&!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
    if(threats.length||missing>=10||map.limit-s.round<2)return
    if(line.length<p.force||!E.has(s,0,'market')||!E.has(s,0,'academy'))return
    if(p.armor&&!chief.gear){
      const cloak=quote(s,'craft','cloak')
      if(cloak)return cloak
    }
    if(E.has(s,0,'sanctum',2))return
    if(!E.has(s,0,'sanctum',1,3)){
      const a=build(s,'sanctum',3,1)
      if(a?.op==='upgrade'||a?.op==='build')return a
      return
    }
    if((s.bag.tailwind??0)<p.wind){
      const a=quote(s,'craft','tailwind')
      if(a)return a
    }
    if(p.horn&&!s.bag.skyhorn&&s.gold[0]>=35&&line.length>=p.force+2){
      const a=build(s,'sanctum',4,1)
      if(a?.op==='upgrade')return a
      return quote(s,'craft','skyhorn')
    }
  }
  function attack(c,live,p,engaged){
    const {s,chief,line,range,threats,foes}=c
    let best
    for(const v of foes){
      if(v.type!=='leader')continue
      const salvo=M.v134Salvo(c,live,v)
      const ready=line.filter(u=>!u.acted&&!u.guard&&u.mp<range.get(u).mp&&
        M.distance(u,v)<=range.get(u).reach+range.get(u).mp&&!salvo.actors.has(u.id))
      const used=line.filter(u=>u.acted&&!u.guard&&M.inReach(s,u,v,range.get(u).reach))
      const extra=s.bag.skyhorn&&used.length?1:0
      const replenish=s.bag.tailwind?ready.length:0
      const pressure=(salvo.damage+13*(extra+replenish))/v.hp
      if(!best||best.pressure<pressure)best={v,salvo,used,extra,replenish,pressure}
    }
    if(!best)return
    const {v,salvo,used,extra,replenish,pressure}=best
    if(!engaged.has(v.id)&&pressure<(threats.length?1.25:p.commit/100))return
    if(salvo.hits.length){
      const {u,p:dest,i}=salvo.hits[0]
      engaged.add(v.id)
      const pool=s.commands[0]
      if(!pool.used&&pool.points>=3)return {kind:'order',order:'charge',id:u.id}
      if(dest!==u)return M.v11Orders.move(u,dest)
      return {kind:'attack',id:u.id,target:v.id,attack:i}
    }
    if(extra){
      const power=u=>Math.max(...range.get(u).attacks.filter(w=>M.distance(u,v)<=w.reach)
        .map(w=>M.expected(M.forecast(s,u,v,w).attacker)))
      const u=used.sort((a,b)=>power(b)-power(a))[0]
      if(M.usable(s,u,'skyhorn'))return item(u,'skyhorn')
    }
    if(replenish&&M.usable(s,chief,'tailwind'))return item(chief,'tailwind')
  }
  M.v1313Turn=(s,model=M.v1313Model,search=true,running)=>{
    const tree=model?.weights?.program
    const p=tree&&M.evolutionProgram(tree,M.evolutionContext(s))
    if(!p?.wind)return previous(s,model,search,running)
    const original={...model,weights:{...model.weights,program:null}}
    if(!M.townLimits(s).actions||M.mapOf(s).rules.victory!=='leaders')
      return previous(s,original,search,running)
    if(running&&!running())return Promise.resolve(null)
    const base=previous(s,original,search)
    const engaged=new Set(),{round,chapter,seat}=s
    let left=36
    const driver=base&&{...base,next(live=s){
      if(running&&!running()||live.phase!=='playing'||live.side||live.round!==round||
         live.seat!==seat||live.chapter!==chapter)return null
      if(left>0){
        left--
        const c=M.v7Context(M.v4Visible(live))
        if(!c.chief)return null
        const a=attack(c,live,p,engaged)||prepare(c,p)
        if(a)return a
        left=0
      }
      return base.next(live)
    }}
    return running?Promise.resolve(running()?driver:null):driver
  }
}
installInitiative(M)
