// Live veto based only on own units at the handoff and the next opening.
// It is intentionally conservative. Losses need not be caused by a player,
// and a miss or complete healing can leave no observable evidence.
function health(v){
  const seen=new Map()
  for(const u of v.units)if(u.side===0&&u.hp>0&&!u.guard)seen.set(u.id,u.hp)
  return seen
}
export function watch(){
  let previous,stop=null
  return {
    end(v){previous=health(v)},
    start(v){
      if(!stop&&previous){
        const now=health(v)
        for(const [id,hp] of previous){
          if(!now.has(id)||now.get(id)<hp){
            stop={id,round:v.round,before:hp,after:now.get(id)??0}
            break
          }
        }
      }
      return stop
    }
  }
}
export function screened(fallback,policy,onLoss){
  const monitor=watch()
  let closed=false
  return live=>{
    if(closed)return fallback(live)
    const loss=monitor.start(live)
    if(loss){
      closed=true
      onLoss?.(loss)
      return fallback(live)
    }
    const driver=policy(live)
    return {next(v=live){
      const a=driver.next(v)
      if(a?.kind==='end')monitor.end(v)
      return a
    }}
  }
}
