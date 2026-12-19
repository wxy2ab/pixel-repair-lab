// Look for an actual change in affordability hidden by aggregating stock.
// Same trade volume and price. Neither arm consumes an extra town action.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {root} from './mistvale-evolution-jobs.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

export function compare(M,record){
  const {proof:{row},base}=record,offset=347
  const [seat,round,action]=base.trace[offset]
  assert.equal(row.i,18)
  assert.equal(row.seat,seat)
  assert.equal(round,7)
  assert.equal(action.kind,'recruit')
  const game=open(row.config),restore=installKnownForts(M)
  const view=()=>{const v=game.view();v.config.seed=0;return v}
  try{
    game.s.rng=game.s.rng>>>0
    assert.equal(game.s.rng,base.combat)
    const history=[]
    let turn=0
    for(const [k,r,a] of base.trace.slice(0,offset)){
      assert.equal(game.side,k)
      if(k===seat&&r>turn&&r<round){
        history.push(M.v136Frame(view()))
        turn=r
      }
      game.act(a)
    }
    const snapshot=game.snapshot()
    const upgrade={kind:'economy',op:'upgrade',type:'market',index:8,branch:2}
    const price=M.economy.quote(view(),upgrade).cost
    const before={gold:view().gold[0],stock:{...M.ecoStock(view())}}
    function probe(type){
      game.restore(snapshot)
      const sale={kind:'economy',op:'sell',type,amount:1}
      game.act(sale)
      const v=view()
      const canUpgrade=!!M.economy.quote(v,upgrade)
      const memory={seat:v.seat,chapter:v.chapter,round:round-1,until:0,name:'base',
        hot:false,history:structuredClone(history.slice(-5))}
      let observation
      M.v138Turn(v,{...M.v138Model,memory,decision:t=>{observation=t}})
      assert.ok(observation)
      const result={sale,gold:v.gold[0],stock:{...M.ecoStock(v)},used:v.eco.used,canUpgrade,...observation}
      if(canUpgrade)game.act(upgrade)
      else assert.throws(()=>game.act(upgrade),/Illegal FFA command/)
      return result
    }
    const gem=probe('gem'),crystal=probe('crystal')
    const changed=Object.keys(gem.x).filter(k=>gem.x[k]!==crystal.x[k])
    return {offset,round,seat,hash:base.hash,upgrade,price,before,gem,crystal,changed}
  }finally{restore();game.dispose()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'}}})
  const M=runtime(),db=source(),r=compare(M,db.load(db.tasks[18]))
  write(join(root,'training/mistvale/evolution/board'),'stock',r,v.verify)
  console.log(JSON.stringify({before:r.before,price:r.price,changed:r.changed,
    arms:[r.gem,r.crystal].map(t=>[t.gold,t.stock,t.used,t.canUpgrade,t.choice])}))
}
