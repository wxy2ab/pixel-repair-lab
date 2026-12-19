import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {controls} from '../scripts/mistvale-evolution-inlet-shoal-study.mjs'
import {assign,freeze} from '../scripts/mistvale-evolution-inlet-harbor-pair-fresh.mjs'
import {root as flow} from '../scripts/mistvale-evolution-inlet-harbor-pair-flow.mjs'
import {root as study,readData,locked} from '../scripts/mistvale-evolution-inlet-harbor-pair-study.mjs'
import {segment,exercise} from '../scripts/mistvale-evolution-inlet-harbor-pair-loop.mjs'
import {decide} from '../scripts/mistvale-evolution-inlet-harbor-pair-bridge.mjs'
const eq=assert.deepEqual
const block=join(flow,'block-8')
test('frozen public decisions match all four selected experts without the replay scheduler',
  {skip:!existsSync(join(block,'tag.json'))||!existsSync(join(study,'ticket.json'))},()=>{
    const model=freeze(),state=get(block,'state'),control=controls(),bundle=locked(),xs=readData(205,210)
    eq(xs.length,648)
    const used=new Set()
    for(const t of xs){
      const q=exercise(state,bundle,control,t,8)
      const {base,shoal,rolling,auto}=q.routes
      eq(assign(control.prior,model,t.c,t.x,t.m),{base,shoal,rolling,auto})
      used.add(model.gates[segment(t.c)])
    }
    eq([...used].sort(),['rolling','rules','shoal','veto'])
    const {c,x}=xs[0]
    eq(Object.values(assign(control.prior,model,c,null,null)),Array(4).fill('base'))
    assert.throws(()=>assign(control.prior,model,c,x,null))
    assert.doesNotMatch(JSON.stringify(model),/"(?:search|results|trace|reference|seed|winner)":/)
    const copied=structuredClone(model)
    copied.gates[segment(c)]='unknown'
    assert.throws(()=>assign(control.prior,copied,c,x,xs[0].m))
    eq(digest(model),digest(freeze()))
})
test('opening and contact heads cannot read the wrong matrix or untriggered actions',()=>{
  const forbidden=new Proxy({},{get(){throw Error('Unexpected observation')}})
  for(const name of ['opening','core','contact','joint'])eq(decide(forbidden,name,null,forbidden,forbidden),'base')
  const x=new Proxy({flags:'100',fog:'off',players:2},{get:(t,k)=>t[k]??0})
  const tree=bias=>({nx:33,bias,trees:[]})
  const flat={keys:['a'],base:tree([0,0]),arms:{}}
  for(const k of ['focus','paired'])flat.arms[k]=[tree([+(k==='paired'),0,0,0]),tree([0,0,0,0])]
  const models={opening:flat,contact:flat}
  eq(decide(models,'opening',x,{a:1},forbidden),'paired')
  eq(decide(models,'contact',x,forbidden,{a:1}),'paired')
  eq(decide(models,'joint',x,forbidden,{a:1}),'paired')
})
