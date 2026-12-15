// Attack a visible commander before another round of healing and recruitment.
// Burst commits a firing line. Flank can open a blocked lane and bring in
// a second rank with movement orders. All reservations expire this turn.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,economy:E}=M
  const {act,item,move}=M.v11Orders
  const ready=u=>!u.guard&&!u.acted
  const count=(units,f)=>units.reduce((n,u)=>n+Number(f(u)),0)
  const sees=(s,p)=>!s.fog||M.explored(s,p)
  function target(c,flank){
    const {chief,range,line,ranked,threats}=c
    let best=-Infinity,lord
    for(const t of ranked){
      const v=t.lord
      if(!v)continue
      const near=count(line,u=>ready(u)&&d(u,v)<=u.mp+range.get(u).reach)
      const wave=count(line,u=>ready(u)&&d(u,v)<=u.mp+range.get(u).reach+range.get(u).mp)
      if(!near&&(!flank||wave<3))continue
      if(threats.length>=2&&d(v,chief)>8&&near<4)continue
      const value=near*12+wave*2-t.guarded*1.4-v.hp*.25+Math.max(0,10-d(v,chief))
      if(value>best){best=value;lord=v}
    }
    return lord
  }

  // Only the legal movement overlay uses the live board. Never query a
  // hidden fort's damage, even when it is reachable from a scouted tile.
  function cells(c,live,u){
    return M.moves(live,u.id,false,true).filter(p=>sees(c.s,p)&&!M.wildAt?.(c.s,p)&&
      !M.defensePreview?.(c.s,u,p)?.failed)
  }
  function firepower(c,u,p,v){
    const s=c.s,r=c.range.get(u),gap=d(p,v)
    if(gap>r.reach||!M.inReach(s,p,v,r.reach))return
    const from=u===p?u:{...u,x:p.x,y:p.y,z:p.z??0}
    let best
    for(const [i,w] of r.attacks.entries()){
      if(gap>w.reach)continue
      const f=M.forecast(s,from,v,w)
      const damage=M.expected(f.attacker),loss=M.expected(f.defender)
      const value=damage-.4*loss+(u===p?2:0)+.08*M.evasion(s,from)
      if(!best||value>best.value)best={u,p,i,damage,value}
    }
    return best
  }
  // A shooter with a single firing hex gets first choice. A back-rank
  // archer may stand farther away, leaving an adjacent hex for infantry.
  function formation(c,live,v,flank){
    const choices=[],reserve=[]
    for(const u of c.line){
      if(!ready(u))continue
      const r=c.range.get(u),gap=d(u,v)-r.reach
      if(gap>u.mp+(flank?r.mp:0))continue
      const here=firepower(c,u,u,v)
      if(here){choices.push([here]);continue}
      if(!u.mp){
        if(flank)reserve.push({u,gap})
        continue
      }
      const options=[]
      let forward
      for(const p of cells(c,live,u)){
        const h=firepower(c,u,p,v)
        if(h){options.push(h);continue}
        if(!flank||options.length||d(p,v)>=d(u,v))continue
        const rest=d(p,v)-r.reach
        if(rest>r.mp)continue
        const danger=count(c.foes,b=>d(b,p)<=c.range.get(b).reach)
        const value=-rest*6-danger+.08*M.terrainInfo(c.s,p.x,p.y,u,0,r).defense
        if(!forward||value>forward.value)forward={u,p,gap:rest,value}
      }
      if(options.length)choices.push(options.sort((a,b)=>b.value-a.value))
      else if(forward)reserve.push(forward)
      else if(flank&&u.mp<r.mp&&gap<=r.mp)reserve.push({u,gap})
    }
    const occupied=new Set(),hits=[]
    for(const options of choices.sort((a,b)=>a.length-b.length||b[0].value-a[0].value)){
      const h=options.find(x=>!occupied.has(M.villageKey(x.p)))
      if(!h)continue
      occupied.add(M.villageKey(h.p))
      hits.push(h)
    }
    hits.sort((a,b)=>b.value-a.value)
    return {hits,damage:hits.reduce((n,h)=>n+h.damage,0),reserve,occupied}
  }
  function quote(s,op,type,data){
    const a=act(op,type,data)
    if(E.quote(s,a))return a
  }
  function boost(c,u,i,lord){
    const {s,chief,range,threats}=c
    if(lord.hp<=8)return
    if(!u.gear||u.gear==='prism'){
      for(const gear of ['drakeplate','emberseal','prism'])
        if(M.usable(s,u,gear))return item(u,gear,'equip')
    }
    if(M.usable(s,u,'hawkbrew'))return item(u,'hawkbrew')
    if(M.townBlocked(s,'actions')||threats.length&&chief.hp<range.get(chief).hp-12)return
    const train=!u.training?.skill&&((!i&&quote(s,'train','flurry',{id:u.id}))||quote(s,'train','focus',{id:u.id}))
    return train||!u.gear&&quote(s,'craft','prism')||!u.tonic&&quote(s,'craft','hawkbrew')
  }
  function repeat(c,lord,fired){
    let pick
    for(const u of c.line){
      if(!u.acted||!fired.has(u.id))continue
      const h=firepower(c,u,u,lord)
      if(h&&(!pick||h.value>pick.value))pick=h
    }
    if(!pick)return
    const {s}=c,u=pick.u
    for(const use of ['skyhorn','hourglass'])if(M.usable(s,u,use))return item(u,use)
    if(!c.threats.length&&s.gold[0]>=21&&(lord.hp<=pick.damage*2||c.map.limit-s.round<=2))
      return quote(s,'craft','skyhorn')
  }
  // A defender directly between a reserve and the keep can consume the
  // whole second wave. Clear it with a unit that cannot hit the lord.
  function clear(c,lord,hits){
    let high=-Infinity,pick
    for(const u of c.line){
      if(!ready(u)||hits.some(h=>h.u===u))continue
      for(const v of c.foes){
        if(v===lord||v.side!==lord.side||d(v,lord)>3)continue
        const h=firepower(c,u,u,v)
        if(!h)continue
        const q=h.value+Math.min(1,h.damage/v.hp)*25-d(v,lord)*4
        if(q>high){high=q;pick={kind:'attack',id:u.id,target:v.id,attack:h.i}}
      }
    }
    return pick
  }
  M.v136Assault=(s,base,mode,track)=>{
    if(!base||!['burst','flank'].includes(mode))return base
    const round=s.round,seat=s.seat,flank=mode==='flank'
    const fired=new Set(),advanced=new Set()
    let focus,committed=false,steps=0,pending,refills=0,done=false
    function plan(live){
      const view=M.v4Visible(live)
      if(!view.units.some(u=>!u.side&&u.type==='leader'))return
      const c=M.v7Context(view),{own,chief,threats,range}=c
      const lord=focus===undefined?target(c,flank):c.foes.find(v=>v.id===focus)
      if(!lord)return
      focus=lord.id
      if(pending!==undefined){
        const u=c.line.find(u=>u.id===pending)
        const h=u&&ready(u)&&firepower(c,u,u,lord)
        if(h){
          const a=boost(c,u,h.i,lord)
          if(a)return a
          fired.add(u.id)
          pending=undefined
          return {kind:'attack',id:u.id,target:lord.id,attack:h.i}
        }
        pending=undefined
      }
      const wave=formation(c,live,lord,flank)
      const {hits,damage,occupied,reserve}=wave
      const late=c.map.limit-round<=3
      const urgent=late||threats.length>=2
      if(!committed&&damage>=lord.hp*(urgent?.52:.8))committed=true
      const pool=view.commands[0]
      if(flank&&!committed&&threats.length<2){
        const step=reserve.filter(t=>t.p&&!advanced.has(t.u.id)&&!occupied.has(M.villageKey(t.p)))
          .sort((a,b)=>a.gap-b.gap)[0]
        if(step&&advanced.size<5){
          advanced.add(step.u.id)
          return move(step.u,step.p)
        }
        const tired=reserve.filter(({u,gap})=>gap>0&&gap<=range.get(u).mp&&u.mp<range.get(u).mp)
        if(tired.length&&refills<2){
          const {u}=tired.sort((a,b)=>a.gap-b.gap)[0]
          const sprint=tired.filter(t=>t.gap<=t.u.mp+3)
          if(sprint.length&&!pool.used&&pool.points>=2){
            const score=p=>count(sprint,t=>d(t.u,p)<=1)
            const center=own.slice().sort((a,b)=>score(b)-score(a))[0]
            refills++
            return {kind:'order',id:center.id,order:'march'}
          }
          const use=tired.length>1?'tailwind':'elixir'
          const recipient=tired.length>1?chief:u
          if(M.usable(view,recipient,use)){
            refills++
            return item(recipient,use)
          }
          const a=quote(view,'craft',use)
          if(a)return a
        }
        const block=clear(c,lord,hits)
        if(block)return block
      }
      if(!hits.length)return repeat(c,lord,fired)
      if(!committed&&!late&&damage<Math.min(27,lord.hp*.52))return
      committed=true
      const {u,p}=hits[0]
      if(!pool.used&&pool.points>=3&&lord.hp>8){
        const boost=a=>count(hits,h=>d(h.u,a)<=1)
        const center=own.filter(a=>d(u,a)<=1).sort((a,b)=>boost(b)-boost(a))[0]
        return {kind:'order',order:'charge',id:center.id}
      }
      pending=u.id
      if(p!==u)return move(u,p)
      const a=boost(c,u,hits[0].i,lord)
      if(a)return a
      fired.add(u.id)
      pending=undefined
      return {kind:'attack',id:u.id,target:lord.id,attack:hits[0].i}
    }
    return {...base,next(live=s){
      if(live.phase!=='playing'||live.side||live.round!==round||live.seat!==seat)return null
      if(!done&&++steps<=44){
        const a=plan(live)
        if(a){track?.(a.op||a.order||a.item||a.kind);return a}
        done=true
      }
      return base.next(live)
    }}
  }
})()
