// Pure reduction. A pair is an opportunity, not another independent turn.
// Count one strike sequence per attacker, and bound expected damage on
// each target by current HP. Greedy assignment is a static approximation.
export function evaluateMatrix(board){
  function volley(reverse){
    const edges=[],targets=new Map(),used=new Set(),selected=[]
    for(const t of reverse?board.own:board.foes)targets.set(t.id,t.hp)
    for(const p of board.pairs){
      const t=reverse?p.reverse:p.forward
      if(!(reverse?t.potential:t.legal)||!(t.net>0))continue
      edges.push({actor:reverse?p.b:p.a,target:reverse?p.a:p.b,
        dealt:t.dealt,taken:t.taken,initial:t.net})
    }
    // Recompute the best remaining edge after each assignment. A weaker
    // attack with a different target can now be preferable to overkill.
    let sum=0
    for(;;){
      let pick,value=0,damage=0
      for(const t of edges){
        if(used.has(t.actor))continue
        const hit=Math.min(t.dealt,targets.get(t.target))
        const gain=hit-t.taken
        if(gain>value){
          value=gain
          pick=t
          damage=hit
        }
      }
      if(!pick)break
      used.add(pick.actor)
      targets.set(pick.target,targets.get(pick.target)-damage)
      sum+=value
      selected.push({...pick,damage,value})
    }
    return {sum,selected,count:edges.length,
      free:edges.filter(t=>t.taken===0).length,exposed:new Set(edges.map(t=>t.target)).size}
  }
  const us=volley(false),them=volley(true)
  const features={offense:us.sum,danger:them.sum,ready:us.count,threats:them.count,
    exposed:them.exposed,free:us.free}
  return {score:us.sum-them.sum,features,allocation:{forward:us.selected,reverse:them.selected}}
}

// Enumerate the engine's legal move menu. Freeze the original visibility
// mask. This compares placement, not capture, discovery, loot, a skill or a
// different order in the move queue. Never advance combat randomness.
export function roleMoves(M,live,original,matrix){
  if(original?.kind!=='move'||live.phase!=='playing'||live.side!==0)return []
  const s=M.v4Visible(live)
  const u=s.units.find(t=>t.id===original.id&&t.side===0)
  if(!u||u.hp<=0||u.guard||u.acted||!u.mp)return []
  const map=M.mapOf(s),known=p=>!s.fog||M.explored(s,p)
  const same=(p,q)=>p.x===q.x&&p.y===q.y&&(p.z??0)===(q.z??0)
  const legal=M.moves(live,u.id,false).filter(p=>known(p)&&p.path.every(known))
  const baseline=legal.find(p=>same(p,original))
  if(!baseline)return []
  function evaluate(p){
    const z=p.z??u.z??0
    const unit={...u,x:p.x,y:p.y,z,mp:u.mp-p.cost}
    const after={...s,units:s.units.map(t=>t===u?unit:t)}
    const board=matrix(M,after),assessment=evaluateMatrix(board)
    const tile=(map.layers?.[z]??map).tiles[p.y][p.x]
    const terrain=u.transport?0:M.groundPower(unit,tile)
    const support=after.units.filter(t=>!t.side&&!t.guard&&t.hp>0&&t.id!==u.id&&
      M.distance(t,unit)===1).length
    const action={kind:'move',id:u.id,x:p.x,y:p.y,z}
    const special=tile==='v'||tile==='k'||!!M.wildAt?.(s,p)||!!M.defensePreview?.(s,u,p)||
      !!map.loot?.some(t=>same(t,p))||!!map.economy?.plots?.some(t=>same(t,p))
    return {action,cost:p.cost,original:p===baseline,special,matrix:board,...assessment,
      features:{...assessment.features,mobility:unit.mp,terrain,support}}
  }
  const first=evaluate(baseline)
  const prior=new Map(first.matrix.pairs.map(t=>[t.a+'/'+t.b,t]))
  const result=[first,...legal.filter(p=>p!==baseline).map(evaluate)]
  for(const row of result){
    row.delta=row.score-first.score
    row.change=Object.fromEntries(Object.entries(row.features).map(([k,v])=>[k,v-first.features[k]]))
    let best=-Infinity
    for(const t of row.matrix.pairs){
      const old=prior.get(t.a+'/'+t.b)
      const v=row.original?Math.abs(t.net)+(t.a===u.id?10000:0):
        Math.abs(t.net-(old?.net??0))+(t.a===u.id?.001:0)
      if(v>best){
        best=v
        row.focus={ally:t.a,enemy:t.b}
      }
    }
  }
  return result
}

// Fixed-width public inputs for a policy, retaining both directions.
// Keep the unscaled factors in the search log for diagnosis.
export function moveVector(row){
  const keys=['offense','danger','ready','threats','exposed','free','mobility','terrain','support']
  const scales=[25,25,6,6,4,3,4,15,2]
  const values=[1,row.cost/(row.cost+4),+row.special]
  for(const data of [row.features,row.change]){
    for(let j=0;j<keys.length;j++){
      const v=data[keys[j]]
      values.push(v/(scales[j]+Math.abs(v)))
    }
  }
  if(!values.every(Number.isFinite))throw Error('Invalid move features')
  return values
}
