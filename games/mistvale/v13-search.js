// Local candidate graph. Each edge is an available firing cell and weapon.
// The model sees only combat forecasts and observations, never the live roll stream.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats}=M
  const lord=u=>u.type==='leader'
  const sum=(xs,f)=>xs.reduce((a,b)=>a+f(b),0)
  const round=v=>Math.round(1000*Math.max(-3,Math.min(3,v)))/1000
  // Dense layers stored in output-major order, bias last. Training uses the
  // same function to validate rounded weights before deployment.
  M.v13Predict=(net,x)=>{
    for(const {n,w,last} of net){
      const y=new Array(n)
      let k=0
      for(let j=0;j<n;j++){
        let v=0
        for(let i=0;i<x.length;i++)v+=x[i]*w[k++]
        v+=w[k++]
        y[j]=last?v:Math.max(0,v)
      }
      x=y
    }
    return x
  }
  function shot(s,u,v,p,w,index,r){
    const from=p===u?u:{...u,x:p.x,y:p.y}
    const f=M.forecast(s,from,v,w),{attacker:a,defender:b}=f
    const risk=a.strikes*M.maxHit(a)>=v.hp||b&&b.strikes*M.maxHit(b)>=u.hp?
      M.exchangeOdds(from,v,f):{kill:0,loss:0,dealt:M.expected(a),taken:M.expected(b)}
    const {kill,loss,dealt,taken}=risk
    const value=dealt+kill*19-taken*.75-loss*17+(lord(v)?dealt*.7+kill*75:0)
      -(lord(u)?loss*90+taken:0)+(u===p?1:0)
    return {u,v,p,index,f,kill,loss,dealt,taken,value,r}
  }
  // Prune duplicate lanes before doing damage forecasts. Retain the best
  // protected hex and a close shot (long range has damage falloff).
  function lanes(s,live,side=0,allowLord=false,only=null){
    const own=s.units.filter(u=>u.side===side&&!u.guard&&!u.acted&&(!only||u.id===only))
    const foes=s.units.filter(v=>v.side!==side)
    const out=[]
    for(const u of own){
      const r=stats(u),move=u.mp&&(!lord(u)||allowLord)
      const targets=foes.filter(v=>d(u,v)<=r.reach+(move?u.mp:0))
        .sort((a,b)=>Number(lord(b))-Number(lord(a))||a.hp-b.hp).slice(0,6)
      if(!targets.length)continue
      const cells=move?M.moves(live,u.id,true,true):[]
      for(const v of targets){
        let best=-Infinity,hex,close=Infinity,nearest
        for(const p of cells){
          const gap=d(p,v)
          if(gap>r.reach||s.fog&&!M.explored(s,p)||!M.sight(s,p,v))continue
          const t=M.terrainInfo(s,p.x,p.y,u,p.z??0,r)
          const cover=t.defense-gap*6+(M.mapOf(s).tiles[p.y][p.x]==='h'?9:0)
          if(cover>best){best=cover;hex=p}
          if(gap<close){close=gap;nearest=p}
        }
        const stay=M.inReach(s,u,v,r.reach)
        for(const p of [stay?u:null,hex,nearest!==hex?nearest:null]){
          if(!p)continue
          const gap=d(p,v)
          for(let i=0;i<r.attacks.length;i++){
            const w=r.attacks[i]
            if(w.reach>=gap)out.push(shot(s,u,v,p,w,i,r))
          }
        }
      }
    }
    return out
  }
  function encode(s,edges,side=0,coordinated=true){
    const units=s.units,rs=new Map(units.map(u=>[u,stats(u)]))
    const own=units.filter(u=>u.side===side),foes=units.filter(u=>u.side!==side)
    const chief=own.find(lord),eliminate=M.mapOf(s).rules?.victory==='eliminate'
    const hp=list=>sum(list,u=>u.hp/(1-M.evasion(s,u)/150))
    const balance=(hp(own)-hp(foes))/200
    const group=new Map()
    const best=edges.slice().sort((a,b)=>b.value-a.value)
    const royal=chief?foes.filter(v=>d(v,chief)<=rs.get(v).mp+rs.get(v).reach):[]
    for(const e of edges){
      let bucket=group.get(e.v)
      if(!bucket)group.set(e.v,bucket=new Map())
      bucket.set(e.u,Math.max(e.dealt,bucket.get(e.u)||0))
    }
    for(const e of edges){
      const {u,v,p,r,f,kill,loss,dealt,taken}=e,t=rs.get(v),a=f.attacker
      const allies=group.get(v)
      const follow=sum([...allies],([unit,damage])=>u===unit?0:damage)
      const danger=foes.filter(b=>d(b,p)<=rs.get(b).mp+rs.get(b).reach)
      const threatens=chief&&d(chief,v)<=t.reach+t.mp
      const protect=sum(own,b=>+(b!==u&&d(b,p)<=2))
      const evade=M.evasion(s,p===u?u:{...u,x:p.x,y:p.y})
      const risk=sum(danger,b=>b===v?1-kill:1)
      e.follow=follow
      e.exposed=risk
      e.threatens=!!threatens
      e.cover=evade
      const partner=best.find(b=>b.u!==u&&d(b.p,p))
      const finish=best.find(b=>b.u!==u&&b.v===v&&d(b.p,p))
      const trapped=core=>sum(foes,b=>+(d(b,core)<=rs.get(b).reach))
      e.x=[dealt/32,taken/32,kill,loss,u.hp/48,v.hp/48,u.hp/r.hp,v.hp/t.hp,
        +lord(u),+lord(v),+eliminate,+(p===u),f.distance/4,a.chance/100,a.counter/40,
        +(!!a.magic),evade/70,+(!!f.first),r.reach/4,t.reach/4,
        follow/48,(dealt+follow-v.hp)/36,allies.size/4,risk/5,protect/4,
        Number(!!threatens),chief?d(v,chief)/16:1,balance,own.length/10,foes.length/10,
        M.expected(a)/36,M.expected(f.defender)/36,
        (partner?.value??0)/55,+(partner?.v===v),+(!!partner&&lord(partner.v)),
        (finish?.dealt??0)/36,(finish?.taken??0)/36,(finish?.dealt??0)+dealt>=v.hp?1:0,
        royal.length/4,chief?chief.hp/50:0,chief?trapped(chief)/3:0,trapped(p)/3,
        (e.value-best[0].value)/48,+coordinated].map(round)
    }
    return edges
  }
  // Beam over compatible first and second shots. Discount a redundant
  // follow-up when the first attack alone is likely to finish the target.
  function select(edges,net,leaders=true,search=true){
    for(const e of edges){
      const {u,v,kill,loss,dealt,taken,follow,exposed}=e
      const [q,policy]=net?M.v13Predict(net,e.x):[0,0]
      const finish=lord(v)&&leaders
      const focus=Math.min(1,(dealt+follow)/v.hp)
      e.score=dealt+.32*dealt*focus+kill*16-taken*.77-loss*18+
        (finish?dealt*(.45+1.35*focus)+kill*110:lord(v)?dealt*.57+kill*40:0)+
        (e.threatens?7+kill*8:0)-(lord(u)?loss*140+taken*1.7:0)+
        (u===e.p?1.4:0)+e.cover*.065-Math.min(4,exposed)*1.65+
        13*Math.tanh(q)+6*Math.tanh(policy)
    }
    const ordered=edges.sort((a,b)=>b.score-a.score)
    let best=-Infinity,choice
    for(const e of ordered.slice(0,search?10:1)){
      let extra=0
      if(search)for(const b of ordered){
        if(b.u===e.u||!d(e.p,b.p))continue
        const same=e.v===b.v,left=Math.max(0,e.v.hp-e.dealt)
        const seq=same?(1-e.kill)*(Math.min(b.dealt,left)+
          (b.dealt>=left*.94?(leaders&&lord(e.v)?65:18):0)-b.taken*.6):b.score*.48
        if(seq>extra)extra=seq
      }
      if(e.score+.48*extra>best){choice=e;best=e.score+.48*extra}
    }
    return choice
  }
  M.v13Search=Object.freeze({lanes,encode,select})
})()
