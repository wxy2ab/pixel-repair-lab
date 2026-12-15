// A bounded prelude to a regular activation. Use the real legal overlay to
// assemble a firing line. Spending and damage always resolve in M.act.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats,economy:E}=M
  const {act,move,item,near,build}=M.v11Orders
  const ready=u=>!u.acted&&!u.guard
  // Visible indicators of a protracted fight. No faction IDs, model names,
  // seeds, other players' resources, private history or future rolls.
  M.v134Features=live=>{
    const {s,chief,line,range,foes,ranked,threats,map}=M.v7Context(M.v4Visible(live))
    const castles=ranked.filter(t=>t.lord)
    const max=f=>castles.reduce((n,t)=>Math.max(n,f(t)),0)
    const sum=(xs,f)=>xs.reduce((n,t)=>n+Number(f(t)),0)
    return [1,(s.round-13)/7,(s.gold.length-2)/2,+!!s.fog,+!!map.rules.city,+(map.rules.victory==='leaders'),
      +(M.townLimits(s).actions===1),+!M.townLimits(s).actions,
      M.income(s,0)/30,Math.min(s.gold[0]/50,2),M.capitalLevel(s,0)/4,
      line.length/15,sum(line,u=>u.hp)/500,sum(line,u=>!!u.branch)/6,
      sum(line,u=>range.get(u).reach>=3)/10,chief.hp/range.get(chief).hp,threats.length/4,
      sum(line,u=>d(chief,u)<=6)/12,sum(foes,u=>d(chief,u)<=10)/10,
      foes.length/25,sum(foes,u=>u.hp)/800,sum(foes,u=>!!u.branch)/6,
      castles.length/(s.gold.length-1),max(t=>t.guarded)/12,max(t=>t.region)/8,
      max(t=>t.lord.hp)/80,max(t=>Math.max(0,16-t.near))/16,
      +(E.has(s,0,'sanctum',1,3)),+(E.has(s,0,'sanctum',2)),(s.bag.tailwind??0)/4]
      .map(x=>Math.min(3,Math.round(x*1000)/1000))
  }
  function request(s,op,type,data){
    const a=act(op,type,data)
    if(E.quote(s,a))return a
  }
  // The own army can earn enough every turn to replace a few losses.
  // Sell just one surplus lot when there are free slots and a shortfall.
  function payroll(c,live){
    const {s,line,map}=c
    if(s.gold[0]>45||line.length>=27||M.townBlocked(s,'trade')||map.limit-s.round<3)return
    const slots=M.recruitCells(live).length
    if(!slots||s.gold[0]>=slots*18)return
    const stock=M.ecoStock(s)
    const best=['gem','crystal','metal','wood','stone'].map(type=>({type,stock:stock[type],price:E.prices(s,type).sell}))
      .filter(t=>t.stock>=12).sort((a,b)=>b.price-a.price||b.stock-a.stock)[0]
    if(best&&best.price>=3)return request(s,'sell',best.type,{amount:5})
  }
  function focus(c){
    const {line,range,ranked,chief}=c
    let best=-Infinity,pick
    for(const t of ranked){
      if(!t.goal)continue
      const edge=line.filter(u=>d(u,t.goal)<=stats(u).mp+range.get(u).reach+2)
      const local=t.units.filter(v=>d(v,chief)<=10).length
      const q=edge.length*4-t.near-1.2*t.guarded+.8*t.region+Math.min(3,local)*3+
        (t.lord?14-t.lord.hp*.14:0)
      if(q>best){best=q;pick=t}
    }
    return pick
  }
  // Compare the best legal attacks per shooter. Do not add two weapons,
  // two alternate positions or two attacks from the same hex together.
  function salvo(c,live,target){
    const {line,range,s}=c,edges=[]
    for(const u of line){
      const r=range.get(u)
      if(!ready(u)||d(u,target)>u.mp+r.reach)continue
      for(const p of [u,...(u.mp?M.moves(live,u.id,true,true):[])]){
        const gap=d(p,target)
        if(gap>r.reach||!M.inReach(s,p,target,r.reach))continue
        const from=p===u?u:{...u,x:p.x,y:p.y,z:p.z??0}
        for(const [i,w] of r.attacks.entries()){
          if(gap>w.reach)continue
          const f=M.forecast(s,from,target,w)
          const dealt=M.expected(f.attacker),taken=M.expected(f.defender)
          const rank=dealt-.45*taken+(u===p?1.7:0)+.08*M.evasion(s,from)
          edges.push({u,p,i,dealt,rank})
        }
      }
    }
    const actors=new Set(),points=new Set(),hits=[]
    let damage=0
    for(const e of edges.sort((a,b)=>b.rank-a.rank)){
      const k=M.villageKey(e.p)
      if(actors.has(e.u.id)||points.has(k))continue
      actors.add(e.u.id);points.add(k);hits.push(e);damage+=e.dealt
    }
    return {damage,hits,actors}
  }
  M.v134Salvo=salvo
  function fire(c,live,target,volley){
    const {s,own}=c,{u,p,i}=volley.hits[0],pool=s.commands[0]
    if(!pool.used&&pool.points>=3){
      const value=a=>own.reduce((v,b)=>v+Number(volley.actors.has(b.id)&&d(a,b)<=1),0)
      const best=own.filter(a=>d(a,u)<=1).sort((a,b)=>value(b)-value(a))[0]
      return {kind:'order',id:best.id,order:'charge'}
    }
    if(p!==u)return move(u,p)
    if(!u.tonic&&M.usable(s,u,'hawkbrew'))return item(u,'hawkbrew')
    if(!u.gear&&M.usable(s,u,'prism'))return item(u,'prism','equip')
    const q=!i&&request(s,'train','flurry',{id:u.id})||
      !u.tonic&&request(s,'craft','hawkbrew')||!u.gear&&request(s,'craft','prism')
    return q||{kind:'attack',id:u.id,target:target.id,attack:i}
  }
  function march(c,live,goal,walked){
    const {s,line,chief,range,foes,threats}=c
    const candidates=line.filter(u=>u.mp&&ready(u)&&!walked.has(u.id)&&
      (!threats.length||d(u,chief)>8)&&d(u,goal)>range.get(u).reach)
    const loss=u=>d(u,goal)-range.get(u).reach-.45*u.mp
    for(const u of candidates.sort((a,b)=>loss(a)-loss(b))){
      walked.add(u.id)
      const from=d(u,goal)
      let best=0,pick
      for(const p of M.moves(live,u.id,true,true)){
        const gain=from-d(p,goal)
        if(gain<1)continue
        const fire=range.get(u).reach>=d(p,goal)&&M.inReach(s,p,goal,range.get(u).reach)
        const hot=foes.reduce((n,v)=>n+Number(d(p,v)<=range.get(v).reach),0)
        const q=gain*4+Number(fire)*12-hot*.75+.12*(u.mp-p.cost)
        if(q>best){best=q;pick=p}
      }
      if(pick)return move(u,pick)
    }
  }
  // In a prolonged siege, preparation has to precede the town queue.
  // An already chosen second sanctum path remains intact.
  function provisions(c,aggressive){
    const {s,map,line,threats}=c
    if(line.length<6||threats.length>=2||map.limit-s.round<1||M.townBlocked(s,'actions'))return
    if(!E.has(s,0,'sanctum',2)&&!E.has(s,0,'sanctum',1,3)){
      const q=build(s,'sanctum',3,1)
      if(q&&['build','upgrade'].includes(q.op))return q
    }
    if(E.has(s,0,'sanctum',1,3)&&(s.bag.tailwind??0)<(aggressive?2:1))return request(s,'craft','tailwind')
  }
  // Pay for a shared movement reserve before a second building branch
  // locks the wind cloister. Hold a cash buffer when the keep is threatened.
  function supply(c,live){
    const {s,map,chief,range,line,threats}=c
    if(M.townBlocked(s,'actions')||map.limit-s.round<2||s.round<3)return
    if(near(chief,c.foes)<10||chief.hp<range.get(chief).hp-12)return
    if(s.round<15&&line.length>=5){
      for(const [name,n,b] of [['academy',1],['market',2],['capital',2],['sanctum',3,1]]){
        const a=build(s,name,n,b)
        if(a&&['build','upgrade','capital'].includes(a.op))return a
      }
    }
    if(s.round>=10&&line.length<10&&!threats.length){
      const a=payroll(c,live)
      if(a)return a
    }
    if(s.round<15&&line.length>=7&&E.has(s,0,'sanctum',1,3)&&(s.bag.tailwind??0)<4)
      return request(s,'craft','tailwind')
  }
  M.v134Siege=(s,style)=>{
    let side=0,steps=0,spent=0,committed=false,done=false,supplied=false
    const walked=new Set()
    const turns=M.mapOf(s).limit-s.round
    const bank=style==='bank',front=style==='front',delay=style==='patient'
    const push=front||bank||delay||style==='storm'||style==='drive'
    const start=style==='drive'?8:style==='storm'?13:bank?12:front?14:delay?21:17
    function next(live){
      if(done||!bank&&s.round<start&&turns>16||++steps>88)return
      const c=M.v7Context(M.v4Visible(live))
      const {s:v,line,range,chief,threats}=c
      if(bank&&v.round<start){
        const a=supply(c,live)
        if(a||turns>16)return a
      }
      if(line.length<2)return
      const q=side?c.ranked.find(r=>r.side===side):focus(c)
      if(!q?.goal)return
      side=q.side
      const goal=q.goal,royal=q.lord
      const danger=threats.length>=2||chief.hp<24&&threats.length
      const attack=royal&&salvo(c,live,royal)
      const fireNow=attack?.hits.length&&(committed||attack.damage>=royal.hp*(danger?1.12:turns<=4?.35:.82))
      if(fireNow){
        committed=true
        return fire(c,live,royal,attack)
      }
      if(front&&royal&&!danger&&d(royal,chief)>7){
        // A useful attack may still be available if a forward veteran has
        // already fired, or if the lead formation is just short of contact.
        const veterans=line.filter(u=>u.acted&&!u.guard&&M.inReach(v,u,royal,range.get(u).reach))
        if(committed&&veterans.length){
          const u=veterans.sort((a,b)=>range.get(b).reach-range.get(a).reach)[0]
          if(M.usable(v,u,'skyhorn'))return item(u,'skyhorn')
          const horn=request(v,'craft','skyhorn')
          if(horn)return horn
        }
        if(attack.damage>0&&attack.damage<royal.hp*.82){
          const pool=v.commands[0]
          const tired=line.filter(u=>ready(u)&&u.mp<range.get(u).mp&&d(u,royal)<=range.get(u).mp+range.get(u).reach&&!attack.actors.has(u.id))
          if(tired.length&&!pool.used&&pool.points>=2)return {kind:'order',order:'march',id:tired[0].id}
        }
      }
      if(!supplied){
        if(front&&(line.length<10||!E.has(v,0,'sanctum',1,3)&&line.length<17)&&!committed){
          const a=payroll(c,live)
          if(a){supplied=true;return a}
        }
        if(style==='market'&&!danger&&v.round>=15){
          supplied=true
          const a=payroll(c,live)
          if(a)return a
        }
        if(push||style==='wind'){
          const a=provisions(c,push)
          if(a)return a
        }
        supplied=true
      }
      if(!danger&&(v.bag.tailwind||spent)&&spent<=4){
        const active=line.filter(u=>ready(u)&&(!threats.length||d(u,chief)>8))
        const supply=Math.min(4,(v.bag.tailwind??0)+1)
        const close=active.filter(u=>d(u,goal)<=range.get(u).mp*supply+range.get(u).reach)
        if(committed||close.length>=(turns<6||front&&royal?2:4)){
          const step=march(c,live,goal,walked)
          if(step)return step
          const tired=active.filter(u=>range.get(u).mp-u.mp>=2)
          if(tired.length>=(committed?1:front?2:3)&&M.usable(v,chief,'tailwind')){
            walked.clear()
            spent++
            return item(chief,'tailwind')
          }
        }
      }
      if(attack?.hits.length&&!danger&&(attack.damage>=royal.hp*.52||turns<=2)){
        committed=true
        return fire(c,live,royal,attack)
      }
      done=true
    }
    return next
  }
})()
