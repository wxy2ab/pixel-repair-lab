// Reuse the 128 legal adjacent moves chosen by the earlier audit, without
// selecting examples by the new model. Hold all menu terms constant, so
// a difference measures only the new spatial and budget contributions.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {space} from './mistvale-evolution-observe-space.mjs'
import {budget} from './mistvale-evolution-observe-budget.mjs'
import {predict} from './mistvale-evolution-observe-learn.mjs'
import {frozen} from './mistvale-evolution-observe-fit.mjs'

export function contrast(gate,low,high){
  const terms={}
  const changed=Object.keys(low).filter(k=>low[k]!==high[k])
  assert.deepEqual(Object.keys(low),Object.keys(high))
  for(const key of changed)if(gate.terms[key])terms[key]=gate.terms[key]
  const delta=predict({terms},high)-predict({terms},low)
  return {changed,used:Object.keys(terms),delta}
}

export function sensitivity(verify=false){
  const M=runtime(),db=source('7'),{model,dir}=frozen(1)
  const reference=join(dir,'../../../../board')
  const old=read(join(reference,'adjacent-128.json')),stock=read(join(reference,'stock.json'))
  assert.equal(old.source,db.key)
  const restore=installKnownForts(M)
  function measure(i,offset,alternatives){
    const {base,proof:{row}}=db.load(db.tasks[i]),game=open(row.config)
    try{
      game.s.rng=game.s.rng>>>0
      assert.equal(base.combat,game.s.rng)
      for(const [k,r,a] of base.trace.slice(0,offset)){
        assert.equal(game.side,k)
        assert.equal(game.s.round,r)
        game.act(a)
      }
      const state=game.snapshot()
      return alternatives.map(({action,sale,evade,remaining,canUpgrade})=>{
        game.restore(state)
        assert.equal(game.side,row.seat)
        game.act(action??sale)
        const v=game.view()
        v.config.seed=0
        if(action){
          const s=M.v4Visible(v),u=s.units.find(t=>t.id===action.id)
          assert.equal(M.distance(u,action),0)
          assert.equal(M.evasion(s,u),evade)
          assert.equal(u.mp,remaining)
        }else assert.equal(!!M.economy.quote(v,stock.upgrade),canUpgrade)
        const x={}
        for(const [name,fn] of [['space',space],['budget',budget]])
          for(const [k,n] of Object.entries(fn(M,v))){
            assert.ok(Number.isFinite(n))
            x[name+'/'+k]=n
          }
        return x
      })
    }finally{game.dispose()}
  }
  try{
    const pairs=old.pairs.map(({i,offset,low,high})=>{
      const [a,b]=measure(i,offset,[low,high])
      return {i,offset,low:a,high:b,...contrast(model.gate,a,b)}
    })
    const [gem,crystal]=measure(18,stock.offset,[stock.gem,stock.crystal])
    const sale={gem,crystal,...contrast(model.gate,gem,crystal)}
    const count=f=>pairs.filter(f).length
    const total={pairs:pairs.length,unchanged:count(t=>!t.changed.length),
      sameScore:count(t=>Math.abs(t.delta)<1e-12),aboveMargin:count(t=>Math.abs(t.delta)>model.gate.margin),
      up:count(t=>t.delta>1e-12),down:count(t=>t.delta< -1e-12)}
    const receipt={revision:version([import.meta.url]),model:digest(model),input:digest([old,stock]),pairs,sale,total}
    write(dir,'sensitivity',receipt,verify)
    console.log(JSON.stringify({total,sale:sale.changed,delta:sale.delta}))
    return receipt
  }finally{restore()}
}
if(import.meta.main)sensitivity(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
