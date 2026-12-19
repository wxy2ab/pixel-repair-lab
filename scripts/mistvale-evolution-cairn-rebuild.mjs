// A post-turn extension. Never cancel an action, order, purchase or attack
// proposed by the underlying commander. The extension has no opponent model.
export const repairs={
  scout:{start:12,floor:1,target:2,lanes:1,scoutFirst:true,save:24,rich:90},
  return:{start:12,floor:2,target:4,lanes:1,scoutFirst:false,save:38,rich:125},
  split:{start:12,floor:2,target:5,lanes:2,scoutFirst:false,save:42,rich:155}
}
export function rebuild(M,ctx,base,record=()=>{},q=repairs.return){
  const distance=M.distance
  const mobile=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
  const key=p=>p.x+'/'+p.y
  const visits=new Map()
  let lastBattle=0,recover=false
  return live=>{
    const driver=base(live),round=live.round
    if(round<q.start||live.side||live.config?.victory!=='leaders'||M.townLimits(live).actions)return driver
    let end,done=false,steps=0,activated=false
    const moved=new Set(),outposts=[]
    const seenOrders=new Set()
    function choose(v){
      const s=M.v4Visible(v),team=s.units.filter(u=>mobile(u)&&!u.side)
      const lord=team.find(u=>u.type==='leader')
      if(!lord)return
      const friends=team.filter(u=>u!==lord)
      const cash=M.v11Orders.funds(s),quiet=round-lastBattle
      const enemies=s.units.filter(u=>u.side&&mobile(u))
      const visible=enemies.some(u=>u.type==='leader')
      if(!activated){
        if(visible||friends.length>q.target||quiet<2&&cash<q.rich)return
        if(friends.length<=q.floor&&(cash>=q.rich||quiet>=3))recover=true
        if(!recover)return
        activated=true
      }
      if(visible||friends.length>q.target)return
      const map=M.mapOf(s),layer=map.layers?.[0]??map
      const inside=p=>!p.z&&p.x>=0&&p.y>=0&&p.x<layer.w&&p.y<layer.h
      const known=p=>inside(p)&&(!s.fog||M.explored(s,p))
      const tile=p=>layer.tiles[p.y][p.x]
      const safe=p=>known(p)&&(!s.fog||tile(p)!=='w'||M.neighbors(p.x,p.y,0).every(t=>!inside(t)||known(t)))
      if(!safe(lord))return
      const risk=(p,radius=0)=>enemies.some(e=>distance(e,p)<=M.stats(e).reach+M.stats(e).mp+radius)
      const choices=u=>!u.mp||u.acted||moved.has(u.id)?[]:M.moves(v,u.id,false)
        .filter(p=>safe(p)&&p.path?.every(safe)&&!M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p))
      const send=(action,why)=>{
        const e={round,action,stage:'rebuild',why,team:friends.length,cash,quiet}
        record(e);ctx.notify(e);return action
      }
      const move=(u,p,why)=>{
        visits.set(key(p),round)
        moved.add(u.id)
        return send(M.v11Orders.move(u,p),why)
      }
      const atKeep=tile(lord)==='k'
      const need=friends.length<q.target
      const scouts=friends.filter(t=>!t.acted&&t.mp&&!moved.has(t.id))
      // No pursuit of a guessed leader. Seek unexplored cells from legal
      // known positions. Do not march the last escort away under fire.
      function scout(){
        if(!s.fog||!scouts.length||risk(lord,1)||outposts.length>=q.lanes)return
        if(!q.scoutFirst&&need&&!atKeep)return
        const fringe=new Map()
        function unknown(p){
          const k=key(p)
          if(fringe.has(k))return fringe.get(k)
          let n=0
          for(let y=p.y-4;y<=p.y+4;y++)for(let x=p.x-4;x<=p.x+4;x++){
            const t={x,y,z:0}
            if(!inside(t)||known(t))continue
            const d=distance(p,t)
            if(d<=4)n+=5-d
          }
          fringe.set(k,n)
          return n
        }
        const speed=u=>{
          const r=M.stats(u)
          return r.mp+2*(r.reach>=2)+2*Number(!!r.mobility?.fly)-2*Number(r.heal>0)
        }
        for(const u of scouts.sort((a,b)=>speed(b)-speed(a))){
          const old=unknown(u)
          let best
          for(const p of choices(u)){
            if(risk(p)||distance(p,lord)<3||round-(visits.get(key(p))??-10)<=4)continue
            const spread=outposts.length?Math.min(...outposts.map(t=>distance(p,t))):0
            if(outposts.length&&spread<5)continue
            const info=unknown(p),gain=distance(p,lord)-distance(u,lord)
            if(info<=old&&gain<=0)continue
            const score=2*(info-old)+gain+Math.min(12,spread)+.02*M.evasion(s,{...u,x:p.x,y:p.y})
            if(!best||best.score<score)best={p,score}
          }
          if(best&&best.score>0){
            outposts.push(best.p)
            return move(u,best.p,'scout')
          }
        }
      }
      if(q.scoutFirst){
        const a=scout()
        if(a)return a
      }
      if(need&&atKeep){
        const cells=M.recruitCells(v).filter(safe)
        if(cells.length){
          const guard=friends.some(u=>distance(lord,u)<=2&&['armor','line'].includes(M.formation(u)))
          const wantGuard=!q.scoutFirst&&!guard
          const fast=friends.filter(u=>M.stats(u).reach>=2).length
          const options=M.recruitTypes(s).map(type=>{
            const unit=M.twilightUnit(s,{type,side:0}),r=M.stats(unit)
            const front=['armor','line'].includes(M.formation(unit))
            const force=Math.max(...r.attacks.map(a=>a.damage*a.strikes))
            const value=(wantGuard?36*front+r.hp*.30+2*r.heal:4*r.mp+5*r.reach+5*Number(!!r.mobility?.fly)+
              8*Number(r.reach>=2&&fast<q.lanes))+force*.32-r.cost*.20
            return {type,cost:r.cost,value}
          }).sort((a,b)=>b.value-a.value)
          for(const {type,cost} of options){
            const a=M.v11Orders.pay(s,{kind:'recruit',type,...cells[0]},{gold:cost},q.save)
            if(!a)continue
            if(a.kind==='economy'&&!M.economy.quote(s,a))continue
            return send(a,a.kind==='recruit'?'hire':'trade')
          }
        }
      }
      if(need&&!atKeep&&!moved.has(lord.id)&&!lord.acted){
        const bases=[]
        for(let y=0;y<layer.h;y++)for(let x=0;x<layer.w;x++){
          const p={x,y,z:0}
          if(!known(p)||tile(p)!=='k'||risk(p,1)||s.units.some(u=>distance(u,p)===0))continue
          if(!M.neighbors(x,y,0).some(t=>known(t)&&tile(t)==='c'))continue
          bases.push(p)
        }
        if(bases.length){
          const field=M.routes(s,lord,bases,false,safe)
          const cost=p=>field.get(M.villageKey(p))?.cost??Infinity
          const rank=p=>cost(p)+.08*(p.cost??0)
          let best
          for(const p of choices(lord)){
            if(risk(p,1)||!Number.isFinite(cost(p))||cost(p)>=cost(lord))continue
            if(!best||rank(best)>rank(p))best=p
          }
          if(best)return move(lord,best,'home')
        }
      }
      if(!q.scoutFirst)return scout()
    }
    return {next(v=live){
      if(!end){
        const a=driver.next(v)
        if(a.kind==='attack')lastBattle=round
        if(a.kind!=='end')return a
        end=a
      }
      if(done||steps++>=18)return end
      // The engine may repeatedly return an unchanged menu if the caller
      // retries. Never pay twice for a non-progressing economic order.
      const token=[v.gold[0],...Object.values(M.ecoStock(v,0)),v.units.filter(u=>!u.side).length,
        moved.size].join('/')
      if(seenOrders.has(token)){done=true;return end}
      seenOrders.add(token)
      const result=choose(v)
      if(result)return result
      done=true;return end
    }}
  }
}
