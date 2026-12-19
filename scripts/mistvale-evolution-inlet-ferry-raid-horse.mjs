import {flank} from './mistvale-evolution-inlet-ferry-raid-flank.mjs'

// Trade some early quantity for movement range. A different unit is
// purchased only at an already available recruitment cell, at full price.
export const attempts=[
  {name:'ride',start:5,min:3,fast:3},
  {name:'race',start:5,min:1,fast:2},
  {name:'speed',start:4,min:3,fast:3},
  {name:'horses',start:6,min:3,fast:4},
  {name:'late9',start:6,min:3,go:9},
  {name:'late8',start:5,min:3,go:8},
  {name:'forward',start:6,min:3,go:9,fast:2},
  {name:'reserve',start:7,min:2,go:9,fast:2},
  {name:'patience',start:7,min:3,go:9},
  {name:'tenth',start:7,min:3,go:10}
]
export function replace(M,v,a,fast){
  if(!fast||a.kind!=='recruit')return a
  const units=v.units.filter(u=>!u.side&&M.stats(u).mp>=8)
  if(units.length>=fast)return a
  const types=M.recruitTypes(v).map(type=>({type,r:M.stats(M.twilightUnit(v,{type,side:0}))}))
    .filter(t=>t.r.mp>=8&&t.r.cost<=v.gold[0])
    .sort((a,b)=>b.r.mp-a.r.mp||b.r.reach-a.r.reach||a.r.cost-b.r.cost)
  if(!types.length||types[0].type===a.type)return a
  return {...a,type:types[0].type}
}
export function horse(options){
  return (M,ctx,base,record)=>{
    function roster(initial){
      let turn=base(initial)
      return {next(v=initial){
        turn??=base(v)
        const prior=turn.next(v),action=replace(M,v,prior,options.fast)
        if(prior!==action){
          record({stage:'raid',role:'recruit',round:v.round,action,prior,stock:v.bag.tailwind??0})
          ctx.notify({stage:'raid',round:v.round,action})
          turn=null
        }
        return action
      }}
    }
    const gather=flank({...options,min:100})(M,ctx,roster,record)
    const launch=flank(options)(M,ctx,roster,record)
    return v=>options.go&&v.round<options.go?gather(v):launch(v)
  }
}
