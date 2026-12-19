// Read a frozen, rule-only and own-faction-only deployment. No history
// or search examples are carried into a turn.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {openPlan} from './mistvale-evolution-inlet-purse-policy.mjs'

const source=join(home,'purse','57c769399ac429ab8e7f6b81e570ce58b18c06b965f3233fc45408e8ca0d8428')
export const frozen='acd8cca05658379439748b490ea0a6bbe709071c872aa35a28a7acdcf9da804f'
export function readModel(){
  const ready=get(source,'ready-200'),dir=join(source,'200',frozen)
  const plan=get(dir,'plan'),heads=get(dir,'heads'),past=get(source,'batch-199')
  assert.deepEqual([digest(plan),plan.index,plan.split,plan.primary,plan.chain,plan.model,ready],
    [frozen,200,'search','mixed',digest(past),digest(heads),{key:frozen,model:plan.model,chain:plan.chain}])
  const {quota,army}=heads.models
  assert.ok(!quota.defer&&!army.defer&&quota.open.kind==='quota'&&army.open.kind==='army')
  return {quota,army}
}
export function terms(c){
  return {city:Number(c.mode==='city'),players:c.sides,fog:Number(c.fog!=='off'),full:Number(c.fog==='all'),
    rich:c.richness,actions:c.townLimits?.actions??0}
}
export function predict(models,x,victory,race){
  if(!x.actions)return 'grid'
  return openPlan(x.actions===1?models.quota:models.army,x,victory,race)
}
export function projected(models,c,seat){
  return predict(models,terms(c),c.victory,c.races[seat])
}
export function liveModel(models,look,build){
  return (M,ctx,base,record)=>{
    let live
    return v=>{
      if(!live){
        assert.equal(v.round,1)
        const x=look(M,v,'invest'),{race,victory}=v.config
        const arm=predict(models,x,victory,race)
        assert.notEqual(arm,'grid')
        record({stage:'purse',arm,race,victory,x})
        live=arm==='base'?base:build(arm)(M,ctx,base,record)
      }
      return live(v)
    }
  }
}
