// Rank *training* counterfactuals, not live player actions. All family and
// context keys derive from a public menu. The outcomes only enter the search
// statistics, never the controller generating those menus.
const round=x=>Math.round(1e6*x)/1e6
const clip=x=>Math.min(1,Math.max(-1,x))
const id=(parent,q)=>parent+'/'+q.at+'/'+q.choice

export function candidate(n,at,choice){
  const a=n.options[choice],b=n.options[n.natural],x=a.x
  const kind=n.kind.slice(5),original=b.action?.[0]
  const family=kind==='axis'?a.name:kind==='upgrade'&&a.name==='branch'?'branch':kind
  const detail=family==='branch'?original.type:family==='army'?original.type+'/'+a.name:
    family==='strike'?a.name:family==='capital'?a.action[0].type:family==='redirect'||family==='concentrate'?
    String(x.span):a.name
  const phase=n.round<=4?'start':x.foes?'contact':'develop'
  const context=[family,phase,x.sides===2?'duel':'multi',x.limited?'limited':'open'].join('/')
  // Long-lived changes are rare and a first choice can lock a whole branch.
  const lock=family==='branch'||family==='capital'||family==='project'
  const sticky=lock ? 1 : family==='redirect' ? .78 : family==='concentrate' ? .59 :
    ['build','bond','army','hireHero','promote','levelHero','train'].includes(family) ? .5 : .1
  const urgency=kind==='strike'&&x.lord ? .64 : 0
  const early=1/(1+n.round/7)
  const hint=round(.37*(x.priority??.5)+.46*sticky+.30*early+urgency+
    (family==='redirect'&&x.span===3 ? .07 : 0))
  return {at,choice,kind:n.kind,name:a.name,round:n.round,family,detail,context,hint,
    from:n.origin.offset}
}
export function expand(path,after=-1){
  const options=[]
  for(let at=after+1;at<path.nodes.length;at++){
    const n=path.nodes[at]
    if(!n.kind.startsWith('edit-'))continue
    for(let k=0;k<n.options.length;k++)if(k!==n.natural)options.push(candidate(n,at,k))
  }
  return options
}
function potential(a,b){
  const p=a.signals,q=b.signals
  return .37*clip((p.turns-q.turns)/7)+.23*clip((p.repeat-q.repeat)/6)+
    .2*clip((p.attacks-q.attacks)/15)+.1*clip((p.developed-q.developed)/3)+
    .1*clip(a.outcome.score-b.outcome.score)
}
const keys=q=>[q.family,q.family+':'+q.detail,q.context]
export function learn(records,table={}){
  for(const t of records.slice(1)){
    const reward=t.outcome.win?1:t.duplicate?-.15:.12*potential(t,records[t.parent])
    for(const key of keys(t.move)){
      const e=table[key]??={trials:0,wins:0,reward:0,work:0}
      e.trials++
      e.wins+=Number(t.outcome.win)
      e.reward=round(e.reward+reward)
      e.work=round(e.work+t.cost.actions/records[0].cost.actions)
    }
  }
  return table
}
export function estimate(q,table){
  if(!table)return 0
  const values=keys(q).map(key=>{
    const row=table[key]
    if(!row)return 0
    // Regularize rare successes and charge for the cost of all failures.
    return (row.reward-.04*row.trials)/(6+.5*row.trials+.5*row.work)
  })
  return 2.5*(values[0]+.7*values[1]+.6*values[2])
}
export function choose(records,table=null,remaining=Infinity){
  if(!records.length||records.at(-1).outcome.win||remaining<=0)return
  const used=new Set(),visits={},families={},local=learn(records)
  for(const t of records.slice(1)){
    const {parent,move:q}=t
    used.add(id(parent,q))
    visits[parent]=(visits[parent]??0)+1
    families[q.family]=(families[q.family]??0)+1
  }
  // Restart at unedited positions, then extend the most promising line.
  // A plateau pushes exploration back to untried families and shallow nodes.
  const step=records.length-1,stale=step>=3&&records.slice(-3).every(t=>
    t.duplicate||potential(t,records[t.parent])<=.02)
  const rootTurn=step%5===0||step%5===1||stale
  const deepen=step%5===3&&!stale
  let top=-Infinity,best,shortest=Infinity
  for(const [parent,p] of records.entries()){
    if(p.duplicate||!p.options.length)continue
    const strength=.53*potential(p,records[0])-.09*Math.log2(1+(visits[parent]??0))
    for(const q of p.options){
      if(used.has(id(parent,q)))continue
      const cost=p.length-q.from
      // If no suffix is predicted affordable, allow the shortest one only.
      if(cost>remaining&&cost>shortest)continue
      if(cost<shortest&&shortest>remaining){top=-Infinity;best=undefined}
      shortest=Math.min(shortest,cost)
      const novelty=Math.log2(1+(families[q.family]??0))
      const score=q.hint+estimate(q,table)+.45*estimate(q,local)+strength-
        (stale ? .65 : .30)*novelty-.09*p.depth-.17*cost/records[0].length+
        (rootTurn&&!parent ? .92 : deepen&&parent ? .81 : 0)
      if(score>top){top=score;best={parent,move:q}}
    }
  }
  return best
}
