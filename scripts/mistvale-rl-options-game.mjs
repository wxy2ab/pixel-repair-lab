import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home,digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime,release,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {observe} from './mistvale-evolution-inlet-shoal-web-policy.mjs'
import {compose} from './mistvale-rl-options-combo.mjs'
import {choose} from './mistvale-rl-options-policy.mjs'
import {optionsGame,auditOptions} from './mistvale-rl-options-live.mjs'

const eq=assert.deepEqual
export const pinned='8d32e07454269a27f08f888af8382bda52fd1f624b04630bf721b1dc75df6a21'
export function frozen(){
  const dir=join(home,'../rl/options-release-v1'),ticket=get(dir,'frozen'),model=get(dir,'model')
  eq([digest(model),ticket.model,ticket.release,ticket.promoted],[pinned,pinned,release,false])
  return model
}
export function compete(rt,m,model,seat=null){
  if(seat===null)return optionsGame(rt,m)
  const adapter=(_,w)=>compose({observe,pick,actor},rt.weights,w)
  return optionsGame(rt,m,seat,adapter,model)
}
export function replay(rt,m,model,seat,one){
  return auditOptions(rt,m,one,seat,choose,model.opening)
}
export function compare(m,k,control,one){
  eq(control.openings[k],one.fallbacks[k])
  const offset=divergence(control.data,one.data,k)
  if(!one.choice)eq(offset,null)
  if(offset!==null&&control.openings[k]===one.openings[k]&&m.players!==3)
    assert.ok(control.data.trace[offset][1]>=5&&one.choice.c.slots,'Unexpected non-opening change')
  return {offset,switch:control.openings[k]!==one.openings[k]}
}
if(import.meta.main){
  const {mapAt}=await import('./mistvale-rl-arena.mjs')
  const rt=runtime(),model=frozen()
  try{
    for(const pair of process.argv.slice(2)){
      const [j,k]=pair.split('-').map(Number),m=mapAt(j)
      const b=compete(rt,m,model)
      replay(rt,m,model,null,b)
      const a=compete(rt,m,model,k)
      replay(rt,m,model,k,a)
      eq(digest(model),pinned)
      console.log(JSON.stringify({j,k,...compare(m,k,b,a),before:b.openings[k],arm:a.openings[k],
        orders:a.orders[k].length,trace:a.data.hash,winner:a.data.result.winner}))
    }
  }finally{rt.close()}
}
