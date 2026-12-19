// Evaluate a possible order queue up to contact on a detached public board.
// Never sample combat. A second shot is conditional on both units surviving.
// A move does not grant fog, loot, capture income or arrival bonuses here.
import {player} from './mistvale-evolution-inlet-refuge-vanguard.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {barrage} from './mistvale-evolution-cairn-damage.mjs'

const fix=x=>+x.toFixed(5)
const find=(s,id)=>s.units.find(u=>u.id===id)
export function detached(v){
  const take=o=>Object.fromEntries(Object.keys(o).filter(k=>!['rng','seed'].includes(k)).map(k=>[k,o[k]]))
  const q=take(v)
  q.config=take(v.config)
  q.eco=take(v.eco)
  return structuredClone(q)
}
export function apply(P,s,a,field){
  const u=find(s,a.id)
  switch(a.kind){
    case 'move':{
      const p=P.moves(s,a.id).find(p=>!p.z&&p.x===a.x&&p.y===a.y)
      if(!u||!p||a.z||p.cost>u.mp||!field.safe(p)||!p.path.every(field.safe)||
          P.wildAt(s,p)||P.defensePreview(s,u,p)?.failed)return false
      u.x=a.x;u.y=a.y;u.mp-=p.cost
      return true
    }
    case 'economy':return ['trade','buy','sell','train','craft'].includes(a.op)&&P.ecoAct(s,a,[])
    case 'use':
    case 'equip':return !!u&&P.itemAction(s,u,a,[])
    case 'order':return P.command(s,a,[])
    default:return false
  }
}
export function shoot(P,s,a){
  const u=find(s,a.id),t=find(s,a.target)
  if(!u||!t||u.acted||u.side||!t.side||!P.preview(s,a.id,a.target,a.attack))return
  const f=barrage(P,s,u,t,a.attack,0)
  const hit={id:u.id,target:t.id,attack:a.attack,kill:fix(f.kill),loss:fix(f.loss),
    fraction:fix(f.dealt/t.hp),counter:fix(f.taken/u.hp),enemy:t.type,gear:u.gear??null,
    tonic:u.tonic?.item??null,trained:!!u.training,reach:P.stats(u).reach,
    distance:P.distance(u,t),defense:P.terrainInfo(s,u.x,u.y,u,0,P.stats(u)).defense}
  u.acted=true;u.mp=0
  return hit
}
export function simulate(M,v,driver){
  const P=visible(M),s=detached(v),field=publicField(P,s)
  const noop=()=>({next:()=>null})
  const turn=driver(P,{notify(){}},noop,()=>{})(s)
  const cash=P.v11Orders.funds(s),shots=[]
  let refills=0,orders=0,stalled=false,launch=null,firstCost=null
  for(;orders<96;){
    const a=turn.next(s)
    if(!a)break
    if(a.kind==='attack'){
      const hit=shoot(P,s,a)
      if(!hit){stalled=true;break}
      shots.push(hit)
      firstCost??=cash-P.v11Orders.funds(s)
      orders++
      if(shots.length===2)break
    }else{
      if(!apply(P,s,a,field)){stalled=true;break}
      if(a.kind==='use'&&a.item==='elixir')refills++
      if(a.kind==='move')launch??=a.id
      orders++
    }
  }
  const cost=cash-P.v11Orders.funds(s)
  let repeat=null
  const [first,next]=shots
  if(next&&first.id===next.id&&first.target===next.target&&first.attack===next.attack){
    const t=find(s,first.target),u={...find(s,first.id),acted:false}
    const f=barrage(P,s,u,t,first.attack,1)
    repeat={kill:fix(f.kill),fraction:fix(f.dealt/t.hp),loss:fix(f.loss)}
  }
  return {shots,launch,firstCost,cash,cost,orders,stalled,refills,repeat}
}
export function survey(M,v){
  const r=v.round
  if(r!==4&&r!==5)throw Error('Invalid observation round')
  const s=M.v4Visible(v),c=M.v7Context(s)
  if(!c.chief)return null
  const t=c.ranked.find(t=>t.lord)??c.ranked.find(t=>t.goal)
  const candidates=r===4?[0,1,2]:[3,4,5]
  const range=u=>c.range.get(u)??M.stats(u)
  const threat=c.foes.filter(u=>!u.guard&&u.hp>0).map(u=>
    (M.distance(c.chief,u)-range(u).reach)/Math.max(1,range(u).mp))
  const guard=c.line.filter(u=>u!==c.chief&&M.distance(u,c.chief)===1)
  const cover=guard.filter(u=>['line','armor'].includes(M.formation(u))).length
  const patch=guard.some(u=>range(u).heal>0)
  const m=M.mapOf(s),tile=m.tiles[c.chief.y][c.chief.x]
  const quotes={}
  if(t?.lord)for(const k of candidates)quotes['v'+k]=simulate(M,v,player(k))
  return {round:r,visible:!!t?.lord,allFog:!!s.fog&&!c.foes.length,foes:c.foes.length,
    gap:fix(Math.min(9,...threat)),exposure:threat.filter(d=>d<=2).length,
    cover,patch,fort:tile==='k',funds:M.v11Orders.funds(s),hp:c.chief.hp,
    distance:t?.goal?M.distance(c.chief,t.goal):99,units:c.line.length,quotes}
}
