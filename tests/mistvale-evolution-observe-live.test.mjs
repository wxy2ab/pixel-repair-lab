import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {read,digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {root,packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {open,play} from '../scripts/mistvale-v138-ffa.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {validate} from '../scripts/mistvale-evolution-fork-play.mjs'
import {actionTurn} from '../scripts/mistvale-evolution-observe-live.mjs'

// Inline the actual portable function with tiny menus so both proposals
// can occur on the same command, including rare interrupted marches.
function fixture(){
  const starts=[],checks=[],orders=[1,2,3].map(id=>({kind:'move',id}))
  const recruit={kind:'recruit',type:'archer'}
  const base={chapter:1,seat:2,side:0,phase:'playing',units:[{type:'leader',side:0}]}
  const model={memory:{},weights:{}}
  const portable=runInNewContext('('+actionTurn.toString()+')',{
    adaptiveDriver(M,previous,v,m,decide){
      assert.equal(decide(),0)
      assert.equal(m.memory,model.memory)
      return previous(v,m)
    },
    push:(M,v)=>v.stalled?null:{orders:orders.map(action=>({action}))},
    hero:(M,v)=>v.poor?null:{action:{kind:'hireHero',hero:'odan'},features:{}},
    formation:()=>({action:{kind:'recruit',type:'infantry'},features:{}}),
    state:(M,v)=>({gold:v.gold}),
    allowed(M,v,a){checks.push(a.id);return a.id!==v.blocked}
  })
  function previous(v,m){
    starts.push(v)
    m.memory.count=(m.memory.count??0)+1
    const generation=m.memory.count
    return {next:()=>generation===1?recruit:{kind:'end',generation}}
  }
  const turn=(v,choose,controller=previous)=>portable({v4Visible:s=>s},controller,v,model,choose)
  return {turn,base,recruit,starts,checks,model,orders}
}

test('First eligible opening is checked before a simultaneous recruitment and both rejections persist',()=>{
  const {turn,base,recruit,model}=fixture()
  const calls=[]
  const choose=(point,v)=>{
    calls.push([v.round,point.kind])
    assert.ok(!('offset' in point))
    assert.equal(point.original,recruit)
    assert.equal(point.round,v.round)
    return null
  }
  const controller=()=>({next:()=>recruit})
  for(const round of [4,5,6,7]){
    const v={...base,round}
    const d=turn(v,choose,controller)
    assert.equal(d.next(),recruit)
    assert.equal(d.next(v),recruit)
  }
  assert.deepEqual(calls,[[5,'advance'],[5,'purchase']])
  assert.equal(model.memory.observeLive.accepted,false)
})

test('Advance is offered only on turn openings, purchase waits for a real offer and a replacement restarts on a new view',()=>{
  const {turn,base,starts,model,recruit}=fixture()
  const v={...base,round:5,stalled:true,poor:true}
  const calls=[]
  const d=turn(v,p=>{calls.push(p.kind);return 'formation'})
  assert.equal(d.next(),recruit)
  const eligible={...v,stalled:false,poor:false}
  assert.deepEqual(d.next(eligible),{kind:'recruit',type:'infantry'})
  assert.equal(starts.length,1)
  const paid={...eligible,gold:0}
  assert.deepEqual(d.next(paid),{kind:'end',generation:2})
  assert.equal(starts[1],paid)
  assert.equal(model.memory.observeLive.accepted,true)
  assert.equal(d.next({...paid,round:6}),null)
  assert.equal(d.next({...paid,side:1}),null)
  assert.equal(d.next({...paid,phase:'lost'}),null)
  const next=turn({...v,round:6,stalled:false},()=>assert.fail('second edit'))
  assert.equal(next.next().generation,3)
  assert.deepEqual(calls,['purchase'])
})

test('The pending group is checked after every move and a blockage cancels its remaining orders',()=>{
  for(const blocked of [undefined,2]){
    const {turn,base,starts,orders,checks}=fixture()
    const v={...base,round:5}
    const d=turn(v,p=>{assert.equal(p.kind,'advance');return 'trio'})
    assert.equal(d.next(),orders[0])
    if(!blocked){
      assert.equal(d.next(v),orders[1])
      assert.equal(d.next(v),orders[2])
    }
    assert.equal(starts.length,1)
    assert.equal(d.next({...v,blocked}).generation,2)
    assert.equal(d.next(v).generation,2)
    assert.deepEqual(checks,blocked?[1,2]:[1,2,3])
    assert.equal(starts.length,2)
  }
  const {turn,base}=fixture()
  assert.throws(()=>turn({...base,round:5},()=> 'constructor').next(),/Unavailable action arm/)
})

test('Live decisions recover the complete frozen round-7 advance and purchase continuations',t=>{
  const dir=join(root,'training/mistvale/evolution')
  const panel=join(dir,'fork/7/block-2.json')
  if(!existsSync(panel))return t.skip('No completed training block')
  const book=read(panel)
  assert.equal(digest(book.rows),book.hash)
  const entry=book.rows.find(r=>r.i===82)
  const {game:base}=packed(join(dir,'reactive/control/games/7-82.json.gz'))
  const {row}=packed(join(dir,'river/stage-000007/search/82.json.gz'))
  const {config,seat,rival}=row
  assert.equal(rival,'v1310')
  assert.equal(entry.seat,seat)
  assert.equal(base.hash,entry.original.hash)
  assert.equal(row.root.hash,base.hash)
  const weights=read(join(dir,'river/config.json')).baseline
  const M=runtime(),uninstall=installKnownForts(M)
  t.after(uninstall)
  for(const arm of ['trio','hero']){
    const game=open(config)
    try{
      const trace=[],offers=[]
      const combat=game.s.rng=game.s.rng>>>0
      const terrain=digest(M.mapOf(game.view()).tiles)
      const view=game.view
      game.view=()=>{const v=view();v.config.seed=0;return v}
      // Decide from the online menu alone. Verify offsets, options and
      // results against the archived rollout only after play has ended.
      function choose(point,live){
        assert.equal(live.round,point.round)
        assert.ok(!('offset' in point))
        offers.push({...point,offset:trace.length})
        return Object.hasOwn(point.options,arm)?arm:null
      }
      const players=config.races.map((_,k)=>{
        const memory={}
        if(k===seat)return v=>actionTurn(M,M.v1313Turn,v,{memory,weights},choose)
        return v=>M[rival+'Turn'](v,{...M[rival+'Model'],memory})
      })
      const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
      const index=entry.cases.findIndex(c=>c.results[arm])
      assert.deepEqual(offers,entry.cases.slice(0,index+1).map(c=>c.point))
      const {point,results}=entry.cases[index],ref=results[arm]
      const {data,link}=packed(join(dir,'fork/7/games',ref.input+'.json.gz'))
      assert.equal(link,ref.link)
      assert.equal(digest([ref.input,data]),link)
      const hash=traceHash(trace)
      assert.equal(hash,ref.hash)
      assert.deepEqual(result,data.result)
      assert.deepEqual(trace,data.trace)
      const actual={combat,terrain,trace,hash,result,issued:point.options[arm].length}
      assert.deepEqual({...validate(base,seat,point,arm,actual),input:ref.input,link},ref)
    }finally{game.dispose()}
  }
})
