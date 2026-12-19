// Start-of-game selection and offline retries have different information.
// The first sees only public rules. The second may also use a completed
// baseline and the terminal records of its own paid attempts on this seat.
import assert from 'node:assert/strict'
export const arms=['raider','watch','brace','keep','mix','hold']
export const family={raider:'attack',watch:'attack',brace:'guard',keep:'guard',mix:'both',hold:'both'}
const sum=(xs,f)=>xs.reduce((n,x)=>n+Number(f(x)),0)
const contexts=[2,3,4].flatMap(players=>['all','partial','off'].map(fog=>({players,fog})))
const weight=(q,t)=>(q.players===t.players?2:1)*(q.fog===t.fog?3:1)
const score=r=>Number(r.win)-.15*Number(r.timeout)
export const label=({players,fog})=>players+'/'+fog

// Shrink small or unstable sectors towards retaining the incumbent. A
// single spectacular result need not switch the next block's controller.
export function policy(history){
  return Object.fromEntries(contexts.map(q=>{
    const values={base:0}
    for(const a of arms){
      let g=0,n=0,varSum=0
      for(const t of history){
        const w=weight(q,t),v=score(t.results[a])-score(t.results.base)
        g+=w*v;n+=w;varSum+=(w*v)**2
      }
      values[a]=(g-.65*Math.sqrt(varSum))/(40+n)
    }
    const best=Object.keys(values).sort((a,b)=>values[b]-values[a])[0]
    return [label(q),{best,values}]
  }))
}
export function improves(b,r){
  return r.win&&(!b.win||r.rounds<=b.rounds&&r.losses<=b.losses&&(r.rounds<b.rounds||r.losses<b.losses))
}
function feedback(b,r){
  if(b.hash===r.hash)return 'repeat'
  if(improves(b,r))return 'better'
  if(r.timeout)return 'timeout'
  if(b.win)return r.win?'trade':'lost'
  return r.rounds>b.rounds?'lasted':'early'
}
const phase=b=>b.timeout?'timeout':b.rounds<=7?'early':b.rounds<=11?'mid':'late'
function similarity(q,x,base,seen){
  const b=x.results.base
  let w=weight(q,x)*(phase(base)===phase(b)?1.7:1)*(q.richness===x.richness?1.25:1)
  for(const [a,r] of seen)if(feedback(base,r)===feedback(b,x.results[a]))w*=1.8
  return w
}
function marginal(history,q,base,seen){
  const used=new Set(seen.map(([a])=>a)),rest=arms.filter(a=>!used.has(a))
  const g=Object.fromEntries(rest.map(a=>[a,{gain:0,different:0}]))
  let support=0
  for(const x of history){
    const b=x.results.base
    if(b.win!==base.win||seen.some(([a])=>improves(b,x.results[a])))continue
    const w=similarity(q,x,base,seen)
    support+=w
    const prior=new Set([b.hash,...seen.map(([a])=>x.results[a].hash)])
    for(const a of rest){
      const r=x.results[a]
      if(prior.has(r.hash))continue
      g[a].different+=w
      if(improves(b,r))g[a].gain+=w
    }
  }
  const values=Object.fromEntries(rest.map(a=>{
    const distinct=seen.every(([k])=>family[k]!==family[a])
    const {gain,different}=g[a]
    return [a,(gain+.025*different+Number(distinct)*2)/(16+support)]
  }))
  const next=rest.sort((a,b)=>values[b]-values[a])[0]
  return {next,values}
}
// Strong fixed comparator: best pair on previous blocks for each task,
// even when the two candidates belong to the same strategy family.
export function fixed(history,won){
  const data=history.filter(t=>t.results.base.win===won)
  const pairs=arms.flatMap((a,i)=>arms.slice(i+1).map(b=>[a,b]))
  const count=pair=>sum(data,({results:r})=>pair.some(k=>improves(r.base,r[k])))
  const pair=pairs.map(p=>[p,count(p)]).sort((a,b)=>b[1]-a[1])[0][0]
  return pair.sort((a,b)=>count([b])-count([a]))
}
export function retry(history,q,base,play,budget=2,fixedPair=null){
  assert.ok(Number.isInteger(budget)&&budget>=1&&budget<=arms.length)
  const seen=[],log=[],hashes=new Set([base.hash])
  let best=base
  for(let j=0;j<budget;j++){
    const {next,values}=fixedPair?{next:fixedPair[j]}:marginal(history,q,base,seen)
    assert.ok(arms.includes(next)&&!seen.some(([a])=>a===next))
    const r=play(next)
    seen.push([next,r])
    const fresh=!hashes.has(r.hash),better=improves(base,r)
    log.push({next,values,fresh,feedback:feedback(base,r),hash:r.hash})
    hashes.add(r.hash)
    if(better){best=r;break}
  }
  return {log,distinct:hashes.size-1,improved:best!==base,best}
}
export function evaluate(history,rows){
  assert.ok(history.length&&rows.length)
  const cutoff=Math.max(...history.map(t=>t.index)),trained=new Set(history.map(t=>t.i))
  const routing=policy(history),pairs=[fixed(history,false),fixed(history,true)]
  return rows.map(({i,seat,index,players,fog,richness,results})=>{
    assert.ok(index>cutoff&&!trained.has(i),'Evaluation must follow training on unseen boards')
    const q={players,fog,richness},b=results.base,pick=routing[label(q)].best
    const attempt=pair=>retry(history,q,b,k=>results[k],2,pair)
    const ordered=attempt(null),constant=attempt(pairs[+b.win]),spread=attempt(['watch','brace'])
    const candidates=arms.filter(a=>improves(b,results[a]))
    return {index,i,seat,...q,pick,ordered,constant,spread,candidates,
      distinct:new Set(Object.values(results).map(r=>r.hash)).size-1,
      results:{base:b,chosen:results[pick],fixed:constant.best,spread:spread.best,ranked:ordered.best}}
  })
}
