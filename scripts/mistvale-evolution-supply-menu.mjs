// Price public alternatives at a real purchasing decision. The data in a
// returned menu never contain future combat rolls or hidden hero variants.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {townAlternatives} from './mistvale-evolution-adaptive-town.mjs'

const shops=new Set(['build','upgrade','capital','train','craft','project'])
const spending=a=>a.kind==='hireHero'||a.kind==='recruit'||a.kind==='levelHero'||
  a.kind==='economy'&&shops.has(a.op)
export function prices(M,s,cost){
  const stock=M.ecoStock(s,0),bill={gold:cost.gold??0}
  let value=bill.gold
  for(const [k,x] of Object.entries(cost))if(k!=='gold'&&x){
    if(x>stock[k])return
    bill[k]=x
    value+=x*M.economy.prices(s,k).sell
  }
  if(s.gold[0]<bill.gold)return
  return {bill,value,reserve:s.gold[0]-bill.gold}
}
export function offers(M,s,original){
  const E=M.economy,army=s.units.filter(u=>!u.side&&u.hp>0)
  const chief=army.find(u=>u.type==='leader')
  if(!chief||!s.eco)return []
  const known=p=>p&&(!s.fog||M.explored(s,p))
  const standby=M.recruitCells(s).filter(known),rows=[]
  const add=(mode,action,cost,score,profile={})=>{
    if(digest(action)===digest(original))return
    const budget=prices(M,s,cost)
    if(budget)rows.push({mode,action,...budget,score,profile})
  }
  const squad=army.filter(u=>u!==chief).map(M.stats)
  const lacksGuard=!squad.some(r=>r.hp>=35&&r.reach===1)
  const support=!squad.some(r=>r.heal>0)
  function enlist(mode,type,action,cost){
    const unit=M.twilightUnit(s,{side:0,type})
    const r=mode==='hero'?M.baseRank(unit):M.stats(unit)
    const {mp,reach,hp,heal=0}=r
    const power=Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))
    const score=power+reach*9+mp*2+hp*(lacksGuard?.38:.14)+heal*(support?3:1)-
      .35*(cost.gold??0)
    add(mode,action,cost,score,{type,mp,reach,hp,heal,power})
  }
  if(standby.length){
    const cell=original.kind==='recruit'?original:standby[0]
    for(const type of M.recruitTypes(s)){
      if(original.kind==='recruit'&&type===original.type)continue
      const {cost}=M.stats(M.twilightUnit(s,{side:0,type}))
      enlist('recruit',type,{kind:'recruit',type,x:cell.x,y:cell.y,z:cell.z??0},{gold:cost})
    }
    if(s.eco.sites.some(b=>b?.type==='hall'&&!b.side)){
      const visible=Object.create(s,{seed:{value:0}})
      for(const {id,type,cost,cell,reason} of M.heroOffers(visible)){
        if(reason||!known(cell)||original.hero===id)continue
        enlist('hero',type,{kind:'hireHero',hero:id},cost)
      }
    }
  }
  if(original.kind==='economy'&&['capital','build','upgrade'].includes(original.op))
    for(const {action,x,name} of townAlternatives(M,s,original)){
      const q=E.quote(s,action)
      if(!q)continue
      const market=Object.keys(M.ecoStock(s,0)).reduce((v,k)=>v+(x['yield_'+k]??0)*E.prices(s,k).sell,0)
      add('upgrade',action,q.cost,market+(x.yield_gold??0)+x.priority*3,{name})
    }
  const moving=army.filter(u=>!u.acted&&!u.guard&&u.hp>0&&(u.z??0)===(chief.z??0))
  const refill=moving.filter(u=>M.stats(u).mp>u.mp).length
  for(const [type,score] of [['tailwind',5+refill],['skyhorn',3],['elixir',2],['potion',1]]){
    if(original.kind==='economy'&&original.op==='craft'&&original.type===type)continue
    const action={kind:'economy',op:'craft',type}
    const q=E.quote(s,action)
    if(q&&!s.bag[type])add('stock',action,q.cost,score,{refill})
  }
  return rows.sort((a,b)=>b.score-a.score)
}

// Prefer a controlled cross-category split at one identical prefix.
// Do not attach a hero label to a hall build or a budget reservation.
export function pair(items,original){
  const by=mode=>items.find(t=>t.mode===mode)
  const first=['hero','stock','upgrade','recruit'].map(by).filter(Boolean)
  if(first.length>1)return first.slice(0,2)
  return items.filter((p,i)=>!items.slice(0,i).some(q=>digest(q.action)===digest(p.action))).slice(0,2)
}
export function scan(M,record){
  const {base,proof:{row:{seat,config}}}=record,g=open(config)
  let best=null,grade=-Infinity
  try{
    assert.equal(g.s.rng>>>0,base.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),base.terrain)
    for(const [offset,[actor,round,original]] of base.trace.entries()){
      assert.equal(g.side,actor)
      assert.equal(g.s.round,round)
      if(actor===seat&&spending(original)){
        const v=g.view()
        v.config.seed=0
        const s=M.v4Visible(v)
        const items=offers(M,s,original),picks=pair(items,original)
        const modes=new Set(picks.map(t=>t.mode))
        const spend=original.kind==='recruit'||original.kind==='hireHero'
        const value=100*picks.length+20*modes.size+12*Number(modes.has('hero'))+
          8*Number(spend)+5*Number(round>=5)+2*Number(modes.has('stock'))
        if(picks.length&&value>grade){
          const context={gold:s.gold[0],stock:{...M.ecoStock(s,0)},fog:!!s.fog,cap:M.townLimits(s),
            offers:Object.fromEntries([...Map.groupBy(items,t=>t.mode)].map(([k,t])=>[k,t.length]))}
          best={offset,round,original,context,picks,options:picks.map(t=>[t.action])}
          grade=value
          if(picks.length===2&&modes.size===2&&modes.has('hero')&&spend&&round>=5)break
        }
      }
      g.act(original)
    }
    return best
  }finally{g.dispose()}
}
