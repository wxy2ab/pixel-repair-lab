// The ordinary player chooses when and where to recruit. Only at its first
// such order do we offer affordable alternatives at the exact same cell.
import assert from 'node:assert/strict'
import {M} from './mistvale-v13-auto-search.mjs'

export function draftOptions(action,army,gold){
  const natural=army.find(t=>t.type===action.type)
  assert.ok(natural&&natural.cost<=gold)
  const alternatives=army.filter(t=>t.type!==action.type&&t.cost<=gold)
  const options=[]
  function add(name,t){
    if(!t||options.some(p=>p.plan.actions[0].type===t.type))return
    const {mp,reach,fly,hp,cost,power,heal}=t
    const x={mp,reach,fly,hp,cost,power,heal,gold}
    options.push({name,x,plan:{actions:[{...action,type:t.type}]}})
  }
  function best(name,filter,score){
    add(name,alternatives.filter(filter).sort((a,b)=>score(b)-score(a))[0])
  }
  add('original',natural)
  best('speed',t=>t.mp>natural.mp,t=>3*t.mp+4*t.fly+t.reach-.05*t.cost)
  best('guard',t=>t.hp>natural.hp,t=>t.hp+2*t.heal+t.reach)
  best('saving',t=>t.cost<natural.cost,t=>-t.cost+.02*t.hp)
  best('force',t=>t.power>natural.power,t=>t.power+2*t.reach)
  for(const t of alternatives)add('other-'+t.type,t)
  return options
}

export function withRecruit(fn){
  const original=M.v1313Turn
  M.v1313Turn=(initial,model,...args)=>{
    const driver=original(initial,model,...args)
    if(!model?.decide||model.memory.drafted||!driver)return driver
    return {...driver,next(v=initial){
      const a=driver.next(v)
      if(a?.kind!=='recruit'||model.memory.drafted)return a
      model.memory.drafted=true
      const s=M.v4Visible(v)
      const army=M.recruitTypes(s).map(type=>{
        const r=M.stats(M.twilightUnit(s,{side:0,type}))
        const power=Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))
        return {type,mp:r.mp,reach:r.reach,fly:+!!r.mobility.fly,hp:r.hp,cost:r.cost,power,heal:r.heal??0}
      })
      const options=draftOptions(a,army,s.gold[0])
      if(options.length===1)return a
      const pick=model.decide('draft',options,0)
      return pick?options[pick].plan.actions[0]:a
    }}
  }
  try{
    const result=fn()
    assert.ok(!result?.then)
    return result
  }finally{M.v1313Turn=original}
}
