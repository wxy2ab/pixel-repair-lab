// Deterministic training oracle for two-sided commander exercises.
// Enumerate every root attack. Below it, search a bounded set of allied
// continuations and the strongest retained enemy reply. No combat is rolled.
export function search(M,s){
  if(s.side||s.phase!=='playing')throw Error('Expected a live player turn')
  const map=M.mapOf(s),last=s.round===map.limit
  const ready=s.units.filter(u=>!u.side&&!u.acted).length
  const exact=last&&ready===1
  const paths=new Map(),ranks=new Map(s.units.map(u=>[u.id,M.stats(u)]))
  const tile=p=>map.tiles[p.y][p.x]
  const leader=u=>u.type==='leader'
  const view=(base,units)=>Object.assign(Object.create(base),{units})
  let nodes=0

  function moves(state,u,key){
    if(!u.mp)return [u]
    const id=key+'@'+u.id+':'+u.mp
    if(!paths.has(id))paths.set(id,M.moves(state,u.id,true))
    return [u,...paths.get(id)]
  }
  function forecast(state,{u,a,v,i}){
    const from=a===u?state:view(state,state.units.map(w=>w===u?a:w))
    const odds=M.forecast(from,a,v,ranks.get(u.id).attacks[i])
    nodes++
    return {u,a,v,i,odds,risk:M.exchangeOdds(a,v,odds),terrain:M.evasion(from,a)}
  }
  function options(state,width=0){
    const foes=state.units.filter(v=>v.side!==state.side)
    const key=state.units.map(w=>w.id+'='+M.villageKey(w)).join('/')+JSON.stringify(state.villages)
    const list=[],pairs=new Map()
    for(const u of state.units){
      if(u.side!==state.side||u.acted)continue
      const rank=ranks.get(u.id)
      for(const p of moves(state,u,key)){
        const a=p===u?u:{...u,x:p.x,y:p.y,z:p.z,mp:tile(p)==='v'&&
          state.villages[M.villageKey(p)]!==u.side?0:u.mp-p.cost}
        for(const v of foes){
          if(!M.inReach(state,a,v,rank.reach))continue
          const d=M.distance(a,v)
          for(const [i,k] of rank.attacks.entries()){
            if(k.reach<d)continue
            if(!width){list.push({u,a,v,i});continue}
            // Select diverse attacker/target pairs before expanding exact
            // exchange probabilities at later plies.
            const t=tile(a),reply=ranks.get(v.id).attacks.some(w=>w.range===k.range&&w.reach>=d)
            const power=k.strikes*k.damage*(1+(M.matchup(k,v)+M.groundPower(a,t))/100)
            const hint=power+M.groundEvasion(t)*.28+(leader(v)?24:0)+
              (power>=v.hp?9:0)+(reply?0:7)-(d-1)*2+(d>1&&t==='h'?4:0)
            const tag=u.id+':'+v.id
            if(!pairs.has(tag)||pairs.get(tag).hint<hint)pairs.set(tag,{u,a,v,i,hint})
          }
        }
      }
    }
    const chosen=width?[...pairs.values()].sort((a,b)=>b.hint-a.hint).slice(0,width):list
    return chosen.map(row=>forecast(state,row))
  }

  // Approximate nonterminal exchanges by conditional survivor HP. Explicit
  // commander death probabilities are paid out separately and never rounded.
  const strength=u=>leader(u)?u.hp*1.25+18:u.hp*.47+12
  function advance(state,pick,continuation){
    const {a,v,risk:r}=pick
    const kill=leader(v)?r.kill:0,loss=leader(a)?r.loss:0
    const ongoing=Math.max(0,1-kill-loss)
    const terminal=(a.side?-100:100)*(kill-loss)
    if(ongoing<1e-9)return terminal
    let correction=0
    const units=[]
    for(const w of state.units){
      const actor=w.id===a.id
      if(!actor&&w!==v){units.push(w);continue}
      const chance=actor?r.loss:r.kill,damage=actor?r.taken:r.dealt
      const hp=Math.max(1,Math.min(w.hp,Math.round((w.hp-damage)/Math.max(1e-9,1-chance))))
      const next=actor?{...a,hp,acted:true,mp:0}:{...w,hp}
      const survives=leader(w)||chance<.5
      if(survives)units.push(next)
      if(!leader(w))correction+=(w.side?-1:1)*(1-chance-Number(survives))*strength(next)
    }
    const next=view(state,units)
    if(tile(a)==='v')next.villages={...state.villages,[M.villageKey(a)]:a.side}
    const score=continuation(next)
    const adjusted=score+correction*(1-Math.abs(score)/100)
    return terminal+ongoing*Math.max(-100,Math.min(100,adjusted))
  }
  function material(state){
    let value=0
    for(const w of state.units){
      const cover=M.groundEvasion(tile(w))*.12
      value+=(w.side?-1:1)*(strength(w)+cover)
    }
    return 80*Math.tanh(value/80)
  }
  function respond(state){
    if(last)return -100
    // Let the engine refresh movement, actions, adjacent heals and villages
    // on a detached board. End turn is deterministic on these maps.
    const enemy=view(state,state.units.map(u=>({...u})))
    enemy.gold=state.gold.slice()
    if(!M.act(enemy,{kind:'end'}))throw Error('Could not transfer initiative')
    let worst=material(enemy)
    for(const reply of options(enemy,replyWidth))
      worst=Math.min(worst,advance(enemy,reply,material))
    return worst
  }
  function allied(state,remaining){
    if(!remaining)return respond(state)
    const choices=options(state,allyWidth)
    if(!choices.length)return respond(state)
    let best=-Infinity
    for(const action of choices)
      best=Math.max(best,advance(state,action,next=>allied(next,remaining-1)))
    return best
  }
  const ranked=options(s)
  const allyWidth=ranked.length<=24?2:1
  const replyWidth=ranked.length<=50?3:2
  for(const pick of ranked){
    if(exact)pick.score=200*(leader(pick.v)?pick.risk.kill:0)-100
    else pick.score=advance(s,pick,next=>allied(next,ready-1))
  }
  ranked.sort((a,b)=>b.score-a.score)
  return {ranked,method:exact?'exact-finish':'beam-response',nodes}
}
