// Public variant of games/mistvale/v12-command.js volley for ground FFA.
// const start = column(publicAPI(M), ctx, spec, log)
// Keep installKnownForts, checked, the real action validator and the usual
// seat-relative visible context. This does not replace any global function.
import {axis} from './mistvale-evolution-relief-axis.mjs'
import {budget} from './mistvale-evolution-relief-budget.mjs'

export function publicVolley(M,c,live){
  const {s,ranked,line,range}=c
  if(!s.fog)return M.v12Orders.volley(c,live)
  const v=ranked[0]?.lord
  if(!v||!v.side||s.side||v.z||!M.explored(s,v))return
  const map=M.mapOf(s),layer=map.layers?.[0]??map
  const inside=p=>!p.z&&p.x>=0&&p.y>=0&&p.x<layer.w&&p.y<layer.h
  const known=p=>inside(p)&&M.explored(s,p)
  // forecast uses terrainInfo for hit rates. Surface water depth depends
  // on all in-bounds neighbours, including banks not along the shot.
  const safe=p=>known(p)&&(layer.tiles[p.y][p.x]!=='w'||
    M.neighbors(p.x,p.y,0).every(q=>!inside(q)||known(q)))
  if(!safe(v))return
  let rows,shot,best=-Infinity
  for(const u of line){
    const r=range.get(u)
    if(u.side||u.guard||u.acted||u.z||!known(u)||M.distance(u,v)>u.mp+r.reach)continue
    // Use only the acting player's ordinary legal movement menu. Avoid
    // querying fort damage until the position itself is known.
    for(const p of [u,...(u.mp?M.moves(live,u.id,false):[])]){
      const gap=M.distance(p,v)
      if(gap>r.reach||!safe(p))continue
      if(p!==u&&(!p.path?.length||!p.path.every(known)||M.defensePreview?.(s,u,p)?.failed))continue
      // Mask before touching a tile. Existence of one entirely clear
      // public ray suffices, including on an exact hex edge.
      rows??=Array.from({length:layer.h},(_,y)=>Array.from({length:layer.w},(_,x)=>
        known({x,y,z:0})?layer.tiles[y][x]:'m').join(''))
      if(!M.sight(s,p,v,rows))continue
      const from=p===u?u:{...u,x:p.x,y:p.y}
      for(const [attack,w] of r.attacks.entries()){
        if(w.reach<gap)continue
        const f=M.forecast(s,from,v,w)
        const value=M.expected(f.attacker)-M.expected(f.defender)*.25+(u===p?2:0)
        if(value>best){
          best=value
          shot=p===u?{kind:'attack',id:u.id,target:v.id,attack}:{kind:'move',id:u.id,x:p.x,y:p.y,z:0}
        }
      }
    }
  }
  if(shot){
    const pool=s.commands[0]
    if(!pool.used&&pool.points>=3)return {kind:'order',order:'charge',id:shot.id}
    return shot
  }
}
export function publicAPI(M){
  const orders=Object.freeze({...M.v12Orders,volley:(c,live)=>publicVolley(M,c,live)})
  return Object.create(M,{v12Orders:{value:orders,enumerable:true}})
}
export function publicAxis(M,ctx,model,k,log=[]){
  return axis(publicAPI(M),ctx,model,k,log)
}
export function publicBudget(M,ctx,model,mode,log=[]){
  return budget(publicAPI(M),ctx,model,mode,log)
}
