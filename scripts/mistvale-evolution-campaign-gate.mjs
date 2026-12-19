// For two deterministic policies, any commitment made at the first
// disagreement produces one of the two complete recorded trajectories.
// Keep this selector self-contained for the offline player.
export function selectPolicy(model,primary,observe){
  let decision
  return (kind,plans,natural=0)=>{
    if(decision===false)return natural
    const choice=primary(kind,plans,natural)
    if(choice===natural||decision===true)return choice
    const a=plans[natural].plan?.actions?.[0],p=plans[choice],b=p.plan?.actions?.[0]
    const x=plans[natural].x
    const context={
      family:kind.slice(5),
      change:[kind,a?.type??'',p.name,b?.type??''].join('/'),
      town:['edit-build','edit-capital','edit-upgrade'].includes(kind),
      multi:x.sides>2,city:!!x.city,fog:!!x.fog,limited:!!x.limited,
      contact:x.foes>0,outnumbered:x.foes>x.troops
    }
    if(observe)observe(context)
    let node=model.gate
    while(Array.isArray(node)){
      const [field,value,yes,no]=node
      node=context[field]===value?yes:no
    }
    if(typeof node!=='boolean')throw Error('Invalid switching policy')
    decision=node
    return decision?choice:natural
  }
}

// Collect features through the very same runtime predicate. Guards below
// are evaluated before the first divergent order on either trajectory.
export function features(kind,plans,choice){
  let f
  selectPolicy({gate:true},()=>choice,context=>{f=context})(kind,plans)
  return f
}
export function activate(gate,f){
  if(!f)return false
  while(Array.isArray(gate))gate=f[gate[0]]===gate[1]?gate[2]:gate[3]
  return gate
}

// Within a group measure net rescued wins. Give timeouts a small penalty.
// Prefer abstention on ties and require a margin for every active leaf.
export function utility(row){
  return 10*(Number(row.candidate)-Number(row.base))-
    (Number(row.candidateTimeout)-Number(row.baseTimeout))
}
const total=rows=>rows.reduce((s,r)=>s+utility(r),0)
export function fitGate(data,method){
  const rows=data.filter(t=>t.f)
  if(method==='never')return false
  if(method==='always')return true
  if(!rows.length)return false
  if(['family','change'].includes(method)){
    let gate=false
    for(const [value,list] of Map.groupBy(rows,r=>r.f[method])){
      if(list.length>=4&&total(list)>10)gate=[method,value,true,gate]
    }
    return gate
  }
  function tree(group,depth){
    const margin=total(group)-10
    let best=margin>0?{gate:true,score:margin}:{gate:false,score:0}
    if(depth>0)for(const key of Object.keys(group[0].f)){
      for(const [v,left] of Map.groupBy(group,r=>r.f[key])){
        if(left.length<6||group.length-left.length<6)continue
        const right=group.filter(t=>t.f[key]!==v)
        const a=tree(left,depth-1),b=tree(right,depth-1)
        const score=a.score+b.score-8
        if(score>best.score)best={score,gate:[key,v,a.gate,b.gate]}
      }
    }
    return best
  }
  if(!['one','two'].includes(method))throw Error('Unknown gate method')
  return tree(rows,method==='one'?1:2).gate
}
export function selectMethod(rows){
  // Every board is held out once. Choosing the method uses the panel, so
  // this is a training diagnostic, not an unbiased estimate of strength.
  const byMap=Map.groupBy(rows,r=>r.map)
  const table=[]
  for(const method of ['never','always','family','change','one','two']){
    let reward=0,gained=0,lost=0,count=0
    for(const [map,test] of byMap){
      const gate=fitGate(rows.filter(t=>t.map!==map),method)
      for(const t of test)if(activate(gate,t.f)){
        count++
        reward+=utility(t)
        gained+=Number(t.candidate&&!t.base)
        lost+=Number(t.base&&!t.candidate)
      }
    }
    table.push({method,reward,gained,lost,count})
  }
  const best=table.toSorted((a,b)=>b.reward-a.reward||a.lost-b.lost||a.count-b.count)[0]
  return {table,method:best.method,gate:fitGate(rows,best.method)}
}
