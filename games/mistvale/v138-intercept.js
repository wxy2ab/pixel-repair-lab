// Break an incoming volley before the other players take their turns.
// Rank visible attackers by the damage they could bring to the keep,
// including fresh movement next turn even if they have already acted.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d}=M
  const {act,item,move,sum}=M.v11Orders
  const free=u=>!u.acted&&!u.guard
  const seen=(s,p)=>!s.fog||M.explored(s,p)
  function safe(c,u,p){
    if(!seen(c.s,p)||M.wildAt?.(c.s,p))return false
    const fort=M.defensePreview?.(c.s,u,p)
    return !fort?.failed&&!(fort?.damage>=u.hp*.25)
  }
  function danger(c,p){
    const targets=[]
    for(const v of c.foes){
      const r=c.range.get(v),gap=d(v,p)
      if(gap>r.reach+r.mp+2)continue
      let power=0
      for(const w of r.attacks){
        const steps=Math.max(0,gap-w.reach)
        if(steps>r.mp+2)continue
        const weight=!steps?1:steps<=r.mp?.85:.32
        power=Math.max(power,w.damage*w.strikes*weight)
      }
      // Near the limit of a unit's stride, a longbow still has several
      // possible firing hexes. Infantry must get all the way to the keep.
      const ranged=r.reach>=3
      targets.push({v,power,priority:power+(ranged?12:0)+(gap<=r.reach?8:0)-v.hp*.25})
    }
    return targets.sort((a,b)=>b.priority-a.priority)
  }
  function fire(c,u,v){
    let best
    for(const [i] of c.range.get(u).attacks.entries()){
      const f=M.preview(c.s,u.id,v.id,i)
      if(!f)continue
      const damage=M.expected(f.attacker),loss=M.expected(f.defender)
      const value=Math.min(damage,v.hp*1.2)+Math.min(1,damage/v.hp)*10-loss*.42
      if(!best||value>best.value)best={u,i,value,damage}
    }
    return best
  }
  function position(c,live,u,v){
    const r=c.range.get(u),reply=c.range.get(v).reach
    let best=-Infinity,pick
    for(const p of M.moves(live,u.id,false,true)){
      const gap=d(p,v)
      if(gap>r.reach||!safe(c,u,p)||!M.inReach(c.s,p,v,r.reach))continue
      const cover=M.terrainInfo(c.s,p.x,p.y,u,0,r).defense
      const risk=sum(c.foes,b=>d(p,b)<=c.range.get(b).reach)
      const value=cover*.17-risk*2+(gap>reply?7:0)-d(p,c.chief)*.8-p.cost*.2
      if(value>best){best=value;pick=p}
    }
    if(pick)return move(u,pick)
  }
  function counter(c,live,targets,moved){
    const line=c.line.filter(free)
    for(const {v} of targets){
      const shooters=[],arrivals=[]
      for(const u of line){
        const r=c.range.get(u),gap=d(u,v)-r.reach
        if(gap>u.mp)continue
        const h=gap<=0&&fire(c,u,v)
        if(h)shooters.push(h)
        else if(u.mp&&!moved.has(u.id))arrivals.push(u)
      }
      if(shooters.length){
        const {u,i,damage}=shooters.sort((a,b)=>b.value-a.value)[0]
        if(v.hp>damage&&v.hp>=10){
          if(!u.gear)for(const type of ['drakeplate','emberseal','prism'])
            if(M.usable(c.s,u,type))return {v,a:item(u,type,'equip')}
          if(M.usable(c.s,u,'hawkbrew'))return {v,a:item(u,'hawkbrew')}
        }
        return {v,a:{kind:'attack',id:u.id,target:v.id,attack:i}}
      }
      const strength=u=>Math.max(...c.range.get(u).attacks.map(w=>w.strikes*w.damage))
      arrivals.sort((a,b)=>strength(b)-strength(a)||d(a,v)-d(b,v))
      for(const u of arrivals){
        const a=position(c,live,u,v)
        if(a)return {v,a}
      }
    }
  }
  function reinforce(c,total,targets){
    const {s,chief,range}=c,pool=s.commands?.[0]
    const missing=range.get(chief).hp-chief.hp
    if(missing>=12){
      for(const type of ['potion','daybreak','aurora'])if(M.usable(s,chief,type))return item(chief,type)
      const make=act('craft','potion')
      if(M.economy.quote(s,make))return make
    }
    if(total<chief.hp*.7)return
    if(!chief.gear)for(const gear of ['phoenix','cloak','wardglass'])
      if(M.usable(s,chief,gear))return item(chief,gear,'equip')
    const magic=sum(targets,t=>range.get(t.v).attacks.some(w=>w.magic)?t.power:0)
    const tonic=magic>total*.5?'veilmist':'oakbalm'
    if(M.usable(s,chief,tonic))return item(chief,tonic)
    if(pool&&!pool.used&&pool.points>=2)
      return {kind:'order',id:chief.id,order:missing>=10&&pool.points>=3?'heal':'ward'}
    if(total>=chief.hp){
      if(!chief.tonic){
        const brew=act('craft',tonic)
        if(M.economy.quote(s,brew))return brew
      }
      const train=act('train','vigor',{id:chief.id})
      if(M.economy.quote(s,train))return train
      if(!chief.gear){
        const make=act('craft','cloak')
        if(M.economy.quote(s,make))return make
      }
    }
  }
  // Leaving a keep suspends recruitment. Require a major reduction in
  // overlapping attack ranges and a credible lethal volley before moving.
  function evade(c,live,total){
    const {chief,range,s}=c
    if(!free(chief)||!chief.mp||total<chief.hp*1.55||chief.gear==='phoenix')return
    let best=total*.5,pick
    for(const p of M.moves(live,chief.id,false,true)){
      if(!safe(c,chief,p))continue
      const cover=M.terrainInfo(s,p.x,p.y,chief,0,range.get(chief)).defense
      const risk=sum(danger(c,p),t=>t.power)+d(chief,p)*1.3+(55-cover)*.34
      if(risk<best){best=risk;pick=p}
    }
    if(pick)return move(chief,pick)
  }
  M.v138Intercept=(s,base,track)=>{
    if(!base)return base
    const {round,seat}=s,moved=new Set(),fired=new Set()
    let focus,done=false,steps=0
    function plan(live){
      const view=M.v4Visible(live)
      if(!view.units.some(u=>!u.side&&u.type==='leader'))return
      const c=M.v7Context(view),targets=danger(c,c.chief)
      if(!targets.length)return
      const i=targets.findIndex(t=>t.v.id===focus)
      if(i>0)targets.unshift(...targets.splice(i,1))
      const hit=counter(c,live,targets,moved)
      if(hit){
        const {v,a}=hit
        focus=v.id
        if(a.kind==='move')moved.add(a.id)
        if(a.kind==='attack')fired.add(a.id)
        return a
      }
      const total=sum(targets,t=>t.power)
      if(total>=c.chief.hp*.7){
        for(const u of c.line){
          if(!fired.has(u.id)||!u.acted||!targets.some(t=>M.inReach(view,u,t.v)))continue
          for(const type of ['skyhorn','hourglass'])if(M.usable(view,u,type))return item(u,type)
        }
      }
      const a=reinforce(c,total,targets)
      if(a)return a
      const escape=evade(c,live,total)
      if(escape)done=true
      return escape
    }
    return {...base,next(live=s){
      if(live.phase!=='playing'||live.side||live.round!==round||live.seat!==seat)return null
      if(!done&&++steps<=32){
        const a=plan(live)
        if(a){track?.(done?'evade':a.op||a.item||a.order||a.kind);return a}
        done=true
      }
      return base.next(live)
    }}
  }
})()
