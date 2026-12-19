// Public observation at a real branch boundary. Preserve the native
// round for effects, income, cooldowns and forecast calculations.
import {inspect} from './mistvale-evolution-inlet-tide-board.mjs'
import {spatial} from './mistvale-evolution-inlet-shoal-board-view.mjs'
import {relations} from './mistvale-evolution-inlet-bastion-field.mjs'

const sum=(a,f)=>a.reduce((s,t)=>s+Number(f(t)),0)
const min=(a,f,cap=100)=>a.length?Math.min(...a.map(f)):cap
const max=(a,f)=>a.length?Math.max(...a.map(f)):0
const prefix=(name,x)=>Object.fromEntries(Object.entries(x).map(([k,t])=>[name+'_'+k,t]))
const resources=['wood','stone','metal','gem','crystal']

function shop(M,s){
  const E=M.economy,stock=M.ecoStock(s,0),production=E.production(s,0),limits=M.townLimits(s)
  const out={gold:s.gold[0],income:M.income(s,0),capital:M.capitalLevel(s,0),
    slots:M.recruitCells(s).length,buildings:M.ecoCount(s,0)}
  for(const k of ['actions','train','trade','build','craft'])out['limit_'+k]=limits[k]??0
  for(const k of resources){
    out['stock_'+k]=stock[k]??0
    out['flow_'+k]=production[k]??0
    const price=E.prices(s,k)
    out['buy_'+k]=price.buy;out['sell_'+k]=price.sell
  }
  for(const k of ['market','hall','academy','sanctum','forge'])out['built_'+k]=+E.has(s,0,k)
  for(const k of ['tailwind','elixir','potion','skyhorn'])out['bag_'+k]=s.bag[k]??0
  const gold=s.gold[0]
  const prices=cost=>sum(Object.entries(cost),([k,t])=>k==='gold'?t:t*E.prices(s,k).buy)
  const shortage=cost=>sum(Object.entries(cost),([k,t])=>k==='gold'?Math.max(0,t-gold):
    Math.max(0,t-(stock[k]??0))*E.prices(s,k).buy)
  // Read public base prices and advertised availability only. Do not
  // sample hypothetical heroes at the hidden world seed or inspect perks.
  const menu=Object.create(s,{seed:{value:0},rng:{value:0},chapter:{value:0}})
  const heroes=M.heroOffers(menu).filter(t=>!t.hired)
  const roster=M.recruitTypes(s).map(type=>M.stats(M.twilightUnit(s,{type,side:0})))
  const buys=roster.filter(r=>r.cost<=gold)
  Object.assign(out,{offers:heroes.length,heroOpen:sum(heroes,h=>!h.reason),
    heroPrice:min(heroes,h=>prices(h.cost)),heroLack:min(heroes,h=>shortage(h.cost)),
    recruits:roster.length,cheap:min(roster,r=>r.cost),affordable:buys.length,
    shooters:sum(buys,r=>r.reach>=2),support:sum(buys,r=>r.heal>0),reach:max(buys,r=>r.reach),
    speed:max(buys,r=>r.mp),flying:sum(buys,r=>!!r.mobility?.fly),
    damage:max(buys,r=>max(r.attacks,a=>a.damage*a.strikes))})
  return out
}

export function board(M,v){
  if(!Number.isInteger(v.round)||v.round<1||v.side!==0)throw Error('Expected the active observer')
  const b=inspect(M,v)
  if(!b)return null
  const r=relations(M,v),s=M.v4Visible(v)
  const x={...spatial(b),...prefix('terrain',r.terrain),...prefix('matrix',r.role),
    ...prefix('shop',shop(M,s)),fog:+!!s.fog,fullFog:+(v.config.fog==='all')}
  for(const k in x){
    if(!Number.isFinite(x[k]))throw Error('Invalid public board field '+k+'='+x[k])
    x[k]=+x[k].toFixed(6)
  }
  return x
}
