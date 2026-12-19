// Bounded search with reversible pruning. Inputs contain only the
// five-ply alternatives, earlier search receipts and an optional prior.
// A caller can pause after any finish and resume with a larger budget.
export function candidates(graph,scripts){
  const byHash=new Map()
  for(const [j,i] of graph.leaves.entries()){
    const t=graph.nodes[i]
    if(!t)continue
    const script=scripts[j],family=script[0]+'>'+script.at(-1)
    if(!t.out&&(!Number.isFinite(t.power)||!Number.isFinite(t.score)))throw Error('Missing cutoff estimate')
    // The search stores the selected equivalent path, the follow-up
    // keeps the first representative of any unselected trace.
    if(byHash.has(t.hash)&&!graph.chosen.includes(i))continue
    byHash.set(t.hash,{i,hash:t.hash,family,power:t.power,score:t.score,out:t.out,win:t.win})
  }
  return [...byHash.values()]
}
const utility=(a,b)=>a.win!==b.win?Number(b.win)-Number(a.win):
  a.out!==b.out?Number(a.out)-Number(b.out):0
export function rank(options,history,prior={}){
  const known=new Set(history.map(t=>t.hash))
  if(known.size!==history.length||history.some(t=>!options.some(c=>c.hash===t.hash&&c.family===t.family)))
    throw Error('Inconsistent completed candidates')
  const remaining=options.filter(t=>!known.has(t.hash))
  if(!remaining.length)return []
  const power=remaining.toSorted((a,b)=>utility(a,b)||b.power-a.power||b.score-a.score)
  if(!history.length)return power
  const value=remaining.toSorted((a,b)=>utility(a,b)||b.score-a.score||b.power-a.power)
  if(history.length===1)return value
  // Preserve different approaches when scores are close. Crediting only
  // completed games means an untried family never records a false loss.
  const seen=new Set(history.map(t=>t.family.split('>')[0]))
  function cost(t){
    const {wins=0,n=0}=prior[t.family]??{}
    const evidence=(wins+1)/(n+12)
    return power.indexOf(t)+value.indexOf(t)+Number(seen.has(t.family.split('>')[0]))-12*evidence
  }
  return remaining.toSorted((a,b)=>utility(a,b)||cost(a)-cost(b)||a.i-b.i)
}
export function train(history,previous={}){
  const next=structuredClone(previous)
  for(const {family,result} of history){
    const t=next[family]??={n:0,wins:0}
    t.n++
    if(result.win)t.wins++
  }
  return next
}
export function best(history){
  return history.filter(t=>t.result.win).sort((a,b)=>a.result.rounds-b.result.rounds||
    a.result.losses-b.result.losses||a.orders-b.orders)[0]??null
}
export async function improve({options,history=[],prior={},budget=2,finish,stopOnWin=false}){
  if(!Number.isInteger(budget)||budget<0)throw Error('Invalid search budget')
  const completed=history.slice()
  let pending=rank(options,completed,prior)
  while(pending.length&&budget-->0&&(!stopOnWin||!best(completed))){
    const {i,hash,family}=pending[0]
    const {result,orders,link}=await finish(i,hash)
    if(typeof result?.win!=='boolean'||!Number.isInteger(result.rounds)||!Number.isInteger(result.losses)||
      !Number.isInteger(orders)||!link)throw Error('Incomplete branch outcome')
    completed.push({i,hash,family,result,orders,link})
    pending=rank(options,completed,prior)
  }
  return {completed,pending,best:best(completed)}
}
