// Adaptive firing positions and short, supported intercepts. All projected
// boards are private. The driver returns one ordinary legal command at a time.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats}=M
  const {near,item,act}=M.v11Orders
  const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0})
  const located=(u,p)=>({...u,x:p.x,y:p.y,z:p.z??0})
  function prize(s,p){
    const map=M.mapOf(s)
    return map.tiles[p.y][p.x]==='v'&&s.villages[M.villageKey(p)]!==0||
      map.economy?.sources.some((q,i)=>s.eco.owners[i]!==0&&!d(q,p))||
      s.eco?.caches.some(q=>!d(q,p))
  }
  const safe=(s,u,p)=>!M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p)&&
    (!s.fog||M.explored(s,p)&&p.path.every(q=>M.explored(s,q)))
  function project(s,moves){
    const units=s.units.map(u=>{
      const dest=moves.find(a=>a.id===u.id)
      return dest?located(u,dest):u
    })
    return {...s,units}
  }
  // Never credit a change in the top-K cutoff as a kill. Matched contacts
  // only, with the same enemy IDs on both sides of the comparison.
  function delta(before,after,model){
    let sum=0
    for(const a of before){
      const b=after.find(t=>t.id===a.id)
      if(b)sum+=M.v133Estimate(b,model.weights.value,model.response)-
        M.v133Estimate(a,model.weights.value,model.response)
    }
    return Math.max(-24,Math.min(24,sum))
  }
  M.v133Delta=delta
  function lane(live,a,model,search){
    const s=M.v4Visible(live),u=s.units.find(t=>t.id===a.id)
    if(!u||u.side||u.type==='leader'||u.acted||!u.mp||u.guard||!M.explored(s,a)||prize(s,a))return
    const r=stats(u),foes=s.units.filter(v=>v.side)
    const targets=foes.filter(v=>M.inReach(s,a,v,r.reach))
    if(!targets.length)return
    const aim=targets.flatMap(v=>r.attacks.filter(w=>d(a,v)<=w.reach).map(w=>({v,w})))
    const chief=s.units.find(t=>!t.side&&t.type==='leader')
    const moves=M.moves(live,u.id,true)
    const from=moves.find(p=>!d(a,p))
    if(!from||!safe(s,u,from))return
    const risk=p=>foes.reduce((n,v)=>n+Number(d(v,p)<=stats(v).mp+stats(v).reach),0)
    const cover=p=>M.terrainInfo(s,p.x,p.y,u,p.z??0,r).defense
    const pressure=risk(a)
    const score=(p,view)=>{
      const placed=view.units.find(t=>t.id===u.id)
      return aim.map(({v,w})=>{
        const f=M.forecast(view,placed,v,w)
        return Math.min(v.hp,M.expected(f.attacker))*(v.type==='leader'?2:1)-M.expected(f.defender)
      })
    }
    const options=moves.filter(p=>d(p,a)>0&&d(p,a)<=2&&safe(s,u,p)&&
      !(chief&&d(a,chief)===1&&d(p,chief)>1)&&aim.every(({v,w})=>M.inReach(s,p,v,w.reach)))
    if(!options.length)return
    const initial=project(s,[a]),current=score(a,initial)
    let raw,best
    const ranked=options.map(p=>({p,h:(cover(p)-cover(a))*.15-3*(risk(p)-pressure)
      +(prize(s,p)?7:0)-d(a,p)-.4*(p.cost-from.cost)})).sort((x,y)=>y.h-x.h)
    for(const {p} of ranked.slice(0,search?3:1)){
      const next=project(s,[{...p,id:u.id}])
      const gain=Math.min(...score(p,next).map((v,i)=>v-current[i]))
      if(gain<-.25||risk(p)>pressure+1||p.cost>from.cost+2)continue
      const immediate=gain+(prize(s,p)?5:0)-.6*d(a,p)+.35*(from.cost-p.cost)
      raw??=M.v133Raw(initial)
      const potential=delta(raw,M.v133Raw(next),model)
      const q=immediate+.75*potential+.08*(cover(p)-cover(a))
      if(q>=3&&(!best||q>best.q))best={moves:[move(u,p)],pair:false,immediate,potential,q}
    }
    return best
  }
  // Staging never replaces an available strike, a final turn or a capture.
  function stage(live,model,search){
    const s=M.v4Visible(live)
    if(s.round+2>=M.mapOf(s).limit||!s.units.some(t=>t.side)||
        !s.units.some(t=>!t.side&&t.type!=='leader'&&!t.acted&&t.mp&&!t.guard))return
    const t=M.v132Plan(live,{search})
    if(!t||M.v13Search.lanes(s,live).length)return
    const raw=M.v133Raw(s)
    let best
    for(const option of t.alternatives){
      const {moves,immediate}=option,p=moves[0],u=s.units.find(v=>v.id===p.id)
      if(!s.units.some(v=>!v.side&&v.id!==u.id&&d(p,v)<=stats(v).reach+1))continue
      const danger=M.v132Diversion(s,moves)-M.v132Diversion(s,moves,true)
      if(danger>3||option.after.exposure>option.before.exposure+3)continue
      const potential=delta(raw,M.v133Raw(project(s,moves)),model)
      const q=immediate+potential-.65*Math.max(0,danger)
      if(q>=4&&(!best||q>best.q))best={moves,immediate,potential,q,pair:false}
    }
    return best
  }
  M.v133Lane=lane
  M.v133Stage=stage
  // A tactical reserve can finance a second line when the parent plan
  // would leave an empty castle and spare income at the end of activation.
  function reinforce(live){
    const s=M.v4Visible(live),chief=s.units.find(u=>!u.side&&u.type==='leader')
    const own=s.units.filter(u=>!u.side)
    if(!chief||s.round<4||s.round>=M.mapOf(s).limit-2||own.length>=24)return
    const cells=M.recruitCells(live)
    if(!cells.length)return
    const troops=M.recruitTypes(s).map(type=>{
      const r=stats(M.twilightUnit(s,{type,side:0})),w=r.attacks[0]
      return {type,cost:r.cost,score:(w.damage*w.strikes+15*r.reach+r.mp*2+.35*r.hp)/r.cost}
    }).sort((a,b)=>b.score-a.score)
    const best=troops[0]
    if(!best)return
    const foes=s.units.filter(u=>u.side),hot=near(chief,foes)<=11
    if(s.gold[0]>=best.cost+(hot?0:6)){
      const value=p=>near(p,foes)-own.filter(u=>!u.branch&&d(p,u)<=1).length
      cells.sort((a,b)=>value(a)-value(b))
      return {kind:'recruit',type:best.type,...cells[0]}
    }
    if(M.townBlocked(s,'trade')||own.length>=17&&!hot)return
    const stock=M.ecoStock(s,0)
    for(const type of ['crystal','metal','gem','stone','wood']){
      const amount=stock[type]-(type==='crystal'?1:4)>=5?5:3
      if(stock[type]<amount+(type==='crystal'?1:4))continue
      const gold=amount*M.economy.prices(s,type).sell
      if(gold+s.gold[0]<best.cost+(hot?0:6))continue
      const a=act('sell',type,{amount})
      if(M.economy.quote(s,a))return a
    }
  }
  M.v133Names=Object.freeze(['prior','line','reserve','combined','adaptive'])
  M.v133Model=Object.freeze({version:'13.3',prior:M.v131Model,weights:M.v133Weights,response:M.v133ResponseWeights})
  M.v133Turn=(s,model=M.v133Model,search=true,running)=>{
    const wrap=v=>running?Promise.resolve(v):v
    if(!model||running&&!running())return wrap(null)
    const driver=M.v131Turn(s,model.prior,search)
    if(!driver)return wrap(null)
    const mode=model.force??'adaptive',index=M.v133Names.indexOf(mode),round=s.round
    if(index<0)throw Error('Unknown V13.3 plan')
    const growth=['combined','adaptive'].includes(mode)
    const reserve=['combined','reserve'].includes(mode)
    const tactical=mode!=='prior'&&mode!=='reserve'
    let done=false,ending=false,tries=0,hires=0
    function next(live=s){
      if(running&&!running()||live.phase!=='playing'||live.side||live.round!==round)return null
      if(done)return {kind:'end'}
      if(growth){
        const free=M.v133Growth(live)
        if(free)return free
      }
      const a=ending?{kind:'end'}:driver.next(live)
      if(a?.kind==='end'){
        ending=true
        if(reserve&&hires++<6){
          const order=reinforce(live)
          if(order)return order
        }
        done=true
        if(tactical){
          const t=stage(live,model,search)
          if(t){model.track?.(t);return t.moves[0]}
        }
      }else if(tactical&&a?.kind==='move'&&tries<4){
        const t=lane(live,a,model,search)
        if(t){tries++;model.track?.(t);return t.moves[0]}
      }
      return a
    }
    return wrap(running&&!running()?null:{...driver,index,plan:{name:mode},next})
  }
})()
