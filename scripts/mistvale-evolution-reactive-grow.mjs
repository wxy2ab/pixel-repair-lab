// Derive a small guard separating an opportunity from all earlier occurrences
// and from every previously won path. One or two tests, no exact turn keys.
import assert from 'node:assert/strict'
import {category} from './mistvale-evolution-adaptive-recipe.mjs'
import {accepts,choose,phaseOf,stateFor,values,controller} from './mistvale-evolution-reactive-policy.mjs'

export function separate(f,against){
  if(!against.length)return []
  let best=Infinity,first
  const tests=[]
  for(const [k,value] of Object.entries(f))for(const sign of [1,-1]){
    const test=[k,sign,value]
    tests.push(test)
    let n=0
    for(const row of against)if(accepts(row,test))n++
    if(!n)return [test]
    if(n<best){best=n;first=test}
  }
  if(!first||best===against.length)return
  const remain=against.filter(r=>accepts(r,first))
  const second=tests.find(t=>!remain.some(r=>accepts(r,t)))
  if(second)return [first,second]
}
export function follows(policy,menus){
  const pick=controller(policy)
  return menus.every(m=>pick(m.kind,m.plans)===m.choice)
}
function priority({kind,plans,choice},j){
  const {x,name}=plans[j]
  if(j===0)return .86
  const strike=kind==='edit-strike',axis=kind==='edit-axis'
  if(strike)return .33+.32*x.lord+.12*x.kill+.09*(x.gain>=0)+.11*(x.loss<=.01)+
    .13*(x.lord&&x.gain>0)-.15*x.loss
  if(axis)return name==='concentrate'?.4+.2*x.visible+.14*(x.span===1)+.10*(x.region>0)+.1*(x.near<=5)
    :.45+.17*(x.span===3)+.1*(x.near>=10)+.08*(x.ready>3)
  return (x.priority??.4)+.035*(choice!==0)
}
export function propose(policy,protectedPaths,loss,count){
  const negatives=new Map(),candidates=[]
  function visit(menus,collect){
    const state=stateFor()
    for(const [index,m] of menus.entries()){
      const {kind,plans,choice}=m,phase=phaseOf(state),leaf=state.leaf
      const from=category(plans[0])
      assert.equal(choose(policy,state,kind,plans),choice,'Controller differs from its trajectory')
      // Existing guards have priority over newly appended ones.
      if(state.leaf!==leaf)continue
      for(const [j,option] of plans.entries()){
        const to=category(option),key=JSON.stringify([phase,kind,from,to])
        const f=values(option)
        if(!negatives.has(key))negatives.set(key,[])
        const rows=negatives.get(key)
        if(collect&&j!==choice){
          const tests=separate(f,rows)
          if(tests){
            const rule={phase,kind,from,to,tests}
            const score=priority(m,j)-.035*tests.length-.11*(index/menus.length)
            candidates.push({index,choice:j,rule,score,round:m.round})
          }
        }
        rows.push(f)
      }
    }
  }
  for(const path of protectedPaths)visit(path,false)
  visit(loss,true)
  const picks=[]
  function value(t){
    return t.score-.27*picks.filter(p=>p.rule.kind===t.rule.kind).length-
      .08*picks.filter(p=>p.round===t.round).length
  }
  for(let i=0;i<count;i++){
    let next,top=-Infinity
    for(const t of candidates)if(!picks.some(p=>p.index===t.index)){
      const score=value(t)
      if(score>top){top=score;next=t}
    }
    if(!next)break
    picks.push(next)
  }
  return {eligible:candidates.length,picks:picks.map(({index,choice,rule})=>({index,choice,rule}))}
}
