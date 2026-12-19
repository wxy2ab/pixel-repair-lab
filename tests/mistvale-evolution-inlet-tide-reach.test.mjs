import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {root,inputs,audit} from '../scripts/mistvale-evolution-inlet-tide-reach.mjs'
import {reach,variants} from '../scripts/mistvale-evolution-inlet-tide-reach-policy.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {difference} from '../scripts/mistvale-evolution-inlet-pending-wave.mjs'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual,{plan,ref,old}=inputs(),{map,seat}=plan,key=digest(plan)
const game=arm=>verified(root,key,map,seat,arm)
test('Two earlier SEARCH controls and every branch reproduce actual strikes and deaths',()=>{
  const seal=get(root,'summary'),controls=get(root,'controls')
  eq([digest(seal),seal.key,seal.controls,plan],[
    '649e341c5482cc714634e45b9fc0864ced0da764a48b870892771203d9da5569',key,digest(controls),get(root,'plan')])
  const M=native(),undo=installKnownForts(M)
  try{
    eq(audit(M,map,old.one),controls.delay)
    eq(audit(M,map,ref.one),controls.escort)
    eq(controls.delay.result.lordHP,[0,46])
    eq(controls.escort.hits.map(t=>[t.id,t.before,t.after]),[[4,48,27],[15,27,13],[15,19,7]])
    eq(controls.escort.orders[1].ids,[3,6,17])
    eq(controls.escort.deaths.at(-1),[165,9,1])
    for(const [n,arm] of variants.entries()){
      const r=get(root,arm),{one,receipt,link}=game(arm)
      eq([digest(r),r.link,r.y,r.diff,r.audit],[seal.rows[n],link,terminal(one.data,seat),
        difference(one.data.trace,ref.one.data.trace),audit(M,map,one)])
      eq([receipt.n,receipt.hash,receipt.repairs],[r.y.actions,r.y.hash,0])
      eq(r.edits,one.orders[seat].filter(t=>t.stage==='command/reach'))
      eq(r.diff.offset,117)
      eq(one.data.trace.slice(0,117),ref.one.data.trace.slice(0,117))
      eq(r.audit.hits.slice(0,2),controls.escort.hits.slice(0,2))
      eq([r.confirmed,r.y.win,r.audit.hits.at(-1).after],
        arm==='joint'?[true,true,0]:[false,false,4])
    }
    eq(seal.gains,[[433032,0,'joint',game('joint').link]])
    eq(game('joint').one.data.result.lordHP,[48,0])
  }finally{undo()}
})
test('Equipment and order give different interventions with identical attacking unit and position',()=>{
  const a=get(root,'order'),b=get(root,'gear'),c=get(root,'joint')
  eq(a.audit.orders[1].ids,[15])
  eq(b.audit.orders[1].ids,[3,6,17])
  eq(c.audit.orders[1].ids,[15])
  for(const r of [a,b,c]){
    const t=r.audit.hits.at(-1)
    eq([t.id,t.cell,t.before],[15,[31,7],19])
    eq(t.damage,r===c?[7,7,5]:[5,5,5,0])
    eq(r.edits[0].before.kill,0.0012593733906688)
    eq(r.edits[0].after.kill,r===c?0.580181604016:0.14051951774272003)
  }
  eq(game('joint').one.data.trace.slice(117),[
    [0,9,{kind:'equip',item:'prism',id:15}],
    [0,9,{kind:'order',order:'charge',id:15}],
    [0,9,{kind:'attack',id:15,target:7,attack:0}]
  ])
})
test('Protected fog view, no mutation or RNG advancement, per-command re-evaluation',()=>{
  eq(map.config.fog,'all')
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),g=open(map.config)
  const inspect=mask.wrap(v=>({next:()=>reach(M,v)}))
  function decision(){
    const v=g.view()
    v.config.seed=0
    const before=digest(v),rng=g.s.rng
    const e=inspect(v).next(v)
    eq([digest(v),g.s.rng],[before,rng])
    return e
  }
  try{
    for(const [offset,[k,r,a]] of ref.one.data.trace.slice(0,117).entries()){
      eq([g.side,g.s.round],[k,r])
      if(offset===83)eq(decision(),undefined)
      assert.ok(g.act(a))
    }
    const initial=decision()
    eq(initial.planned,game('joint').one.data.trace.slice(117,119).map(t=>t[2]))
    assert.ok(g.act(initial.action))
    const next=decision()
    eq([next.action,next.before.damage,next.after.kill],[initial.planned[1],5,initial.after.kill])
    assert.ok(g.act(next.action))
    eq(decision(),undefined)
    const view={side:0,phase:'playing'}
    const masked={v4Visible:()=>({fog:true,commands:[{points:3,used:false}],
      units:[{side:1,type:'leader',hp:19}]}),commandTypes:{charge:{cost:3}},explored:()=>false}
    eq(reach(masked,view),undefined)
    assert.throws(()=>reach(M,view,'wrong'),/Unknown/)
  }finally{g.dispose();mask.close();undo()}
})
