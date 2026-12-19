import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {setPriority,constants} from 'node:os'
import {compile,publicPolicy,shell} from '../scripts/mistvale-evolution-inlet-lance-delay-web.mjs'
import {delayCore,delayController} from '../scripts/mistvale-evolution-inlet-lance-delay-live.mjs'
import {menu,observe as features} from '../scripts/mistvale-evolution-inlet-lance-delay-policy.mjs'
import {readFrozen} from '../scripts/mistvale-evolution-inlet-lance-delay-study.mjs'
import {original} from '../scripts/mistvale-evolution-inlet-watchtower-web.mjs'
import {runtime} from '../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs'
import {source,control} from '../scripts/mistvale-evolution-inlet-lance-panel.mjs'
import {first} from '../scripts/mistvale-evolution-inlet-shoal-board.mjs'
import {views} from '../scripts/mistvale-evolution-inlet-shoal-window.mjs'
import {observe} from '../scripts/mistvale-evolution-inlet-shoal-web-policy.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual,plain=x=>JSON.parse(JSON.stringify(x))
const fixture=k=>({keys:[],mean:[],scale:[],w:Object.fromEntries(menu.map(a=>[a,[+(a===k)]])),margin:0})

test('the export drops extra properties and rejects hidden or invalid predictors',()=>{
  const p=fixture('line')
  eq(publicPolicy({...p,history:{board:42}}),p)
  for(const bad of [{keys:['seed'],mean:[0],scale:[1]},{margin:Infinity},
    {scale:[4]},{w:{...p.w,base:[NaN]}},{w:{...p.w,guild:[0,0]}}])
    assert.throws(()=>publicPolicy({...p,...bad}))
})
test('unlimited and production openings keep the original dispatcher',()=>{
  for(const [slots,incumbent] of [[0,'base'],[1,'caravan'],[3,'foundry']]){
    let builds=0
    const shoal={observe:()=>({goal:'leaders',slots,n:3}),pick:()=>incumbent,
      launch:()=>{builds++;return v=>v}}
    const fail=()=>assert.fail('No recruitment switch expected')
    const begin=delayCore({},null,fail,fail,null,null,shoal,fail)
    for(const round of [1,2,5,6]){
      const v={round}
      assert.equal(begin(v),v)
    }
    eq(builds,1)
  }
})
test('native and bundled policies read the same two masked SEARCH views and commit once',async()=>{
  const {code}=await compile()
  const live=new Script(code+'\n;delayLive').runInNewContext({})
  shell(original(),code,fixture('guild'))
  const rt=runtime(),{M,mask,weights}=rt,src=source(9),{m}=src,ref=control(src),seat=1
  const g=open(m.config)
  try{
    eq([m.i,ref.openings[seat]],[468009,'base'])
    const before=first(M,mask,m,ref.data).get(seat)
    const later=views(M,mask,m,ref.data,[seat],[5]).get(seat+'/5')
    const sessions=[]
    for(const core of [delayCore,live.delayCore])for(const incumbent of menu)for(const arm of menu){
      const calls=[],votes=[]
      const shoal={observe,pick:()=>incumbent,launch:()=>assert.fail('Unexpected launch')}
      const branch=k=>()=>v=>calls.push([k,v.round])
      const begin=core(M,{},branch('base')(),t=>votes.push(t),weights,fixture(arm),shoal,branch)
      sessions.push({incumbent,arm,calls,votes,begin:mask.wrap(v=>({next:()=>begin(v)}))})
    }
    const actual=[]
    const start=delayController(M,mask,M.v1312Model,weights,fixture('guild'),e=>actual.push(e))
    let last=0
    for(const [k,r,a] of ref.data.trace){
      if(r>6)break
      if(k===seat&&last!==r){
        const v=g.view()
        v.config.seed=0
        for(const t of sessions)t.begin(v).next(v)
        // Starting a turn suffices to select its plan. No AI game is played.
        start(v)
        last=r
      }
      assert.ok(g.act(a))
    }
    eq(last,6)
    eq(actual.map(t=>[t.window,t.arm]),[['opening','base'],['delay','guild']])
    const expected=actual[1]
    eq([expected.x,expected.now],[before.x,later.x])
    eq([Object.keys(expected.x).length,Object.keys(expected.now).length],[188,188])
    assert.ok(Object.values(features(expected)).every(Number.isFinite))
    for(const {incumbent,arm,calls,votes} of sessions){
      eq(votes.length,2)
      eq(plain(votes[0]),plain({...actual[0],arm:incumbent}))
      eq(plain(votes[1]),plain({...expected,arm,incumbent}))
      eq(calls,Array.from({length:6},(_,i)=>[i<4?incumbent:arm,i+1]))
    }
  }finally{g.dispose();rt.close()}
})
test('the frozen controller changes actual round-five spending after the common SEARCH prefix',()=>{
  const rt=runtime(),s=source(30),ref=control(s),seat=1,g=open(s.m.config)
  try{
    const {policy,report}=readFrozen(9)
    eq(report.policy,'1bb21a4382d5cb04768faa26757c3ae426ad35aa15af831fafaf22fa275c171f')
    const start=delayController(rt.M,rt.mask,rt.M.v1312Model,rt.weights,policy)
    const view=g.view
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const i=ref.data.trace.findIndex(([k,r])=>k===seat&&r===5)
    eq(i,32)
    let last=0,turn
    for(const [k,r,a] of ref.data.trace.slice(0,i)){
      if(k===seat){
        const v=g.view()
        if(last!==r){last=r;turn=start(v)}
        eq(turn.next(v),a)
      }
      assert.ok(g.act(a))
    }
    eq([g.side,g.s.round],[seat,5])
    turn=start(g.view())
    const purchases=a=>['recruit','hireHero','economy'].includes(a.kind),actions=[]
    while(g.side===seat&&g.s.round===5){
      const a=turn.next(g.view())
      actions.push(a)
      assert.ok(actions.length<=100&&g.act(a))
    }
    const old=ref.data.trace.filter(([k,r])=>k===seat&&r===5).map(t=>t[2])
    const build={kind:'economy',op:'build',type:'hall'}
    eq(old.filter(purchases),[build])
    eq(actions[0].kind,'move')
    eq(actions.filter(purchases),[build,{kind:'hireHero',hero:'redon'}])
  }finally{g.dispose();rt.close()}
})
