// One observer, one public turn. No command, seed, future turn count,
// archive identity or other players' stock is an input to this module.
import {matrix} from './mistvale-evolution-inlet-harbor-matrix.mjs'
export const gates=[4,7,10,13,17,21,26,31,37,45,55,69]
const relative=(a,b)=>(a-b)/(Math.abs(a)+Math.abs(b)+1)
const round=x=>Math.round(10000*x)/10000
export function observe(M,v){
  if(v.side!==0)throw Error('Expected the acting player')
  const s=M.v4Visible(v),c=s.config
  const table=matrix(M,s),strength=Array(c.sides).fill(0)
  for(const u of s.units){
    if(u.guard||u.transport||u.z||u.hp<=0||s.fog&&u.side&&!M.explored(s,u))continue
    const stats=M.stats(u),peak=Math.max(0,...stats.attacks.map(a=>a.damage*a.strikes))
    strength[u.side]+=.35*u.hp+peak*(.4+.6*u.hp/Math.max(1,stats.hp))
  }
  const ours=strength[0],rivals=strength.slice(1),strongest=Math.max(...rivals)
  const x={leaders:+(c.victory==='leaders'),slots:c.townLimits?.actions??0,city:+(c.mode==='city'),
    density:c.richness,size:c.size,hidden:+(c.fog==='all'),cash:s.gold[0],income:M.income(s,0),
    supplies:(s.bag?.potion??0)+(s.bag?.elixir??0),capital:M.capitalLevel(s,0),
    strength:ours,strongest,edge:relative(ours,strongest),share:relative(ours,rivals.reduce((a,b)=>a+b,0)),
    opposition:rivals.filter(t=>t>ours).length}
  for(const k of ['hp','power','units','wounded','rangedPower','heroes','gear','bonus','penalty','lordHp',
    'bestFocus','readyDamage','shielded','healers','lordDamage','exposed','position','kill']){
    x['edge_'+k]=relative(table['own_'+k],table['foe_'+k])
  }
  Object.assign(x,table)
  for(const [k,n] of Object.entries(x)){
    if(!Number.isFinite(n))throw Error('Invalid feature '+k)
    x[k]=round(n)
  }
  return x
}
const fields=['strength','strongest','edge','share','cash','income','supplies','wind','own_units',
  'own_hp','own_power','own_lordHp','own_lordDamage','own_exposed','foe_units','foe_hp','advantage','nearest']
export function trajectory(){
  let prior
  return x=>{
    if(!gates.includes(x.round)||prior&&x.round<=prior.round)throw Error('Invalid public turn')
    const y={...x,lag:x.round-(prior??x).round}
    for(const k of fields)y['change_'+k]=round(x[k]-(prior??x)[k])
    prior={...x}
    return y
  }
}
