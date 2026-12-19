// Two separate decisions. The player has no access to previous attempts
// on this seat. The searcher may condition on a completed failed route.
export const arms=n=>n===2?['staged','pressure']:['staged','flank','pressure']
const bucket=(players,cap)=>players+'/'+Number(cap>0)
const blank=()=>({n:0,wins:0,cost:0})
function table(memory,level,prior,arm){
  return memory[level]?.[prior]?.[arm]??blank()
}
function observe(memory,level,prior,arm,score){
  const family=memory[level]??={}
  const routes=family[prior]??={}
  const v=routes[arm]??=blank()
  v.n++
  v.wins+=Number(score.win)
  v.cost+=score.actions
}
export function update(memory,block,hard=false){
  const next=structuredClone(memory)
  if(!block.length||new Set(block.map(t=>t.terrain)).size!==1)throw Error('Update one whole map at a time')
  if(new Set(block.map(t=>t.seat)).size!==block.length)throw Error('Duplicate seat')
  for(const {players,cap,results} of block){
    const routes=arms(players)
    for(const k of routes){
      const r=results[k]
      if(typeof r?.win!=='boolean'||!Number.isSafeInteger(r.actions)||r.actions<=0)throw Error('Missing outcome')
    }
    for(const level of [players,bucket(players,cap)]){
      for(const k of routes){
        if(!hard)observe(next,level,'play',k,results[k])
        for(const prior of routes)if(prior!==k&&!results[prior].win){
          observe(next,level,'after-'+prior,k,results[k])
        }
      }
    }
  }
  return next
}
export function decision(memory,players,cap){
  const routes=arms(players)
  const stats=(prior,k)=>{
    const local=table(memory,bucket(players,cap),prior,k)
    const all=table(memory,players,prior,k)
    // Borrow up to six trials from the other town rule for this player
    // count. Do not count the local observations twice.
    const f=Math.min(1,6/Math.max(1,all.n-local.n))
    const mix=key=>local[key]+f*(all[key]-local[key])
    return {n:mix('n'),wins:mix('wins'),cost:mix('cost')}
  }
  const play=Object.fromEntries(routes.map(k=>{
    const x=stats('play',k)
    return [k,(x.wins+4/players)/(x.n+4)]
  }))
  const best=routes.slice().sort((a,b)=>play[b]-play[a])[0]
  const primary=play[best]>play.staged+.03?best:'staged'
  // One complete-game retry, given that the first arm actually lost.
  // Ranking estimates successful rescues per 1,000 engine actions.
  const retry={},rates={}
  for(const attempted of routes){
    const byRoute=rates[attempted]={}
    const available=routes.filter(k=>k!==attempted)
    for(const k of available){
      const x=stats('after-'+attempted,k)
      byRoute[k]=1000*(x.wins+1)/(x.cost+3000)
    }
    retry[attempted]=available.sort((a,b)=>byRoute[b]-byRoute[a])[0]
  }
  return {primary,play,retry,rates}
}
export function select(order,results){
  const [first,second]=order
  if(first===second||!results[first]||!results[second])throw Error('Invalid retry')
  const used=results[first].win?[first]:[first,second]
  return {used,win:results[used.at(-1)].win,actions:used.reduce((n,k)=>n+results[k].actions,0)}
}
export function alternatives(pick,results,players){
  const {primary,retry}=pick
  const fixed=players===2?'pressure':'flank'
  return {fixed:select(['staged',fixed],results),opposite:select(['staged','pressure'],results),
    learnedRetry:select(['staged',retry.staged],results),combined:select([primary,retry[primary]],results)}
}
