// The same public fields are available at either decision time. No route
// name, trace, future command, map identity or private opponent data.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {frame} from './mistvale-evolution-delta-policy.mjs'
import {observe} from './mistvale-evolution-cairn-position.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'

export function look(M,v){
  const P=masked(visible(M)),b=situation(P,v)
  if(!b||!b.open||v.config.victory!=='eliminate'||![5,6].includes(v.round))return null
  const x=observe(P,b),{s}=b,z=frame(P,v)?.x
  const stock=P.ecoStock(s,0)
  x.route=Number(!!z)
  for(const k of ['margin','double','danger','axes','others','enemyCover','enemyHp','gap',
    'power','speed','reach','flight','group','ready','doses','second','separation'])
    x['strike_'+k]=z?.[k]??0
  x.gold=s.gold[0]
  x.income=P.income(s,0)
  x.crystal=stock.crystal
  x.metal=stock.metal
  x.gem=stock.gem
  x.elixir=s.bag.elixir??0
  x.horns=s.bag.skyhorn??0
  x.first=Number(v.seat===0)
  if(!Object.values(x).every(Number.isFinite))throw Error('Invalid public field')
  return x
}
