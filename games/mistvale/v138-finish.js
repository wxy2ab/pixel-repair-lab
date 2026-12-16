// Assemble a volley before spending the once-per-turn order. Retarget
// survivors on elimination maps, then sweep unexplored ground in parallel.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d}=M
  const {move,item,near,sum,act}=M.v11Orders
  const ready=u=>!u.acted&&!u.guard
  const known=(s,p)=>!s.fog||M.explored(s,p)
  function safe(c,u,p){
    if(!known(c.s,p))return true
    if(M.wildAt?.(c.s,p))return false
    const fort=M.defensePreview?.(c.s,u,p)
    return !fort?.failed&&!(fort?.damage>=u.hp*.5)
  }
  function shot(c,u,v){
    if(d(u,v)>c.range.get(u).reach)return
    let best
    for(const [i,w] of c.range.get(u).attacks.entries()){
      if(d(u,v)>w.reach)continue
      const f=M.preview(c.s,u.id,v.id,i)
      if(!f)continue
      const damage=M.expected(f.attacker),loss=M.expected(f.defender)
      const value=Math.min(damage,v.hp*1.25)-.48*loss
      if(!best||value>best.value)best={u,i,damage,value,strikes:w.strikes}
    }
    return best
  }
  // Reserve the last defenders when hostile troops can reach our keep.
  // The commander is never an attacker, even after the last rival falls.
  function force(c){
    const troops=c.line.filter(ready)
    if(!c.threats.length)return troops
    return troops.filter(u=>d(u,c.chief)>6)
  }
  function target(c,troops){
    const late=c.map.limit-c.s.round<=3
    let best=-Infinity,pick
    for(const v of c.foes){
      const lord=v.type==='leader'
      if(!lord&&(c.map.rules.victory!=='eliminate'||c.ranked.some(t=>t.side===v.side&&t.lord)))continue
      let shooters=0,gap=Infinity
      for(const u of troops){
        const spare=d(u,v)-c.range.get(u).reach-u.mp
        if(spare<=0)shooters++
        gap=Math.min(gap,spare)
      }
      if(lord&&(!shooters||shooters<2&&v.hp>24&&!late))continue
      if(!lord&&!late&&c.foes.length>troops.length+1)continue
      const score=(lord?100:0)+Math.min(4,shooters)*9-gap*2-v.hp*.35
      if(score>best){best=score;pick=v}
    }
    return pick
  }
  // Plan one legal step at a time. Give scarce adjacent positions to
  // melee first, keep ranged units at range, and build a single group
  // that can all receive Surge after moving.
  function stage(c,live,troops,v,shots,moved,pursue){
    const lord=v.type==='leader'
    const anchors=shots.map(h=>h.u)
    const gaps=u=>d(u,v)-c.range.get(u).reach-u.mp
    const advanceAllowed=!lord&&!shots.length&&pursue
    const options=troops.filter(u=>u.mp&&!moved.has(u.id)&&!anchors.includes(u)&&(advanceAllowed||gaps(u)<=0))
    options.sort((a,b)=>Number(gaps(a)>0)-Number(gaps(b)>0)||
      (gaps(a)>0?gaps(a)-gaps(b):c.range.get(a).reach-c.range.get(b).reach||gaps(b)-gaps(a)))
    let advance
    for(const u of options.slice(0,8)){
      const r=c.range.get(u)
      let best=-Infinity,pick,canShoot=false
      // Query legal destinations on the acting player's board. Assess
      // their defenses and all combat only on the visible copy.
      for(const p of M.moves(live,u.id,false,true)){
        const gap=d(p,v)
        const hit=gap<=r.reach&&M.inReach(c.s,p,v,r.reach)
        if(!hit&&(!advanceAllowed||canShoot||gap>=d(u,v)))continue
        if(!safe(c,u,p))continue
        const cover=known(c.s,p)?M.terrainInfo(c.s,p.x,p.y,u,0,r).defense:0
        const q=hit?5*sum(anchors,x=>d(x,p)<=1)+gap+.08*cover-p.cost*.2:-gap*7+.06*cover
        if(hit&&!canShoot||q>best){best=q;pick=p;canShoot=hit}
      }
      if(canShoot)return {action:move(u,pick),role:'assemble'}
      if(pick&&!advance)advance={action:move(u,pick),role:'pursue'}
    }
    return advance
  }
  function volley(c,v,shots,total){
    shots.sort((a,b)=>b.value-a.value)
    const {s}=c,{u,i,damage}=shots[0],pool=s.commands?.[0]
    if(v.hp>Math.max(7,damage*.75)&&pool&&!pool.used&&pool.points>=3){
      let score=0,center
      for(const p of c.own){
        const n=sum(shots,h=>d(h.u,p)<=1?h.strikes:0)
        if(n>score){score=n;center=p}
      }
      if(center)return {kind:'order',id:center.id,order:'charge'}
    }
    if(v.hp>7&&total<v.hp*1.7){
      if(!u.gear)for(const gear of ['drakeplate','emberseal','prism']){
        if(M.usable(s,u,gear))return item(u,gear,'equip')
      }
      if(M.usable(s,u,'hawkbrew'))return item(u,'hawkbrew')
      if(!i&&v.type==='leader'&&total<v.hp*1.2&&!c.threats.length&&!c.map.rules.city){
        const train=act('train','flurry',{id:u.id})
        if(M.economy.quote(s,train))return train
      }
    }
    return {kind:'attack',id:u.id,target:v.id,attack:i}
  }
  // Select headings from public start locations or the current fog
  // boundary. Recompute after each move so scouts split up as fog clears.
  function scout(c,live,troops,moved){
    if(!c.s.fog||c.threats.length||c.foes.some(v=>v.type==='leader'))return
    const goals=M.scoutGoals(c.s)
    if(!goals.length)return
    const scouts=troops.filter(u=>u.mp&&!moved.has(u.id)&&u.hp>=c.range.get(u).hp*.45&&
      near(u,c.foes)>c.range.get(u).reach+1)
    const score=u=>near(u,goals)-u.mp-M.visionRadius(c.s,u)
    scouts.sort((a,b)=>score(a)-score(b))
    for(const u of scouts.slice(0,4)){
      let best=0,pick
      const start=near(u,goals)
      for(const p of M.moves(live,u.id,false,true)){
        const progress=start-near(p,goals)
        if(progress<=0&&known(c.s,p)||!safe(c,u,p))continue
        const danger=sum(c.foes,v=>d(p,v)<=c.range.get(v).reach)
        const value=progress*4+(!known(c.s,p)?6:0)+sum(goals,g=>d(p,g)<=3)-danger*10
        if(value>best){best=value;pick=p}
      }
      if(pick)return move(u,pick)
    }
  }
  M.v138Finish=(s,base,track)=>{
    if(!base)return base
    const {round,seat}=s,moved=new Set(),fired=new Set()
    let focus,scouts=0,pursuers=0,steps=0,done=false
    function plan(live){
      const view=M.v4Visible(live)
      if(!view.units.some(u=>!u.side&&u.type==='leader'))return
      const c=M.v7Context(view),troops=force(c)
      if(c.threats.length>1||c.threats.length&&c.chief.hp<c.range.get(c.chief).hp*.72)return
      const v=c.foes.find(u=>u.id===focus)??target(c,troops)
      if(v){
        if(v.id!==focus){focus=v.id;fired.clear();pursuers=0}
        const shots=troops.map(u=>shot(c,u,v)).filter(Boolean)
        const total=sum(shots,h=>h.damage)
        if(total<v.hp*1.22){
          const step=stage(c,live,troops,v,shots,moved,pursuers<3)
          if(step){
            moved.add(step.action.id)
            if(step.role==='pursue')pursuers++
            return step
          }
        }
        if(shots.length){
          if(v.type==='leader'&&total<Math.min(24,v.hp*.5)&&!fired.size&&c.map.limit-round>3)return
          const a=volley(c,v,shots,total)
          if(a.kind==='attack')fired.add(a.id)
          return {action:a}
        }
        if(v.type==='leader')for(const u of c.line){
          if(!fired.has(u.id)||!u.acted||!M.inReach(view,u,v))continue
          for(const use of ['skyhorn','hourglass'])if(M.usable(view,u,use))return {action:item(u,use)}
        }
      }
      if(scouts<3){
        const a=scout(c,live,troops,moved)
        if(a){scouts++;moved.add(a.id);return {action:a,role:'scout'}}
      }
    }
    return {...base,next(live=s){
      if(live.phase!=='playing'||live.side||live.round!==round||live.seat!==seat)return null
      if(!done&&++steps<=40){
        const step=plan(live)
        if(step){
          const a=step.action
          track?.(step.role||a.op||a.order||a.item||a.kind)
          return a
        }
        done=true
      }
      return base.next(live)
    }}
  }
})()
