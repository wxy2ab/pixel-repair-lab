import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {setPriority,constants} from 'node:os'
import {compile,publicPolicy,shell} from '../scripts/mistvale-evolution-inlet-lance-harbor-web.mjs'
import {harborCore,harborPlayer} from '../scripts/mistvale-evolution-inlet-lance-harbor-live.mjs'
import {frozenPolicy} from '../scripts/mistvale-evolution-inlet-lance-harbor-eval.mjs'
import {projectMap} from '../scripts/mistvale-evolution-inlet-lance-harbor-shadow.mjs'
import {decide} from '../scripts/mistvale-evolution-inlet-lance-harbor-effect.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {original} from '../scripts/mistvale-evolution-inlet-watchtower-web.mjs'
import {runtime} from '../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs'
import {source,control} from '../scripts/mistvale-evolution-inlet-lance-control.mjs'
import {observe} from '../scripts/mistvale-evolution-inlet-shoal-web-policy.mjs'
import {replay} from '../scripts/mistvale-evolution-inlet-selfplay-replay.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual,plain=x=>JSON.parse(JSON.stringify(x))
const fail=()=>assert.fail('Unexpected branch')
test('keep only the three frozen public heads',()=>{
  const model=frozenPolicy(9)
  const projected=publicPolicy({...model,trace:[1],board:{...model.board,seed:123}})
  eq(projected,model)
  eq(digest(projected),'0ca8a1fe001fbf2bca294a3e2703a696bfc5d2e0f565c95d978668e308896e59')
  for(const head of ['board','wide','shared']){
    const bad=structuredClone(model)
    bad[head].keys[0]='seed'
    assert.throws(()=>publicPolicy(bad))
    bad[head].keys[0]=model[head].keys[0]
    bad[head].scale[0]=Infinity
    assert.throws(()=>publicPolicy(bad))
  }
  const bad=structuredClone(model)
  bad.shared.w.pop()
  assert.throws(()=>publicPolicy(bad))
  assert.throws(()=>publicPolicy({...model,pick:'keep'}))
})
test('other openings use the ordinary Shoal dispatcher once per session',()=>{
  for(const [slots,incumbent] of [[0,'base'],[1,'caravan'],[3,'foundry']]){
    let builds=0
    const shoal={observe:()=>({goal:'leaders',slots,n:3}),pick:()=>incumbent,
      launch:()=>{builds++;return v=>v}}
    const begin=harborCore({},null,fail,fail,null,null,shoal,fail)
    for(const round of [1,2,5,6]){
      const v={round}
      assert.equal(begin(v),v)
    }
    eq(builds,1)
  }
})
test('live and browser choose the same R5 arm after a masked SEARCH prefix',async()=>{
  const policy=frozenPolicy(),{code}=await compile()
  const web=new Script(code+'\n;harborLive').runInNewContext({structuredClone})
  eq(shell(original(),code,policy).model,policy)
  const rt=runtime(),{M,mask,weights}=rt
  try{
    const src=source(118),{m}=src,ref=control(src),seat=2
    const {x}=projectMap(rt,m,ref.data,[seat]).get(seat)
    eq([m.i,ref.openings[seat]],[468118,'base'])
    const model={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,model)
    const records=[]
    const player=harborPlayer(M,{fallback:base,notify:fail},base,e=>records.push(e),weights,policy)
    const sessions=[]
    for(const core of [harborCore,web.harborCore])for(const skip of [false,true]){
      const votes=[],calls=[]
      const shoal={observe,pick:()=>'base',launch:fail}
      const branch=arm=>()=>v=>calls.push([v.round,arm])
      const start=core(M,{},branch('base')(),e=>votes.push(e),weights,policy,shoal,branch)
      sessions.push({skip,votes,calls,start})
    }
    replay(M,mask,m,ref.data,(k,r,a,first)=>k===seat&&first,v=>{
      if(v.round>6)return true
      const before=digest(v)
      for(const t of sessions)if(!t.skip||v.round!==2)t.start(v)
      eq(digest(v),before)
      player(v)
      if(v.round===6)return true
    })
    eq(records.map(e=>[e.window,e.round,e.arm]),[['opening',1,'base'],['delay',5,'guild']])
    const d=records[1]
    eq(d.projection,x)
    eq([d.x,d.now,x].map(p=>Object.keys(p).length),[188,188,104])
    eq([decide(policy,d,x),web.decide(policy,d,x)],['guild','guild'])
    for(const {skip,votes,calls} of sessions){
      eq(plain(votes),plain(skip?[records[0],{...d,arm:'base',projection:null}]:records))
      eq(calls,[1,2,3,4,5,6].filter(k=>!skip||k!==2).map(k=>[k,k<5||skip?'base':'guild']))
    }
  }finally{rt.close()}
})
