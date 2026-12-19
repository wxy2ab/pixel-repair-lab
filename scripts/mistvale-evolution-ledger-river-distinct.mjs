// Decision identity and command identity are separate. A one-edit policy
// is pinned by its first accepted option. Different accepted options may
// still generate the exact same command trace; missing traces prove nothing.
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {token,trigger} from './mistvale-evolution-ledger-river-policy.mjs'

export function oneEdit(model){
  assert.equal(model.schema,1)
  if(Object.keys(model.heads).length){
    assert.deepEqual(Object.keys(model).sort(),['heads','schema','stage','strategyLimit'])
    assert.deepEqual(Object.keys(model.heads),['strategy'])
    assert.equal(model.strategyLimit,1)
    assert.ok(model.heads.strategy.trees.length>0&&Number.isFinite(model.heads.strategy.margin))
  }else assert.deepEqual(Object.keys(model).sort(),['heads','schema','stage'])
  return model
}
export function publicPanel(db,sides){
  const byId=new Map(db.contexts.map(c=>[c.id,c.nodes]))
  const rows=db.rows.filter(t=>!sides||t.sides===sides).toSorted((x,y)=>x.id.localeCompare(y.id))
  assert.ok(rows.length&&new Set(rows.map(r=>r.id)).size===rows.length)
  const order=rows.map(r=>{
    const nodes=byId.get(r.id)
    assert.ok(nodes&&r.input&&r.nodes===digest(nodes))
    return {id:r.id,input:r.input,nodes}
  })
  const scope=digest([db.key,order.map(r=>[r.id,r.input])])
  return {order,scope}
}
// No outcomes are visible when projecting a new head onto these menus.
export function behavior(panel,name,weights){
  oneEdit(weights)
  const events=panel.order.map(r=>trigger(r.nodes,weights))
  const choices=events.map(token)
  return {name,scope:panel.scope,hash:digest([panel.scope,choices]),events,choices}
}
// Only after the proposal is frozen may the training receipt index be
// queried. An absent label has no command hash, never the baseline hash.
export function observe(rows,projection){
  assert.equal(rows.length,projection.choices.length)
  const traces=rows.map((r,i)=>{
    const key=projection.choices[i]
    const record=key==='base'?r.base:r.labels[key]
    return record?.hash??null
  })
  return {...projection,traces,commands:traces.every(Boolean)?digest([projection.scope,traces]):null}
}
export function bank(db,models,sides){
  const panel=publicPanel(db,sides),byId=new Map(db.rows.map(t=>[t.id,t]))
  const rows=panel.order.map(r=>byId.get(r.id))
  const records=Object.fromEntries(Object.entries(models).map(([name,m])=>{
    const projection=behavior(panel,name,m)
    return [name,observe(rows,projection)]
  }))
  return {scope:panel.scope,ids:rows.map(t=>t.id),records}
}
export function pair(bank,a,b){
  const {ids,scope,records}=bank,x=records[a],y=records[b]
  assert.ok(x&&y&&x.scope===scope&&y.scope===scope)
  assert.equal(ids.length,x.choices.length)
  assert.equal(ids.length,y.choices.length)
  const unknown=[],witnesses=[]
  let different=0
  for(let i=0;i<ids.length;i++){
    if(x.choices[i]===y.choices[i]){
      assert.equal(x.traces[i],y.traces[i])
      continue
    }
    different++
    if(!x.traces[i]||!y.traces[i])unknown.push(ids[i])
    else if(x.traces[i]!==y.traces[i])witnesses.push(ids[i])
  }
  const relation=!different?'same-decision':witnesses.length?'distinct':unknown.length?'unresolved':'same-commands'
  return {reference:b,relation,different,changes:witnesses.length,witness:witnesses[0]??null,unknown}
}
export function verdict(bank,key,prior){
  assert.ok(prior.length&&new Set(prior).size===prior.length)
  const checks=prior.map(b=>pair(bank,key,b))
  const same=checks.find(t=>t.relation.startsWith('same-'))
  const pending=checks.filter(t=>t.relation==='unresolved')
  const status=same?'repeat':pending.length?'pending':'new'
  return {key,status,alias:same?.reference??null,checks}
}
// Prespecified references take precedence. Never give an equivalent
// challenger another vote. Without a command witness against every retained
// class, defer the claim and reserve an actual experiment.
export function select(bank,anchors,challengers){
  assert.ok(anchors.length)
  assert.equal(new Set([...anchors,...challengers]).size,anchors.length+challengers.length)
  const kept=[anchors[0]],history=[]
  for(const key of anchors.slice(1)){
    const v=verdict(bank,key,kept)
    history.push(v)
    if(v.status!=='repeat')kept.push(key)
  }
  const controls=kept.slice(),queue=[]
  for(const key of challengers){
    const v=verdict(bank,key,kept)
    queue.push(v)
    if(v.status==='new')kept.push(key)
  }
  return {controls,history,queue,accepted:kept.slice(controls.length)}
}

// Design an independent diagnostic, not a training sample. Prefer actual
// experiments that resolve many pending comparisons with one missing label.
export function supplement(bank,verdicts,budget){
  assert.ok(Number.isSafeInteger(budget)&&budget>=0)
  const jobs=new Map(),covered=new Set()
  for(const v of verdicts.filter(x=>x.status==='pending')){
    for(const check of v.checks.filter(t=>t.relation==='unresolved')){
      const against=[v.key,check.reference].sort()
      for(const id of check.unknown){
        const i=bank.ids.indexOf(id)
        assert.ok(i>=0)
        const labels=against.filter(k=>!bank.records[k].traces[i]).map(k=>{
          const {events,choices}=bank.records[k]
          return {id,k,action:choices[i],event:events[i]}
        })
        assert.ok(labels.length)
        const signature=digest(labels.map(t=>[id,t.action]).sort())
        if(!jobs.has(signature))jobs.set(signature,{signature,labels,comparisons:new Set()})
        jobs.get(signature).comparisons.add(JSON.stringify(against))
      }
    }
  }
  const chosen=new Map()
  while(chosen.size<budget){
    const options=[]
    for(const x of jobs.values()){
      const comparisons=[...x.comparisons].filter(k=>!covered.has(k))
      const fresh=x.labels.filter(t=>!chosen.has(digest([t.id,t.action])))
      if(comparisons.length&&fresh.length>0&&chosen.size+fresh.length<=budget)
        options.push({...x,comparisons,fresh,rank:comparisons.length/fresh.length})
    }
    const next=options.sort((a,b)=>b.rank-a.rank||a.signature.localeCompare(b.signature))[0]
    if(!next)break
    for(const key of next.comparisons)covered.add(key)
    for(const t of next.fresh)chosen.set(digest([t.id,t.action]),t)
  }
  return {jobs:[...chosen.values()],checks:[...covered]}
}
