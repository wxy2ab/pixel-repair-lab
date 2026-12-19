// Post-game analysis only. No feature or label in this file is used to act.
export const families={
  recruit:['column','arrow'],scout:['scout-4','scout-6'],lure:['lure-4','lure-6'],
  raid:['raid-4','raid-6'],release:['release7','release8'],castle:['castle6','castle7']
}
const family=name=>Object.keys(families).find(k=>families[k].includes(name))
const controller=k=>({recruit:'procure',scout:'formation',lure:'formation',
  castle:'formation',raid:'raid',release:'raid'})[k]
const outcome=t=>t.win?'win':t.timeout?'timeout':'loss'
const unique=xs=>[...new Set(xs)]
const count=(xs,f)=>xs.filter(f).length
const round=x=>Math.round(x*10000)/10000
const attack=t=>t.kind==='attack'
const wind=t=>t.kind==='use'&&t.item==='tailwind'
const canon=t=>JSON.stringify(t,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
export function tokens(trace,seat){
  const path=[],actions=new Map()
  let n=0
  for(const t of trace){
    const key=canon(t)
    path.push(key)
    if(t[0]!==seat||t[2].kind==='end')continue
    actions.set(key,(actions.get(key)??0)+1)
    n++
  }
  return {trace,path,actions,n}
}
export function relation(a,b){
  const n=Math.min(a.path.length,b.path.length)
  let i=0,common=0
  while(i<n&&a.path[i]===b.path[i])i++
  for(const [key,v] of a.actions)common+=Math.min(v,b.actions.get(key)??0)
  const diff=i<a.path.length||i<b.path.length
  return {diff:diff?i:null,first:diff?(a.trace[i]??b.trace[i])[1]:null,
    similarity:a.n+b.n?round(2*common/(a.n+b.n)):1}
}
export function timing(trace,seat,chief,offset){
  if(offset===null)return 'unchanged'
  const earlier=trace.slice(0,offset).filter(([k,r,a])=>k!==seat&&attack(a))
  if(earlier.some(t=>t[2].target===chief))return 'afterLord'
  if(earlier.length)return 'afterContact'
  return 'beforeContact'
}
export function diagnose(t,game,path,prior){
  const {spec,y,orders,observations,position,trace}=t,{b,seat,chief,target}=game
  const q=relation(path,prior),start=spec.depart??spec.start
  const first=orders[0]?.round??null
  const effect=orders.find(t=>t.action.kind!=='end')?.round??null
  const stage=timing(trace,seat,chief,q.diff)
  const role=!orders.length?'silent':q.diff===null?'same':'changed'
  const shots=trace.filter(([k,r,a])=>k===seat&&attack(a)&&a.target===target)
  const at7=observations.filter(t=>t.value.round===7&&t.value.stage==='raid').map(t=>t.value)
  const gate=spec.go?{at7:at7.length,stock:Math.max(0,...at7.map(t=>t.stock)),
    active:at7.some(t=>t.activate),commit:at7.some(t=>t.commit),
    near:Math.max(0,...at7.map(t=>t.near??0)),ranged:Math.max(0,...at7.map(t=>t.ranged??0))}:null
  return {name:spec.name,group:family(spec.name),start,role,stage,...q,
    firstCommand:first,firstSubstantive:effect,visible:position.visible,orders:orders.length,marks:observations.length,
    wind:orders.filter(t=>wind(t.action)).map(t=>t.round),
    anyWind:trace.filter(([k,r,a])=>k===seat&&wind(a)).map(t=>t[1]),
    goalShots:shots.length,firstShot:shots[0]?.[1]??null,gate,
    laterThanStart:q.first!==null&&q.first>start,unchangedOutcome:outcome(y)===outcome(b),
    noLaterTurn:q.diff!==null&&!trace.slice(q.diff+1).some(([k,r])=>k===seat&&r>q.first),
    seal:t.seal,y}
}

export function inspectSeat(game){
  const {i,seat,link,b,base,items}=game
  const prior=tokens(base.trace,seat),paths=items.map(t=>tokens(t.trace,seat))
  const cases=items.map((t,j)=>diagnose(t,game,paths[j],prior))
  const pairs=[]
  for(let a=0;a<cases.length;a++)for(let j=a+1;j<cases.length;j++){
    const x=cases[a],z=cases[j],q=relation(paths[a],paths[j])
    pairs.push({a:x.name,b:z.name,group:x.group===z.group?x.group:null,...q,
      order:q.diff===null?null:[a,j].map(k=>paths[k].trace[q.diff]?.[2]??null),
      same:outcome(x.y)===outcome(z.y),both:x.y.win&&z.y.win,
      score:x.y.rounds===z.y.rounds&&x.y.losses===z.y.losses&&outcome(x.y)===outcome(z.y),
      hash:x.y.hash===z.y.hash,firstOnly:x.y.win&&!z.y.win,secondOnly:!x.y.win&&z.y.win})
  }
  const winners=cases.filter(t=>t.y.win&&t.diff!==null)
  const separate=pairs.filter(t=>!t.group&&t.both&&t.diff!==null&&winners.some(s=>s.name===t.a)&&winners.some(s=>s.name===t.b))
  const repeat=!!separate.length
  const independent=separate.some(t=>controller(family(t.a))!==controller(family(t.b)))
  return {i,seat,link,b,cases,pairs,winningFamilies:unique(winners.map(t=>t.group)),repeat,
    independent,
    distinctWins:unique(winners.map(t=>t.y.hash)).length}
}

export function armStats(xs){
  const diff=xs.filter(t=>t.diff!==null)
  return {n:xs.length,silent:count(xs,t=>t.role==='silent'),silentWithoutMark:count(xs,t=>!t.orders&&!t.marks),
    silentWithoutTarget:count(xs,t=>!t.orders&&!t.visible),
    same:count(xs,t=>t.role==='same'),changes:diff.length,
    noSubstantive:count(xs,t=>t.firstSubstantive===null),delayed:count(diff,t=>t.laterThanStart),
    afterContact:count(diff,t=>t.stage!=='beforeContact'),afterLord:count(diff,t=>t.stage==='afterLord'),
    noLaterTurn:count(diff,t=>t.noLaterTurn),sameOutcome:count(diff,t=>t.unchangedOutcome),
    lastTurnLoss:count(diff,t=>t.noLaterTurn&&!t.y.win),afterLordLoss:count(diff,t=>t.stage==='afterLord'&&!t.y.win),
    noShot:count(diff,t=>!t.goalShots),wind:count(xs,t=>t.wind.length),windAll:count(xs,t=>t.anyWind.length),
    wins:count(xs,t=>t.y.win),misses:count(xs,t=>!t.y.win),timeout:count(xs,t=>t.y.timeout)}
}
export function pairStats(xs){
  const diff=xs.filter(t=>t.diff!==null)
  const mean=v=>v.length?round(v.reduce((m,t)=>m+t.similarity,0)/v.length):null
  return {n:xs.length,hash:count(xs,t=>t.hash),identical:xs.length-diff.length,changed:diff.length,
    sameOutcome:count(diff,t=>t.same),sameScore:count(diff,t=>t.score),bothWins:count(diff,t=>t.both),
    leftOnly:count(diff,t=>t.firstOnly),rightOnly:count(diff,t=>t.secondOnly),
    overlap:mean(xs),changedOverlap:mean(diff)}
}
export function releaseState(t){
  const pair=t.pairs.find(q=>q.group==='release'),early=t.cases.find(q=>q.name==='release7')
  if(pair.diff!==null)return 'different'
  if(!early.gate.at7)return 'noRaidRecord'
  if(!early.gate.stock)return 'noWind'
  if(!early.gate.active)return 'notEnoughReach'
  return 'sameDespiteThreshold'
}
export function report(rows){
  const xs=rows.flatMap(t=>t.cases),pairs=rows.flatMap(t=>t.pairs)
  const bucket=(xs,by,fn)=>Object.fromEntries([...Map.groupBy(xs,by)].map(([k,v])=>[k,fn(v)]))
  const seatCounts=rs=>({n:rs.length,solved:count(rs,t=>t.distinctWins),multiple:count(rs,t=>t.distinctWins>1),
    cross:count(rs,t=>t.repeat),crossController:count(rs,t=>t.independent),onlyOne:count(rs,t=>t.distinctWins===1),none:count(rs,t=>!t.distinctWins)})
  const delayed=rows.map(t=>({i:t.i,seat:t.seat,...t.pairs.find(p=>p.group==='release'),
    cause:releaseState(t),gate:t.cases.find(q=>q.name==='release7').gate}))
  const distinct=rows.flatMap(t=>[...Map.groupBy(t.cases.filter(r=>r.y.hash!==t.b.hash),r=>r.y.hash).values()].map(g=>g[0]))
  const late=rows.flatMap(row=>row.cases.filter(t=>t.diff!==null&&(t.stage==='afterLord'||t.noLaterTurn)).map(t=>
    ({i:row.i,seat:row.seat,name:t.name,first:t.first,stage:t.stage,noLaterTurn:t.noLaterTurn,win:t.y.win,hash:t.y.hash})))
  const delayPairs=rows.flatMap(row=>row.pairs.filter(t=>t.group&&t.group!=='recruit'&&t.firstOnly!==t.secondOnly).map(t=>{
    const l=row.cases.find(c=>c.name===t.a),r=row.cases.find(c=>c.name===t.b)
    return {i:row.i,seat:row.seat,a:t.a,b:t.b,first:[l.first,r.first],stage:[l.stage,r.stage],
      win:t.firstOnly?'early':'late',straddle:l.stage==='beforeContact'&&r.stage!=='beforeContact'}
  }))
  return {attempts:armStats(xs),distinct:armStats(distinct),arms:bucket(xs,t=>t.name,armStats),
    timing:bucket(distinct,t=>t.stage,armStats),
    pairs:pairStats(pairs),within:bucket(pairs.filter(t=>t.group),t=>t.group,pairStats),
    cross:pairStats(pairs.filter(t=>!t.group)),old:bucket(rows,t=>outcome(t.b),seatCounts),
    repeated:rows.filter(t=>!t.b.win&&t.repeat).map(t=>[t.i,t.seat,t.winningFamilies,t.distinctWins,t.independent]),
    single:rows.filter(t=>!t.b.win&&t.distinctWins===1).map(t=>[t.i,t.seat,t.winningFamilies]),
    late,delayPairs,
    release:bucket(delayed,t=>t.cause,v=>v.length),changes:delayed.filter(t=>t.cause==='different')}
}
