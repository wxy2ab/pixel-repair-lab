// Called inside the same public decision boundary as the actual player.
// No opponent spending, hidden terrain, seed, trace or identity as inputs.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {observe} from './mistvale-evolution-cairn-position.mjs'
import {frame} from './mistvale-evolution-delta-policy.mjs'
import {priority,routes} from './mistvale-evolution-tideline-growth.mjs'

export function windowFor(g){
  if(g.includes('/limited/'))return ['invest','enlist']
  if(g.startsWith('eliminate/'))return ['commit','pursue']
  return ['march']
}
export const rounds={invest:1,enlist:5,commit:5,pursue:7,march:1}
export function look(M,v,window){
  if(v.round!==rounds[window])throw Error('Decision outside scheduled window')
  const P=masked(visible(M)),b=situation(P,v)
  if(!b)return null
  const {s,lord,friends,foes}=b,{d,E}={d:P.distance,E:P.economy}
  const close=friends.filter(u=>d(lord,u)<=3)
  const gap=({u,r})=>(d(lord,u)-r.reach)/Math.max(1,r.mp)
  const arrivals=foes.map(gap).sort((a,b)=>a-b)
  const limit=P.townLimits(s),stock=P.ecoStock(s,0),flow=E.production(s,0)
  const order=s.commands?.[0],map=P.mapOf(s),layer=map.layers?.[0]??map
  const tiles={known:0,obstacles:0,cover:0,castle:0}
  for(let y=Math.max(0,lord.y-6);y<=Math.min(layer.h-1,lord.y+6);y++)
    for(let x=Math.max(0,lord.x-6);x<=Math.min(layer.w-1,lord.x+6);x++){
      const p={x,y,z:0}
      if(d(lord,p)>6||s.fog&&!P.explored(s,p))continue
      tiles.known++
      const k=layer.tiles[y][x]
      if(k==='m'||k==='w')tiles.obstacles++
      else if(k==='c'||k==='k')tiles.castle++
      else if(P.evasion(s,{...lord,...p})>P.evasion(s,lord))tiles.cover++
    }
  const x={...observe(P,b),...tiles,first:Number(v.seat===0),size:Math.max(layer.h,layer.w),
    actions:limit.actions||0,train:limit.train||0,trade:limit.trade||0,
    gold:s.gold[0],income:P.income(s,0),capital:P.capitalLevel(s,0),
    ranged:friends.filter(u=>P.stats(u).reach>=2).length,
    sheltered:close.filter(u=>['line','armor'].includes(P.formation(u))).length,
    heal:close.reduce((s,u)=>s+(P.stats(u).heal||0),0),
    approach:arrivals[0]??60,backup:arrivals[1]??60,
    fronts:new Set(foes.filter(t=>gap(t)<=2).map(t=>t.u.side)).size,
    shooters:foes.filter(t=>t.r.reach>=2&&gap(t)<=2).length,
    free:P.recruitCells(v).length,orders:order&&!order.used?order.points:0,
    potion:s.bag?.potion??0,elixir:s.bag?.elixir??0,horns:s.bag?.skyhorn??0}
  for(const k of ['wood','stone','metal','gem','crystal']){
    x['stock_'+k]=stock[k]??0
    x['flow_'+k]=flow[k]??0
  }
  if(window==='invest')for(const [name,q] of Object.entries(routes)){
    const a=priority(P,b,q)
    x[name+'_can']=Number(Boolean(a))
    x[name+'_trade']=Number(a?.op==='buy'||a?.op==='sell')
  }
  if(window==='commit'||window==='pursue'){
    const f=frame(P,v)?.x
    x.route=Number(!!f)
    for(const k of ['margin','double','doses','second','others','axes','enemyCover','visible','enemyHp','power','group','ready','separation'])
      x['strike_'+k]=f?.[k]??0
  }
  for(const k in x)if(!Number.isFinite(x[k]))throw Error('Invalid public signal '+k+'='+x[k])
  return x
}
