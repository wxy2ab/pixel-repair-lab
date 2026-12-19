import test from 'node:test'
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {join} from 'node:path'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {root} from '../scripts/mistvale-evolution-inlet-rung-loop.mjs'
import {runtime,audit,divergence} from '../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {scene} from '../scripts/mistvale-evolution-inlet-shoal-meter.mjs'
import {pick} from '../scripts/mistvale-evolution-inlet-shoal-player.mjs'
import {marketGame,auditMarket} from '../scripts/mistvale-evolution-inlet-lance-market-game.mjs'

setPriority(0,constants.priority.PRIORITY_LOW)
const eq=assert.deepEqual,dir=join(root,'map-9'),ticket=get(dir,'ticket'),{m}=ticket
eq([get(root,'plan').split,ticket.j,m.i,m.players,m.config.fog],['search',9,468009,2,'partial'])
eq(get(root,'closed-9').ticket,digest(ticket))

test('reject non-SEARCH, unlimited, mismatched seats and unsupported openings before play',()=>{
  const config=m.config
  for(const bad of [{...m,split:'dev'},{...m,seats:[1,0]},
    {...m,config:{...config,seed:0x80000000}},{...m,config:{...config,townLimits:{}}}])
    assert.throws(()=>marketGame({},bad,0,'base'),assert.AssertionError)
  assert.throws(()=>marketGame({},m,2,'line'),assert.AssertionError)
  assert.throws(()=>marketGame({},m,1,'selector'),/Invalid market opening/)
})

test('the second seat can exactly reproduce Shoal, then change its own opening in a fresh game',t=>{
  const rt=runtime(),seat=1
  try{
    const c=scene(m.config,seat),incumbent=pick(rt.weights,c)
    const arm=incumbent==='guild'?'caravan':'guild'
    const same=marketGame(rt,m,seat,incumbent),other=marketGame(rt,m,seat,arm)
    const control=verified(dir,digest(ticket),m,null,'control')
    eq(audit(rt,m,control.one),control.receipt)
    const {market,...reproduced}=same
    eq(reproduced,control.one)
    eq(auditMarket(rt,m,same,seat,incumbent),control.receipt)
    eq(market,{seat,c,x:market.x,arm:incumbent,incumbent})
    eq(other.market,{...market,arm})
    eq(other.openings,[same.openings[0],arm])
    const first=divergence(same.data,other.data,seat)
    assert.ok(first>0)
    const receipt=auditMarket(rt,m,JSON.parse(JSON.stringify(other)),seat,arm)
    eq([receipt.n,receipt.hash,receipt.repairs],[other.data.trace.length,other.data.hash,0])
    t.diagnostic(JSON.stringify({i:m.i,seat,incumbent,arm,first,round:other.data.trace[first][1],
      controls:control.receipt.n,commands:receipt.n,fields:Object.keys(market.x).length,repairs:receipt.repairs}))
    for(const edit of [
      o=>o.openings[0]='invalid',
      o=>o.openings[seat]=incumbent,
      o=>o.market.arm=incumbent,
      o=>o.market.incumbent=arm,
      o=>o.market.c.race++,
      o=>o.market.x[Object.keys(market.x)[0]]++,
      o=>o.data.repairs.push({}),
      o=>o.data.hash='tampered'
    ]){
      const copy=structuredClone(other)
      edit(copy)
      assert.throws(()=>auditMarket(rt,m,copy,seat,arm))
    }
  }finally{rt.close()}
})
