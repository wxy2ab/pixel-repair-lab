// Empirical probabilities from paired, completed training games only.
// The offline optimizer may inspect its incumbent and the result of one
// completed retry. Live tactical decisions never see those labels.
import {better} from './mistvale-evolution-sequence-learn.mjs'
export const routes=['pressure','flank','wait','hunt','team','solo','pass']
export function scene(p,t,n,cap){
  return {
    players:n,town:cap===1?'one':cap?'several':'free',
    contact:!p?'none':p.round<=10?'early':p.round<=16?'middle':'late',
    danger:!p?'none':p.base[0].kill>=.5?'lethal':'lower',
    fronts:!p?'none':new Set(p.base.map(e=>e.side)).size>1?'multiple':'one',
    attack:!t?'none':t.line[0].kill>=.5?'finish':'chip',
    formation:!t?'none':t.shooters<2?'single':t.targets<2?'focus':'several',
    reply:!t?'none':t.risk<=.6*t.initial?'reduced':t.risk>t.initial?'worse':'similar',
    guard:!p?'none':p.cover?'yes':'no'
  }
}
export function conditions(row){
  const r=row.results.base
  return {...row.scene,end:r.timeout?'timeout':r.rounds<=16?'short':'long',
    attrition:r.losses/Math.max(1,r.rounds)>=1.25?'high':'lower'}
}
function learnEntry(book,k,r,outcome){
  const a=book[k]??={n:0,hits:0,actions:0}
  a.n++
  a.hits+=+outcome
  a.actions+=r.actions
}
export function update(book,rows){
  for(const row of rows){
    const r=row.results,base=r.base,goal=base.win?'polish':'rescue'
    const features=Object.entries(conditions(row)).map(([k,v])=>k+'='+v)
    for(const a of routes){
      if(!row.available[a])continue
      const ok=better(base,r[a]),key=goal+'/'+a
      for(const field of ['',...features])learnEntry(book,key+'/'+field,r[a],ok)
      for(const b of routes){
        if(b===a||!row.available[b])continue
        const hit=better(base,r[b])
        const ref=hit?r[b]:base
        learnEntry(book,key+'/after/'+b+'/'+Number(hit),r[a],better(ref,r[a]))
      }
    }
  }
  return book
}
export function predict(book,goal,info,name,after=null,hit=false){
  const root=goal+'/'+name+'/',x=book[root]
  // Shrink small strata toward the arm average. The context factors
  // overlap, so their estimates are averaged, never multiplied.
  const prior=goal==='rescue'?.14:.12
  const p=((x?.hits??0)+12*prior)/((x?.n??0)+12)
  let total=p*2,mass=2
  for(const [k,v] of Object.entries(info)){
    const count=book[root+k+'='+v]
    if(!count)continue
    const w=count.n/(count.n+18)
    total+=w*count.hits/count.n
    mass+=w
  }
  const next=book[root+'after/'+after+'/'+Number(hit)]
  const chance=(24*total/mass+(next?.hits??0))/(24+(next?.n??0))
  const cost=((x?.actions??0)+12*1500)/((x?.n??0)+12)
  return {name,chance,cost,n:x?.n??0,score:chance/Math.pow(cost/1500,.3)}
}
export function rank(book,row,after=null,hit=false){
  const goal=row.results.base.win?'polish':'rescue',info=conditions(row)
  return routes.filter(a=>row.available[a]&&a!==after)
    .map(a=>predict(book,goal,info,a,after,hit)).sort((a,b)=>b.score-a.score)
}
export function commit(book,row){
  const first=rank(book,row)
  const a=first[0]?.name
  return {first:a,miss:rank(book,row,a,false)[0]?.name,hit:rank(book,row,a,true)[0]?.name,firstScores:first}
}
