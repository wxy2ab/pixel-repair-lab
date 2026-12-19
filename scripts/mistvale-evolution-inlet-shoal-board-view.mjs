// Round-one public observation. Identifiers are used only for matching
// units inside existing combat utilities. No outcome or saved order input.
import {inspect} from './mistvale-evolution-inlet-tide-board.mjs'
import {field,distance,point,arrival} from './mistvale-evolution-inlet-tide-field.mjs'
import {adjacency} from './mistvale-evolution-inlet-hex-plane.mjs'
import {relations} from './mistvale-evolution-inlet-bastion-field.mjs'

const sum=(a,f)=>a.reduce((s,t)=>s+Number(f(t)),0)
const min=(a,f,cap=100)=>a.length?Math.min(...a.map(f)):cap
const max=(a,f)=>a.length?Math.max(...a.map(f)):0
const mean=(a,f)=>sum(a,f)/Math.max(1,a.length)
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

export function spatial(b){
  const {w,h,ground,groups}=b
  const me=groups[0],opponents=groups.slice(1)
  const at=k=>point(k,w),d=(i,j)=>distance(at(i),at(j))
  const lord=me.units.find(t=>t[1])
  const foe=opponents.flatMap(t=>t.units)
  const closest=foe.slice().sort((a,c)=>(d(a[0],lord[0])-a[5])/a[4]-(d(c[0],lord[0])-c[5])/c[4])[0]
  const team=units=>{
    const chief=units.filter(t=>t[1]),front=units.filter(t=>t[6]),bows=units.filter(t=>t[5]>=2)
    const covered=(u,a)=>a.some(t=>t!==u&&d(t[0],u[0])<=2)
    const heal=units.filter(t=>t[8]>0)
    return {n:units.length,lords:chief.length,heroes:sum(units,t=>t[15]&&!t[1]),
      lordX:mean(chief,t=>at(t[0])[0]/w),lordY:mean(chief,t=>at(t[0])[1]/h),
      lordHp:sum(chief,t=>t[2]),lordReach:max(chief,t=>t[5]),lordPower:max(chief,t=>t[9]),
      centerX:mean(units,t=>at(t[0])[0]/w),centerY:mean(units,t=>at(t[0])[1]/h),
      spread:mean(units,t=>mean(units,u=>d(t[0],u[0]))),front:front.length,ranged:bows.length,
      shielded:sum(bows,t=>covered(t,front)),restored:sum(front,t=>covered(t,heal)),
      supported:sum(units,t=>covered(t,heal)),quick:sum(units,t=>t[7]),hp:sum(units,t=>t[2]),
      speed:mean(units,t=>t[4]),reach:max(units,t=>t[5]),healing:sum(units,t=>t[8]),
      damage:sum(units,t=>t[9]),magic:sum(units,t=>t[10]),armor:sum(units,t=>t[11]),
      bonus:sum(units,t=>t[12]),penalty:sum(units,t=>t[13]),gear:sum(units,t=>t[14]),
      high:sum(units,t=>'fhck'.includes(ground[t[0]]))}
  }
  const out={...prefix('army',team(me.units)),...prefix('enemy',team(foe)),
    noticed:+!!closest,distance:closest?d(lord[0],closest[0]):100,
    eta:closest?(d(lord[0],closest[0])-closest[5])/Math.max(1,closest[4]):25,
    threatHp:closest?.[2]??0,threatDamage:closest?.[9]??0,threatReach:closest?.[5]??0,
    threatMagic:closest?.[10]??0,threatIsLeader:closest?.[1]??0,
    knownSides:sum(opponents,t=>t.units.length>0),nearHome:min(opponents,t=>d(t.home,me.home)),
    farHome:max(opponents,t=>d(t.home,me.home)),width:w,height:h,unknown:0,water:0,
    players:groups.length,leaders:b.leaders,rich:b.rich,points:b.points}
  // Terrain travel is a proxy. Unknown cells cost 1.5, never score as a
  // known shortcut, village or defensive position.
  const cost=new Uint8Array(w*h),villages=[],bridges=[],roads=[]
  for(let i=0;i<cost.length;i++){
    const t=ground[i]
    cost[i]='mw'.includes(t)?0:'fh'.includes(t)?4:t==='?'?3:2
    if(t==='?')out.unknown++
    if(t==='w')out.water++
    if(t==='v')villages.push(i)
    if(t==='b')bridges.push(i)
    if(t==='r')roads.push(i)
  }
  const plane={cost,edges:adjacency(w,h)}
  const own=arrival(plane,me.units.map(t=>t[0]))
  const rival=arrival(plane,opponents.flatMap(t=>t.units.length?t.units.map(a=>a[0]):[t.home]))
  for(const [key,list] of Object.entries({village:villages,bridge:bridges,road:roads})){
    out[key+'Path']=min(list,k=>own[k]/2,51)
    out[key+'Ahead']=sum(list,k=>own[k]<rival[k])
    out[key+'Early']=sum(list,k=>own[k]<=12)
  }
  const sides=field(b)
  out.nearPath=min(sides,t=>t.path)
  out.nearMeet=min(sides,t=>t.meet)
  out.secondPath=sides.map(t=>t.path).sort((a,b)=>a-b)[1]??51
  out.contactCover=mean(sides,t=>t.x[58])
  out.contactUnknown=mean(sides,t=>t.x[61])
  return out
}

export function board(M,v){
  if(v.round!==1||v.side!==0)throw Error('Expected first activation of the observing side')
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
