// A board that a seat may think ahead on in the middle of a game. What the
// seat sees is taken from the game. What it cannot see comes from a game that
// was simulated from the first round on, with v13.12 on every seat and dice of
// its own: the hidden units of the rivals, their gold, goods, orders, bags and
// maps, and the owners of places beyond vision.
//
// Both boards are checkpoints of one live match (mistvale-v136-forks.mjs), each
// taken when the seat is about to move, so the seat is side 0 in both.
//
// The result depends on the game only through what the seat sees. Which heroes
// are already in service somewhere belongs to that: the shop of every player
// shows it, also in fog. Which seats have left the game is announced as well.
import assert from 'node:assert/strict'

const cell=p=>[p.z??0,p.x,p.y].join()
const copy=x=>x===undefined?undefined:structuredClone(x)
// Economy keys may name the layer, "0:12,7". Village keys do not.
function place(key){
  const [,z,x,y]=/^(?:(\d+):)?(\d+),(\d+)$/.exec(key)
  return {z:Number(z??0),x:+x,y:+y}
}

// truth: the checkpoint of the game. seat: its seat to move.
// last: per seat, the latest simulated checkpoint in which that rival still has units. now: the latest one at all.
// start: the checkpoint of the first round, for the guards of the treasures.
// Returns a checkpoint for restore(). Its dice are still those of the game: the caller replaces them.
export function guess(M,{truth,last,now,start,seat}){
  const out=copy(truth),{s}=out,{eco}=s,n=s.gold.length,far=now.s
  const seen=p=>!s.fog||M.explored(s,p),seatOf=side=>(seat+side)%n,living=side=>out.outAt[seatOf(side)]===null
  const rivals=Array.from({length:n-1},(_,i)=>i+1).filter(living)
  assert.equal(s.seat,seat,'The seat is not the one to move')
  assert.ok([now,...rivals.map(side=>last[seatOf(side)])].every(q=>q?.s.seat===seat&&q.s.ffaId===s.ffaId),
    'Expected simulated checkpoints of this match at a turn of the seat')
  const map=M.mapOf(s),{plots,villages,sources}=map.economy
  const owner=side=>side>0&&side<n&&living(side)?side:null

  // 1. Places out of sight. Guards stand where they always did, or have fallen in the simulation.
  for(const g of M.wildUnits(start.s))if(!seen(g)){
    const {phase}=far.wild[g.wild]
    s.wild[g.wild]=['bound','fallen'].includes(phase)?{phase,hp:0}:copy(start.s.wild[g.wild])
  }
  for(const p of villages)if(!seen(p)){
    const k=M.villageKey(p),side=owner(far.villages[k])
    if(side)s.villages[k]=side
    else delete s.villages[k]
  }
  // A seat is shown its own sources and buildings also where it has never been, such as a source at its keep.
  eco.owners=eco.owners.map((side,i)=>side===0||seen(sources[i])?side:owner(far.eco.owners[i])??-1)
  eco.sites=eco.sites.map((b,i)=>b?.side===0||seen(plots[i])?b:
    owner(far.eco.sites[i]?.side)?copy(far.eco.sites[i]):null)
  for(const k of new Set([...Object.keys(eco.forts),...Object.keys(far.eco.forts)]))if(!seen(place(k))){
    if(owner(far.eco.forts[k]?.side))eco.forts[k]=copy(far.eco.forts[k])
    else delete eco.forts[k]
  }
  eco.caches=[...eco.caches.filter(seen),...copy(far.eco.caches.filter(p=>!seen(p)))]
  s.taken=[...s.taken.filter(i=>seen(map.loot[i])),...far.taken.filter(i=>!seen(map.loot[i]))]
  if(!seen(map.treasure))s.opened=far.opened

  // 2. The units in view stay as they are. Which heroes serve a rival is known to everybody.
  const service=new Set(s.units.filter(u=>u.side&&u.hp>0&&u.hero&&u.type!=='leader').map(u=>u.hero.id))
  s.units=s.units.filter(u=>!u.side||seen(u))
  const known=new Set(s.units.filter(u=>u.side&&u.hero).map(u=>u.hero.id))
  const taken=new Set([...s.units,...M.wildUnits(s)].map(cell))
  s.nextId=1+s.units.reduce((k,u)=>Math.max(k,u.id),0)
  // A guard remembers who attacked it. Attackers out of sight are other units here.
  for(const g of s.wild)if(g.aggressors)g.aggressors=g.aggressors.filter(k=>s.units.some(u=>u.id===k))
  // Put a unit on its simulated cell, or on the nearest free one out of sight if the seat would see it there.
  function hide(u){
    const {w,h}=map.layers[u.z??0]
    let to=null
    if(!seen(u)&&!taken.has(cell(u))&&M.canStand(s,u,u))to=u
    else{
      delete u.transport
      let near=Infinity
      for(let x=0;x<w;x++)for(let y=0;y<h;y++){
        const p={x,y,z:u.z??0},d=M.distance(u,p)
        if(d<near&&!seen(p)&&!taken.has(cell(p))&&M.canStand(s,p,u)){to=p;near=d}
      }
    }
    if(!to)return false
    Object.assign(u,{x:to.x,y:to.y,z:to.z??0})
    taken.add(cell(u))
    return true
  }

  // 3. The rest of every army. One simulated unit goes for each one in view, the same kind if there is one.
  const spare=[]
  for(const side of rivals){
    const army=last[seatOf(side)].s.units.filter(u=>u.side===side&&u.hp>0).map(copy)
    const view=s.units.filter(u=>u.side===side),rest=army.filter(u=>u.type!=='leader')
    for(const v of view)if(v.type!=='leader'&&rest.length){
      const gap=u=>M.distance(u,v)+(u.type===v.type?0:1000)
      rest.splice(rest.indexOf(rest.reduce((a,b)=>gap(b)<gap(a)?b:a)),1)
    }
    const lord=view.some(u=>u.type==='leader')?null:army.find(u=>u.type==='leader')
    for(const u of [lord,...rest]){
      if(!u)continue
      for(const k of ['effects','guard'])delete u[k]
      // Nobody has this hero in service, or another unit is known to be it: an ordinary soldier.
      if(u.type!=='leader'&&u.hero&&(!service.has(u.hero.id)||known.has(u.hero.id)))
        for(const k of ['hero','learned','gear'])delete u[k]
      if(!hide(u)){
        // This leader is not in view, and no cell out of sight is left for it: it has fallen. Its side fights on
        // without it where the whole army has to be beaten. Elsewhere it would be out of the game.
        assert.ok(u!==lord||map.rules.victory==='eliminate','No place for a leader out of sight')
        continue
      }
      Object.assign(u,{id:s.nextId++,side,ffa:true,hp:Math.max(1,Math.min(u.hp,M.stats(u).hp))})
      s.units.push(u)
      if(u.hero&&u.type!=='leader')known.add(u.hero.id)
      else if(u.type!=='leader')spare.push(u)
    }
  }
  // Heroes in service that neither the view nor the simulation has placed: hidden soldiers take their parts, the same
  // kind if there is one. When none is left, the larger army has one more unit out of sight.
  const kinds=new Map(M.heroOffers({...s,units:[]}).map(o=>[o.id,o.type]))
  const camp=side=>map.spawns.find(p=>p.side===side&&p.type==='leader')
  for(const name of [...service].filter(k=>!known.has(k)).sort()){
    const type=kinds.get(name),size=side=>s.units.filter(u=>u.side===side).length
    let u=spare.find(v=>v.type===type)??spare.at(-1),placed=!!u
    if(placed)spare.splice(spare.indexOf(u),1)
    else{
      const side=rivals.reduce((a,b)=>size(b)>size(a)?b:a),{x,y,z=0}=camp(side)
      u={x,y,z,id:s.nextId++,type,side,branch:0,xp:0,hp:1,mp:0,acted:false,ffa:true,...(s.even?{even:true}:{})}
      s.units.push(u)
    }
    for(const k of ['twilight','gear'])delete u[k]
    Object.assign(u,{type,branch:0,xp:0,hero:{id:name,level:1,xp:0,talents:{},origin:0}})
    // Dawn and Dusk share names of units. The mark is relative to the seat to move, see relabel() of the arena.
    if(M.twilightType(type)&&out.configs[seatOf(u.side)].race!==1)u.twilight=true
    if(!placed||!M.canStand(s,u,u)){
      if(placed)taken.delete(cell(u))
      assert.ok(hide(u),'No place for a hero out of sight')
    }
    Object.assign(u,{hp:M.stats(u).hp,mp:M.stats(u).mp})
  }

  // 4. What a rival has in its hands, and a map that at least shows what its units see.
  for(const side of rivals){
    const k=seatOf(side),from=last[k],vault=copy(from.vaults[k])
    s.gold[side]=from.s.gold[side]
    eco.stocks[side]=copy(from.s.eco.stocks[side])
    if(s.commands)s.commands[side]=copy(from.s.commands[side])
    if(!seen(camp(side)))
      for(const f of ['capitals','projects','heritage'])if(eco[f])eco[f][side]=copy(from.s.eco[f]?.[side]??null)
    const army=s.units.filter(u=>u.side===side),heroes=army.filter(u=>u.hero&&u.type!=='leader').map(u=>u.hero.id)
    if(heroes.length)vault.hired=[...new Set([...(vault.hired??[]),...heroes])]
    if(vault.fog){
      const eyes={...s,fog:vault.fog,units:army.map(u=>{
        const own={...u,side:0}
        if(M.twilightType(u.type)){if(own.twilight)delete own.twilight;else own.twilight=true}
        return own
      })}
      M.revealFog(eyes)
      vault.fog=eyes.fog
    }
    out.vaults[k]=vault
  }
  return out
}
